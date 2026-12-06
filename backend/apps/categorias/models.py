from cloudinary.models import CloudinaryField
from django.db import models


class Categoria(models.Model):
    nombre = models.CharField(max_length=100, unique=True)
    descripcion = models.TextField(blank=True)

    # ── Tarjeta de la página de inicio (editable desde el panel) ──
    imagen = CloudinaryField("imagen", folder="categorias/", blank=True, null=True)
    mostrar_en_inicio = models.BooleanField(
        default=False,
        help_text="Si al menos una categoría lo tiene activo, el inicio muestra estas en vez de las fijas.",
    )
    orden = models.PositiveIntegerField(default=0, help_text="Menor número = aparece primero")

    class Meta:
        ordering = ["orden", "nombre"]

    def __str__(self):
        return self.nombre
