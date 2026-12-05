"""
Correos transaccionales de Mestizo Mobiliario.

Genera una versión HTML (con la identidad de la marca) y una de texto plano
para cada correo, y los envía con el backend configurado en settings
(Brevo en Render, Gmail SMTP en local o consola si no hay credenciales).
"""
import logging
import threading

from django.conf import settings
from django.core.mail import EmailMultiAlternatives
from django.utils.html import escape

logger = logging.getLogger(__name__)

# Paleta de la marca (igual que el sitio)
NEGRO = "#1a1a1a"
TERRA = "#8b3f1f"
DORADO = "#E3AD57"
CREMA = "#f5f0eb"
GRIS = "#6b6b6b"

SHOWROOM = "Transversal 2 # 308, tercer piso · Mall Punto de Encuentro · Llanogrande, Antioquia"
TELEFONO = "301 417 2170"
INSTAGRAM = "https://www.instagram.com/mestizo.mob"
WHATSAPP = "https://wa.me/573014172170"


def formato_cop(valor):
    try:
        return "$" + f"{float(valor):,.0f}".replace(",", ".") + " COP"
    except (TypeError, ValueError):
        return str(valor)


def _bloque_destacado(etiqueta, valor):
    return f"""
      <tr><td style="padding:8px 40px 24px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0"
               style="background:{CREMA};border:1px solid #eadfd3;border-radius:10px;">
          <tr><td align="center" style="padding:22px 16px;">
            <div style="font-size:10px;letter-spacing:3px;text-transform:uppercase;color:{GRIS};margin-bottom:10px;">{escape(etiqueta)}</div>
            <div style="font-family:'Courier New',monospace;font-size:28px;font-weight:700;letter-spacing:6px;color:{NEGRO};">{escape(valor)}</div>
          </td></tr>
        </table>
      </td></tr>"""


def _bloque_filas(filas):
    celdas = "".join(
        f"""<tr>
              <td style="padding:10px 0;border-bottom:1px solid #eee;font-size:11px;letter-spacing:2px;text-transform:uppercase;color:{GRIS};width:42%;vertical-align:top;">{escape(k)}</td>
              <td style="padding:10px 0;border-bottom:1px solid #eee;font-size:14px;color:{NEGRO};vertical-align:top;">{escape(v) if v not in (None, "") else "—"}</td>
            </tr>"""
        for k, v in filas
    )
    return f"""
      <tr><td style="padding:4px 40px 20px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0">{celdas}</table>
      </td></tr>"""


def _bloque_items(items, total):
    filas = "".join(
        f"""<tr>
              <td style="padding:12px 0;border-bottom:1px solid #eee;font-size:14px;color:{NEGRO};">{escape(nombre)}
                <span style="color:{GRIS};font-size:12px;">&nbsp;× {cantidad}</span></td>
              <td align="right" style="padding:12px 0;border-bottom:1px solid #eee;font-size:14px;color:{NEGRO};white-space:nowrap;">{escape(subtotal)}</td>
            </tr>"""
        for nombre, cantidad, subtotal in items
    )
    fila_total = ""
    if total is not None:
        fila_total = f"""<tr>
              <td style="padding:16px 0 0;font-size:11px;letter-spacing:3px;text-transform:uppercase;color:{GRIS};">Total</td>
              <td align="right" style="padding:16px 0 0;font-size:20px;font-weight:700;color:{TERRA};white-space:nowrap;">{escape(total)}</td>
            </tr>"""
    return f"""
      <tr><td style="padding:4px 40px 24px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0">{filas}{fila_total}</table>
      </td></tr>"""


