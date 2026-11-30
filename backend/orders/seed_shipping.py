# [Django] backend/orders/seed_shipping.py
# Run with: python manage.py shell < orders/seed_shipping.py

from orders.models import ShippingRate

placeholders = [
    ('bida_local', 1500, 0),
    ('minna_abuja_corridor', 3500, 500),
    ('nigeria_nationwide', 4500, 800),
]

for zone, base, per_kg in placeholders:
    rate, created = ShippingRate.objects.get_or_create(
        zone=zone,
        defaults={'base_fee_ngn': base, 'per_kg_fee_ngn': per_kg},
    )
    print(('Created' if created else 'Exists'), zone)