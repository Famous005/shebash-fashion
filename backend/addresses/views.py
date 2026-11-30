
from django.db import IntegrityError, transaction
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import CustomerAddress
from .serializers import AddressSerializer


class AddressListCreateView(APIView):
    """
    GET  /api/addresses/ — my saved delivery addresses
    POST /api/addresses/ — save a new address (the server works out the zone)
    """
    permission_classes = [IsAuthenticated]

    def get(self, request):
        addresses = CustomerAddress.objects.filter(user=request.user)
        return Response({
            'count': addresses.count(),
            'results': AddressSerializer(addresses, many=True).data,
        })

    def post(self, request):
        serializer = AddressSerializer(
            data=request.data, context={'request': request}
        )
        if serializer.is_valid():
            address = serializer.save()
            return Response(
                AddressSerializer(address).data,
                status=status.HTTP_201_CREATED
            )
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class AddressDetailView(APIView):
    """GET, PATCH, DELETE /api/addresses/<id>/ — my own addresses only."""
    permission_classes = [IsAuthenticated]

    def get_object(self, pk, user):
        try:
            return CustomerAddress.objects.get(pk=pk, user=user)
        except CustomerAddress.DoesNotExist:
            return None

    def get(self, request, pk):
        address = self.get_object(pk, request.user)
        if not address:
            return Response(
                {'error': 'Address not found.'},
                status=status.HTTP_404_NOT_FOUND
            )
        return Response(AddressSerializer(address).data)

    def patch(self, request, pk):
        address = self.get_object(pk, request.user)
        if not address:
            return Response(
                {'error': 'Address not found.'},
                status=status.HTTP_404_NOT_FOUND
            )
        serializer = AddressSerializer(
            address, data=request.data, partial=True,
            context={'request': request}
        )
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    def delete(self, request, pk):
        address = self.get_object(pk, request.user)
        if not address:
            return Response(
                {'error': 'Address not found.'},
                status=status.HTTP_404_NOT_FOUND
            )
        try:
            with transaction.atomic():
                address.delete()
        except IntegrityError:
            return Response(
                {'error': 'This address is used by an order and cannot be deleted.'},
                status=status.HTTP_409_CONFLICT
            )
        return Response(status=status.HTTP_204_NO_CONTENT)