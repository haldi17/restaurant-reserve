-- CreateEnum
CREATE TYPE "PaymentMethodType" AS ENUM ('cash', 'pos_card', 'online');

-- CreateEnum
CREATE TYPE "PaymentFeature" AS ENUM ('reservation', 'order');

-- CreateTable
CREATE TABLE "PaymentGateway" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PaymentGateway_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PaymentMethodFeature" (
    "id" TEXT NOT NULL,
    "paymentMethodId" TEXT NOT NULL,
    "feature" "PaymentFeature" NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PaymentMethodFeature_pkey" PRIMARY KEY ("id")
);

-- AlterTable PaymentMethod: add type (default cash) and paymentGatewayId
ALTER TABLE "PaymentMethod" ADD COLUMN "type" "PaymentMethodType" NOT NULL DEFAULT 'cash';
ALTER TABLE "PaymentMethod" ADD COLUMN "paymentGatewayId" TEXT;

-- AlterTable Payment: add paymentMethodId and gatewaySlug
ALTER TABLE "Payment" ADD COLUMN "paymentMethodId" TEXT;
ALTER TABLE "Payment" ADD COLUMN "gatewaySlug" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "PaymentGateway_slug_key" ON "PaymentGateway"("slug");

-- CreateIndex
CREATE INDEX "PaymentMethod_paymentGatewayId_idx" ON "PaymentMethod"("paymentGatewayId");

-- CreateIndex
CREATE INDEX "PaymentMethod_type_idx" ON "PaymentMethod"("type");

-- CreateIndex
CREATE UNIQUE INDEX "PaymentMethodFeature_paymentMethodId_feature_key" ON "PaymentMethodFeature"("paymentMethodId", "feature");

-- CreateIndex
CREATE INDEX "PaymentMethodFeature_feature_idx" ON "PaymentMethodFeature"("feature");

-- CreateIndex
CREATE INDEX "PaymentMethodFeature_paymentMethodId_idx" ON "PaymentMethodFeature"("paymentMethodId");

-- CreateIndex
CREATE INDEX "Payment_gatewaySlug_idx" ON "Payment"("gatewaySlug");

-- AddForeignKey PaymentMethod -> PaymentGateway
ALTER TABLE "PaymentMethod" ADD CONSTRAINT "PaymentMethod_paymentGatewayId_fkey" FOREIGN KEY ("paymentGatewayId") REFERENCES "PaymentGateway"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey PaymentMethodFeature -> PaymentMethod
ALTER TABLE "PaymentMethodFeature" ADD CONSTRAINT "PaymentMethodFeature_paymentMethodId_fkey" FOREIGN KEY ("paymentMethodId") REFERENCES "PaymentMethod"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey Payment -> PaymentMethod
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_paymentMethodId_fkey" FOREIGN KEY ("paymentMethodId") REFERENCES "PaymentMethod"("id") ON DELETE SET NULL ON UPDATE CASCADE;
