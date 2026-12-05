import logging

from django.conf import settings
from rest_framework import generics, serializers
from rest_framework.permissions import IsAuthenticated

from core.emails import enviar_correo, formato_cop

from .models import Envio
from .serializers import EnvioSerializer

logger = logging.getLogger(__name__)


class EnvioCreateView(generics.CreateAPIView):
    serializer_class = EnvioSerializer
    permission_classes = [IsAuthenticated]

    def perform_create(self, serializer):
        pedido = serializer.validated_data["pedido"]
        user = self.request.user
        if pedido.usuario_id != user.pk and not user.is_staff:
            raise serializers.ValidationError({"pedido": "Este pedido no te pertenece."})

        envio = serializer.save()
        usuario = pedido.usuario
        items = list(pedido.items.select_related("producto").all())

        lineas = [
            (item.producto.nombre, item.cantidad,
             formato_cop(item.producto.precio * item.cantidad))
            for item in items
        ]
        filas_envio = [
            ("Dirección", envio.direccion),
            ("Ciudad", envio.ciudad),
            ("Departamento", envio.estado),
            ("Código postal", envio.codigo_postal),
        ]
        total = formato_cop(pedido.total)
        nombre_completo = f"{usuario.nombre} {usuario.primerApellido} {usuario.segundoApellido}".strip()

        # ── Correo al cliente ──
        enviar_correo(
            f"¡Pedido #{pedido.id} recibido! — Mestizo Mobiliario",
            [usuario.correo],
            en_segundo_plano=True,
            titulo=f"Gracias por tu compra",
            saludo=f"Hola {usuario.nombre},",
            parrafos=[
                f"Hemos recibido tu pedido #{pedido.id} correctamente. "
                "Pronto uno de nuestros asesores se comunicará contigo para coordinar la entrega.",
            ],
            items=lineas,
            total=total,
            subtitulo_filas="Datos de envío",
            filas=filas_envio,
        )

        # ── Correo al admin ──
        enviar_correo(
            f"Nuevo pedido #{pedido.id} — {usuario.nombre} {usuario.primerApellido}",
            [settings.ADMIN_NOTIFY_EMAIL],
            en_segundo_plano=True,
            reply_to=[usuario.correo],
            titulo=f"Nuevo pedido #{pedido.id}",
            parrafos=[f"{nombre_completo} realizó un pedido desde la tienda en línea."],
            items=lineas,
            total=total,
            subtitulo_filas="Cliente y envío",
            filas=[
                ("Cliente", nombre_completo),
                ("Correo", usuario.correo),
                ("Teléfono", usuario.telefono),
            ] + filas_envio,
        )
