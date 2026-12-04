import math
from decimal import Decimal

from django.db import transaction
from rest_framework import serializers

from addresses.models import CustomerAddress
from products.models import ProductVariant
from .storage import MAX_BYTES, detect_file_type

from measurements.models import CustomerMeasurement
from services.models import OrderServiceBooking, ServiceCatalog
from services.serializers import ServiceBookingDetailSerializer

from .models import BankAccountSettings, Order, OrderProductItem, ShippingRate


class BankAccountSerializer(serializers.ModelSerializer):

    class Meta:
        model = BankAccountSettings
        fields = ['id', 'bank_name', 'account_name', 'account_number']


class BankAccountWriteSerializer(serializers.ModelSerializer):

    class Meta:
        model = BankAccountSettings
        fields = ['bank_name', 'account_name', 'account_number', 'is_active']


class OrderProductItemSerializer(serializers.ModelSerializer):

    class Meta:
        model = OrderProductItem
        fields = [
            'id',
            'product_variant_id',
            'quantity',
            'unit_price_ngn',
            'line_total_ngn',
        ]
class OrderProductItemCreateSerializer(serializers.Serializer):
    """Input for each product line item when creating an order."""
    product_variant_id = serializers.IntegerField()
    quantity = serializers.IntegerField(min_value=1)

    def validate_product_variant_id(self, value):
        try:
            variant = ProductVariant.objects.get(pk=value)
        except ProductVariant.DoesNotExist:
            raise serializers.ValidationError('Product variant not found.')
        if variant.stock_quantity < 1:
            raise serializers.ValidationError(
                f'Product variant {value} is out of stock.'
            )
        return value

class OrderServiceItemCreateSerializer(serializers.Serializer):
    service_id = serializers.IntegerField()
    embellishment_service_id = serializers.IntegerField(required=False, allow_null=True)
    fabric_source = serializers.ChoiceField(choices=[
        'client_supplied_dropoff_or_waybill',
        'purchased_from_store',
    ])
    embellishment_placement = serializers.ChoiceField(
        choices=[
            'none', 'neckline_only', 'neckline_and_sleeves',
            'scattered_full_body', 'heavy_full_couture',
        ],
        default='none',
    )
    stone_or_bead_color = serializers.CharField(required=False, allow_blank=True)
    reference_image_urls = serializers.ListField(child=serializers.URLField(), required=False)
    special_instructions = serializers.CharField(required=False, allow_blank=True)
    measurement_profile_id = serializers.IntegerField(required=False, allow_null=True)

