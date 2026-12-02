

from django.urls import path
from .views import (
    AdminBookingListView,
    AdminBookingUpdateView,
    AdminServiceCreateView,
    AdminServiceUpdateView,
    MyBookingsView,
    ServiceDetailView,
    ServiceQuoteView,
    ServiceListView,
    StylePhotoUploadView, 
    AdminStylePhotosView,
)

urlpatterns = [
    # Public
    path('', ServiceListView.as_view(), name='service-list'),
    path('catalog/<str:service_code>/', ServiceDetailView.as_view(), name='service-detail'),
    # Customer (authenticated)
    path('quote/', ServiceQuoteView.as_view(), name='service-quote'),
    path('my-bookings/', MyBookingsView.as_view(), name='my-bookings'),
    # Admin
    path('admin/create/', AdminServiceCreateView.as_view(), name='admin-service-create'),
    path('admin/<int:pk>/', AdminServiceUpdateView.as_view(), name='admin-service-update'),
    path('admin/bookings/', AdminBookingListView.as_view(), name='admin-booking-list'),
    path('admin/bookings/<int:pk>/', AdminBookingUpdateView.as_view(), name='admin-booking-update'),
    path('bookings/<int:pk>/photos/', StylePhotoUploadView.as_view(), name='style-photo-upload'),
    path('admin/bookings/<int:pk>/photos/', AdminStylePhotosView.as_view(), name='admin-style-photos'),
]