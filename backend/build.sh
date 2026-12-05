#!/usr/bin/env bash
# Build de Render:  Build Command → ./build.sh
#                   Start Command → gunicorn core.wsgi:application
set -o errexit

pip install --upgrade pip
pip install -r requirements.txt
python manage.py collectstatic --no-input
python manage.py migrate --no-input

# Crea/actualiza el administrador solo si defines ADMIN_EMAIL y ADMIN_PASSWORD
# en las variables de entorno de Render (ya no se guarda la clave en el repo).
if [[ -n "$ADMIN_EMAIL" && -n "$ADMIN_PASSWORD" ]]; then
python manage.py shell <<'EOF'
import os, traceback
from django.contrib.auth import get_user_model
U = get_user_model()
correo = os.environ["ADMIN_EMAIL"].strip().lower()
try:
    user = U.objects.filter(correo__iexact=correo).first()
    if user is None:
        user = U(
            correo=correo,
            identificacion=os.environ.get("ADMIN_ID", "1234567890"),
            nombre="Admin",
            primerApellido="Mestizo",
            segundoApellido="Mobiliario",
            telefono="3000000000",
        )
    user.is_staff = True
    user.is_superuser = True
    user.is_active = True
    user.debe_cambiar_contrasena = False
    user.set_password(os.environ["ADMIN_PASSWORD"])
    user.save()
    print("ADMIN LISTO:", correo)
except Exception:
    print("ERROR CREANDO ADMIN:")
    traceback.print_exc()
EOF
fi
