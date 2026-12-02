
from datetime import datetime, timedelta

from django.utils import timezone


def generate_slots(settings, target_date):
    """All slot start-times for one date, as local tz-aware datetimes."""
    if target_date.weekday() not in settings.days_open:
        return []

    tz = timezone.get_current_timezone()
    start = timezone.make_aware(datetime.combine(target_date, settings.open_time), tz)
    end = timezone.make_aware(datetime.combine(target_date, settings.close_time), tz)
    step = timedelta(minutes=settings.slot_minutes)

    slots = []
    current = start
    while current + step <= end:
        slots.append(current)
        current += step
    return slots


def is_bookable(settings, slot_dt):
    """Within the notice window and the booking window, relative to now."""
    now = timezone.now()
    if slot_dt < now + timedelta(hours=settings.min_notice_hours):
        return False
    if slot_dt > now + timedelta(days=settings.booking_window_days):
        return False
    return True