def construir_html(titulo, saludo=None, parrafos=(), destacado=None, filas=(),
                   items=None, total=None, subtitulo_filas=None, boton=None):
    cuerpo = ""
    if saludo:
        cuerpo += f'<tr><td style="padding:0 40px 8px;font-size:16px;color:{NEGRO};">{escape(saludo)}</td></tr>'
    for p in parrafos:
        cuerpo += f'<tr><td style="padding:8px 40px;font-size:14px;line-height:1.75;color:#444;">{escape(p)}</td></tr>'
    if destacado:
        cuerpo += _bloque_destacado(*destacado)
    if items:
        cuerpo += f'<tr><td style="padding:16px 40px 0;font-size:10px;letter-spacing:3px;text-transform:uppercase;color:{TERRA};">Detalle</td></tr>'
        cuerpo += _bloque_items(items, total)
    if filas:
        if subtitulo_filas:
            cuerpo += f'<tr><td style="padding:16px 40px 0;font-size:10px;letter-spacing:3px;text-transform:uppercase;color:{TERRA};">{escape(subtitulo_filas)}</td></tr>'
        cuerpo += _bloque_filas(filas)
    if boton:
        texto, url = boton
        cuerpo += f"""
      <tr><td align="center" style="padding:8px 40px 28px;">
        <a href="{escape(url)}" style="display:inline-block;background:{NEGRO};color:#fff;text-decoration:none;font-size:11px;letter-spacing:3px;text-transform:uppercase;padding:14px 32px;border-radius:4px;">{escape(texto)}</a>
      </td></tr>"""

    return f"""<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{escape(titulo)}</title></head>
<body style="margin:0;padding:0;background:#f3f1ee;font-family:Montserrat,'Helvetica Neue',Arial,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f1ee;padding:32px 12px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0"
             style="max-width:580px;background:#ffffff;border-radius:14px;overflow:hidden;box-shadow:0 10px 30px rgba(0,0,0,0.06);">
        <tr><td align="center" style="background:{NEGRO};padding:30px 24px 26px;">
          <div style="font-size:22px;letter-spacing:9px;color:#ffffff;font-weight:600;">MESTIZO</div>
          <div style="font-size:9px;letter-spacing:5px;color:{DORADO};margin-top:6px;">MOBILIARIO · DISEÑO INSPIRADO EN EL TERRITORIO</div>
        </td></tr>
        <tr><td style="height:3px;background:linear-gradient(90deg,{TERRA},{DORADO});background-color:{DORADO};line-height:3px;font-size:0;">&nbsp;</td></tr>
        <tr><td style="padding:36px 40px 12px;font-size:24px;font-weight:600;color:{TERRA};letter-spacing:0.5px;">{escape(titulo)}</td></tr>
        {cuerpo}
        <tr><td style="padding:12px 40px 34px;font-size:14px;line-height:1.7;color:#444;">
          Con gusto,<br><strong style="color:{NEGRO};">El equipo de Mestizo Mobiliario</strong>
        </td></tr>
        <tr><td style="background:{CREMA};padding:24px 40px;font-size:11px;line-height:1.8;color:{GRIS};text-align:center;">
          {escape(SHOWROOM)}<br>
          Tel. {TELEFONO} ·
          <a href="{WHATSAPP}" style="color:{TERRA};text-decoration:none;">WhatsApp</a> ·
          <a href="{INSTAGRAM}" style="color:{TERRA};text-decoration:none;">Instagram</a>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>"""


def construir_texto(titulo, saludo=None, parrafos=(), destacado=None, filas=(),
                    items=None, total=None, subtitulo_filas=None, boton=None):
    partes = [titulo.upper(), ""]
    if saludo:
        partes += [saludo, ""]
    for p in parrafos:
        partes += [p, ""]
    if destacado:
        partes += [f"{destacado[0]}: {destacado[1]}", ""]
    if items:
        partes.append("Detalle:")
        partes += [f"  • {n} x{c} — {s}" for n, c, s in items]
        if total is not None:
            partes.append(f"  Total: {total}")
        partes.append("")
    if filas:
        if subtitulo_filas:
            partes.append(f"{subtitulo_filas}:")
        partes += [f"  {k}: {v if v not in (None, '') else '—'}" for k, v in filas]
        partes.append("")
    if boton:
        partes += [f"{boton[0]}: {boton[1]}", ""]
    partes += [
        "Con gusto,",
        "El equipo de Mestizo Mobiliario",
        "— Estudio de Mobiliario Artesanal —",
        "",
        SHOWROOM,
        f"Tel. {TELEFONO}",
    ]
    return "\n".join(partes)


def _enviar(asunto, destinatarios, html, texto, reply_to=None):
    mensaje = EmailMultiAlternatives(
        subject=asunto,
        body=texto,
        from_email=settings.DEFAULT_FROM_EMAIL,
        to=destinatarios,
        reply_to=reply_to,
    )
    mensaje.attach_alternative(html, "text/html")
    mensaje.send(fail_silently=False)


def enviar_correo(asunto, destinatarios, *, en_segundo_plano=False,
                  fail_silently=True, reply_to=None, **contenido):
    """
    Envía un correo con la plantilla de la marca.

    contenido: titulo, saludo, parrafos, destacado=(etiqueta, valor),
               filas=[(k, v)], items=[(nombre, cantidad, subtotal)], total,
               subtitulo_filas, boton=(texto, url)

    - fail_silently=False → lanza la excepción (útil cuando el correo es
      imprescindible, p. ej. la contraseña temporal del registro).
    - en_segundo_plano=True → no bloquea la respuesta HTTP (avisos).
    Devuelve True/False según se haya enviado (None si va en segundo plano).
    """
    destinatarios = [d for d in destinatarios if d]
    if not destinatarios:
        return False

    html = construir_html(**contenido)
    texto = construir_texto(**contenido)

    def tarea():
        try:
            _enviar(asunto, destinatarios, html, texto, reply_to)
            logger.info("Correo enviado: %r → %s", asunto, ", ".join(destinatarios))
            return True
        except Exception:
            logger.exception("No se pudo enviar el correo %r a %s", asunto, destinatarios)
            if not fail_silently and not en_segundo_plano:
                raise
            return False

    if en_segundo_plano:
        threading.Thread(target=tarea, daemon=True).start()
        return None
    return tarea()
