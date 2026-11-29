
from django.urls import path
from .views import (
    AppointmentBookingView,
    MeasurementDetailView,
    MyMeasurementsView,
    StaffMeasurementView,
)

urlpatterns = [
    # Customer paths
    path('', MyMeasurementsView.as_view(), name='my-measurements'),
    path('<int:pk>/', MeasurementDetailView.as_view(), name='measurement-detail'),
    path('appointment/', AppointmentBookingView.as_view(), name='appointment-booking'),
    # Staff/admin paths
    path('staff/<int:user_id>/', StaffMeasurementView.as_view(), name='staff-measurements'),
]