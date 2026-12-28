-- CreateTable
CREATE TABLE "city_items" (
    "city_id" UUID NOT NULL,
    "item" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,

    CONSTRAINT "city_items_pkey" PRIMARY KEY ("city_id","item")
);

-- CreateTable
CREATE TABLE "craft_orders" (
    "building_id" UUID NOT NULL,
    "item" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "started_at" TIMESTAMPTZ(3) NOT NULL,
    "seconds_each" INTEGER NOT NULL,

    CONSTRAINT "craft_orders_pkey" PRIMARY KEY ("building_id")
);

-- AddForeignKey
ALTER TABLE "city_items" ADD CONSTRAINT "city_items_city_id_fkey" FOREIGN KEY ("city_id") REFERENCES "cities"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "craft_orders" ADD CONSTRAINT "craft_orders_building_id_fkey" FOREIGN KEY ("building_id") REFERENCES "buildings"("id") ON DELETE CASCADE ON UPDATE CASCADE;
