"""
URLs de Cloudinary a prueba de fallos.

Si una imagen o modelo 3D no se puede convertir en URL (configuración
incompleta, dato dañado, etc.), se devuelve None para ESA imagen y se deja
el error en los logs, en vez de tumbar toda la respuesta con un error 500.
"""
import logging

from cloudinary.utils import cloudinary_url
from rest_framework import serializers

logger = logging.getLogger(__name__)


def url_segura(archivo, request=None, resource_type="image"):
    if not archivo:
        return None
    try:
        try:
            url = archivo.url
        except AttributeError:
            raw = str(archivo)
            if raw.startswith("http"):
                url = raw
            else:
                url, _ = cloudinary_url(raw, resource_type=resource_type, secure=True)
        if url and request is not None and not url.startswith("http"):
            url = request.build_absolute_uri(url)
        return url or None
    except Exception:
        logger.exception("No se pudo generar la URL de Cloudinary para %r", archivo)
        return None


class ArchivoSeguroField(serializers.FileField):
    """FileField de solo lectura que nunca rompe la respuesta (modelos 3D)."""

    def to_representation(self, value):
        return url_segura(value, self.context.get("request"), resource_type="raw")
