-- Changes applied manually in Supabase during sessions 3-7
ALTER TABLE users ALTER COLUMN phone_e164 DROP NOT NULL;

ALTER TABLE service_catalog
    ADD COLUMN IF NOT EXISTS wholesale_price_ngn DECIMAL(12,2) NULL,
    ADD COLUMN IF NOT EXISTS wholesale_min_qty INT NULL;

ALTER TABLE order_service_bookings
    ADD COLUMN IF NOT EXISTS user_id BIGINT REFERENCES users(id) ON DELETE CASCADE,
    ADD COLUMN IF NOT EXISTS service_id BIGINT REFERENCES service_catalog(id),
    ADD COLUMN IF NOT EXISTS status VARCHAR(20) NOT NULL DEFAULT 'pending',
    ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
ALTER TABLE order_service_bookings ALTER COLUMN order_id DROP NOT NULL;