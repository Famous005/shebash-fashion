
import logging

from rest_framework.parsers import FormParser, MultiPartParser

from orders.storage import STYLE_BUCKET, StorageError, create_signed_url, detect_file_type, upload_file

logger = logging.getLogger(__name__)

MAX_STYLE_PHOTOS = 5
STYLE_UPLOAD_BLOCKED_STATUSES = {
    'cutting_and_sewing', 'stoning_and_beading', 'quality_check',
    'ready_for_pickup_or_dispatch', 'completed',
}

from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import ServiceCatalog, OrderServiceBooking
from .serializers import (
    AdminServiceCatalogWriteSerializer,
    ServiceBookingDetailSerializer,
    ServiceCatalogSerializer,
    ServiceQuoteSerializer,
    StylePhotoUploadSerializer,
)

class ServiceListView(APIView):
    """
    GET /api/services/ — List all active services.
    Supports filtering by ?type=bespoke_sewing|stoning|beadwork
    """
    permission_classes = [AllowAny]

    def get(self, request):
        queryset = ServiceCatalog.objects.filter(is_active=True)

        service_type = request.query_params.get('type')
        if service_type:
            queryset = queryset.filter(service_type=service_type)

        serializer = ServiceCatalogSerializer(queryset, many=True)
        return Response({
            'count': queryset.count(),
            'results': serializer.data,
        })


class ServiceDetailView(APIView):
    """GET /api/services/<service_code>/ — Single service detail."""
    permission_classes = [AllowAny]

    def get(self, request, service_code):
        try:
            service = ServiceCatalog.objects.get(
                service_code=service_code, is_active=True
            )
        except ServiceCatalog.DoesNotExist:
            return Response(
                {'error': 'Service not found.'},
                status=status.HTTP_404_NOT_FOUND
            )
        serializer = ServiceCatalogSerializer(service)
        return Response(serializer.data)

class ServiceQuoteView(APIView):
    """POST /api/services/quote/ — price a service + optional add-on. Public; nothing is saved."""
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = ServiceQuoteSerializer(data=request.data)
        if serializer.is_valid():
            return Response(serializer.to_quote(request.user))
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

class MyBookingsView(APIView):
    """GET /api/services/my-bookings/ — Customer views their own bookings."""
    permission_classes = [IsAuthenticated]

    def get(self, request):
        bookings = OrderServiceBooking.objects.filter(
            user=request.user
        ).select_related('service')
        serializer = ServiceBookingDetailSerializer(bookings, many=True)
        return Response({
            'count': bookings.count(),
            'results': serializer.data,
        })


class AdminServiceCreateView(APIView):
    """POST /api/services/admin/create/ — Admin adds a new service."""
    permission_classes = [IsAuthenticated]

    def post(self, request):
        if request.user.role not in ['admin', 'tailor_staff']:
            return Response(
                {'error': 'Permission denied.'},
                status=status.HTTP_403_FORBIDDEN
            )
        serializer = AdminServiceCatalogWriteSerializer(data=request.data)
        if serializer.is_valid():
            service = serializer.save()
            return Response(
                ServiceCatalogSerializer(service).data,
                status=status.HTTP_201_CREATED
            )
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class AdminServiceUpdateView(APIView):
    """PATCH /api/services/admin/<id>/ — Admin updates a service."""
    permission_classes = [IsAuthenticated]

    def patch(self, request, pk):
        if request.user.role not in ['admin', 'tailor_staff']:
            return Response(
                {'error': 'Permission denied.'},
                status=status.HTTP_403_FORBIDDEN
            )
        try:
            service = ServiceCatalog.objects.get(pk=pk)
        except ServiceCatalog.DoesNotExist:
            return Response(
                {'error': 'Service not found.'},
                status=status.HTTP_404_NOT_FOUND
            )
        serializer = AdminServiceCatalogWriteSerializer(
            service, data=request.data, partial=True
        )
        if serializer.is_valid():
            service = serializer.save()
            return Response(ServiceCatalogSerializer(service).data)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class AdminBookingListView(APIView):
    """GET /api/services/admin/bookings/ — Admin views all bookings."""
    permission_classes = [IsAuthenticated]

    def get(self, request):
        if request.user.role not in ['admin', 'tailor_staff']:
            return Response(
                {'error': 'Permission denied.'},
                status=status.HTTP_403_FORBIDDEN
            )
        bookings = OrderServiceBooking.objects.select_related(
            'service', 'user'
        ).all()

        # Filter by status if provided
        booking_status = request.query_params.get('status')
        if booking_status:
            bookings = bookings.filter(status=booking_status)

        serializer = ServiceBookingDetailSerializer(bookings, many=True)
        return Response({
            'count': bookings.count(),
            'results': serializer.data,
        })


