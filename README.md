# Mestizo Mobiliario

Tienda en línea: **backend** Django + DRF (`/backend`) y **frontend** React (`/frontend`).

---

## Correr en local

### Backend
```powershell
cd backend
python -m venv venv            # solo la primera vez
venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env         # solo la primera vez, y edita los valores
python manage.py migrate
python manage.py createsuperuser
python manage.py runserver
```
- Sin `DATABASE_URL` en `.env` se usa SQLite. Para tu MySQL: `DATABASE_URL=mysql://USUARIO:CLAVE@localhost:3306/mestizo`
- Sin credenciales de correo, los correos se **imprimen en la consola** (útil para probar).

### Frontend
```powershell
cd frontend
npm install
npm start
```
`npm start` usa `.env.development` → `http://127.0.0.1:8000` (tu backend local).

---

## Desplegar en Render

### Backend (Web Service, carpeta raíz `backend`)
| Campo | Valor |
|---|---|
| Build Command | `./build.sh` |
| Start Command | `gunicorn core.wsgi:application` |

**Variables de entorno** (Environment):

| Variable | Valor |
|---|---|
| `SECRET_KEY` | una clave larga y aleatoria (**obligatoria**: sin ella el servidor no arranca) |
| `DEBUG` | `False` |
| `DATABASE_URL` | la *Internal Database URL* de tu PostgreSQL en Render |
| `FRONTEND_URL` | la URL del frontend, ej. `https://mestizo.onrender.com` (**obligatoria**: es el único origen al que CORS deja llamar a la API) |
| `CLOUDINARY_CLOUD_NAME` / `CLOUDINARY_API_KEY` / `CLOUDINARY_API_SECRET` | tus credenciales de Cloudinary |
| `BREVO_API_KEY` | ver la sección **Correos** ⬇️ |
| `EMAIL_FROM_ADDRESS` | el remitente verificado en Brevo (ej. `mestizomob@gmail.com`) |
| `ADMIN_NOTIFY_EMAIL` | quién recibe los avisos de citas y pedidos |
| `WOMPI_INTEGRITY_SECRET` | secreto de integridad de Wompi (sin él, el pago en línea se desactiva) |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | *(opcional)* crea/actualiza el admin en cada deploy |

### Frontend (Static Site, carpeta raíz `frontend`)
| Campo | Valor |
|---|---|
| Build Command | `npm install && npm run build` |
| Publish Directory | `build` |

- `npm run build` usa `.env.production` (`https://mestizo-api.onrender.com`). Si tu backend tiene otra URL, cámbiala ahí o define `REACT_APP_API_URL` en Render.
- **Importante** → *Redirects/Rewrites*: `Source: /*` · `Destination: /index.html` · `Action: Rewrite`.
  Sin esto, recargar `/productos` o `/checkout` da error 404.

---

## Correos en Render (importante)

Render **bloquea el SMTP** (puertos 25, 465 y 587) en los servicios gratuitos, por eso Gmail funciona en local pero en Render los correos no salen y el registro fallaba.

La solución que ya está programada: enviar por la **API HTTP de Brevo** (gratis, 300 correos/día):

1. Crea una cuenta en <https://www.brevo.com>.
2. **Senders, Domains & Dedicated IPs → Senders → Add a sender**: agrega el correo remitente (ej. `mestizomob@gmail.com`) y confírmalo desde ese buzón.
3. **SMTP & API → API Keys → Generate a new API key**.
4. En Render pon `BREVO_API_KEY=<la key>` y `EMAIL_FROM_ADDRESS=<el remitente verificado>`.
5. Redeploy. En *Logs* verás `Correo enviado: ...` por cada envío.

El backend elige solo: `BREVO_API_KEY` → Brevo · `EMAIL_HOST_PASSWORD` → Gmail SMTP · nada → consola.

Correos que envía el sistema (todos con plantilla HTML de la marca):
- Registro → contraseña temporal
- Recuperar contraseña → código de 6 dígitos
- Nueva cita → confirmación al cliente (+ contraseña temporal si es nuevo) y aviso al admin
- Nuevo pedido → resumen al cliente y aviso al admin
- Cambio de estado del pedido (desde el panel) → aviso al cliente
