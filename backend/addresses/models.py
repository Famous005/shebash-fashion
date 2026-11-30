# [Django] backend/addresses/models.py

from django.conf import settings
from django.db import models


class CustomerAddress(models.Model):

    ZONE_CHOICES = [
        ('bida_local', 'Bida Local'),
        ('minna_abuja_corridor', 'Niger State and Abuja'),
        ('nigeria_nationwide', 'Rest of Nigeria'),
        ('international', 'International'),
    ]

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='addresses'
    )
    label = models.CharField(max_length=60, default='Home')
    recipient_name = models.CharField(max_length=150)
    recipient_phone = models.CharField(max_length=25)
    street_address = models.TextField()
    city = models.CharField(max_length=100)
    state_region = models.CharField(max_length=100)
    country_code = models.CharField(max_length=2, default='NG')
    delivery_zone = models.CharField(max_length=30, choices=ZONE_CHOICES)
    is_default = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'customer_addresses'
        ordering = ['-is_default', '-created_at']

    def __str__(self):
        return f'{self.label} — {self.city}, {self.state_region}'