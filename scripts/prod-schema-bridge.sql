-- Prod cutover bridge: cavo-reserve → cavo-next
-- Idempotent. Safe with 0 Payment rows; remaps obsolete enum values before drop.
-- Do NOT run DROP TYPE "PaymentMethod" after the PaymentMethod *table* exists
-- (Postgres also creates a composite type with the same name for tables).

-- ---------------------------------------------------------------------------
-- 1) Drop card-to-card columns (frees enum "PaymentMethod" for DROP TYPE)
-- ---------------------------------------------------------------------------
ALTER TABLE "Payment" DROP COLUMN IF EXISTS method;
ALTER TABLE "Payment" DROP COLUMN IF EXISTS "receiptImageUrl";
ALTER TABLE "Payment" DROP COLUMN IF EXISTS "transferReference";
ALTER TABLE "Payment" DROP COLUMN IF EXISTS "submittedAt";
ALTER TABLE "Payment" DROP COLUMN IF EXISTS "reviewedById";
ALTER TABLE "Payment" DROP COLUMN IF EXISTS "reviewedAt";
ALTER TABLE "Payment" DROP COLUMN IF EXISTS "reviewNote";

-- ---------------------------------------------------------------------------
-- 2) Drop enum "PaymentMethod" only (not the table composite type)
-- ---------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname = 'public'
      AND t.typname = 'PaymentMethod'
      AND t.typtype = 'e'
  ) THEN
    DROP TYPE "PaymentMethod";
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- 3) Remap roles / payment statuses that cavo-next schema does not keep
-- ---------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_enum e
    JOIN pg_type t ON t.oid = e.enumtypid
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname = 'public' AND t.typname = 'UserRole' AND e.enumlabel = 'customer_club'
  ) THEN
    EXECUTE 'UPDATE "User" SET role = ''client''::"UserRole" WHERE role::text = ''customer_club''';
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_enum e
    JOIN pg_type t ON t.oid = e.enumtypid
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname = 'public' AND t.typname = 'PaymentStatus' AND e.enumlabel = 'pending_review'
  ) THEN
    EXECUTE 'UPDATE "Payment" SET status = ''unpaid''::"PaymentStatus" WHERE status::text = ''pending_review''';
    IF EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'Reservation' AND column_name = 'paymentStatus'
    ) THEN
      EXECUTE 'UPDATE "Reservation" SET "paymentStatus" = ''unpaid''::"PaymentStatus" WHERE "paymentStatus"::text = ''pending_review''';
    END IF;
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- 4) Expand UserRole for next (additive; keep customer_club until step 5)
-- ---------------------------------------------------------------------------
ALTER TYPE "UserRole" ADD VALUE IF NOT EXISTS 'pos';
ALTER TYPE "UserRole" ADD VALUE IF NOT EXISTS 'kitchen';
ALTER TYPE "UserRole" ADD VALUE IF NOT EXISTS 'courier_admin';
ALTER TYPE "UserRole" ADD VALUE IF NOT EXISTS 'courier';

-- ---------------------------------------------------------------------------
-- 5) Rebuild UserRole without customer_club (if still present)
-- ---------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_enum e
    JOIN pg_type t ON t.oid = e.enumtypid
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname = 'public' AND t.typname = 'UserRole' AND e.enumlabel = 'customer_club'
  ) THEN
    CREATE TYPE "UserRole_new" AS ENUM (
      'admin', 'staff', 'pos', 'kitchen', 'client', 'courier_admin', 'courier'
    );

    ALTER TABLE "User" ALTER COLUMN role DROP DEFAULT;
    ALTER TABLE "User"
      ALTER COLUMN role TYPE "UserRole_new"
      USING (
        CASE
          WHEN role::text = 'customer_club' THEN 'client'::"UserRole_new"
          ELSE role::text::"UserRole_new"
        END
      );

    DROP TYPE "UserRole";
    ALTER TYPE "UserRole_new" RENAME TO "UserRole";
    ALTER TABLE "User" ALTER COLUMN role SET DEFAULT 'client'::"UserRole";
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- 6) Rebuild PaymentStatus without pending_review (if still present)
-- ---------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_enum e
    JOIN pg_type t ON t.oid = e.enumtypid
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname = 'public' AND t.typname = 'PaymentStatus' AND e.enumlabel = 'pending_review'
  ) THEN
    CREATE TYPE "PaymentStatus_new" AS ENUM ('unpaid', 'paid', 'failed', 'refunded');

    ALTER TABLE "Payment" ALTER COLUMN status DROP DEFAULT;
    ALTER TABLE "Payment"
      ALTER COLUMN status TYPE "PaymentStatus_new"
      USING (
        CASE
          WHEN status::text = 'pending_review' THEN 'unpaid'::"PaymentStatus_new"
          ELSE status::text::"PaymentStatus_new"
        END
      );

    IF EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'Reservation' AND column_name = 'paymentStatus'
    ) THEN
      ALTER TABLE "Reservation" ALTER COLUMN "paymentStatus" DROP DEFAULT;
      ALTER TABLE "Reservation"
        ALTER COLUMN "paymentStatus" TYPE "PaymentStatus_new"
        USING (
          CASE
            WHEN "paymentStatus"::text = 'pending_review' THEN 'unpaid'::"PaymentStatus_new"
            ELSE "paymentStatus"::text::"PaymentStatus_new"
          END
        );
    END IF;

    DROP TYPE "PaymentStatus";
    ALTER TYPE "PaymentStatus_new" RENAME TO "PaymentStatus";

    ALTER TABLE "Payment" ALTER COLUMN status SET DEFAULT 'unpaid'::"PaymentStatus";
    IF EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'Reservation' AND column_name = 'paymentStatus'
    ) THEN
      ALTER TABLE "Reservation" ALTER COLUMN "paymentStatus" SET DEFAULT 'unpaid'::"PaymentStatus";
    END IF;
  END IF;
END $$;
