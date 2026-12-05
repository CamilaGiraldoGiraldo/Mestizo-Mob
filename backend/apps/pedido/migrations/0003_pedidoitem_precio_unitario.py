from django.db import migrations, models
from django.db.models import OuterRef, Subquery


def copiar_precio_actual(apps, schema_editor):
    """Los pedidos antiguos toman el precio actual del producto (mejor dato disponible)."""
    PedidoItem = apps.get_model('pedido', 'PedidoItem')
    Producto = apps.get_model('productos', 'Producto')
    PedidoItem.objects.filter(precio_unitario__isnull=True).update(
        precio_unitario=Subquery(
            Producto.objects.filter(pk=OuterRef('producto_id')).values('precio')[:1]
        )
    )


class Migration(migrations.Migration):

    dependencies = [
        ('pedido', '0002_pedido_estado'),
        ('productos', '0006_producto_alto_producto_ancho_producto_material_and_more'),
    ]

    operations = [
        migrations.AddField(
            model_name='pedidoitem',
            name='precio_unitario',
            field=models.DecimalField(blank=True, decimal_places=0, max_digits=10, null=True),
        ),
        migrations.RunPython(copiar_precio_actual, migrations.RunPython.noop),
    ]
