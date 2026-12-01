
import django.db.models.deletion
from django.conf import settings
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('measurements', '0001_initial'),
        ('orders', '0005_order_shipping_fee_pending_order_shipping_zone'),
        ('services', '0001_initial'),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.SeparateDatabaseAndState(
            database_operations=[],
            state_operations=[
                migrations.AddField(
                    model_name='servicecatalog',
                    name='weight_grams',
                    field=models.IntegerField(default=800),
                ),
                migrations.AddField(
                    model_name='orderservicebooking',
                    name='embellishment_service',
                    field=models.ForeignKey(
                        blank=True, null=True,
                        db_column='embellishment_service_id',
                        on_delete=django.db.models.deletion.SET_NULL,
                        related_name='+',
                        to='services.servicecatalog',
                    ),
                ),
                migrations.AddField(
                    model_name='orderservicebooking',
                    name='measurement_profile',
                    field=models.ForeignKey(
                        blank=True, null=True,
                        db_column='measurement_profile_id',
                        on_delete=django.db.models.deletion.SET_NULL,
                        related_name='+',
                        to='measurements.customermeasurement',
                    ),
                ),
                migrations.AddField(
                    model_name='orderservicebooking',
                    name='estimated_days_snapshot',
                    field=models.IntegerField(default=0),
                ),
                migrations.AlterField(
                    model_name='orderservicebooking',
                    name='promised_delivery_date',
                    field=models.DateField(blank=True, null=True),
                ),
                migrations.AddField(
                    model_name='orderservicebooking',
                    name='order',
                    field=models.ForeignKey(
                        blank=True, null=True,
                        db_column='order_id',
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name='service_items',
                        to='orders.order',
                    ),
                ),
            ],
        ),
    ]