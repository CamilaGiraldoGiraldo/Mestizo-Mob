"""
Backend de correo por API HTTP de Brevo (https://www.brevo.com).

Render (plan gratuito) bloquea el SMTP saliente, así que send_mail con Gmail
se queda colgado o falla. Brevo envía por HTTPS (puerto 443), que sí está
permitido, y tiene un plan gratis de 300 correos/día.

Se activa solo con la variable BREVO_API_KEY (ver settings.EMAIL).
Funciona con send_mail, EmailMessage y EmailMultiAlternatives.
"""
import base64
import logging
from email.utils import parseaddr

import requests
from django.conf import settings
from django.core.mail.backends.base import BaseEmailBackend

logger = logging.getLogger(__name__)

BREVO_URL = "https://api.brevo.com/v3/smtp/email"


def _direccion(valor):
    nombre, correo = parseaddr(valor)
    data = {"email": correo}
    if nombre:
        data["name"] = nombre
    return data


class BrevoEmailBackend(BaseEmailBackend):

    def __init__(self, fail_silently=False, api_key=None, timeout=None, **kwargs):
        super().__init__(fail_silently=fail_silently, **kwargs)
        self.api_key = api_key or getattr(settings, "BREVO_API_KEY", "")
        self.timeout = timeout or getattr(settings, "EMAIL_TIMEOUT", 15)

    def send_messages(self, email_messages):
        if not email_messages:
            return 0
        enviados = 0
        with requests.Session() as session:
            for mensaje in email_messages:
                try:
                    if self._enviar(session, mensaje):
                        enviados += 1
                except Exception:
                    logger.exception("Error enviando correo por Brevo")
                    if not self.fail_silently:
                        raise
        return enviados

    def _enviar(self, session, mensaje):
        destinatarios = [_direccion(d) for d in mensaje.to]
        if not destinatarios:
            return False

        payload = {
            "sender": _direccion(mensaje.from_email or settings.DEFAULT_FROM_EMAIL),
            "to": destinatarios,
            "subject": mensaje.subject,
        }
        if mensaje.cc:
            payload["cc"] = [_direccion(d) for d in mensaje.cc]
        if mensaje.bcc:
            payload["bcc"] = [_direccion(d) for d in mensaje.bcc]
        if mensaje.reply_to:
            payload["replyTo"] = _direccion(mensaje.reply_to[0])

        html = None
        for contenido, tipo in getattr(mensaje, "alternatives", []) or []:
            if tipo == "text/html":
                html = contenido
        if getattr(mensaje, "content_subtype", "plain") == "html":
            html = mensaje.body
        else:
            payload["textContent"] = mensaje.body or " "
        if html:
            payload["htmlContent"] = html

        adjuntos = []
        for adjunto in mensaje.attachments:
            if isinstance(adjunto, tuple):
                nombre, contenido, _mime = adjunto
                if isinstance(contenido, str):
                    contenido = contenido.encode()
                adjuntos.append({
                    "name": nombre,
                    "content": base64.b64encode(contenido).decode(),
                })
        if adjuntos:
            payload["attachment"] = adjuntos

        respuesta = session.post(
            BREVO_URL,
            json=payload,
            headers={
                "api-key": self.api_key,
                "accept": "application/json",
                "content-type": "application/json",
            },
            timeout=self.timeout,
        )
        if respuesta.status_code >= 400:
            raise RuntimeError(
                f"Brevo respondió {respuesta.status_code}: {respuesta.text[:300]}"
            )
        return True