class OrderCreateSerializer(serializers.Serializer):
    """Create a new order. The server derives shipping and service pricing."""

    address_id = serializers.IntegerField()
    payment_method = serializers.ChoiceField(choices=['paystack', 'manual_bank_transfer'])
    customer_notes = serializers.CharField(required=False, allow_blank=True)
    items = OrderProductItemCreateSerializer(many=True, required=False, default=list)
    service_items = OrderServiceItemCreateSerializer(many=True, required=False, default=list)

    FULFILLMENT_BY_ZONE = {
        'bida_local': 'local_dispatch',
        'minna_abuja_corridor': 'interstate_waybill',
        'nigeria_nationwide': 'interstate_waybill',
        'international': 'international_courier',
    }

    def validate(self, attrs):
        if not attrs.get('items') and not attrs.get('service_items'):
            raise serializers.ValidationError(
                'Add at least one product or one service to the order.'
            )
        return attrs

    def validate_address_id(self, value):
        user = self.context['request'].user
        try:
            return CustomerAddress.objects.get(pk=value, user=user)
        except CustomerAddress.DoesNotExist:
            raise serializers.ValidationError('Address not found.')

    def _price_catalog_item(self, user, item, qty):
        if (
            user.is_wholesale_buyer
            and item.wholesale_price_ngn is not None
            and item.wholesale_min_qty
            and qty >= item.wholesale_min_qty
        ):
            return item.wholesale_price_ngn
        return item.base_price_ngn

    def create(self, validated_data):
        address = validated_data.pop('address_id')
        items_data = validated_data.pop('items', [])
        service_items_data = validated_data.pop('service_items', [])
        user = self.context['request'].user

        wanted = {}
        for item in items_data:
            vid = item['product_variant_id']
            wanted[vid] = wanted.get(vid, 0) + item['quantity']

        # Group service items by (service, add-on) so wholesale counts repeats correctly
        service_keys = [
            (si['service_id'], si.get('embellishment_service_id')) for si in service_items_data
        ]
        service_counts = {}
        for key in service_keys:
            service_counts[key] = service_counts.get(key, 0) + 1

        with transaction.atomic():
            variants = {
                v.id: v
                for v in ProductVariant.objects.select_for_update()
                    .select_related('product')
                    .filter(pk__in=wanted.keys())
            }

            subtotal = Decimal('0.00')
            total_weight_grams = 0
            product_details = []
            for vid, qty in wanted.items():
                variant = variants[vid]
                if variant.stock_quantity < qty:
                    raise serializers.ValidationError({
                        'items': (
                            f'Only {variant.stock_quantity} left in stock '
                            f'for {variant.variant_sku}.'
                        )
                    })
                product = variant.product
                if (
                    user.is_wholesale_buyer
                    and product.wholesale_price_ngn is not None
                    and product.wholesale_min_qty
                    and qty >= product.wholesale_min_qty
                ):
                    unit_price = variant.price_override_ngn or product.wholesale_price_ngn
                else:
                    unit_price = variant.effective_price_ngn
                line_total = unit_price * qty
                subtotal += line_total
                total_weight_grams += product.weight_grams * qty
                product_details.append((variant, qty, unit_price, line_total))

            service_ids = {s for s, _ in service_keys}
            emb_ids = {e for _, e in service_keys if e}
            services_by_id = {
                s.id: s for s in ServiceCatalog.objects.filter(
                    pk__in=service_ids | emb_ids, is_active=True
                )
            }

            service_details = []
            for si in service_items_data:
                service = services_by_id.get(si['service_id'])
                if not service:
                    raise serializers.ValidationError(
                        {'service_items': f"Service {si['service_id']} not found."}
                    )
                embellishment = None
                emb_id = si.get('embellishment_service_id')
                if emb_id:
                    embellishment = services_by_id.get(emb_id)
                    if not embellishment or embellishment.service_type not in ('stoning', 'beadwork'):
                        raise serializers.ValidationError(
                            {'service_items': 'Invalid embellishment service.'}
                        )

                qty_in_order = service_counts[(si['service_id'], emb_id)]
                price = self._price_catalog_item(user, service, qty_in_order)
                days = service.estimated_days
                weight = service.weight_grams
                if embellishment:
                    price += self._price_catalog_item(user, embellishment, qty_in_order)
                    days += embellishment.estimated_days
                    weight += embellishment.weight_grams

                measurement_profile = None
                mp_id = si.get('measurement_profile_id')
                if mp_id:
                    try:
                        measurement_profile = CustomerMeasurement.objects.get(pk=mp_id, user=user)
                    except CustomerMeasurement.DoesNotExist:
                        raise serializers.ValidationError(
                            {'service_items': 'Measurement profile not found.'}
                        )

                subtotal += price
                total_weight_grams += weight
                service_details.append({
                    'service': service,
                    'embellishment_service': embellishment,
                    'measurement_profile': measurement_profile,
                    'fabric_source': si['fabric_source'],
                    'embellishment_placement': si.get('embellishment_placement', 'none'),
                    'stone_or_bead_color': si.get('stone_or_bead_color'),
                    'reference_image_urls': si.get('reference_image_urls'),
                    'special_instructions': si.get('special_instructions'),
                    'agreed_price_ngn': price,
                    'estimated_days_snapshot': days,
                })

            zone = address.delivery_zone
            shipping_fee_pending = False
            if zone == 'international':
                shipping_fee = Decimal('0.00')
                shipping_fee_pending = True
            else:
                try:
                    rate = ShippingRate.objects.get(zone=zone, is_active=True)
                except ShippingRate.DoesNotExist:
                    raise serializers.ValidationError(
                        {'address_id': 'Shipping is not yet configured for this zone.'}
                    )
                weight_kg = math.ceil(total_weight_grams / 1000) if total_weight_grams else 0
                shipping_fee = rate.base_fee_ngn + (rate.per_kg_fee_ngn * weight_kg)

            order = Order.objects.create(
                user=user,
                address_id=address.id,
                fulfillment_method=self.FULFILLMENT_BY_ZONE[zone],
                shipping_zone=zone,
                shipping_fee_pending=shipping_fee_pending,
                subtotal_ngn=subtotal,
                shipping_fee_ngn=shipping_fee,
                total_ngn=subtotal + shipping_fee,
                **validated_data,
            )

            for variant, qty, unit_price, line_total in product_details:
                OrderProductItem.objects.create(
                    order=order,
                    product_variant_id=variant.id,
                    quantity=qty,
                    unit_price_ngn=unit_price,
                    line_total_ngn=line_total,
                )
                variant.stock_quantity -= qty
                variant.save(update_fields=['stock_quantity'])

            for detail in service_details:
                OrderServiceBooking.objects.create(order=order, user=user, **detail)

        return order
