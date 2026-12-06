"""
Configuración de Django para Mestizo Mobiliario.

Todo lo sensible o que cambia entre entornos se lee de variables de entorno.
- En LOCAL: crea `backend/.env` (copia `backend/.env.example`).
- En RENDER: define las variables en Dashboard → tu servicio → Environment.
"""
from pathlib import Path
import os

import cloudinary
import dj_database_url
import pymysql
from django.core.exceptions import ImproperlyConfigured

BASE_DIR = Path(__file__).resolve().parent.parent


# ==========================
# .env (solo local, sin dependencias extra)
# ==========================
def _cargar_env(ruta):
    if not ruta.exists():
        return
    for linea in ruta.read_text(encoding="utf-8").splitlines():
        linea = linea.strip()
        if not linea or linea.startswith("#") or "=" not in linea:
            continue
        clave, valor = linea.split("=", 1)
        clave, valor = clave.strip(), valor.strip().strip('"').strip("'")
        # Las variables reales del sistema (Render) tienen prioridad
        os.environ.setdefault(clave, valor)


_cargar_env(BASE_DIR / ".env")


def env(nombre, default=None):
    valor = os.environ.get(nombre)
    return default if valor in (None, "") else valor


def env_bool(nombre, default=False):
    valor = os.environ.get(nombre)
    if valor in (None, ""):
        return default
    return valor.strip().lower() in ("1", "true", "yes", "si", "sí", "on")


def env_list(nombre, default=""):
    return [v.strip() for v in env(nombre, default).split(",") if v.strip()]


# Render define la variable RENDER=true en todos sus servicios
EN_RENDER = env_bool("RENDER", False)

# PyMySQL como reemplazo de mysqlclient (para MySQL local)
pymysql.version_info = (2, 2, 1, "final", 0)
pymysql.install_as_MySQLdb()


# ==========================
# SEGURIDAD
# ==========================
DEBUG = env_bool("DEBUG", default=not EN_RENDER)

SECRET_KEY = env("SECRET_KEY")
if not SECRET_KEY:
    if not DEBUG:
        # En producción nunca se arranca con una clave conocida.
        # Se imprime además porque Django oculta este error tras "Unknown command".
        import sys
        print(
            "\n*** ERROR DE CONFIGURACIÓN: falta la variable de entorno SECRET_KEY. ***\n"
            "*** En Render: tu servicio → Environment → agrega SECRET_KEY. ***\n",
            file=sys.stderr,
        )
        raise ImproperlyConfigured("Falta la variable de entorno SECRET_KEY.")
    SECRET_KEY = "django-insecure-solo-para-desarrollo-local"

ALLOWED_HOSTS = ["127.0.0.1", "localhost", ".onrender.com"] + env_list("ALLOWED_HOSTS")
RENDER_HOST = env("RENDER_EXTERNAL_HOSTNAME")
if RENDER_HOST:
    ALLOWED_HOSTS.append(RENDER_HOST)
if DEBUG:
    # En desarrollo permite probar desde el celular en la misma red
    ALLOWED_HOSTS.append("*")

# Render atiende por HTTPS detrás de un proxy
SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")

AUTH_USER_MODEL = "usuario.Usuario"


# ==========================
# APPS
# ==========================
BASE_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
]

LOCAL_APPS = [
    "apps.productos",
    "apps.imagenProducto",
    "apps.pedido",
    "apps.envio",
    "apps.usuario",
    "apps.categorias",
    "apps.colores",
    "apps.citas",
]

THIRD_APPS = [
    "rest_framework",
    "rest_framework.authtoken",
    "django_filters",
    "corsheaders",
    "cloudinary",
    "cloudinary_storage",
    "nested_admin",
    "drf_spectacular",
]

INSTALLED_APPS = BASE_APPS + LOCAL_APPS + THIRD_APPS


