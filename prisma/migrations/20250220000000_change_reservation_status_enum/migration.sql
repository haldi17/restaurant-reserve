-- Add new enum values to ReservationStatus (run one at a time if needed)
ALTER TYPE "ReservationStatus" ADD VALUE 'seated';
ALTER TYPE "ReservationStatus" ADD VALUE 'payment_completed';

-- Migrate existing 'completed' reservations to 'payment_completed'
UPDATE "Reservation" SET status = 'payment_completed' WHERE status = 'completed';

-- PostgreSQL: to remove 'completed' from the enum we need to recreate the type.
-- Create new enum type without 'completed'
CREATE TYPE "ReservationStatus_new" AS ENUM ('pending', 'confirmed', 'seated', 'payment_completed', 'cancelled');

-- Update the column to use the new type
ALTER TABLE "Reservation" ALTER COLUMN "status" TYPE "ReservationStatus_new" USING ("status"::text::"ReservationStatus_new");

-- Drop old enum and rename new one
DROP TYPE "ReservationStatus";
ALTER TYPE "ReservationStatus_new" RENAME TO "ReservationStatus";
