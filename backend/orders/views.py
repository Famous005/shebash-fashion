import hmac
import hashlib
import json
import uuid
import os

import logging

from rest_framework.parsers import FormParser, MultiPartParser

from .storage import StorageError, create_signed_url, detect_file_type, upload_proof

logger = logging.getLogger(__name__)

import requests
from django.utils import timezone
from django.views.decorators.csrf import csrf_exempt
from django.utils.decorators import method_decorator
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from django.db import transaction
from django.db.models import F
from products.models import ProductVariant
from .expiry import expire_unpaid_orders

from .models import BankAccountSettings, Order, ShippingRate
from services.models import OrderServiceBooking
from .serializers import (
    BankAccountSerializer,
    BankAccountWriteSerializer,
    ManualPaymentProofSerializer,
    OrderCreateSerializer,
    OrderDetailSerializer,
    OrderListSerializer,
    ShippingRateSerializer,
    ShippingRateWriteSerializer,
    AdminSetShippingFeeSerializer,
    ServiceBookingDetailSerializer,
)


class BankDetailsView(APIView):
    """GET /api/orders/bank-details/ — Customer sees bank account to pay into."""
    permission_classes = [AllowAny]

    def get(self, request):
        bank = BankAccountSettings.objects.filter(is_active=True).first()
        if not bank:
            return Response(
                {'error': 'No bank account configured yet.'},
                status=status.HTTP_404_NOT_FOUND
            )
        return Response(BankAccountSerializer(bank).data)


class AdminBankDetailsView(APIView):
    """POST /api/orders/admin/bank-details/ — Admin sets bank account."""
    permission_classes = [IsAuthenticated]

    def post(self, request):
        if request.user.role not in ['admin']:
            return Response(
                {'error': 'Permission denied.'},
                status=status.HTTP_403_FORBIDDEN
            )
        # Deactivate all existing accounts first
        BankAccountSettings.objects.update(is_active=False)
        serializer = BankAccountWriteSerializer(data=request.data)
        if serializer.is_valid():
            bank = serializer.save(
                is_active=True,
                updated_by=request.user
            )
            return Response(
                BankAccountSerializer(bank).data,
                status=status.HTTP_201_CREATED
            )
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class OrderCreateView(APIView):
    """POST /api/orders/ — Customer creates an order."""
    permission_classes = [IsAuthenticated]

    def post(self, request):
        expire_unpaid_orders()
        serializer = OrderCreateSerializer(
            data=request.data,
            context={'request': request}
        )
        if serializer.is_valid():
            order = serializer.save()
            return Response(
                OrderDetailSerializer(order).data,
                status=status.HTTP_201_CREATED
            )
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class MyOrdersView(APIView):
    """GET /api/orders/ — Customer views their orders."""
    permission_classes = [IsAuthenticated]

    def get(self, request):
        orders = Order.objects.filter(user=request.user)
        serializer = OrderListSerializer(orders, many=True)
        return Response({
            'count': orders.count(),
            'results': serializer.data,
        })


class OrderDetailView(APIView):
    """GET /api/orders/<reference>/ — Single order detail."""
    permission_classes = [IsAuthenticated]

    def get(self, request, reference):
        try:
            # Customers can only see their own orders
            if request.user.role in ['admin', 'tailor_staff']:
                order = Order.objects.get(order_reference=reference)
            else:
                order = Order.objects.get(
                    order_reference=reference, user=request.user
                )
        except Order.DoesNotExist:
            return Response(
                {'error': 'Order not found.'},
                status=status.HTTP_404_NOT_FOUND
            )
        return Response(OrderDetailSerializer(order).data)

def _set_service_delivery_dates(order):
    """Once payment is confirmed, fix each booking's delivery date from today."""
    today = timezone.now().date()
    for booking in order.service_items.filter(promised_delivery_date__isnull=True):
        booking.promised_delivery_date = today + timezone.timedelta(
            days=booking.estimated_days_snapshot
        )
        booking.save(update_fields=['promised_delivery_date'])

