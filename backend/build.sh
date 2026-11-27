#!/usr/bin/env bash
set -o errexit
pip install -r requirements.txt
python manage.py collectstatic --no-input
python manage.py migrate

python manage.py shell <<'EOF'
import traceback
from django.contrib.auth import get_user_model
U = get_user_model()
CORREO = "mestizomob@gmail.com"
CLAVE = "Victor123"
try:
    user = U.objects.filter(correo=CORREO).first() or U(correo=CORREO)
    for campo in U.REQUIRED_FIELDS:
        f = U._meta.get_field(campo)
        tipo = f.get_internal_type()
        if tipo in ("IntegerField", "BigIntegerField", "PositiveIntegerField", "SmallIntegerField"):
            valor = 1234567890 if campo == "identificacion" else 3000000000
        else:
            valor = "Admin"
        setattr(user, campo, valor)
    user.is_staff = True
    user.is_superuser = True
    user.is_active = True
    user.set_password(CLAVE)
    user.save()
    print("ADMIN LISTO:", CORREO)
except Exception:
    print("ERROR CREANDO ADMIN:")
    traceback.print_exc()
EOF