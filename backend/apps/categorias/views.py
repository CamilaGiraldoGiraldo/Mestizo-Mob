from rest_framework import status, viewsets
from rest_framework.response import Response

from core.permissions import EsAdminOSoloLectura

from .models import Categoria
from .serializers import CategoriaSerializer


class CategoriaViewSet(viewsets.ModelViewSet):
    queryset = Categoria.objects.all().order_by('orden', 'nombre')
    serializer_class = CategoriaSerializer
    permission_classes = [EsAdminOSoloLectura]

    def destroy(self, request, *args, **kwargs):
        # Borrar una categoría borraría en cascada todos sus productos: se impide
        cantidad = self.get_object().productos.count()
        if cantidad:
            return Response(
                {"error": f"Esta categoría tiene {cantidad} producto(s). "
                          "Muévelos a otra categoría antes de eliminarla."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        return super().destroy(request, *args, **kwargs)