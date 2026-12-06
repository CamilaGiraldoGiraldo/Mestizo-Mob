import logging
import secrets
import string

from django.conf import settings
from django.contrib.auth import authenticate
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.db import IntegrityError, transaction
from django.db.models import F
from rest_framework import status, viewsets
from rest_framework.authtoken.models import Token
from rest_framework.decorators import api_view, permission_classes, throttle_classes
from rest_framework.permissions import AllowAny, IsAdminUser, IsAuthenticated
from rest_framework.response import Response

from apps.usuario.models import CodigoRecuperacion, Usuario
from apps.usuario.serializers import UsuarioSerializer
from core.emails import enviar_correo
from core.throttles import CodigoThrottle, LoginThrottle, RegistroThrottle, ResetearThrottle

logger = logging.getLogger(__name__)


def generar_contrasena_temporal(longitud=10):
    """Contraseña temporal criptográficamente segura (letras y números)."""
    caracteres = string.ascii_letters + string.digits
    return "".join(secrets.choice(caracteres) for _ in range(longitud))


def datos_usuario(usuario):
    return {
        "identificacion": usuario.identificacion,
        "nombre":         usuario.nombre,
        "primerApellido": usuario.primerApellido,
        "correo":         usuario.correo,
        "is_staff":       usuario.is_staff,
        "is_superuser":   usuario.is_superuser,
    }


def _texto(request, campo):
    valor = request.data.get(campo, "")
    return str(valor).strip() if valor is not None else ""


def _error_contrasena(contrasena, usuario):
    """Aplica los AUTH_PASSWORD_VALIDATORS de settings. Devuelve el mensaje o None."""
    try:
        validate_password(contrasena, usuario)
    except ValidationError as e:
        return " ".join(e.messages)
    return None


