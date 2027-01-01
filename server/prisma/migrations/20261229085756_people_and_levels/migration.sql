-- CreateEnum
CREATE TYPE "TaskKind" AS ENUM ('work', 'research', 'craft', 'training');

-- AlterTable
ALTER TABLE "buildings" ADD COLUMN     "level" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN     "upgrade_finished_at" TIMESTAMPTZ(3),
ADD COLUMN     "upgrade_started_at" TIMESTAMPTZ(3);

-- CreateTable
CREATE TABLE "people" (
    "id" UUID NOT NULL,
    "city_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "tool" TEXT,
    "task" "TaskKind",
    "building_id" UUID,
    "task_skill" TEXT,
    "training" TEXT,
    "task_started_at" TIMESTAMPTZ(3),
    "task_ends_at" TIMESTAMPTZ(3),

    CONSTRAINT "people_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "person_experience" (
    "person_id" UUID NOT NULL,
    "skill" TEXT NOT NULL,
    "minutes" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "person_experience_pkey" PRIMARY KEY ("person_id","skill")
);

-- CreateIndex
CREATE INDEX "people_city_id_idx" ON "people"("city_id");

-- CreateIndex
CREATE INDEX "people_building_id_idx" ON "people"("building_id");

-- AddForeignKey
ALTER TABLE "people" ADD CONSTRAINT "people_city_id_fkey" FOREIGN KEY ("city_id") REFERENCES "cities"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "people" ADD CONSTRAINT "people_building_id_fkey" FOREIGN KEY ("building_id") REFERENCES "buildings"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "person_experience" ADD CONSTRAINT "person_experience_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "people"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- The cities that already exist get their 10 people, and the ones who worked go on working in the same building.
WITH "names" AS (
    SELECT "cities"."id" AS "city_id", "cities"."stock_counted_at", "name",
        row_number() OVER (PARTITION BY "cities"."id" ORDER BY random()) AS "place"
    FROM "cities"
    CROSS JOIN unnest(ARRAY[
        'Ada', 'Alma', 'Bruno', 'Clara', 'Dario', 'Edith', 'Elio', 'Flora', 'Gaspar', 'Greta',
        'Hugo', 'Ines', 'Ivo', 'Jana', 'Lena', 'Lucas', 'Marta', 'Milo', 'Nadia', 'Oscar',
        'Petra', 'Rolf', 'Sara', 'Simon', 'Teo', 'Vera', 'Walter', 'Yara'
    ]) AS "name"
), "jobs" AS (
    SELECT "id", "city_id", "workers", sum("workers") OVER (PARTITION BY "city_id" ORDER BY "id") AS "last"
    FROM "buildings"
    WHERE "workers" > 0
)
INSERT INTO "people" ("id", "city_id", "name", "task", "building_id", "task_started_at")
SELECT gen_random_uuid(), "names"."city_id", "names"."name",
    CASE WHEN "jobs"."id" IS NOT NULL THEN 'work'::"TaskKind" END,
    "jobs"."id",
    CASE WHEN "jobs"."id" IS NOT NULL THEN "names"."stock_counted_at" END
FROM "names"
LEFT JOIN "jobs" ON "jobs"."city_id" = "names"."city_id"
    AND "names"."place" > "jobs"."last" - "jobs"."workers"
    AND "names"."place" <= "jobs"."last"
WHERE "names"."place" <= 10;

-- AlterTable
ALTER TABLE "buildings" DROP COLUMN "workers";
