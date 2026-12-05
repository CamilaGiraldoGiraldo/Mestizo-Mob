from rest_framework import viewsets
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser

from core.permissions import EsAdminOSoloLectura

from .models import ImagenProducto
from .serializer import ImagenProductoSerializer


class ImagenProductoViewSet(viewsets.ModelViewSet):
    queryset = ImagenProducto.objects.all().order_by("orden", "id")
    serializer_class = ImagenProductoSerializer
    permission_classes = [EsAdminOSoloLectura]
    parser_classes = [MultiPartParser, FormParser, JSONParser]