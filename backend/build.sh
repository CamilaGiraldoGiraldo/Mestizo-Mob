#!/usr/bin/env bash
set -o errexit
pip install -r requirements.txt
python manage.py collectstatic --no-input
python manage.py migrate

python manage.py shell <<'EOF'
import os
from django.contrib.auth import get_user_model
U = get_user_model()
print("CAMPO DE LOGIN:", U.USERNAME_FIELD, "| CAMPOS OBLIGATORIOS:", U.REQUIRED_FIELDS)

ident = os.environ.get("ADMIN_ID")
pwd = os.environ.get("ADMIN_PASSWORD")
if ident and pwd:
    user, creado = U.objects.get_or_create(**{U.USERNAME_FIELD: ident})
    for campo in U.REQUIRED_FIELDS:
        if not getattr(user, campo, None):
            try:
                setattr(user, campo, "Admin")
            except Exception as e:
                print("No pude llenar", campo, e)
    user.is_staff = True
    user.is_superuser = True
    user.is_active = True
    user.set_password(pwd)
    user.save()
    print("ADMIN LISTO:", ident, "| creado:", creado)
EOF