# [Django] backend/measurements/urls.py

from django.urls import path
from .views import (
    AdminAppointmentSettingsUpdateView,
    AdminRescheduleAppointmentView,
    AppointmentBookingView,
    AppointmentSettingsView,
    AppointmentSlotsView,
    MeasurementDetailView,
    MyMeasurementsView,
    StaffMeasurementView,
)

urlpatterns = [
    path('', MyMeasurementsView.as_view(), name='my-measurements'),
    path('appointment-settings/', AppointmentSettingsView.as_view(), name='appointment-settings'),
    path('appointment-slots/', AppointmentSlotsView.as_view(), name='appointment-slots'),
    path('appointment/', AppointmentBookingView.as_view(), name='appointment-booking'),
    path('<int:pk>/', MeasurementDetailView.as_view(), name='measurement-detail'),
    path('staff/<int:user_id>/', StaffMeasurementView.as_view(), name='staff-measurements'),
    path('admin/appointment-settings/', AdminAppointmentSettingsUpdateView.as_view(), name='admin-appointment-settings'),
    path('admin/<int:pk>/appointment/', AdminRescheduleAppointmentView.as_view(), name='admin-reschedule-appointment'),
]