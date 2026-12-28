-- CreateTable
CREATE TABLE "player_research" (
    "player_id" UUID NOT NULL,
    "research" TEXT NOT NULL,
    "building_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finished_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "player_research_pkey" PRIMARY KEY ("player_id","research")
);

-- CreateIndex
CREATE INDEX "player_research_building_id_idx" ON "player_research"("building_id");

-- AddForeignKey
ALTER TABLE "player_research" ADD CONSTRAINT "player_research_player_id_fkey" FOREIGN KEY ("player_id") REFERENCES "players"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "player_research" ADD CONSTRAINT "player_research_building_id_fkey" FOREIGN KEY ("building_id") REFERENCES "buildings"("id") ON DELETE SET NULL ON UPDATE CASCADE;
