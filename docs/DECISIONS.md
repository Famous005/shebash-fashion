# Architecture Decision Log (DECISIONS.md)

## ADR-001: Regional Commerce, Currency & Payments (Bida, Niger State)
- **Date:** 2026-11-26
- **Status:** Accepted
- **Context:** The business operates from Bida, Niger State, Nigeria, serving walk-in local customers, nationwide Nigerian buyers, and international clients seeking bespoke Nigerian ladies' wear, embellishment, and tailoring supplies.
- **Decision:** 
  - Store all base prices in Nigerian Naira (`NGN` / `₦`) with optional live currency conversion display (USD, GBP, EUR) for international visitors.
  - Integrate **Paystack** as the primary payment gateway (with Flutterwave as secondary fallback) to accept Nigerian bank transfers, USSD, Verve/Mastercard/Visa, and international cards.
- **Consequences:** All monetary columns in MySQL must use `DECIMAL(12, 2)` in `NGN`. Webhook signature verification is mandatory before marking orders as paid.

## ADR-002: Delivery Zones & Logistics Model
- **Date:** 2026-11-26
- **Status:** Accepted
- **Context:** Delivery costs and timelines vary significantly between Bida town, neighboring Niger State/FCT cities, other Nigerian states, and overseas destinations.
- **Decision:** Implement four structured delivery zones:
  1. **Zone 1 (Bida Local):** Workshop pickup (Free) or local dispatch rider within Bida metropolis.
  2. **Zone 2 (Minna & Abuja Corridor):** Same-day/next-day interstate park waybill or regional courier.
  3. **Zone 3 (Rest of Nigeria):** Nationwide GIG Logistics / DHL / park waybill (2–5 business days).
  4. **Zone 4 (International):** DHL Express / FedEx international shipping calculated by weight.
- **Consequences:** Checkout must compute shipping fees dynamically based on the selected zone and total package weight (especially for heavy fabrics and wholesale tailoring materials).

## ADR-003: Automated WhatsApp & Email Order Milestone Alerts
- **Date:** 2026-11-26
- **Status:** Accepted
- **Context:** Nigerian tailoring and e-commerce clients rely heavily on WhatsApp for order confirmation, measurement verification, and pickup notifications.
- **Decision:** Trigger automated WhatsApp Cloud API (or Termii/Twilio) messages alongside transactional emails whenever an order moves through key statuses: `ORDER_CONFIRMED`, `MEASUREMENT_VERIFIED`, `SEWING_IN_PROGRESS`, `EMBELLISHMENT_IN_PROGRESS`, `READY_FOR_PICKUP_OR_DISPATCH`, and `DELIVERED`.
- **Consequences:** Customer phone numbers must be stored in standardized E.164 international format (`+234...`).

## ADR-004: Separation of Inventory Products & Bespoke Service Orders
- **Date:** 2026-11-26
- **Status:** Accepted
- **Context:** The platform handles both physical stock items (ready-to-wear dresses, fabrics, stones, beads, zippers) and custom labor workflows (sewing, stoning, beadwork).
- **Decision:** Model physical goods in `products` and `product_variants` with strict stock locking, while modeling custom tailoring, stoning, and beadwork in `service_orders` linked to reusable `customer_measurements`.
- **Consequences:** Clients can purchase tailoring materials and book a custom sewing/stoning service in one unified checkout, while returning clients can reuse saved body measurements.

## ADR-005: Supabase schema is the source of truth for Django
- **Date:** 2026-11-29
- **Status:** Accepted
- **Decision:** Tables are created in Supabase (docs/sql). Django models map onto them using SeparateDatabaseAndState or `--fake` migrations and `db_column` where names differ. Manual changes are recorded in docs/sql/002_schema_changes.sql.

## ADR-006: Payments
- **Date:** 2026-11-29
- **Status:** Accepted
- **Decision:** Paystack uses a unique reference per attempt, a customer-triggered verify endpoint, and a signed webhook as backup; an order is paid only if status and amount match. Manual transfer: the customer uploads a receipt file to the backend, stored in a private Supabase bucket (`payment-proofs`); the admin views it via a 10-minute signed link and approves.

## ADR-007: Stock reservation
- **Date:** 2026-11-29
- **Status:** Accepted
- **Decision:** Stock is deducted at order creation with row locking and restored when an order is cancelled. Unpaid orders hold stock until cancelled (expiry is planned).

