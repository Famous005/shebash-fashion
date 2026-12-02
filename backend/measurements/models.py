

from django.db import models
from django.conf import settings
from django.core.exceptions import ValidationError
from datetime import time

class CustomerMeasurement(models.Model):

    SOURCE_CHOICES = [
        ('self_submitted', 'Self Submitted (Online)'),
        ('staff_entered', 'Staff Entered (In-Shop or Path B)'),
        ('appointment_pending', 'Appointment Booked — Not Yet Measured'),
    ]

    FIT_CHOICES = [
        ('snug_fitted', 'Snug Fitted'),
        ('standard_tailored', 'Standard Tailored'),
        ('loose_flowing', 'Loose Flowing'),
    ]

    PADDING_CHOICES = [
        ('none', 'None'),
        ('light_cup', 'Light Cup'),
        ('structured_pushup', 'Structured Push-up'),
    ]

    LINING_CHOICES = [
        ('full_cotton_lining', 'Full Cotton Lining'),
        ('satin_lining', 'Satin Lining'),
        ('unlined', 'Unlined'),
    ]

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='measurements'
    )
    profile_label = models.CharField(
        max_length=100,
        default='My Measurements',
        help_text='e.g. My Measurements, Daughter, Bridal Party'
    )

    # Body measurements — all in inches
    bust = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True)
    underbust = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True)
    waist = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True)
    hip = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True)
    shoulder_width = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True)
    half_length = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True)
    blouse_length = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True)
    sleeve_length = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True)
    armhole = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True)
    skirt_length = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True)
    gown_length = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True)

    # Fit preferences
    fit_preference = models.CharField(
        max_length=20, choices=FIT_CHOICES, default='standard_tailored'
    )
    padding_preference = models.CharField(
        max_length=20, choices=PADDING_CHOICES, default='none'
    )
    lining_preference = models.CharField(
        max_length=25, choices=LINING_CHOICES, default='full_cotton_lining'
    )

    # How measurements were collected
    measurement_source = models.CharField(
        max_length=20, choices=SOURCE_CHOICES, default='self_submitted'
    )
    appointment_datetime = models.DateTimeField(null=True, blank=True)

    notes = models.TextField(null=True, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'customer_measurements'
        ordering = ['-updated_at']

    def __str__(self):
        return f'{self.user.full_name} — {self.profile_label}'

    # Validation bounds from measurement guide (all in inches)
    BOUNDS = {
        'bust':           (26.0, 60.0),
        'underbust':      (22.0, 54.0),
        'waist':          (20.0, 56.0),
        'hip':            (28.0, 68.0),
        'shoulder_width': (12.0, 22.0),
        'half_length':    (13.0, 21.0),
        'blouse_length':  (16.0, 32.0),
        'sleeve_length':  (4.0,  28.0),
        'armhole':        (9.0,  24.0),
        'skirt_length':   (18.0, 48.0),
        'gown_length':    (34.0, 68.0),
    }

    def clean(self):
        errors = {}
        for field, (min_val, max_val) in self.BOUNDS.items():
            value = getattr(self, field)
            if value is not None:
                if float(value) < min_val or float(value) > max_val:
                    errors[field] = (
                        f'{field.replace("_", " ").title()} must be between '
                        f'{min_val}" and {max_val}".'
                    )
        if errors:
            raise ValidationError(errors)

class AppointmentSettings(models.Model):
    """One global, admin-editable row controlling appointment booking."""

    slot_minutes = models.IntegerField(default=60)
    clients_per_slot = models.IntegerField(default=1)
    open_time = models.TimeField(default=time(8, 30))
    close_time = models.TimeField(default=time(18, 30))
    days_open = models.JSONField(default=list)  # Monday=0 ... Sunday=6
    booking_window_days = models.IntegerField(default=30)
    min_notice_hours = models.IntegerField(default=12)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'appointment_settings'

    def __str__(self):
        return f'Appointment settings (updated {self.updated_at.date()})'

    @classmethod
    def current(cls):
        obj, _ = cls.objects.get_or_create(
            pk=1, defaults={'days_open': [0, 1, 2, 3, 4, 5, 6]}
        )
        return obj  