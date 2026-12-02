
from django.contrib.auth import get_user_model
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from datetime import datetime

from rest_framework import serializers

from .appointments import generate_slots, is_bookable
from .models import AppointmentSettings
from .serializers import AppointmentSettingsSerializer, AppointmentSettingsWriteSerializer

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
    """POST /api/measurements/appointment/ — Path B: book a specific slot."""
    permission_classes = [IsAuthenticated]

    def post(self, request):
        serializer = AppointmentBookingSerializer(
            data=request.data, context={'request': request}
        )
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
        try:
            measurement = serializer.save()
        except serializers.ValidationError as exc:
            return Response(exc.detail, status=status.HTTP_400_BAD_REQUEST)
        return Response(
            MeasurementSerializer(measurement).data,
            status=status.HTTP_201_CREATED
        )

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

class AppointmentSettingsView(APIView):
    """GET /api/measurements/appointment-settings/ — public, current booking rules."""
    permission_classes = [AllowAny]

    def get(self, request):
        return Response(AppointmentSettingsSerializer(AppointmentSettings.current()).data)


class AppointmentSlotsView(APIView):
    """GET /api/measurements/appointment-slots/?date=YYYY-MM-DD — public slot availability."""
    permission_classes = [AllowAny]

    def get(self, request):
        date_str = request.query_params.get('date')
        if not date_str:
            return Response(
                {'error': 'date query param is required, format YYYY-MM-DD.'},
                status=status.HTTP_400_BAD_REQUEST
            )
        try:
            target_date = datetime.strptime(date_str, '%Y-%m-%d').date()
        except ValueError:
            return Response(
                {'error': 'Invalid date format. Use YYYY-MM-DD.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        settings = AppointmentSettings.current()
        results = []
        for slot_dt in generate_slots(settings, target_date):
            bookable = is_bookable(settings, slot_dt)
            taken = CustomerMeasurement.objects.filter(appointment_datetime=slot_dt).count()
            results.append({
                'datetime': slot_dt.isoformat(),
                'available': bookable and taken < settings.clients_per_slot,
                'remaining': max(settings.clients_per_slot - taken, 0) if bookable else 0,
            })
        return Response({'date': date_str, 'slots': results})


class AdminAppointmentSettingsUpdateView(APIView):
    """PATCH /api/measurements/admin/appointment-settings/ — admin edits booking rules."""
    permission_classes = [IsAuthenticated]

    def patch(self, request):
        if request.user.role != 'admin':
            return Response({'error': 'Permission denied.'}, status=status.HTTP_403_FORBIDDEN)
        settings = AppointmentSettings.current()
        serializer = AppointmentSettingsWriteSerializer(
            settings, data=request.data, partial=True
        )
        if serializer.is_valid():
            serializer.save()
            return Response(AppointmentSettingsSerializer(settings).data)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class AdminRescheduleAppointmentView(APIView):
    """PATCH /api/measurements/admin/<pk>/appointment/ — admin reschedules or cancels (null) a slot."""
    permission_classes = [IsAuthenticated]

    def patch(self, request, pk):
        if request.user.role not in ['admin', 'tailor_staff']:
            return Response({'error': 'Permission denied.'}, status=status.HTTP_403_FORBIDDEN)
        try:
            profile = CustomerMeasurement.objects.get(pk=pk)
        except CustomerMeasurement.DoesNotExist:
            return Response(
                {'error': 'Measurement profile not found.'},
                status=status.HTTP_404_NOT_FOUND
            )
        if 'appointment_datetime' not in request.data:
            return Response(
                {'error': 'appointment_datetime is required (or null, to cancel).'},
                status=status.HTTP_400_BAD_REQUEST
            )
        value = request.data['appointment_datetime']
        if value is None:
            profile.appointment_datetime = None
        else:
            field = serializers.DateTimeField()
            try:
                profile.appointment_datetime = field.to_internal_value(value)
            except serializers.ValidationError as exc:
                return Response({'appointment_datetime': exc.detail}, status=status.HTTP_400_BAD_REQUEST)
        profile.save(update_fields=['appointment_datetime'])
        return Response(MeasurementSerializer(profile).data)