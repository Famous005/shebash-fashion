

import uuid
from django.db import models
from django.conf import settings


def generate_order_reference():
    """Generate order reference like SHB-20261129-8492"""
    from django.utils import timezone
    date_str = timezone.now().strftime('%Y%m%d')
    unique = str(uuid.uuid4().int)[:4]
    return f'SHB-{date_str}-{unique}'


class BankAccountSettings(models.Model):
    """Admin configures bank details here. Customers see these at checkout."""

    bank_name = models.CharField(max_length=100)
    account_name = models.CharField(max_length=150)
    account_number = models.CharField(max_length=20)
    is_active = models.BooleanField(default=True)
    updated_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True, blank=True,
        db_column='updated_by'
    )
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'bank_account_settings'

    def __str__(self):
        return f'{self.bank_name} — {self.account_number}'


class Order(models.Model):

    FULFILLMENT_CHOICES = [
        ('bida_workshop_pickup', 'Bida Workshop Pickup'),
        ('local_dispatch', 'Local Dispatch'),
        ('interstate_waybill', 'Interstate Waybill'),
        ('international_courier', 'International Courier'),
    ]

    PAYMENT_METHOD_CHOICES = [
        ('paystack', 'Paystack'),
        ('flutterwave', 'Flutterwave'),
        ('manual_bank_transfer', 'Manual Bank Transfer'),
    ]

    PAYMENT_STATUS_CHOICES = [
        ('pending', 'Pending'),
        ('deposit_paid', 'Deposit Paid'),
        ('paid', 'Paid'),
        ('failed', 'Failed'),
        ('refunded', 'Refunded'),
    ]

    ORDER_STATUS_CHOICES = [
        ('awaiting_payment', 'Awaiting Payment'),
        ('confirmed', 'Confirmed'),
        ('measurement_verified', 'Measurement Verified'),
        ('cutting_and_sewing', 'Cutting and Sewing'),
        ('stoning_and_beading', 'Stoning and Beading'),
        ('quality_check', 'Quality Check'),
        ('ready_for_pickup_or_dispatch', 'Ready for Pickup or Dispatch'),
        ('completed', 'Completed'),
        ('cancelled', 'Cancelled'),
    ]

    order_reference = models.CharField(
        max_length=32, unique=True, default=generate_order_reference
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='orders'
    )
    address_id = models.IntegerField(null=True, blank=True)
    appointment_datetime = models.DateTimeField(null=True, blank=True)
    fulfillment_method = models.CharField(max_length=30, choices=FULFILLMENT_CHOICES)
    subtotal_ngn = models.DecimalField(max_digits=12, decimal_places=2)
    shipping_fee_ngn = models.DecimalField(max_digits=12, decimal_places=2, default=0.00)
    shipping_zone = models.CharField(max_length=30, null=True, blank=True)
    shipping_fee_pending = models.BooleanField(default=False)
    total_ngn = models.DecimalField(max_digits=12, decimal_places=2)
    payment_method = models.CharField(
        max_length=25, choices=PAYMENT_METHOD_CHOICES, default='paystack'
    )
    payment_status = models.CharField(
        max_length=20, choices=PAYMENT_STATUS_CHOICES, default='pending'
    )
    gateway_reference = models.CharField(max_length=120, null=True, blank=True, unique=True)
    # Manual bank transfer fields
    manual_payment_proof_url = models.CharField(max_length=500, null=True, blank=True)
    manual_payment_approved_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True, blank=True,
        related_name='approved_payments',
        db_column='manual_payment_approved_by'
    )
    manual_payment_approved_at = models.DateTimeField(null=True, blank=True)
    order_status = models.CharField(
        max_length=35, choices=ORDER_STATUS_CHOICES, default='awaiting_payment'
    )
    customer_notes = models.TextField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'orders'
        ordering = ['-created_at']

    def __str__(self):
        return f'{self.order_reference} — {self.user.full_name}'


class OrderProductItem(models.Model):
    """Line items for physical products in an order."""

    order = models.ForeignKey(
        Order, on_delete=models.CASCADE, related_name='product_items'
    )
    product_variant_id = models.IntegerField()
    quantity = models.IntegerField()
    unit_price_ngn = models.DecimalField(max_digits=12, decimal_places=2)
    line_total_ngn = models.DecimalField(max_digits=12, decimal_places=2)

    class Meta:
        db_table = 'order_product_items'

    def __str__(self):
        return f'Order {self.order.order_reference} — variant {self.product_variant_id}'

class ShippingRate(models.Model):
    """Admin-editable shipping prices per delivery zone."""

    ZONE_CHOICES = [
        ('bida_local', 'Bida Local'),
        ('minna_abuja_corridor', 'Niger State and Abuja'),
        ('nigeria_nationwide', 'Rest of Nigeria'),
        ('international', 'International'),
    ]

    zone = models.CharField(max_length=30, choices=ZONE_CHOICES, unique=True)
    base_fee_ngn = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    per_kg_fee_ngn = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    is_active = models.BooleanField(default=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'shipping_rates'
        ordering = ['id']

    def __str__(self):
        return f'{self.zone}: {self.base_fee_ngn} + {self.per_kg_fee_ngn}/kg'