def _apply_paystack_success(order, data):
    """Mark an order paid, but only if currency and amount match what we charged."""
    expected_kobo = int(order.total_ngn * 100)
    if data.get('currency', 'NGN') != 'NGN' or data.get('amount') != expected_kobo:
        logger.warning(
            'Paystack mismatch for %s: got %s %s, expected %s kobo NGN',
            order.order_reference, data.get('amount'),
            data.get('currency'), expected_kobo,
        )
        return False

    if order.payment_status != 'paid':
        _set_service_delivery_dates(order)
        order.payment_status = 'paid'
        order.gateway_reference = data.get('reference') or order.gateway_reference
        if order.order_status == 'awaiting_payment':
            order.order_status = 'confirmed'
        elif order.order_status == 'cancelled':
            logger.warning(
                'Payment received for cancelled order %s: refund needed.',
                order.order_reference,
            )
        order.save()

    return True

class PaystackInitiateView(APIView):
    """POST /api/orders/<reference>/pay/paystack/ — Start a Paystack payment."""
    permission_classes = [IsAuthenticated]

    def post(self, request, reference):
        try:
            order = Order.objects.get(
                order_reference=reference, user=request.user
            )
        except Order.DoesNotExist:
            return Response(
                {'error': 'Order not found.'},
                status=status.HTTP_404_NOT_FOUND
            )

        if order.shipping_fee_pending:
            return Response(
                {'error': 'The shipping fee for this international order has not been set yet. Please wait for admin confirmation.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        if order.payment_method != 'paystack':
            return Response(
                {'error': 'This order is not set for Paystack payment.'},
                status=status.HTTP_400_BAD_REQUEST
            )
        if order.payment_status == 'paid':
            return Response(
                {'error': 'Order is already paid.'},
                status=status.HTTP_400_BAD_REQUEST
            )
        if order.order_status == 'cancelled':
            return Response(
                {'error': 'This order was cancelled.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        secret = os.getenv('PAYSTACK_SECRET_KEY')
        if not secret:
            return Response(
                {'error': 'Payment gateway not configured.'},
                status=status.HTTP_503_SERVICE_UNAVAILABLE
            )

        # Paystack needs a unique reference for every payment attempt
        attempt_reference = f'{order.order_reference}-{uuid.uuid4().hex[:8]}'

        payload = {
            'email': request.user.email,
            'amount': int(order.total_ngn * 100),  # kobo
            'reference': attempt_reference,
            'currency': 'NGN',
            'metadata': {
                'order_reference': order.order_reference,
                'user_id': request.user.id,
            },
        }
        frontend_url = os.getenv('FRONTEND_URL', 'http://localhost:3000').rstrip('/')
        payload['callback_url'] = (
            f'{frontend_url}/orders/{order.order_reference}/payment-result'
        )

        try:
            response = requests.post(
                'https://api.paystack.co/transaction/initialize',
                json=payload,
                headers={'Authorization': f'Bearer {secret}'},
                timeout=15,
            )
            body = response.json()
        except (requests.RequestException, ValueError):
            logger.exception('Paystack initialize failed for %s', reference)
            return Response(
                {'error': 'Could not reach the payment gateway. Try again.'},
                status=status.HTTP_502_BAD_GATEWAY
            )

        if response.status_code != 200 or not body.get('status'):
            logger.error('Paystack initialize rejected: %s', response.text[:300])
            return Response(
                {'error': 'Failed to initiate payment. Try again.'},
                status=status.HTTP_502_BAD_GATEWAY
            )

        order.gateway_reference = attempt_reference
        order.save(update_fields=['gateway_reference', 'updated_at'])
        data = body['data']
        return Response({
            'authorization_url': data['authorization_url'],
            'access_code': data['access_code'],
            'reference': attempt_reference,
        })


class PaystackVerifyView(APIView):
    """GET /api/orders/<reference>/pay/paystack/verify/ — Check payment after return from Paystack."""
    permission_classes = [IsAuthenticated]

    def get(self, request, reference):
        try:
            order = Order.objects.get(
                order_reference=reference, user=request.user
            )
        except Order.DoesNotExist:
            return Response(
                {'error': 'Order not found.'},
                status=status.HTTP_404_NOT_FOUND
            )

        if order.payment_status != 'paid':
            if order.payment_method != 'paystack' or not order.gateway_reference:
                return Response(
                    {'error': 'No Paystack payment has been started for this order.'},
                    status=status.HTTP_400_BAD_REQUEST
                )
            secret = os.getenv('PAYSTACK_SECRET_KEY')
            if not secret:
                return Response(
                    {'error': 'Payment gateway not configured.'},
                    status=status.HTTP_503_SERVICE_UNAVAILABLE
                )
            try:
                response = requests.get(
                    f'https://api.paystack.co/transaction/verify/{order.gateway_reference}',
                    headers={'Authorization': f'Bearer {secret}'},
                    timeout=15,
                )
                body = response.json()
            except (requests.RequestException, ValueError):
                logger.exception('Paystack verify failed for %s', reference)
                return Response(
                    {'error': 'Could not reach the payment gateway. Try again.'},
                    status=status.HTTP_502_BAD_GATEWAY
                )
            data = body.get('data') or {}
            if response.status_code == 200 and data.get('status') == 'success':
                _apply_paystack_success(order, data)

        return Response({
            'order_reference': order.order_reference,
            'payment_status': order.payment_status,
            'order_status': order.order_status,
        })


@method_decorator(csrf_exempt, name='dispatch')
class PaystackWebhookView(APIView):
    """POST /api/orders/paystack/webhook/ — Paystack confirms payment."""
    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):
        secret = os.getenv('PAYSTACK_SECRET_KEY', '')
        if not secret:
            return Response(
                {'error': 'Webhook not configured.'},
                status=status.HTTP_503_SERVICE_UNAVAILABLE
            )

        # Verify signature on the raw body, before parsing anything
        signature = request.headers.get('x-paystack-signature', '')
        computed = hmac.new(
            secret.encode('utf-8'), request.body, hashlib.sha512
        ).hexdigest()
        if not hmac.compare_digest(computed.encode(), signature.encode()):
            return Response(
                {'error': 'Invalid signature.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            payload = json.loads(request.body)
        except ValueError:
            return Response(
                {'error': 'Invalid payload.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        if payload.get('event') == 'charge.success':
            data = payload.get('data') or {}
            # Our references look like SHB-20261129-2914-ab12cd34
            order_reference = str(data.get('reference', '')).rsplit('-', 1)[0]
            try:
                order = Order.objects.get(order_reference=order_reference)
                _apply_paystack_success(order, data)
            except Order.DoesNotExist:
                pass

        return Response({'status': 'ok'})


class ManualPaymentProofView(APIView):
    """POST /api/orders/<reference>/pay/manual/ — Customer uploads receipt file."""
    permission_classes = [IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser]

    def post(self, request, reference):
        try:
            order = Order.objects.get(
                order_reference=reference, user=request.user
            )
        except Order.DoesNotExist:
            return Response(
                {'error': 'Order not found.'},
                status=status.HTTP_404_NOT_FOUND
            )

        if order.shipping_fee_pending:
            return Response(
                {'error': 'The shipping fee for this international order has not been set yet. Please wait for admin confirmation.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        if order.payment_method != 'manual_bank_transfer':
            return Response(
                {'error': 'This order is not set for manual bank transfer.'},
                status=status.HTTP_400_BAD_REQUEST
            )
        if order.payment_status == 'paid':
            return Response(
                {'error': 'This order is already paid.'},
                status=status.HTTP_400_BAD_REQUEST
            )
        if order.order_status == 'cancelled':
            return Response(
                {'error': 'This order was cancelled.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        serializer = ManualPaymentProofSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        data = serializer.validated_data['proof'].read()
        content_type, ext = detect_file_type(data[:16])

        try:
            path = upload_proof(order.order_reference, data, content_type, ext)
        except StorageError:
            logger.exception('Payment proof upload failed for %s', reference)
            return Response(
                {'error': 'Could not store the receipt. Please try again.'},
                status=status.HTTP_502_BAD_GATEWAY
            )

        order.manual_payment_proof_url = path
        order.payment_status = 'deposit_paid'
        order.save()
        return Response({
            'message': 'Payment proof submitted. Awaiting admin approval.',
            'order_reference': order.order_reference,
            'payment_status': order.payment_status,
        })


class AdminPaymentProofView(APIView):
    """GET /api/orders/admin/<reference>/payment-proof/ — temporary link to the receipt."""
    permission_classes = [IsAuthenticated]

    def get(self, request, reference):
        if request.user.role not in ['admin', 'tailor_staff']:
            return Response(
                {'error': 'Permission denied.'},
                status=status.HTTP_403_FORBIDDEN
            )
        try:
            order = Order.objects.get(order_reference=reference)
        except Order.DoesNotExist:
            return Response(
                {'error': 'Order not found.'},
                status=status.HTTP_404_NOT_FOUND
            )
        if not order.manual_payment_proof_url:
            return Response(
                {'error': 'No payment proof uploaded yet.'},
                status=status.HTTP_404_NOT_FOUND
            )
        try:
            url = create_signed_url(order.manual_payment_proof_url, 600)
        except StorageError:
            logger.exception('Signing failed for %s', reference)
            return Response(
                {'error': 'Could not generate the receipt link.'},
                status=status.HTTP_502_BAD_GATEWAY
            )
        return Response({'url': url, 'expires_in_seconds': 600})


class AdminApprovePaymentView(APIView):
    """PATCH /api/orders/<reference>/approve-payment/ — Admin approves manual payment."""
    permission_classes = [IsAuthenticated]

    def patch(self, request, reference):
        if request.user.role not in ['admin']:
            return Response(
                {'error': 'Permission denied.'},
                status=status.HTTP_403_FORBIDDEN
            )
        try:
            order = Order.objects.get(order_reference=reference)
        except Order.DoesNotExist:
            return Response(
                {'error': 'Order not found.'},
                status=status.HTTP_404_NOT_FOUND
            )

        if not order.manual_payment_proof_url:
            return Response(
                {'error': 'No payment proof uploaded yet.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        order.payment_status = 'paid'
        order.order_status = 'confirmed'
        order.manual_payment_approved_by = request.user
        order.manual_payment_approved_at = timezone.now()
        order.save()
        _set_service_delivery_dates(order)

        return Response({
            'message': 'Payment approved. Order confirmed.',
            'order_reference': order.order_reference,
            'payment_status': order.payment_status,
            'order_status': order.order_status,
        })


class AdminOrderListView(APIView):
    """GET /api/orders/admin/ — Admin views all orders."""
    permission_classes = [IsAuthenticated]

    def get(self, request):
        if request.user.role not in ['admin', 'tailor_staff']:
            return Response(
                {'error': 'Permission denied.'},
                status=status.HTTP_403_FORBIDDEN
            )
        orders = Order.objects.select_related('user').all()

        order_status = request.query_params.get('status')
        if order_status:
            orders = orders.filter(order_status=order_status)

        payment_status = request.query_params.get('payment')
        if payment_status:
            orders = orders.filter(payment_status=payment_status)

        serializer = OrderListSerializer(orders, many=True)
        return Response({
            'count': orders.count(),
            'results': serializer.data,
        })

class AdminUpdateOrderStatusView(APIView):
    """PATCH /api/orders/admin/<reference>/status/ — Admin updates order status."""
    permission_classes = [IsAuthenticated]

    def patch(self, request, reference):
        if request.user.role not in ['admin', 'tailor_staff']:
            return Response(
                {'error': 'Permission denied.'},
                status=status.HTTP_403_FORBIDDEN
            )

        new_status = request.data.get('order_status')
        valid_statuses = [s[0] for s in Order.ORDER_STATUS_CHOICES]
        if new_status not in valid_statuses:
            return Response(
                {'error': f'Invalid status. Choose from: {valid_statuses}'},
                status=status.HTTP_400_BAD_REQUEST
            )

        with transaction.atomic():
            try:
                order = Order.objects.select_for_update().get(
                    order_reference=reference
                )
            except Order.DoesNotExist:
                return Response(
                    {'error': 'Order not found.'},
                    status=status.HTTP_404_NOT_FOUND
                )

            # Restore stock once, when an order is first cancelled
            if new_status == 'cancelled' and order.order_status != 'cancelled':
                for item in order.product_items.all():
                    ProductVariant.objects.filter(
                        pk=item.product_variant_id
                    ).update(stock_quantity=F('stock_quantity') + item.quantity)

            order.order_status = new_status
            order.save()

        return Response(OrderDetailSerializer(order).data)

class AdminServiceItemUpdateView(APIView):
    """PATCH /api/orders/admin/service-items/<id>/ — admin edits a booking's date or status."""
    permission_classes = [IsAuthenticated]

    def patch(self, request, pk):
        if request.user.role not in ['admin', 'tailor_staff']:
            return Response({'error': 'Permission denied.'}, status=status.HTTP_403_FORBIDDEN)
        try:
            booking = OrderServiceBooking.objects.get(pk=pk)
        except OrderServiceBooking.DoesNotExist:
            return Response({'error': 'Booking not found.'}, status=status.HTTP_404_NOT_FOUND)

        allowed = {}
        if 'promised_delivery_date' in request.data:
            allowed['promised_delivery_date'] = request.data['promised_delivery_date']
        if 'status' in request.data:
            valid = [s[0] for s in OrderServiceBooking.STATUS_CHOICES]
            if request.data['status'] not in valid:
                return Response(
                    {'error': f'Invalid status. Choose from: {valid}'},
                    status=status.HTTP_400_BAD_REQUEST
                )
            allowed['status'] = request.data['status']
        if not allowed:
            return Response({'error': 'Nothing to update.'}, status=status.HTTP_400_BAD_REQUEST)

        for field, value in allowed.items():
            setattr(booking, field, value)
        booking.save()
        return Response(ServiceBookingDetailSerializer(booking).data)

class ShippingRateListView(APIView):
    """GET /api/orders/shipping-rates/ — Current shipping prices per zone."""
    permission_classes = [AllowAny]

    def get(self, request):
        rates = ShippingRate.objects.filter(is_active=True)
        return Response({'results': ShippingRateSerializer(rates, many=True).data})


class AdminShippingRateUpdateView(APIView):
    """PATCH /api/orders/admin/shipping-rates/<zone>/ — Admin edits a zone's prices."""
    permission_classes = [IsAuthenticated]

    def patch(self, request, zone):
        if request.user.role != 'admin':
            return Response(
                {'error': 'Permission denied.'},
                status=status.HTTP_403_FORBIDDEN
            )
        try:
            rate = ShippingRate.objects.get(zone=zone)
        except ShippingRate.DoesNotExist:
            return Response(
                {'error': 'Shipping zone not found.'},
                status=status.HTTP_404_NOT_FOUND
            )
        serializer = ShippingRateWriteSerializer(rate, data=request.data, partial=True)
        if serializer.is_valid():
            serializer.save()
            return Response(ShippingRateSerializer(rate).data)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class AdminSetShippingFeeView(APIView):
    """PATCH /api/orders/admin/<reference>/shipping-fee/ — admin sets the fee on a held international order."""
    permission_classes = [IsAuthenticated]

    def patch(self, request, reference):
        if request.user.role != 'admin':
            return Response({'error': 'Permission denied.'}, status=status.HTTP_403_FORBIDDEN)

        serializer = AdminSetShippingFeeSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        with transaction.atomic():
            try:
                order = Order.objects.select_for_update().get(order_reference=reference)
            except Order.DoesNotExist:
                return Response({'error': 'Order not found.'}, status=status.HTTP_404_NOT_FOUND)

            if not order.shipping_fee_pending:
                return Response(
                    {'error': 'This order is not waiting on a shipping fee.'},
                    status=status.HTTP_400_BAD_REQUEST
                )

            fee = serializer.validated_data['shipping_fee_ngn']
            order.shipping_fee_ngn = fee
            order.total_ngn = order.subtotal_ngn + fee
            order.shipping_fee_pending = False
            order.save()

        return Response(OrderDetailSerializer(order).data)

class AdminExpireUnpaidView(APIView):
    """POST /api/orders/admin/expire-unpaid/ — run the expiry sweep on demand."""
    permission_classes = [IsAuthenticated]

    def post(self, request):
        if request.user.role != 'admin':
            return Response({'error': 'Permission denied.'}, status=status.HTTP_403_FORBIDDEN)
        return Response({'expired': expire_unpaid_orders()})