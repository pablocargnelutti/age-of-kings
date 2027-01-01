-- AlterTable
ALTER TABLE "buildings" ADD COLUMN     "workers" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "cities" ADD COLUMN     "stock_counted_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- CreateTable
CREATE TABLE "city_stock" (
    "city_id" UUID NOT NULL,
    "resource" TEXT NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "city_stock_pkey" PRIMARY KEY ("city_id","resource")
);

-- AddForeignKey
ALTER TABLE "city_stock" ADD CONSTRAINT "city_stock_city_id_fkey" FOREIGN KEY ("city_id") REFERENCES "cities"("id") ON DELETE CASCADE ON UPDATE CASCADE;
