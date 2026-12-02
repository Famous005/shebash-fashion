

from django.core.management.base import BaseCommand

from orders.expiry import expire_unpaid_orders


class Command(BaseCommand):
    help = 'Cancel unpaid orders past their payment window and release their stock.'

    def handle(self, *args, **options):
        count = expire_unpaid_orders()
        self.stdout.write(f'Expired {count} unpaid order(s).')