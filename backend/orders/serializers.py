import math
from decimal import Decimal

from django.db import transaction
from rest_framework import serializers

from addresses.models import CustomerAddress
from products.models import ProductVariant
from .storage import MAX_BYTES, detect_file_type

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
class OrderCreateSerializer(serializers.Serializer):
    """Create a new order. The server derives the shipping fee; the client never sends it."""

    address_id = serializers.IntegerField()
    payment_method = serializers.ChoiceField(choices=['paystack', 'manual_bank_transfer'])
    customer_notes = serializers.CharField(required=False, allow_blank=True)
    items = OrderProductItemCreateSerializer(many=True, min_length=1)

    FULFILLMENT_BY_ZONE = {
        'bida_local': 'local_dispatch',
        'minna_abuja_corridor': 'interstate_waybill',
        'nigeria_nationwide': 'interstate_waybill',
        'international': 'international_courier',
    }

    def validate_address_id(self, value):
        user = self.context['request'].user
        try:
            return CustomerAddress.objects.get(pk=value, user=user)
        except CustomerAddress.DoesNotExist:
            raise serializers.ValidationError('Address not found.')

    def create(self, validated_data):
        address = validated_data.pop('address_id')
        items_data = validated_data.pop('items')
        user = self.context['request'].user

        wanted = {}
        for item in items_data:
            vid = item['product_variant_id']
            wanted[vid] = wanted.get(vid, 0) + item['quantity']

        with transaction.atomic():
            variants = {
                v.id: v
                for v in ProductVariant.objects.select_for_update()
                    .select_related('product')
                    .filter(pk__in=wanted.keys())
            }

            subtotal = Decimal('0.00')
            total_weight_grams = 0
            details = []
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
                details.append((variant, qty, unit_price, line_total))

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

            for variant, qty, unit_price, line_total in details:
                OrderProductItem.objects.create(
                    order=order,
                    product_variant_id=variant.id,
                    quantity=qty,
                    unit_price_ngn=unit_price,
                    line_total_ngn=line_total,
                )
                variant.stock_quantity -= qty
                variant.save(update_fields=['stock_quantity'])

        return order
class OrderDetailSerializer(serializers.ModelSerializer):
    """Full order detail."""

    product_items = OrderProductItemSerializer(many=True, read_only=True)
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
            'customer_notes',
            'product_items',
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