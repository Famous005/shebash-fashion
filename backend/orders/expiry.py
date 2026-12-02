

import logging
from datetime import timedelta

from django.conf import settings
from django.db import transaction
from django.db.models import F, Q
from django.utils import timezone

from products.models import ProductVariant
from services.models import OrderServiceBooking

from .models import Order

logger = logging.getLogger(__name__)


def cancel_order_and_release(order):
    """Cancel an order, return its stock, cancel its service bookings.
    Must be called inside transaction.atomic() on a row-locked order."""
    for item in order.product_items.all():
        ProductVariant.objects.filter(pk=item.product_variant_id).update(
            stock_quantity=F('stock_quantity') + item.quantity
        )
    OrderServiceBooking.objects.filter(order=order).update(status='cancelled')
    order.order_status = 'cancelled'
    order.save(update_fields=['order_status', 'updated_at'])


def expire_unpaid_orders(now=None):
    """Cancel every order past its payment window. Returns how many were expired."""
    now = now or timezone.now()
    paystack_cutoff = now - timedelta(hours=settings.PAYSTACK_EXPIRY_HOURS)
    manual_cutoff = now - timedelta(hours=settings.MANUAL_EXPIRY_HOURS)

    candidate_ids = list(
        Order.objects.filter(
            order_status='awaiting_payment',
            payment_status='pending',
            manual_payment_proof_url__isnull=True,
        ).filter(
            Q(payment_method='paystack', created_at__lt=paystack_cutoff)
            | Q(payment_method='manual_bank_transfer', created_at__lt=manual_cutoff)
        ).values_list('pk', flat=True)
    )

    expired = 0
    for pk in candidate_ids:
        with transaction.atomic():
            order = Order.objects.select_for_update().get(pk=pk)
            # Re-check under the lock: it may have been paid or changed since we listed it
            if (
                order.order_status != 'awaiting_payment'
                or order.payment_status != 'pending'
                or order.manual_payment_proof_url
            ):
                continue
            cancel_order_and_release(order)
            expired += 1
            logger.info('Expired unpaid order %s', order.order_reference)
    return expired