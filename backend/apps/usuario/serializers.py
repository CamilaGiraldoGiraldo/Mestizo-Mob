from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import serializers

from .models import Usuario


class UsuarioSerializer(serializers.ModelSerializer):
    # El panel admin envía "contrasena": obligatoria al crear, opcional al editar
    contrasena = serializers.CharField(
        write_only=True, required=False, allow_blank=True,
        style={"input_type": "password"},
    )

    def validate_contrasena(self, value):
        if value:
            try:
                validate_password(value, self.instance)
            except DjangoValidationError as e:
                raise serializers.ValidationError(list(e.messages))
        return value

    class Meta:
        model = Usuario
        fields = [
            'identificacion',
            'nombre',
            'primerApellido',
            'segundoApellido',
            'correo',
            'telefono',
            'is_staff',
            'is_superuser',
            'is_active',
            'contrasena',
        ]
        read_only_fields = ['is_staff', 'is_superuser']
        extra_kwargs = {'segundoApellido': {'required': False, 'allow_blank': True}}

    def validate_correo(self, value):
        value = value.strip().lower()
        qs = Usuario.objects.filter(correo__iexact=value)
        if self.instance:
            qs = qs.exclude(pk=self.instance.pk)
        if qs.exists():
            raise serializers.ValidationError('Ya existe una cuenta con este correo.')
        return value

    def create(self, validated_data):
        contrasena = validated_data.pop('contrasena', '')
        if not contrasena:
            raise serializers.ValidationError({'contrasena': 'La contraseña es requerida.'})
        return Usuario.objects.create_user(
            password=contrasena,
            segundoApellido=validated_data.pop('segundoApellido', ''),
            **validated_data,
        )

    def update(self, instance, validated_data):
        contrasena = validated_data.pop('contrasena', '')
        instance = super().update(instance, validated_data)
        if contrasena:
            instance.set_password(contrasena)
            instance.save()
        return instance
