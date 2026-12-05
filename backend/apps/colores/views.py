from rest_framework import viewsets
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser

from core.permissions import EsAdminOSoloLectura

from .models import ColorProducto
from .serializers import ColorSerializer


class ColorProductoViewSet(viewsets.ModelViewSet):
    queryset = ColorProducto.objects.prefetch_related('imagenes').order_by('id')
    serializer_class = ColorSerializer
    permission_classes = [EsAdminOSoloLectura]
    parser_classes = [MultiPartParser, FormParser, JSONParser]