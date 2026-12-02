

from django.urls import path
from .views import (
    AdminApprovePaymentView,
    AdminBankDetailsView,
    AdminOrderListView,
    AdminUpdateOrderStatusView,
    AdminPaymentProofView,
    BankDetailsView,
    ManualPaymentProofView,
    MyOrdersView,
    OrderCreateView,
    OrderDetailView,
    PaystackInitiateView,
    PaystackVerifyView,
    PaystackWebhookView,
    ShippingRateListView,
    AdminShippingRateUpdateView,
    AdminSetShippingFeeView,
    AdminServiceItemUpdateView,
    AdminExpireUnpaidView,
)

urlpatterns = [
    # Bank details
    path('bank-details/', BankDetailsView.as_view(), name='bank-details'),
    path('admin/bank-details/', AdminBankDetailsView.as_view(), name='admin-bank-details'),
    # Orders
    path('', OrderCreateView.as_view(), name='order-create'),
    path('my/', MyOrdersView.as_view(), name='my-orders'),
    path('shipping-rates/', ShippingRateListView.as_view(), name='shipping-rates'),
    path('admin/shipping-rates/<str:zone>/', AdminShippingRateUpdateView.as_view(), name='admin-shipping-rate'),
    path('admin/', AdminOrderListView.as_view(), name='admin-orders'),
    path('paystack/webhook/', PaystackWebhookView.as_view(), name='paystack-webhook'),
    path('<str:reference>/', OrderDetailView.as_view(), name='order-detail'),
    path('<str:reference>/pay/paystack/', PaystackInitiateView.as_view(), name='paystack-initiate'),
    path('<str:reference>/pay/paystack/verify/', PaystackVerifyView.as_view(), name='paystack-verify'),
    path('<str:reference>/pay/manual/', ManualPaymentProofView.as_view(), name='manual-payment'),
    path('<str:reference>/approve-payment/', AdminApprovePaymentView.as_view(), name='approve-payment'),
    path('admin/<str:reference>/status/', AdminUpdateOrderStatusView.as_view(), name='admin-order-status'),
    path('admin/<str:reference>/payment-proof/', AdminPaymentProofView.as_view(), name='admin-payment-proof'),
    path('admin/<str:reference>/shipping-fee/', AdminSetShippingFeeView.as_view(), name='admin-shipping-fee'),
    path('admin/service-items/<int:pk>/', AdminServiceItemUpdateView.as_view(), name='admin-service-item-update'),
    path('admin/expire-unpaid/', AdminExpireUnpaidView.as_view(), name='admin-expire-unpaid'),
]