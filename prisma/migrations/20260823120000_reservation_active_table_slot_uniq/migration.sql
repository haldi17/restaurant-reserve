-- Partial unique: one active booking per table per calendar day + sans.
-- Reservation.date is stored as UTC noon of the civil YYYY-MM-DD so DATE(date) matches.
CREATE UNIQUE INDEX IF NOT EXISTS reservation_active_table_slot_uniq
ON "Reservation" ("tableId", (DATE("date")), sans)
WHERE "tableId" IS NOT NULL
  AND status IN ('pending', 'confirmed', 'seated', 'payment_completed');
