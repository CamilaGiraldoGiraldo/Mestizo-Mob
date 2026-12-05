from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('usuario', '0004_usuario_debe_cambiar_contrasena'),
    ]

    operations = [
        migrations.AddField(
            model_name='codigorecuperacion',
            name='intentos',
            field=models.PositiveSmallIntegerField(default=0),
        ),
    ]
