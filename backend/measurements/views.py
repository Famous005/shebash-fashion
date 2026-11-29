
from django.contrib.auth import get_user_model
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import CustomerMeasurement
from .serializers import (
    AppointmentBookingSerializer,
    MeasurementListSerializer,
    MeasurementSerializer,
    StaffMeasurementSerializer,
)

User = get_user_model()


class MyMeasurementsView(APIView):
    """
    GET  /api/measurements/        — list all my measurement profiles
    POST /api/measurements/        — submit my own measurements (Path A)
    """
    permission_classes = [IsAuthenticated]

    def get(self, request):
        profiles = CustomerMeasurement.objects.filter(user=request.user)
        serializer = MeasurementListSerializer(profiles, many=True)
        return Response({
            'count': profiles.count(),
            'results': serializer.data,
        })

    def post(self, request):
        serializer = MeasurementSerializer(
            data=request.data,
            context={'request': request}
        )
        if serializer.is_valid():
            measurement = serializer.save()
            return Response(
                MeasurementSerializer(measurement).data,
                status=status.HTTP_201_CREATED
            )
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class MeasurementDetailView(APIView):
    """
    GET   /api/measurements/<id>/  — view one profile
    PATCH /api/measurements/<id>/  — update one profile
    DELETE /api/measurements/<id>/ — delete one profile
    """
    permission_classes = [IsAuthenticated]

    def get_object(self, pk, user):
        try:
            return CustomerMeasurement.objects.get(pk=pk, user=user)
        except CustomerMeasurement.DoesNotExist:
            return None

    def get(self, request, pk):
        profile = self.get_object(pk, request.user)
        if not profile:
            return Response(
                {'error': 'Measurement profile not found.'},
                status=status.HTTP_404_NOT_FOUND
            )
        return Response(MeasurementSerializer(profile).data)

    def patch(self, request, pk):
        profile = self.get_object(pk, request.user)
        if not profile:
            return Response(
                {'error': 'Measurement profile not found.'},
                status=status.HTTP_404_NOT_FOUND
            )
        serializer = MeasurementSerializer(
            profile, data=request.data, partial=True,
            context={'request': request}
        )
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    def delete(self, request, pk):
        profile = self.get_object(pk, request.user)
        if not profile:
            return Response(
                {'error': 'Measurement profile not found.'},
                status=status.HTTP_404_NOT_FOUND
            )
        profile.delete()
        return Response(
            {'message': 'Measurement profile deleted.'},
            status=status.HTTP_204_NO_CONTENT
        )


class AppointmentBookingView(APIView):
    """
    POST /api/measurements/appointment/
    Path B — customer books appointment, describes themselves.
    Staff will enter actual measurements later.
    """
    permission_classes = [IsAuthenticated]

    def post(self, request):
        serializer = AppointmentBookingSerializer(
            data=request.data,
            context={'request': request}
        )
        if serializer.is_valid():
            measurement = serializer.save()
            return Response(
                MeasurementSerializer(measurement).data,
                status=status.HTTP_201_CREATED
            )
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class StaffMeasurementView(APIView):
    """
    POST  /api/measurements/staff/<user_id>/
    Path B/C — staff enters measurements for a specific customer.
    """
    permission_classes = [IsAuthenticated]

    def post(self, request, user_id):
        if request.user.role not in ['admin', 'tailor_staff']:
            return Response(
                {'error': 'Permission denied.'},
                status=status.HTTP_403_FORBIDDEN
            )
        try:
            customer = User.objects.get(pk=user_id, role='customer')
        except User.DoesNotExist:
            return Response(
                {'error': 'Customer not found.'},
                status=status.HTTP_404_NOT_FOUND
            )
        serializer = StaffMeasurementSerializer(data=request.data)
        if serializer.is_valid():
            measurement = serializer.save(
                user=customer,
                measurement_source='staff_entered'
            )
            return Response(
                MeasurementSerializer(measurement).data,
                status=status.HTTP_201_CREATED
            )
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    def get(self, request, user_id):
        """Staff views all measurement profiles for a customer."""
        if request.user.role not in ['admin', 'tailor_staff']:
            return Response(
                {'error': 'Permission denied.'},
                status=status.HTTP_403_FORBIDDEN
            )
        profiles = CustomerMeasurement.objects.filter(user_id=user_id)
        serializer = MeasurementSerializer(profiles, many=True)
        return Response({
            'count': profiles.count(),
            'results': serializer.data,
        })