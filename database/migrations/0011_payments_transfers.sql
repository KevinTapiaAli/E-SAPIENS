CREATE TABLE IF NOT EXISTS payment_transfers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL,
    course_id UUID NOT NULL,
    enrollment_id UUID NULL,
    amount NUMERIC(10, 2) NOT NULL CHECK (amount >= 0),
    currency VARCHAR(10) NOT NULL DEFAULT 'BOB',
    payment_method VARCHAR(30) NOT NULL DEFAULT 'BANK_TRANSFER',
    bank_reference VARCHAR(100) UNIQUE,
    receipt_filename VARCHAR(255) NULL,
    receipt_mime_type VARCHAR(100) NULL,
    receipt_data BYTEA NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    rejection_reason TEXT NULL,
    reviewed_by UUID NULL,
    reviewed_at TIMESTAMPTZ NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_payment_transfers_user ON payment_transfers(user_id);
CREATE INDEX IF NOT EXISTS idx_payment_transfers_status ON payment_transfers(status);
