

from rest_framework import serializers
from .models import ServiceCatalog, OrderServiceBooking
from orders.storage import MAX_BYTES, detect_file_type

class ServiceCatalogSerializer(serializers.ModelSerializer):

    class Meta:
        model = ServiceCatalog
        fields = [
            'id',
            'service_code',
            'service_type',
            'name',
            'description',
            'base_price_ngn',
            'wholesale_price_ngn',
            'wholesale_min_qty',
            'estimated_days',
            'weight_grams',
            'is_active',
        ]

class ServiceBookingDetailSerializer(serializers.ModelSerializer):
    """Full booking detail, shown inside an order or in my-bookings."""

    service = ServiceCatalogSerializer(read_only=True)
    embellishment_service = ServiceCatalogSerializer(read_only=True)
    order_reference = serializers.CharField(source='order.order_reference', read_only=True)
    user_name = serializers.CharField(source='user.full_name', read_only=True)
    user_email = serializers.CharField(source='user.email', read_only=True)

    class Meta:
        model = OrderServiceBooking
        fields = [
            'id',
            'order_reference',
            'user_name',
            'user_email',
            'service',
            'embellishment_service',
            'measurement_profile',
            'fabric_source',
            'embellishment_placement',
            'stone_or_bead_color',
            'reference_image_urls',
            'agreed_price_ngn',
            'estimated_days_snapshot',
            'promised_delivery_date',
            'special_instructions',
            'status',
            'created_at',
            'updated_at',
        ]

class ServiceQuoteSerializer(serializers.Serializer):
    """POST /api/services/quote/ — price a service + optional add-on. Nothing is saved."""

    service_id = serializers.IntegerField()
    embellishment_service_id = serializers.IntegerField(required=False, allow_null=True)
    quantity = serializers.IntegerField(min_value=1, default=1)

    def validate(self, attrs):
        try:
            service = ServiceCatalog.objects.get(
                pk=attrs['service_id'], is_active=True
            )
        except ServiceCatalog.DoesNotExist:
            raise serializers.ValidationError({'service_id': 'Service not found.'})
        if service.service_type != 'bespoke_sewing' and attrs.get('embellishment_service_id'):
            raise serializers.ValidationError(
                {'embellishment_service_id': 'Only a sewing service can take an embellishment add-on.'}
            )

        embellishment = None
        emb_id = attrs.get('embellishment_service_id')
        if emb_id:
            try:
                embellishment = ServiceCatalog.objects.get(pk=emb_id, is_active=True)
            except ServiceCatalog.DoesNotExist:
                raise serializers.ValidationError(
                    {'embellishment_service_id': 'Embellishment service not found.'}
                )
            if embellishment.service_type not in ('stoning', 'beadwork'):
                raise serializers.ValidationError(
                    {'embellishment_service_id': 'Add-on must be a stoning or beadwork service.'}
                )

        attrs['service'] = service
        attrs['embellishment'] = embellishment
        return attrs

    def to_quote(self, user):
        service = self.validated_data['service']
        embellishment = self.validated_data['embellishment']
        qty = self.validated_data['quantity']

        def price_for(item):
            if (
                user.is_authenticated
                and getattr(user, 'is_wholesale_buyer', False)
                and item.wholesale_price_ngn is not None
                and item.wholesale_min_qty
                and qty >= item.wholesale_min_qty
            ):
                return item.wholesale_price_ngn
            return item.base_price_ngn

        price = price_for(service)
        days = service.estimated_days
        weight = service.weight_grams
        if embellishment:
            price += price_for(embellishment)
            days += embellishment.estimated_days
            weight += embellishment.weight_grams

        return {
            'service_id': service.id,
            'embellishment_service_id': embellishment.id if embellishment else None,
            'unit_price_ngn': price,
            'estimated_days': days,
            'weight_grams': weight,
        }

class AdminServiceCatalogWriteSerializer(serializers.ModelSerializer):
    """Admin creates or updates a service."""

    class Meta:
        model = ServiceCatalog
        fields = [
            'service_code',
            'service_type',
            'name',
            'description',
            'base_price_ngn',
            'wholesale_price_ngn',
            'wholesale_min_qty',
            'estimated_days',
            'is_active',
        ]

class StylePhotoUploadSerializer(serializers.Serializer):
    """Customer uploads one style-reference photo at a time."""
    photo = serializers.FileField()

    def validate_photo(self, upload):
        if upload.size > MAX_BYTES:
            raise serializers.ValidationError('File too large. Maximum is 5 MB.')
        head = upload.read(16)
        upload.seek(0)
        content_type, _ = detect_file_type(head)
        if not content_type:
            raise serializers.ValidationError(
                'Upload a JPG, PNG or WEBP image, or a PDF.'
            )
        return upload