-- CreateEnum
CREATE TYPE "EstadoConsulta" AS ENUM ('PENDIENTE', 'RESUELTA');

-- AlterTable
ALTER TABLE "consulta" ADD COLUMN     "estado" "EstadoConsulta" NOT NULL DEFAULT 'PENDIENTE';

-- CreateIndex
CREATE INDEX "consulta_estado_idx" ON "consulta"("estado");


-- Las consultas existentes que ya tienen respuesta quedan como resueltas
UPDATE "consulta" SET "estado" = 'RESUELTA' WHERE "respuesta" IS NOT NULL;