# ── ViewSet para el panel admin (solo staff) ──────────────────
class UsuarioViewSet(viewsets.ModelViewSet):
    queryset = Usuario.objects.all().order_by("nombre")
    serializer_class = UsuarioSerializer
    permission_classes = [IsAdminUser]

    def destroy(self, request, *args, **kwargs):
        if str(self.get_object().pk) == str(request.user.pk):
            return Response(
                {"error": "No puedes eliminar tu propia cuenta de administrador."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        return super().destroy(request, *args, **kwargs)


# ── Registro público ──────────────────────────────────────────
@api_view(["POST"])
@permission_classes([AllowAny])
@throttle_classes([RegistroThrottle])
def registro_view(request):
    campos_requeridos = [
        "identificacion", "nombre", "primerApellido",
        "segundoApellido", "correo", "telefono",
    ]
    errores = {c: "Este campo es requerido." for c in campos_requeridos if not _texto(request, c)}
    if errores:
        return Response(errores, status=status.HTTP_400_BAD_REQUEST)

    correo = _texto(request, "correo").lower()
    identificacion = _texto(request, "identificacion")

    if Usuario.objects.filter(correo__iexact=correo).exists():
        return Response(
            {"correo": "Ya existe una cuenta con este correo (por ejemplo, si agendaste una cita, "
                       "te enviamos la contraseña por correo). Inicia sesión o usa «¿Olvidaste tu "
                       "contraseña?» para crear una nueva."},
            status=status.HTTP_400_BAD_REQUEST,
        )
    if Usuario.objects.filter(identificacion=identificacion).exists():
        return Response(
            {"identificacion": "Ya existe una cuenta con esta identificación."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    datos = {
        "identificacion":  identificacion,
        "nombre":          _texto(request, "nombre"),
        "primerApellido":  _texto(request, "primerApellido"),
        "segundoApellido": _texto(request, "segundoApellido"),
        "correo":          correo,
        "telefono":        _texto(request, "telefono"),
    }

    # ── El cliente elige su propia contraseña (flujo normal) ──
    contrasena = request.data.get("contrasena") or ""
    if contrasena:
        if contrasena != (request.data.get("confirmar_contrasena") or contrasena):
            return Response({"confirmar_contrasena": "Las contraseñas no coinciden."},
                            status=status.HTTP_400_BAD_REQUEST)
        error = _error_contrasena(contrasena, Usuario(**datos))
        if error:
            return Response({"contrasena": error}, status=status.HTTP_400_BAD_REQUEST)
        try:
            usuario = Usuario.objects.create_user(**datos, password=contrasena,
                                                  debe_cambiar_contrasena=False)
        except IntegrityError:
            return Response({"error": "Ya existe una cuenta con estos datos."},
                            status=status.HTTP_400_BAD_REQUEST)
        # Ya conoce su contraseña: la bienvenida no es imprescindible
        enviar_correo(
            "Bienvenido a Mestizo Mobiliario",
            [correo],
            en_segundo_plano=True,
            titulo="¡Bienvenido a Mestizo!",
            saludo=f"Hola {usuario.nombre},",
            parrafos=[
                "Tu cuenta ha sido creada exitosamente. Para nosotros es un honor "
                "acompañarte en la creación de espacios con carácter.",
                "Desde ahora puedes iniciar sesión con tu correo y la contraseña que elegiste "
                "para comprar y seguir tus pedidos.",
            ],
            boton=("Visitar la tienda", f"{settings.FRONTEND_URL}/productos"),
        )
        token, _ = Token.objects.get_or_create(user=usuario)
        return Response({"token": token.key, "debe_cambiar_contrasena": False,
                         "user": datos_usuario(usuario)}, status=status.HTTP_201_CREATED)

    # ── Sin contraseña (compatibilidad): se envía una temporal por correo ──
    contrasena_temporal = generar_contrasena_temporal()

    try:
        with transaction.atomic():
            usuario = Usuario.objects.create_user(
                **datos,
                password                = contrasena_temporal,
                debe_cambiar_contrasena = True,
            )

            # Si el correo no sale, se revierte la creación del usuario
            enviar_correo(
                "Bienvenido a Mestizo Mobiliario — Tu contraseña temporal",
                [correo],
                fail_silently=False,
                titulo="¡Bienvenido a Mestizo!",
                saludo=f"Hola {usuario.nombre},",
                parrafos=[
                    "Tu cuenta ha sido creada exitosamente. Para nosotros es un honor "
                    "acompañarte en la creación de espacios con carácter.",
                    "Esta es tu contraseña temporal. Por seguridad te pediremos "
                    "cambiarla la próxima vez que inicies sesión.",
                ],
                destacado=("Contraseña temporal", contrasena_temporal),
                boton=("Visitar la tienda", f"{settings.FRONTEND_URL}/productos"),
            )
    except IntegrityError:
        return Response(
            {"error": "Ya existe una cuenta con estos datos."},
            status=status.HTTP_400_BAD_REQUEST,
        )
    except Exception:
        logger.exception("Registro fallido para %s", correo)
        return Response(
            {"error": "No pudimos enviar el correo con tu contraseña. "
                      "Verifica la dirección e inténtalo de nuevo en unos minutos."},
            status=status.HTTP_503_SERVICE_UNAVAILABLE,
        )

    token, _ = Token.objects.get_or_create(user=usuario)
    return Response({
        "token": token.key,
        "debe_cambiar_contrasena": False,  # recién registrado va directo al envío
        "user": datos_usuario(usuario),
    }, status=status.HTTP_201_CREATED)


# ── Login público ─────────────────────────────────────────────
@api_view(["POST"])
@permission_classes([AllowAny])
@throttle_classes([LoginThrottle])
def login_view(request):
    correo = _texto(request, "correo").lower()
    contrasena = request.data.get("contrasena") or ""

    if not correo or not contrasena:
        return Response(
            {"error": "Correo y contraseña son requeridos."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    usuario = authenticate(request, username=correo, password=contrasena)
    if usuario is None:
        # Permite correos guardados con mayúsculas en registros antiguos
        existente = Usuario.objects.filter(correo__iexact=correo).first()
        if existente and existente.correo != correo:
            usuario = authenticate(request, username=existente.correo, password=contrasena)

    if usuario is None:
        return Response(
            {"error": "Correo o contraseña incorrectos."},
            status=status.HTTP_401_UNAUTHORIZED,
        )

    if not usuario.is_active:
        return Response(
            {"error": "Esta cuenta está desactivada."},
            status=status.HTTP_403_FORBIDDEN,
        )

    token, _ = Token.objects.get_or_create(user=usuario)
    return Response({
        "token": token.key,
        "debe_cambiar_contrasena": usuario.debe_cambiar_contrasena,
        "user": datos_usuario(usuario),
    }, status=status.HTTP_200_OK)


# ── Cambiar contraseña temporal ───────────────────────────────
@api_view(["POST"])
@permission_classes([IsAuthenticated])
def cambiar_contrasena_view(request):
    nueva = request.data.get("nueva_contrasena") or ""
    confirmar = request.data.get("confirmar_contrasena") or ""

    if not nueva or not confirmar:
        return Response({"error": "Ambos campos son requeridos."}, status=status.HTTP_400_BAD_REQUEST)
    if nueva != confirmar:
        return Response({"error": "Las contraseñas no coinciden."}, status=status.HTTP_400_BAD_REQUEST)

    usuario = request.user
    error = _error_contrasena(nueva, usuario)
    if error:
        return Response({"error": error}, status=status.HTTP_400_BAD_REQUEST)

    usuario.set_password(nueva)
    usuario.debe_cambiar_contrasena = False
    usuario.save()

    # Regenerar token tras cambio de contraseña
    Token.objects.filter(user=usuario).delete()
    token = Token.objects.create(user=usuario)

    return Response({
        "token": token.key,
        "user": datos_usuario(usuario),
        "mensaje": "Contraseña actualizada correctamente.",
    }, status=status.HTTP_200_OK)


# ── Enviar código de recuperación ─────────────────────────────
@api_view(["POST"])
@permission_classes([AllowAny])
@throttle_classes([CodigoThrottle])
def enviar_codigo_view(request):
    correo = _texto(request, "correo").lower()
    respuesta_neutra = {"mensaje": "Si el correo está registrado, recibirás un código."}

    if not correo:
        return Response({"error": "El correo es requerido."}, status=status.HTTP_400_BAD_REQUEST)

    usuario = Usuario.objects.filter(correo__iexact=correo).first()
    if not usuario:
        return Response(respuesta_neutra, status=status.HTTP_200_OK)

    codigo_obj = CodigoRecuperacion.generar(usuario)

    enviado = enviar_correo(
        "Código de recuperación — Mestizo Mobiliario",
        [usuario.correo],
        titulo="Recupera tu contraseña",
        saludo=f"Hola {usuario.nombre},",
        parrafos=[
            "Recibimos una solicitud para restablecer la contraseña de tu cuenta. "
            "Usa este código, válido por 15 minutos:",
        ],
        destacado=("Código de verificación", codigo_obj.codigo),
    )
    if not enviado:
        return Response(
            {"error": "No pudimos enviar el código en este momento. Inténtalo de nuevo en unos minutos."},
            status=status.HTTP_503_SERVICE_UNAVAILABLE,
        )
    return Response(respuesta_neutra, status=status.HTTP_200_OK)


# ── Verificar código y cambiar contraseña ─────────────────────
@api_view(["POST"])
@permission_classes([AllowAny])
@throttle_classes([ResetearThrottle])
def resetear_contrasena_view(request):
    correo           = _texto(request, "correo").lower()
    codigo           = _texto(request, "codigo")
    nueva_contrasena = request.data.get("nueva_contrasena") or ""

    if not correo or not codigo or not nueva_contrasena:
        return Response(
            {"error": "Correo, código y nueva contraseña son requeridos."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    invalido = Response({"error": "Código inválido o expirado."}, status=status.HTTP_400_BAD_REQUEST)

    usuario = Usuario.objects.filter(correo__iexact=correo).first()
    if not usuario:
        return invalido

    # Solo vale el último código emitido; cada fallo cuenta un intento
    codigo_obj = (
        CodigoRecuperacion.objects
        .filter(usuario=usuario, usado=False)
        .order_by("-creado")
        .first()
    )
    if not codigo_obj or not codigo_obj.esta_vigente():
        return invalido
    if not secrets.compare_digest(codigo_obj.codigo, codigo):
        CodigoRecuperacion.objects.filter(pk=codigo_obj.pk).update(intentos=F("intentos") + 1)
        return invalido

    error = _error_contrasena(nueva_contrasena, usuario)
    if error:
        return Response({"error": error}, status=status.HTTP_400_BAD_REQUEST)

    usuario.set_password(nueva_contrasena)
    usuario.debe_cambiar_contrasena = False
    usuario.save()
    codigo_obj.usado = True
    codigo_obj.save()

    Token.objects.filter(user=usuario).delete()

    return Response({"mensaje": "Contraseña actualizada correctamente."}, status=status.HTTP_200_OK)
