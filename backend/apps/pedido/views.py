import hashlib

from django.conf import settings
from rest_framework import generics, status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from core.emails import enviar_correo

from .models import Pedido
from .serializers import PedidoSerializer

MENSAJES_ESTADO = {
    "confirmado":     "Tu pedido fue confirmado. Ya estamos organizando todo para prepararlo.",
    "en_preparacion": "Nuestros artesanos están preparando tu pedido con todo el cuidado.",
    "enviado":        "¡Tu pedido va en camino! Pronto lo tendrás en tu espacio.",
    "entregado":      "Tu pedido fue entregado. Esperamos que lo disfrutes muchísimo.",
    "cancelado":      "Tu pedido fue cancelado. Si tienes dudas, escríbenos y con gusto te ayudamos.",
}


def _queryset_base():
    return (
        Pedido.objects
        .select_related("usuario", "envio")
        .prefetch_related("items__producto")
        .order_by("-fecha")
    )


class PedidoCreateView(generics.CreateAPIView):
    serializer_class   = PedidoSerializer
    permission_classes = [IsAuthenticated]

    def perform_create(self, serializer):
        serializer.save(usuario=self.request.user)


class PedidoListView(generics.ListAPIView):
    serializer_class   = PedidoSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        if user.is_staff or user.is_superuser:
            return _queryset_base()
        return _queryset_base().filter(usuario=user)


class PedidoDetailView(generics.RetrieveDestroyAPIView):
    serializer_class   = PedidoSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        if user.is_staff or user.is_superuser:
            return _queryset_base()
        return _queryset_base().filter(usuario=user)

    def destroy(self, request, *args, **kwargs):
        if not (request.user.is_staff or request.user.is_superuser):
            return Response({"error": "No tienes permiso."}, status=status.HTTP_403_FORBIDDEN)
        return super().destroy(request, *args, **kwargs)


@api_view(["PATCH"])
@permission_classes([IsAuthenticated])
def actualizar_estado_pedido(request, pk):
    if not (request.user.is_staff or request.user.is_superuser):
        return Response(
            {"error": "No tienes permiso para realizar esta acción."},
            status=status.HTTP_403_FORBIDDEN,
        )

    pedido = _queryset_base().filter(pk=pk).first()
    if not pedido:
        return Response({"error": "Pedido no encontrado."}, status=status.HTTP_404_NOT_FOUND)

    nuevo_estado = request.data.get("estado")
    estados = dict(Pedido.ESTADO_CHOICES)
    if nuevo_estado not in estados:
        return Response(
            {"error": f'Estado inválido. Opciones: {", ".join(estados)}'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    cambio = pedido.estado != nuevo_estado
    pedido.estado = nuevo_estado
    pedido.save(update_fields=["estado"])

    # Avisar al cliente del nuevo estado
    if cambio and nuevo_estado in MENSAJES_ESTADO:
        enviar_correo(
            f"Tu pedido #{pedido.id}: {estados[nuevo_estado]} — Mestizo Mobiliario",
            [pedido.usuario.correo],
            en_segundo_plano=True,
            titulo=f"Pedido #{pedido.id}: {estados[nuevo_estado].lower()}",
            saludo=f"Hola {pedido.usuario.nombre},",
            parrafos=[MENSAJES_ESTADO[nuevo_estado]],
            subtitulo_filas="Resumen",
            filas=[("Pedido", f"#{pedido.id}"), ("Estado", estados[nuevo_estado])],
        )

    return Response(PedidoSerializer(pedido).data, status=status.HTTP_200_OK)


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def wompi_firma(request):
    """
    Firma de integridad para el widget de Wompi.
    El monto y la referencia salen del pedido guardado en la base de datos,
    nunca del navegador: así nadie puede pagar menos de lo que cuesta.
    """
    if not settings.WOMPI_INTEGRITY_SECRET:
        return Response(
            {"error": "El pago en línea no está configurado."},
            status=status.HTTP_503_SERVICE_UNAVAILABLE,
        )

    pedido_id = request.GET.get("pedido")
    if not pedido_id or not str(pedido_id).isdigit():
        return Response({"error": "El parámetro 'pedido' es requerido."}, status=status.HTTP_400_BAD_REQUEST)

    pedido = Pedido.objects.filter(pk=pedido_id).first()
    user = request.user
    if not pedido or (pedido.usuario_id != user.pk and not user.is_staff):
        return Response({"error": "Pedido no encontrado."}, status=status.HTTP_404_NOT_FOUND)
    if pedido.estado != "pendiente":
        return Response({"error": "Este pedido ya no está pendiente de pago."}, status=status.HTTP_400_BAD_REQUEST)

    currency  = "COP"
    reference = f"pedido_{pedido.id}"
    amount    = str(int((pedido.total * 100).to_integral_value()))  # Wompi exige centavos enteros

    cadena    = f"{reference}{amount}{currency}{settings.WOMPI_INTEGRITY_SECRET}"
    signature = hashlib.sha256(cadena.encode()).hexdigest()

    return Response({
        "signature": signature,
        "reference": reference,
        "amount":    amount,
        "currency":  currency,
    })
