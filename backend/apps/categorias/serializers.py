from rest_framework import serializers

from core.cloudinary_utils import subir, url_segura

from .models import Categoria


class CategoriaSerializer(serializers.ModelSerializer):
    imagen = serializers.SerializerMethodField()
    imagen_file = serializers.ImageField(write_only=True, required=False)
    quitar_imagen = serializers.BooleanField(write_only=True, required=False, default=False)

    class Meta:
        model = Categoria
        fields = ["id", "nombre", "descripcion", "imagen", "imagen_file", "quitar_imagen",
                  "mostrar_en_inicio", "orden"]

    def get_imagen(self, obj):
        return url_segura(obj.imagen)

    def _aplicar_imagen(self, instance, archivo, quitar):
        if archivo:
            instance.imagen = subir(archivo, resource_type="image", folder="categorias/")
        elif quitar:
            instance.imagen = None

    def create(self, validated_data):
        archivo = validated_data.pop("imagen_file", None)
        quitar = validated_data.pop("quitar_imagen", False)
        instance = Categoria(**validated_data)
        self._aplicar_imagen(instance, archivo, quitar)
        instance.save()
        return instance

    def update(self, instance, validated_data):
        archivo = validated_data.pop("imagen_file", None)
        quitar = validated_data.pop("quitar_imagen", False)
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        self._aplicar_imagen(instance, archivo, quitar)
        instance.save()
        return instance