class OrderDetailSerializer(serializers.ModelSerializer):
    """Full order detail."""

    product_items = OrderProductItemSerializer(many=True, read_only=True)
    service_items = ServiceBookingDetailSerializer(many=True, read_only=True)
    user_name = serializers.CharField(source='user.full_name', read_only=True)
    user_email = serializers.CharField(source='user.email', read_only=True)
    has_payment_proof = serializers.SerializerMethodField()

    class Meta:
        model = Order
        fields = [
            'id',
            'order_reference',
            'user_name',
            'user_email',
            'fulfillment_method',
            'subtotal_ngn',
            'shipping_fee_ngn',
            'total_ngn',
            'payment_method',
            'payment_status',
            'gateway_reference',
            'has_payment_proof',
            'order_status',
            'service_items',
            'customer_notes',
            'product_items',
            'shipping_zone',
            'shipping_fee_pending',
            'created_at',
            'updated_at',
        ]

    def get_has_payment_proof(self, obj):
        return bool(obj.manual_payment_proof_url)

class OrderListSerializer(serializers.ModelSerializer):
    """Lightweight order list."""

    class Meta:
        model = Order
        fields = [
            'id',
            'order_reference',
            'total_ngn',
            'payment_method',
            'payment_status',
            'shipping_zone',
            'shipping_fee_pending',
            'order_status',
            'created_at',
        ]

class ManualPaymentProofSerializer(serializers.Serializer):
    """Customer uploads a receipt image or PDF."""
    proof = serializers.FileField()

    def validate_proof(self, upload):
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

class ShippingRateSerializer(serializers.ModelSerializer):

    class Meta:
        model = ShippingRate
        fields = ['zone', 'base_fee_ngn', 'per_kg_fee_ngn', 'is_active', 'updated_at']

class ShippingRateWriteSerializer(serializers.ModelSerializer):

    class Meta:
        model = ShippingRate
        fields = ['base_fee_ngn', 'per_kg_fee_ngn', 'is_active']
        extra_kwargs = {
            'base_fee_ngn': {'min_value': 0},
            'per_kg_fee_ngn': {'min_value': 0},
        }

class AdminSetShippingFeeSerializer(serializers.Serializer):
    shipping_fee_ngn = serializers.DecimalField(max_digits=12, decimal_places=2, min_value=0)