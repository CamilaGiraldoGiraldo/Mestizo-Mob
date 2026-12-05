import logging
from datetime import datetime

from django.conf import settings
from django.db import IntegrityError, transaction
from django.utils import timezone
from rest_framework import status, viewsets
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny, IsAdminUser
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.usuario.api.views import generar_contrasena_temporal
from apps.usuario.models import Usuario
from core.emails import enviar_correo
from core.throttles import CitasThrottle

from .models import Cita
from .serializers import CitaSerializer

logger = logging.getLogger(__name__)


# ── ViewSet para el panel admin (GET, PUT, DELETE, etc.) ──────
class CitaViewSet(viewsets.ModelViewSet):
    queryset = Cita.objects.select_related("usuario").order_by("-fecha", "-hora")
    serializer_class = CitaSerializer
    permission_classes = [IsAdminUser]


def _limpio(data, campo):
    valor = data.get(campo)
    return str(valor).strip() if valor is not None else ""


# ── Vista pública para crear cita desde el formulario web ─────
class CitaCreateView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [CitasThrottle]

    def post(self, request):
        data = request.data
        identificacion = _limpio(data, "identificacion")
        correo = _limpio(data, "correo").lower()

        requeridos = {
            "identificacion": "La identificación es requerida.",
            "nombre": "El nombre es requerido.",
            "primerApellido": "El primer apellido es requerido.",
            "correo": "El correo es requerido.",
            "telefono": "El teléfono es requerido.",
            "fecha": "La fecha es requerida.",
            "hora": "La hora es requerida.",
        }
        errores = {c: m for c, m in requeridos.items() if not _limpio(data, c)}
        if errores:
            return Response(errores, status=status.HTTP_400_BAD_REQUEST)

        try:
            fecha = datetime.strptime(_limpio(data, "fecha"), "%Y-%m-%d").date()
            hora = datetime.strptime(_limpio(data, "hora")[:5], "%H:%M").time()
        except ValueError:
            return Response({"fecha": "Fecha u hora inválida."}, status=status.HTTP_400_BAD_REQUEST)

        if fecha < timezone.localdate():
            return Response(
                {"fecha": "La fecha de la cita no puede estar en el pasado."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        contrasena_temporal = None
        try:
            with transaction.atomic():
                usuario = Usuario.objects.filter(identificacion=identificacion).first()

                # Una cédula existente solo se acepta con el correo de esa cuenta,
                # para que nadie agende a nombre de otra persona.
                if usuario and usuario.correo.lower() != correo:
                    return Response(
                        {"correo": "El correo no coincide con el registrado para esta identificación."},
                        status=status.HTTP_400_BAD_REQUEST,
                    )

                if not usuario:
                    if Usuario.objects.filter(correo__iexact=correo).exists():
                        return Response(
                            {"correo": "Este correo ya está registrado con otra identificación."},
                            status=status.HTTP_400_BAD_REQUEST,
                        )
                    contrasena_temporal = generar_contrasena_temporal()
                    usuario = Usuario.objects.create_user(
                        identificacion=identificacion,
                        nombre=_limpio(data, "nombre"),
                        primerApellido=_limpio(data, "primerApellido"),
                        segundoApellido=_limpio(data, "segundoApellido"),
                        correo=correo,
                        telefono=_limpio(data, "telefono"),
                        password=contrasena_temporal,
                        debe_cambiar_contrasena=True,
                    )

                cita = Cita.objects.create(
                    usuario=usuario,
                    fecha=fecha,
                    hora=hora,
                    descripcion=_limpio(data, "descripcion"),
                )
                response_data = CitaSerializer(cita).data
        except IntegrityError:
            logger.exception("Error de integridad creando cita")
            return Response(
                {"error": "Ya existe un usuario con estos datos. Verifica la identificación y el correo."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        except Exception:
            logger.exception("Error creando cita")
            return Response(
                {"error": "No pudimos registrar tu cita. Inténtalo de nuevo."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        fecha_txt = cita.fecha.strftime("%d/%m/%Y")
        hora_txt = cita.hora.strftime("%I:%M %p").lower()

        # ── Correo al cliente ──
        parrafos = [
            "Hemos recibido tu información correctamente y queremos agradecerte por el "
            "interés que depositas en nosotros. Para nosotros es un honor acompañarte "
            "en la creación de espacios con carácter.",
            "En breve uno de nuestros asesores se comunicará contigo para confirmar tu "
            "cita y resolver cualquier inquietud.",
        ]
        extra = {}
        if contrasena_temporal:
            parrafos.append(
                "También creamos una cuenta para ti, para que puedas comprar y seguir tus "
                "pedidos. Esta es tu contraseña temporal (te pediremos cambiarla al iniciar sesión):"
            )
            extra["destacado"] = ("Contraseña temporal", contrasena_temporal)

        enviar_correo(
            "Solicitud de cita recibida — Mestizo Mobiliario",
            [usuario.correo],
            en_segundo_plano=True,
            titulo="Tu cita está en camino",
            saludo=f"Hola {usuario.nombre},",
            parrafos=parrafos,
            subtitulo_filas="Detalles de tu solicitud",
            filas=[("Fecha solicitada", fecha_txt), ("Hora solicitada", hora_txt)],
            **extra,
        )

        # ── Correo al admin ──
        enviar_correo(
            f"Nueva solicitud de cita — {usuario.nombre} {usuario.primerApellido}",
            [settings.ADMIN_NOTIFY_EMAIL],
            en_segundo_plano=True,
            reply_to=[usuario.correo],
            titulo="Nueva solicitud de cita",
            parrafos=["Se registró una nueva solicitud de cita desde la página web."],
            subtitulo_filas="Cliente y cita",
            filas=[
                ("Cliente", f"{usuario.nombre} {usuario.primerApellido} {usuario.segundoApellido}".strip()),
                ("Identificación", usuario.identificacion),
                ("Correo", usuario.correo),
                ("Teléfono", usuario.telefono),
                ("Fecha", fecha_txt),
                ("Hora", hora_txt),
                ("Descripción", cita.descripcion),
            ],
        )

        return Response(response_data, status=status.HTTP_201_CREATED)


@api_view(["GET"])
@permission_classes([AllowAny])
def buscar_usuario(request):
    """
    Autocompleta el formulario de citas. Por privacidad solo devuelve datos
    si quien pregunta es el dueño de esa identificación (con sesión) o staff;
    a un visitante anónimo nunca le revela correo ni teléfono de nadie.
    """
    identificacion = (request.GET.get("identificacion") or "").strip()
    user = request.user
    if not identificacion or not user.is_authenticated:
        return Response({})
    if not (user.is_staff or user.identificacion == identificacion):
        return Response({})

    usuario = Usuario.objects.filter(identificacion=identificacion).first()
    if not usuario:
        return Response({})

    return Response({
        "identificacion": usuario.identificacion,
        "nombre": usuario.nombre,
        "primerApellido": usuario.primerApellido,
        "segundoApellido": usuario.segundoApellido,
        "correo": usuario.correo,
        "telefono": usuario.telefono,
    })
