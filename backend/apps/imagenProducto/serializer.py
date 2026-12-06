from rest_framework import serializers
from core.cloudinary_utils import subir, url_segura
from .models import ImagenProducto


class ImagenProductoSerializer(serializers.ModelSerializer):

    imagen = serializers.SerializerMethodField()
    imagen_upload = serializers.ImageField(
        write_only=True, required=False
    )

    class Meta:
        model = ImagenProducto
        fields = ["id", "color", "imagen", "imagen_upload", "orden"]

    def get_imagen(self, obj):
        return url_segura(obj.imagen)

    def create(self, validated_data):
        imagen_file = validated_data.pop("imagen_upload", None)
        if not imagen_file:
            raise serializers.ValidationError({"imagen": "Selecciona una imagen para subir."})
        instance = ImagenProducto(**validated_data)
        if imagen_file:
            instance.imagen = subir(imagen_file, resource_type="image", folder="productos/")
        instance.save()
        return instance

    def update(self, instance, validated_data):
        imagen_file = validated_data.pop("imagen_upload", None)
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        if imagen_file:
            instance.imagen = subir(imagen_file, resource_type="image", folder="productos/")
        instance.save()
        return instance