# ==========================
# MIDDLEWARE
# ==========================
MIDDLEWARE = [
    "corsheaders.middleware.CorsMiddleware",
    "django.middleware.security.SecurityMiddleware",
    "whitenoise.middleware.WhiteNoiseMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]


# ==========================
# CORS / CSRF
# ==========================
FRONTEND_URL = env("FRONTEND_URL", "http://localhost:3000").rstrip("/")

# Solo el frontend puede llamar a la API desde el navegador.
# En desarrollo se permite todo (para probar desde el celular en la misma red).
CORS_ALLOW_ALL_ORIGINS = DEBUG
CORS_ALLOWED_ORIGINS = list(dict.fromkeys(
    ["http://localhost:3000", "http://127.0.0.1:3000", FRONTEND_URL]
    + env_list("CORS_ALLOWED_ORIGINS")
))
CSRF_TRUSTED_ORIGINS = ["http://localhost:3000", "http://127.0.0.1:3000"]
if RENDER_HOST:
    CSRF_TRUSTED_ORIGINS.append(f"https://{RENDER_HOST}")
if FRONTEND_URL not in CSRF_TRUSTED_ORIGINS:
    CSRF_TRUSTED_ORIGINS.append(FRONTEND_URL)


# ==========================
# TEMPLATES
# ==========================
ROOT_URLCONF = "core.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

WSGI_APPLICATION = "core.wsgi.application"


# ==========================
# BASE DE DATOS
# ==========================
# - Render: DATABASE_URL de tu PostgreSQL (Render la puede inyectar sola).
# - Local:  DATABASE_URL=mysql://root:1234@localhost:3306/mestizo en backend/.env
# - Sin DATABASE_URL: SQLite (db.sqlite3) para arrancar sin configurar nada.
DATABASE_URL = env("DATABASE_URL")
if DATABASE_URL:
    DATABASES = {
        "default": dj_database_url.parse(
            DATABASE_URL,
            conn_max_age=600,
            conn_health_checks=True,
            # La URL externa de Render (…render.com) exige SSL; la interna no.
            ssl_require=env_bool("DATABASE_SSL", ".render.com" in DATABASE_URL),
        )
    }
else:
    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.sqlite3",
            "NAME": BASE_DIR / "db.sqlite3",
        }
    }


# ==========================
# CLOUDINARY
# ==========================
CLOUDINARY_STORAGE = {
    # El nombre de la cuenta es público (aparece en cada URL de imagen), por eso
    # puede tener valor por defecto: así las imágenes se ven aunque falte la variable.
    "CLOUD_NAME": env("CLOUDINARY_CLOUD_NAME", "wcoo7bjm"),
    "API_KEY": env("CLOUDINARY_API_KEY", ""),
    "API_SECRET": env("CLOUDINARY_API_SECRET", ""),
    "SECURE": True,
}

if not DEBUG and not (CLOUDINARY_STORAGE["API_KEY"] and CLOUDINARY_STORAGE["API_SECRET"]):
    # Las imágenes existentes se siguen viendo, pero no se podrán subir nuevas
    import sys
    print(
        "\n*** AVISO: faltan CLOUDINARY_API_KEY / CLOUDINARY_API_SECRET. ***\n"
        "*** Las imágenes se ven, pero subir fotos o modelos 3D desde el panel va a fallar. ***\n",
        file=sys.stderr,
    )

cloudinary.config(
    cloud_name=CLOUDINARY_STORAGE["CLOUD_NAME"],
    api_key=CLOUDINARY_STORAGE["API_KEY"],
    api_secret=CLOUDINARY_STORAGE["API_SECRET"],
    secure=True,
)


# ==========================
# ESTÁTICOS Y MEDIA
# ==========================
STATIC_URL = "static/"
STATIC_ROOT = BASE_DIR / "staticfiles"
MEDIA_URL = "/media/"

STORAGES = {
    "default": {"BACKEND": "cloudinary_storage.storage.MediaCloudinaryStorage"},
    "staticfiles": {
        "BACKEND": (
            "whitenoise.storage.CompressedManifestStaticFilesStorage"
            if not DEBUG
            else "django.contrib.staticfiles.storage.StaticFilesStorage"
        )
    },
}


# ==========================
# VARIOS
# ==========================
AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator"},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]

# Sin valor por defecto: si falta, el pago en línea se desactiva (no se firma con un secreto conocido)
WOMPI_INTEGRITY_SECRET = env("WOMPI_INTEGRITY_SECRET", "")

LANGUAGE_CODE = "es"
TIME_ZONE = "America/Bogota"
USE_I18N = True
USE_TZ = True

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"


