from rest_framework.pagination import PageNumberPagination


class HalamanStandar(PageNumberPagination):
    page_size = 20
    page_size_query_param = "ukuran"
    max_page_size = 100
