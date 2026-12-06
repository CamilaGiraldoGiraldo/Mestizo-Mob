"""Herramientas del panel de administración."""
import logging

from django.conf import settings
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAdminUser
from rest_framework.response import Response

from core.emails import enviar_correo

logger = logging.getLogger(__name__)


def _estado_correo():
    backend = settings.EMAIL_BACKEND
    if backend.endswith("BrevoEmailBackend"):
        proveedor, listo, problema = "Brevo (API)", True, ""
    elif backend.endswith("smtp.EmailBackend"):
        proveedor, listo = "Gmail (SMTP)", True
        problema = ("Render bloquea el SMTP en el plan gratuito: en Render los correos no van a salir. "
                    "Configura BREVO_API_KEY.") if getattr(settings, "EN_RENDER", False) else ""
    elif backend.endswith("console.EmailBackend"):
        proveedor, listo = "Consola (solo pruebas)", False
        problema = "No hay proveedor configurado: los correos solo se imprimen en los logs. Configura BREVO_API_KEY."
    else:
        proveedor, listo, problema = backend.rsplit(".", 1)[-1], True, ""
    return {
        "proveedor": proveedor,
        "listo": listo and not problema,
        "problema": problema,
        "remitente": settings.DEFAULT_FROM_EMAIL,
        "avisos_a": settings.ADMIN_NOTIFY_EMAIL,
    }


@api_view(["GET", "POST"])
@permission_classes([IsAdminUser])
def correo_view(request):
    """
    GET  → cómo está configurado el correo.
    POST → envía un correo de prueba al administrador y devuelve el error exacto si falla.
    """
    estado = _estado_correo()
    if request.method == "GET":
        return Response(estado)

    destino = (request.data.get("destino") or request.user.correo or "").strip()
    try:
        enviar_correo(
            "Correo de prueba — Mestizo Mobiliario",
            [destino],
            fail_silently=False,
            titulo="¡El correo funciona!",
            saludo=f"Hola {request.user.nombre},",
            parrafos=[
                "Este es un correo de prueba enviado desde el panel de administración.",
                f"Proveedor: {estado['proveedor']}. Si lo estás leyendo, los avisos de "
                "registro, citas y pedidos están llegando correctamente.",
            ],
        )
    except Exception as e:
        logger.exception("Falló el correo de prueba")
        detalle = str(e)
        if "ip address" in detalle.lower() or "authorised_ips" in detalle.lower():
            detalle += (" → Brevo bloqueó la IP del servidor. En Brevo ve a Security → Authorised IPs "
                        "y desactiva el bloqueo (Render cambia de IP, así que no sirve agregar una sola).")
        elif "sender" in detalle.lower() or "not valid" in detalle.lower():
            detalle += " → Verifica el remitente en Brevo (Senders) y que EMAIL_FROM_ADDRESS sea ese mismo correo."
        elif "unauthorized" in detalle.lower() or "401" in detalle or "key" in detalle.lower():
            detalle += " → La BREVO_API_KEY no es válida; genera una nueva en Brevo."
        return Response({**estado, "enviado": False, "error": detalle}, status=502)

    if not estado["listo"]:
        return Response({**estado, "enviado": False, "error": estado["problema"]}, status=502)
    return Response({**estado, "enviado": True, "destino": destino})
