"""
Límites de peticiones por IP para los endpoints sensibles
(login, registro, recuperación de contraseña y citas).

Las tasas se configuran en settings.REST_FRAMEWORK["DEFAULT_THROTTLE_RATES"].
"""
from rest_framework.throttling import SimpleRateThrottle


class _PorIP(SimpleRateThrottle):
    def get_cache_key(self, request, view):
        return self.cache_format % {"scope": self.scope, "ident": self.get_ident(request)}


class LoginThrottle(_PorIP):
    scope = "login"


class RegistroThrottle(_PorIP):
    scope = "registro"


class CodigoThrottle(_PorIP):
    scope = "codigo"


class ResetearThrottle(_PorIP):
    scope = "resetear"


class CitasThrottle(_PorIP):
    scope = "citas"
