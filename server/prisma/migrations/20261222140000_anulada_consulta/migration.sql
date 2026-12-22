-- AlterTable
ALTER TABLE "consulta" ADD COLUMN     "anulada" BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex
CREATE INDEX "consulta_anulada_idx" ON "consulta"("anulada");

