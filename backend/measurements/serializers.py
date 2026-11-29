

from rest_framework import serializers
from .models import CustomerMeasurement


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
            'notes',
            'updated_at',
        ]
        read_only_fields = ['id', 'updated_at', 'measurement_source']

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
            'fit_preference',
            'updated_at',
        ]


class AppointmentBookingSerializer(serializers.Serializer):
    """Path B — customer books appointment, describes themselves."""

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

    def create(self, validated_data):
        return CustomerMeasurement.objects.create(
            user=self.context['request'].user,
            measurement_source='appointment_pending',
            **validated_data
        )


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