

from rest_framework import serializers
from .models import BankAccountSettings, Order, OrderProductItem, ShippingRate
from products.models import ProductVariant
from decimal import Decimal
from django.db import transaction
from .storage import MAX_BYTES, detect_file_type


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
    """Create a new order with product items."""

    fulfillment_method = serializers.ChoiceField(choices=[
        'bida_workshop_pickup',
        'local_dispatch',
        'interstate_waybill',
        'international_courier',
    ])
    payment_method = serializers.ChoiceField(choices=[
        'paystack',
        'manual_bank_transfer',
    ])
    shipping_fee_ngn = serializers.DecimalField(
        max_digits=12, decimal_places=2, default=0.00
    )
    customer_notes = serializers.CharField(required=False, allow_blank=True)
    items = OrderProductItemCreateSerializer(many=True, min_length=1)

    def create(self, validated_data):
        items_data = validated_data.pop('items')
        user = self.context['request'].user

        # Merge duplicate variants so the stock check is accurate
        wanted = {}
        for item in items_data:
            vid = item['product_variant_id']
            wanted[vid] = wanted.get(vid, 0) + item['quantity']

        with transaction.atomic():
            # Lock these variant rows until the transaction finishes
            variants = {
                v.id: v
                for v in ProductVariant.objects.select_for_update().filter(
                    pk__in=wanted.keys()
                )
            }

            subtotal = Decimal('0.00')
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
                unit_price = variant.effective_price_ngn
                line_total = unit_price * qty
                subtotal += line_total
                details.append((variant, qty, unit_price, line_total))

            shipping_fee = Decimal(str(validated_data.pop('shipping_fee_ngn', 0)))

            order = Order.objects.create(
                user=user,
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