class AdminBookingUpdateView(APIView):
    """PATCH /api/services/admin/bookings/<id>/ — Admin updates booking status."""
    permission_classes = [IsAuthenticated]

    def patch(self, request, pk):
        if request.user.role not in ['admin', 'tailor_staff']:
            return Response(
                {'error': 'Permission denied.'},
                status=status.HTTP_403_FORBIDDEN
            )
        try:
            booking = OrderServiceBooking.objects.get(pk=pk)
        except OrderServiceBooking.DoesNotExist:
            return Response(
                {'error': 'Booking not found.'},
                status=status.HTTP_404_NOT_FOUND
            )
        # Admin can update status and agreed price
        allowed_fields = ['status', 'agreed_price_ngn', 'promised_delivery_date']
        data = {k: v for k, v in request.data.items() if k in allowed_fields}
        for field, value in data.items():
            setattr(booking, field, value)
        booking.save()
        return Response(ServiceBookingDetailSerializer(booking).data)

class StylePhotoUploadView(APIView):
    """POST /api/services/bookings/<id>/photos/ — upload one style-reference photo."""
    permission_classes = [IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser]

    def post(self, request, pk):
        try:
            booking = OrderServiceBooking.objects.select_related('order').get(
                pk=pk, user=request.user
            )
        except OrderServiceBooking.DoesNotExist:
            return Response(
                {'error': 'Booking not found.'},
                status=status.HTTP_404_NOT_FOUND
            )

        if booking.order and booking.order.order_status in STYLE_UPLOAD_BLOCKED_STATUSES:
            return Response(
                {'error': 'Style photos can no longer be added once production has started.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        existing = booking.reference_image_urls or []
        if len(existing) >= MAX_STYLE_PHOTOS:
            return Response(
                {'error': f'Maximum of {MAX_STYLE_PHOTOS} style photos per booking.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        serializer = StylePhotoUploadSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        data = serializer.validated_data['photo'].read()
        content_type, ext = detect_file_type(data[:16])

        try:
            path = upload_file(STYLE_BUCKET, f'booking-{booking.id}', data, content_type, ext)
        except StorageError:
            logger.exception('Style photo upload failed for booking %s', pk)
            return Response(
                {'error': 'Could not store the photo. Please try again.'},
                status=status.HTTP_502_BAD_GATEWAY
            )

        existing.append(path)
        booking.reference_image_urls = existing
        booking.save(update_fields=['reference_image_urls'])
        return Response(
            {'message': 'Photo uploaded.', 'count': len(existing)},
            status=status.HTTP_201_CREATED
        )


class AdminStylePhotosView(APIView):
    """GET /api/services/admin/bookings/<id>/photos/ — temporary links to a booking's style photos."""
    permission_classes = [IsAuthenticated]

    def get(self, request, pk):
        if request.user.role not in ['admin', 'tailor_staff']:
            return Response(
                {'error': 'Permission denied.'},
                status=status.HTTP_403_FORBIDDEN
            )
        try:
            booking = OrderServiceBooking.objects.get(pk=pk)
        except OrderServiceBooking.DoesNotExist:
            return Response(
                {'error': 'Booking not found.'},
                status=status.HTTP_404_NOT_FOUND
            )
        paths = booking.reference_image_urls or []
        urls = []
        for path in paths:
            try:
                urls.append(create_signed_url(path, 600, bucket=STYLE_BUCKET))
            except StorageError:
                logger.exception('Signing failed for style photo %s', path)
                urls.append(None)
        return Response({'urls': urls, 'expires_in_seconds': 600})