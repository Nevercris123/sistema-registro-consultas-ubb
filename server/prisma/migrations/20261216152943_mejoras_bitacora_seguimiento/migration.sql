-- CreateEnum
CREATE TYPE "EstadoConsulta" AS ENUM ('PENDIENTE', 'RESUELTA');

-- AlterTable
ALTER TABLE "Consulta" ADD COLUMN     "actualizadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "anulada" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "estado" "EstadoConsulta" NOT NULL DEFAULT 'RESUELTA';

-- CreateIndex
CREATE INDEX "Consulta_fecha_idx" ON "Consulta"("fecha");

-- CreateIndex
CREATE INDEX "Consulta_estado_idx" ON "Consulta"("estado");

-- CreateIndex
CREATE INDEX "Consulta_estudianteId_idx" ON "Consulta"("estudianteId");
