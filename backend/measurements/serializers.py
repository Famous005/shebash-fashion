

from rest_framework import serializers
from .models import CustomerMeasurement

from django.db import transaction
from django.utils import timezone

from .appointments import generate_slots, is_bookable
from .models import AppointmentSettings

class MeasurementSerializer(serializers.ModelSerializer):
    """Full measurement serializer for create and read."""

    class Meta:
        model = CustomerMeasurement
        fields = [
            'id',
            'profile_label',
            'bust',
            'underbust',
            'waist',
            'hip',
            'shoulder_width',
            'half_length',
            'blouse_length',
            'sleeve_length',
            'armhole',
            'skirt_length',
            'gown_length',
            'fit_preference',
            'padding_preference',
            'lining_preference',
            'measurement_source',
            'appointment_datetime',
            'notes',
            'updated_at',
        ]
        read_only_fields = ['id', 'updated_at', 'measurement_source', 'appointment_datetime']

    def validate(self, attrs):
        """Run model-level bounds validation."""
        instance = CustomerMeasurement(**attrs)
        try:
            instance.clean()
        except Exception as e:
            raise serializers.ValidationError(e.message_dict)
        return attrs

    def create(self, validated_data):
        # Source is always self_submitted when customer fills the form
        validated_data['measurement_source'] = 'self_submitted'
        validated_data['user'] = self.context['request'].user
        return super().create(validated_data)


class MeasurementListSerializer(serializers.ModelSerializer):
    """Lightweight serializer for listing profiles."""

    class Meta:
        model = CustomerMeasurement
        fields = [
            'id',
            'profile_label',
            'measurement_source',
            'appointment_datetime',
            'fit_preference',
            'updated_at',
        ]


class AppointmentBookingSerializer(serializers.Serializer):
    """Path B — customer books a specific slot, describes themselves."""

    profile_label = serializers.CharField(max_length=100, default='My Measurements')
    notes = serializers.CharField(
        required=False,
        allow_blank=True,
        help_text='Describe your style, body shape, or any special requirements.'
    )
    fit_preference = serializers.ChoiceField(
        choices=['snug_fitted', 'standard_tailored', 'loose_flowing'],
        default='standard_tailored'
    )
    padding_preference = serializers.ChoiceField(
        choices=['none', 'light_cup', 'structured_pushup'],
        default='none'
    )
    lining_preference = serializers.ChoiceField(
        choices=['full_cotton_lining', 'satin_lining', 'unlined'],
        default='full_cotton_lining'
    )
    appointment_datetime = serializers.DateTimeField()

    def validate_appointment_datetime(self, value):
        settings = AppointmentSettings.current()
        if not is_bookable(settings, value):
            raise serializers.ValidationError(
                'That time is too soon or outside the bookable window. '
                'Please choose another slot.'
            )
        target_date = timezone.localtime(value).date()
        if value not in generate_slots(settings, target_date):
            raise serializers.ValidationError('That is not a valid appointment slot.')
        return value

    def create(self, validated_data):
        appointment_dt = validated_data.pop('appointment_datetime')
        with transaction.atomic():
            settings = AppointmentSettings.objects.select_for_update().get(pk=1)
            taken = CustomerMeasurement.objects.filter(
                appointment_datetime=appointment_dt
            ).count()
            if taken >= settings.clients_per_slot:
                raise serializers.ValidationError({
                    'appointment_datetime': (
                        'This slot was just booked by someone else. '
                        'Please choose another.'
                    )
                })
            return CustomerMeasurement.objects.create(
                user=self.context['request'].user,
                measurement_source='appointment_pending',
                appointment_datetime=appointment_dt,
                **validated_data
            )


class AppointmentSettingsSerializer(serializers.ModelSerializer):

    class Meta:
        model = AppointmentSettings
        fields = [
            'slot_minutes', 'clients_per_slot', 'open_time', 'close_time',
            'days_open', 'booking_window_days', 'min_notice_hours', 'updated_at',
        ]


class AppointmentSettingsWriteSerializer(serializers.ModelSerializer):

    class Meta:
        model = AppointmentSettings
        fields = [
            'slot_minutes', 'clients_per_slot', 'open_time', 'close_time',
            'days_open', 'booking_window_days', 'min_notice_hours',
        ]

    def validate_days_open(self, value):
        if not isinstance(value, list) or not all(
            isinstance(d, int) and 0 <= d <= 6 for d in value
        ):
            raise serializers.ValidationError(
                'days_open must be a list of integers 0 (Monday) to 6 (Sunday).'
            )
        return value


class StaffMeasurementSerializer(serializers.ModelSerializer):
    """Admin/staff enters measurements on behalf of a client."""

    class Meta:
        model = CustomerMeasurement
        fields = [
            'id',
            'profile_label',
            'bust',
            'underbust',
            'waist',
            'hip',
            'shoulder_width',
            'half_length',
            'blouse_length',
            'sleeve_length',
            'armhole',
            'skirt_length',
            'gown_length',
            'fit_preference',
            'padding_preference',
            'lining_preference',
            'notes',
            'updated_at',
        ]
        read_only_fields = ['id', 'updated_at']

    def validate(self, attrs):
        instance = CustomerMeasurement(**attrs)
        try:
            instance.clean()
        except Exception as e:
            raise serializers.ValidationError(e.message_dict)
        return attrs