from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.decorators import api_view
from rest_framework.response import Response

from .models import Service
from .serializers import ServiceSerializer


@api_view(["GET", "POST"])
def service_list(request):
    if request.method == "GET":
        services = Service.objects.prefetch_related("service_materials__inventory_item")
        return Response(ServiceSerializer(services, many=True).data)

    serializer = ServiceSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    serializer.save()
    return Response(serializer.data, status=status.HTTP_201_CREATED)


@api_view(["GET", "PUT"])
def service_detail(request, pk):
    service = get_object_or_404(Service, pk=pk)

    if request.method == "GET":
        return Response(ServiceSerializer(service).data)

    serializer = ServiceSerializer(service, data=request.data, partial=True)
    serializer.is_valid(raise_exception=True)
    serializer.save()
    return Response(serializer.data)
