from rest_framework import serializers
from .models import Producto, ImagenDimension
from apps.imagenProducto.models import ImagenProducto
from apps.colores.models import ColorProducto
from apps.colores.serializers import ColorSerializer as BaseColorSerializer
from core.cloudinary_utils import ArchivoSeguroField, subir, url_segura


# ================= ImagenProducto =================
class ImagenProductoSerializer(serializers.ModelSerializer):
    imagen = serializers.SerializerMethodField()

    class Meta:
        model = ImagenProducto
        fields = ['imagen']

    def get_imagen(self, obj):
        return url_segura(obj.imagen, self.context.get('request'))


# ================= ColorSerializer =================
class ColorSerializer(BaseColorSerializer):
    imagen = serializers.SerializerMethodField()

    def get_imagen(self, obj):
        return url_segura(obj.imagen, self.context.get('request'))


# ================= ImagenDimension =================
class ImagenDimensionSerializer(serializers.ModelSerializer):
    imagen = serializers.SerializerMethodField()
    imagen_upload = serializers.ImageField(write_only=True, required=False)

    class Meta:
        model = ImagenDimension
        fields = ['id', 'producto', 'imagen', 'descripcion', 'orden', 'imagen_upload']

    def get_imagen(self, obj):
        return url_segura(obj.imagen, self.context.get('request'))

    def create(self, validated_data):
        archivo = validated_data.pop('imagen_upload', None)
        if not archivo:
            raise serializers.ValidationError({"imagen": "Selecciona la imagen del plano."})
        validated_data['imagen'] = subir(archivo, resource_type="image", folder="planos/")
        return super().create(validated_data)

    def update(self, instance, validated_data):
        archivo = validated_data.pop('imagen_upload', None)
        if archivo:
            validated_data['imagen'] = subir(archivo, resource_type="image", folder="planos/")
        return super().update(instance, validated_data)


# ================= ProductoSerializer =================
class ProductoSerializer(serializers.ModelSerializer):
    categoria_nombre = serializers.CharField(
        source='categoria.nombre',
        read_only=True
    )
    imagenes = ImagenProductoSerializer(many=True, read_only=True)
    colores = ColorSerializer(many=True, read_only=True)
    modelo_glb = ArchivoSeguroField(read_only=True)
    modelo_usdz = ArchivoSeguroField(read_only=True)
    imagenes_dimensiones = ImagenDimensionSerializer(many=True, read_only=True)

    class Meta:
        model = Producto
        fields = [
            'id',
            'codigo',
            'nombre',
            'descripcion',
            'precio',
            'stock',
            'categoria',
            'categoria_nombre',
            'imagenes',
            'colores',
            'modelo_glb',
            'modelo_usdz',
            'alto',
            'ancho',
            'profundidad',
            'peso',
            'material',
            'imagenes_dimensiones',
        ]
        extra_kwargs = {
            'categoria': {'error_messages': {
                'required': 'Elige una categoría.', 'null': 'Elige una categoría.',
                'does_not_exist': 'La categoría elegida ya no existe.',
            }},
            'nombre': {'error_messages': {'blank': 'El nombre es obligatorio.', 'required': 'El nombre es obligatorio.'}},
            'precio': {'error_messages': {'invalid': 'El precio debe ser un número.', 'required': 'El precio es obligatorio.'}},
        }

    def validate_precio(self, value):
        if value is None or value <= 0:
            raise serializers.ValidationError('El precio debe ser mayor que cero.')
        return value

    # Los modelos 3D llegan como archivos en el multipart del panel admin.
    # Se suben a Cloudinary como "raw" y se guarda el public_id.
    def _guardar_modelos(self, instance):
        request = self.context.get('request')
        if not request:
            return instance
        cambios = False
        for campo in ('modelo_glb', 'modelo_usdz'):
            archivo = request.FILES.get(campo)
            if archivo:
                setattr(instance, campo, subir(
                    archivo, campo=campo,
                    resource_type='raw',
                    folder='modelos_3d',
                    use_filename=True,
                    unique_filename=True,
                ))
                cambios = True
            elif request.data.get(f'{campo}_eliminar') in ('1', 'true', 'True'):
                setattr(instance, campo, None)
                cambios = True
        if cambios:
            instance.save()
        return instance

    def create(self, validated_data):
        return self._guardar_modelos(super().create(validated_data))

    def update(self, instance, validated_data):
        return self._guardar_modelos(super().update(instance, validated_data))