# ==========================
# EMAIL
# ==========================
# Render (plan gratuito) BLOQUEA el SMTP saliente (puertos 25, 465 y 587),
# por eso Gmail SMTP funciona en local pero no en Render.
# Prioridad de envío:
#   1. BREVO_API_KEY      → API HTTP de Brevo (funciona en Render).
#   2. EMAIL_HOST_PASSWORD → SMTP de Gmail (funciona en local).
#   3. Ninguno            → los correos se imprimen en la consola.
EMAIL_HOST = env("EMAIL_HOST", "smtp.gmail.com")
EMAIL_PORT = int(env("EMAIL_PORT", "465"))
EMAIL_USE_SSL = env_bool("EMAIL_USE_SSL", EMAIL_PORT == 465)
EMAIL_USE_TLS = env_bool("EMAIL_USE_TLS", EMAIL_PORT == 587)
EMAIL_HOST_USER = env("EMAIL_HOST_USER", "")
EMAIL_HOST_PASSWORD = env("EMAIL_HOST_PASSWORD", "")
EMAIL_TIMEOUT = int(env("EMAIL_TIMEOUT", "15"))

BREVO_API_KEY = env("BREVO_API_KEY", "").strip()
# Brevo también entrega claves "MCP": un base64 de {"api_key": "xkeysib-..."}.
# Si pegan esa, se extrae la clave real para que funcione igual.
if BREVO_API_KEY and not BREVO_API_KEY.startswith("xkeysib-"):
    try:
        import base64, json as _json
        _dec = _json.loads(base64.b64decode(BREVO_API_KEY + "=" * (-len(BREVO_API_KEY) % 4)))
        if isinstance(_dec, dict) and str(_dec.get("api_key", "")).startswith("xkeysib-"):
            BREVO_API_KEY = _dec["api_key"]
    except Exception:
        pass

if env("EMAIL_BACKEND"):
    EMAIL_BACKEND = env("EMAIL_BACKEND")
elif BREVO_API_KEY:
    EMAIL_BACKEND = "core.email_backend.BrevoEmailBackend"
elif EMAIL_HOST_PASSWORD:
    EMAIL_BACKEND = "django.core.mail.backends.smtp.EmailBackend"
else:
    EMAIL_BACKEND = "django.core.mail.backends.console.EmailBackend"

_remitente = env("EMAIL_FROM_ADDRESS", EMAIL_HOST_USER or "no-reply@mestizo.local")
DEFAULT_FROM_EMAIL = env("DEFAULT_FROM_EMAIL", f"Mestizo Mobiliario <{_remitente}>")
SERVER_EMAIL = DEFAULT_FROM_EMAIL

# Correo que recibe los avisos de nuevas citas y pedidos
# (si no se define, los avisos llegan al remitente de la tienda)
ADMIN_NOTIFY_EMAIL = env("ADMIN_NOTIFY_EMAIL", env("EMAIL_FROM_ADDRESS", EMAIL_HOST_USER))


# ==========================
# DRF
# ==========================
REST_FRAMEWORK = {
    "DEFAULT_SCHEMA_CLASS": "drf_spectacular.openapi.AutoSchema",
    "DEFAULT_FILTER_BACKENDS": ["django_filters.rest_framework.DjangoFilterBackend"],
    # Sin paginar por defecto (el catálogo y el panel necesitan la lista completa).
    # Para paginar: ?page=1&page_size=20
    "DEFAULT_PAGINATION_CLASS": "core.pagination.PaginacionOpcional",
    "DEFAULT_PERMISSION_CLASSES": ["rest_framework.permissions.AllowAny"],
    "DEFAULT_AUTHENTICATION_CLASSES": ["rest_framework.authentication.TokenAuthentication"],
    # Límite de peticiones por IP en los endpoints sensibles (ver throttle_scope en las vistas)
    "DEFAULT_THROTTLE_RATES": {
        "login":    "10/min",
        "registro": "5/hour",
        "codigo":   "5/hour",
        "resetear": "10/hour",
        "citas":    "10/hour",
    },
}


# ==========================
# PRODUCCIÓN
# ==========================
if not DEBUG:
    SECURE_CONTENT_TYPE_NOSNIFF = True
    SESSION_COOKIE_SECURE = True
    CSRF_COOKIE_SECURE = True


# ==========================
# LOGS (visibles en Render → Logs)
# ==========================
LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "formatters": {"simple": {"format": "[{levelname}] {name}: {message}", "style": "{"}},
    "handlers": {"console": {"class": "logging.StreamHandler", "formatter": "simple"}},
    "root": {"handlers": ["console"], "level": "INFO"},
    "loggers": {
        "django.request": {"handlers": ["console"], "level": "ERROR", "propagate": False},
    },
}
