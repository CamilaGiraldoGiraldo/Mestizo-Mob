from rest_framework.pagination import PageNumberPagination


class PaginacionOpcional(PageNumberPagination):
    """
    Devuelve la lista completa salvo que se pida ?page_size=N.
    Así el frontend recibe siempre un array y no se pierden registros
    (antes solo llegaban los 10 primeros productos).
    """
    page_size = None
    page_size_query_param = "page_size"
    max_page_size = 200
