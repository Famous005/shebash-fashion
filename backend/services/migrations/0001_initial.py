
from django.conf import settings
from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):

    initial = True

    dependencies = [
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.SeparateDatabaseAndState(
            database_operations=[],
            state_operations=[
                migrations.CreateModel(
                    name='ServiceCatalog',
                    fields=[
                        ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                        ('service_code', models.CharField(max_length=40, unique=True)),
                        ('service_type', models.CharField(choices=[('bespoke_sewing', 'Bespoke Sewing'), ('stoning', 'Stoning'), ('beadwork', 'Beadwork')], max_length=20)),
                        ('name', models.CharField(max_length=180)),
                        ('description', models.TextField()),
                        ('base_price_ngn', models.DecimalField(decimal_places=2, max_digits=12)),
                        ('wholesale_price_ngn', models.DecimalField(blank=True, decimal_places=2, max_digits=12, null=True)),
                        ('wholesale_min_qty', models.IntegerField(blank=True, null=True)),
                        ('estimated_days', models.IntegerField(default=5)),
                        ('is_active', models.BooleanField(default=True)),
                    ],
                    options={
                        'db_table': 'service_catalog',
                        'ordering': ['service_type', 'base_price_ngn'],
                    },
                ),
                migrations.CreateModel(
                    name='OrderServiceBooking',
                    fields=[
                        ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                        ('measurement_snapshot', models.JSONField(blank=True, null=True)),
                        ('fabric_source', models.CharField(choices=[('client_supplied_dropoff_or_waybill', 'Client Supplied (Drop-off or Waybill)'), ('purchased_from_store', 'Purchased from Store')], max_length=35)),
                        ('embellishment_placement', models.CharField(choices=[('none', 'None'), ('neckline_only', 'Neckline Only'), ('neckline_and_sleeves', 'Neckline and Sleeves'), ('scattered_full_body', 'Scattered Full Body'), ('heavy_full_couture', 'Heavy Full Couture')], default='none', max_length=25)),
                        ('stone_or_bead_color', models.CharField(blank=True, max_length=80, null=True)),
                        ('reference_image_urls', models.JSONField(blank=True, null=True)),
                        ('agreed_price_ngn', models.DecimalField(decimal_places=2, max_digits=12)),
                        ('promised_delivery_date', models.DateField()),
                        ('special_instructions', models.TextField(blank=True, null=True)),
                        ('status', models.CharField(choices=[('pending', 'Pending'), ('confirmed', 'Confirmed'), ('in_progress', 'In Progress'), ('ready', 'Ready'), ('completed', 'Completed'), ('cancelled', 'Cancelled')], default='pending', max_length=20)),
                        ('created_at', models.DateTimeField(auto_now_add=True)),
                        ('updated_at', models.DateTimeField(auto_now=True)),
                        ('user', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='service_bookings', to=settings.AUTH_USER_MODEL)),
                        ('service', models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, related_name='bookings', to='services.servicecatalog')),
                    ],
                    options={
                        'db_table': 'order_service_bookings',
                        'ordering': ['-created_at'],
                    },
                ),
            ],
        ),
    ]