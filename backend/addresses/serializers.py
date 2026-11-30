
import re

from django.db import transaction
from rest_framework import serializers

from .models import CustomerAddress
from .zones import derive_zone

PHONE_PATTERN = re.compile(r'^\+[1-9]\d{7,14}$')


class AddressSerializer(serializers.ModelSerializer):

    class Meta:
        model = CustomerAddress
        fields = [
            'id', 'label', 'recipient_name', 'recipient_phone',
            'street_address', 'city', 'state_region', 'country_code',
            'delivery_zone', 'is_default', 'created_at',
        ]
        read_only_fields = ['id', 'delivery_zone', 'created_at']

    def validate_recipient_phone(self, value):
        if not PHONE_PATTERN.match(value):
            raise serializers.ValidationError(
                'Phone must be in international format, e.g. +2348012345678.'
            )
        return value

    def validate_country_code(self, value):
        value = value.strip().upper()
        if len(value) != 2 or not value.isalpha():
            raise serializers.ValidationError('Use a 2-letter country code, e.g. NG.')
        return value

    def create(self, validated_data):
        user = self.context['request'].user
        zone = derive_zone(
            validated_data.get('country_code', 'NG'),
            validated_data['state_region'],
            validated_data['city'],
        )
        with transaction.atomic():
            first_address = not CustomerAddress.objects.filter(user=user).exists()
            if validated_data.get('is_default') or first_address:
                CustomerAddress.objects.filter(
                    user=user, is_default=True
                ).update(is_default=False)
                validated_data['is_default'] = True
            return CustomerAddress.objects.create(
                user=user, delivery_zone=zone, **validated_data
            )

    def update(self, instance, validated_data):
        validated_data['delivery_zone'] = derive_zone(
            validated_data.get('country_code', instance.country_code),
            validated_data.get('state_region', instance.state_region),
            validated_data.get('city', instance.city),
        )
        with transaction.atomic():
            if validated_data.get('is_default'):
                CustomerAddress.objects.filter(
                    user=instance.user, is_default=True
                ).exclude(pk=instance.pk).update(is_default=False)
            return super().update(instance, validated_data)