## ADR-008: Services app migration history corrected
- **Date:** 2026-12-01
- **Status:** Accepted
- **Context:** `services/migrations/0001_initial.py` had wrongly contained the `measurements` app's `CustomerMeasurement` model (likely copy-paste in Session 5), leaving Django's migration state for `services` never actually describing `ServiceCatalog`/`OrderServiceBooking`. This was invisible until a `--check --dry-run` was run, since Supabase itself was never affected.
- **Decision:** Replaced `services/0001_initial.py` with the correct Session-5 model shapes, re-pointed `0002_add_booking_fields.py`'s dependencies accordingly, and cleared+re-faked the two affected rows in `django_migrations` for the `services` app. No live Supabase table was altered by this fix.
- **Consequences:** `python manage.py makemigrations --check --dry-run` should be run after any migration touching cross-app foreign keys (e.g. a field in one app referencing a model in another), to catch this class of error early.

## ADR-009: Services joined into order checkout (Session 7b Part 2)
- **Date:** 2026-12-01
- **Status:** Accepted
- **Decision:** `POST /api/services/book/` removed; `POST /api/orders/` now accepts `service_items` alongside `items`, pricing sewing + one stoning/beadwork add-on together, applying wholesale pricing per repeated (service, add-on) pair for approved buyers. `POST /api/services/quote/` prices without saving. A booking's `promised_delivery_date` is set only once payment is confirmed, counting every calendar day from that date using `estimated_days_snapshot`. Admin can directly edit a booking's date/status via `PATCH /api/orders/admin/service-items/<id>/`.

## ADR-010: Style reference photo upload (Session 7b Part 3)
- **Date:** 2026-12-01
- **Status:** Accepted
- **Decision:** Customers upload style-reference photos directly to a backend endpoint (`POST /api/services/bookings/<id>/photos/`), one at a time, stored in a private Supabase bucket (`style-references`), same content-sniffing validation as payment proofs. Cap of 5 photos per booking, 5 MB each. Uploads are blocked once the parent order reaches `cutting_and_sewing` or any later status. Admin views photos via 10-minute signed links (`GET /api/services/admin/bookings/<id>/photos/`).

## ADR-011: Appointment time slots (Session 7b Part 4)
- **Date:** 2026-12-02
- **Status:** Accepted
- **Decision:** Added `AppointmentSettings` (one global, admin-editable row: slot length, clients per slot, open/close time, days open, booking window, minimum notice) and `appointment_datetime` on `customer_measurements`. `POST /api/measurements/appointment/` now requires a specific slot, validated against notice/window rules and checked for availability under a row-level lock on the settings record to prevent double-booking. `GET /api/measurements/appointment-slots/?date=` shows public availability. Admin can edit settings and reschedule/cancel any booking's slot directly.
- **Consequences:** Appointment bookings serialize against each other via the settings-row lock; this is adequate at this shop's scale but not a high-concurrency design.

## ADR-012: Unpaid order expiry (Session 7b Part 5)
- **Date:** 2026-12-02
- **Status:** Accepted
- **Decision:** Unpaid orders expire automatically: Paystack after 2 hours (`PAYSTACK_EXPIRY_HOURS`), manual bank transfer after 24 hours (`MANUAL_EXPIRY_HOURS`), counted from order creation. Orders with an uploaded receipt never expire automatically. Expiry cancels the order, returns its stock, and cancels its service bookings. The sweep runs on every new order, through `POST /api/orders/admin/expire-unpaid/`, and through the `expire_unpaid_orders` management command. A Paystack payment arriving after expiry marks the order paid but leaves it cancelled and logs a "refund needed" warning; there is no refund screen yet.
- **Consequences:** Admins must watch for late Paystack payments until a refund flow exists. A scheduled external trigger is needed once deployed, since the free hosting tier sleeps.

## ADR-012: Unpaid order expiry (Session 7b Part 5)
- **Date:** 2026-12-02
- **Status:** Accepted
- **Decision:** Unpaid orders expire automatically: Paystack after 2 hours (`PAYSTACK_EXPIRY_HOURS`), manual bank transfer after 24 hours (`MANUAL_EXPIRY_HOURS`), counted from order creation. Orders with an uploaded receipt never expire automatically. Expiry cancels the order, returns its stock, and cancels its service bookings. The sweep runs on every new order, through `POST /api/orders/admin/expire-unpaid/`, and through the `expire_unpaid_orders` management command. A Paystack payment arriving after expiry marks the order paid but leaves it cancelled and logs a "refund needed" warning; there is no refund screen yet.
- **Consequences:** Admins must watch for late Paystack payments until a refund flow exists. A scheduled external trigger is needed once deployed, since the free hosting tier sleeps.