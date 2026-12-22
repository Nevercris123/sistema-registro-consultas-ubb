-- =====================================================================
-- Migración al modelo relacional (22 tablas).
-- Reemplaza por completo la estructura anterior (Usuario, Estudiante,
-- Consulta): los datos previos se eliminan y se recargan con el seed.
-- =====================================================================

-- DropTable (estructura anterior)
DROP TABLE IF EXISTS "Consulta";
DROP TABLE IF EXISTS "Estudiante";
DROP TABLE IF EXISTS "Usuario";

-- DropEnum (estructura anterior)
DROP TYPE IF EXISTS "EstadoConsulta";
DROP TYPE IF EXISTS "MedioAtencion";
DROP TYPE IF EXISTS "TipoPractica";
DROP TYPE IF EXISTS "Carrera";
DROP TYPE IF EXISTS "RolUsuario";


-- CreateEnum
CREATE TYPE "MedioAtencion" AS ENUM ('PRESENCIAL', 'VIDEOLLAMADA', 'CORREO', 'OTRO');

-- CreateEnum
CREATE TYPE "EstadoInscripcion" AS ENUM ('EN_CURSO', 'APROBADA', 'REPROBADA', 'RETIRADA');

-- CreateEnum
CREATE TYPE "TipoReunion" AS ENUM ('INDIVIDUAL', 'GRUPAL');

-- CreateEnum
CREATE TYPE "ResponsableAcuerdo" AS ENUM ('ESTUDIANTE', 'PROFESOR', 'COORDINADOR');

-- CreateEnum
CREATE TYPE "EstadoAcuerdo" AS ENUM ('PENDIENTE', 'CUMPLIDO', 'VENCIDO');

-- CreateTable
CREATE TABLE "rol" (
    "id_rol" SERIAL NOT NULL,
    "nombre" TEXT NOT NULL,
    "descripcion" TEXT,

    CONSTRAINT "rol_pkey" PRIMARY KEY ("id_rol")
);

-- CreateTable
CREATE TABLE "usuario" (
    "id_usuario" SERIAL NOT NULL,
    "rut" TEXT NOT NULL,
    "nombres" TEXT NOT NULL,
    "apellido_paterno" TEXT NOT NULL,
    "apellido_materno" TEXT,
    "correo_institucional" TEXT NOT NULL,
    "telefono" TEXT,
    "password_hash" TEXT NOT NULL,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "fecha_creacion" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "id_rol" INTEGER NOT NULL,

    CONSTRAINT "usuario_pkey" PRIMARY KEY ("id_usuario")
);

-- CreateTable
CREATE TABLE "carrera" (
    "id_carrera" SERIAL NOT NULL,
    "codigo" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,

    CONSTRAINT "carrera_pkey" PRIMARY KEY ("id_carrera")
);

-- CreateTable
CREATE TABLE "sede" (
    "id_sede" SERIAL NOT NULL,
    "nombre" TEXT NOT NULL,

    CONSTRAINT "sede_pkey" PRIMARY KEY ("id_sede")
);

-- CreateTable
CREATE TABLE "estudiante" (
    "id_estudiante" SERIAL NOT NULL,
    "rut" TEXT NOT NULL,
    "nombres" TEXT NOT NULL,
    "apellido_paterno" TEXT NOT NULL,
    "apellido_materno" TEXT,
    "correo_institucional" TEXT NOT NULL,
    "telefono" TEXT,
    "codigo_plan" TEXT NOT NULL,
    "anio_ingreso" INTEGER NOT NULL,
    "id_carrera" INTEGER NOT NULL,
    "id_sede" INTEGER NOT NULL,

    CONSTRAINT "estudiante_pkey" PRIMARY KEY ("id_estudiante")
);

-- CreateTable
CREATE TABLE "periodo_academico" (
    "id_periodo" SERIAL NOT NULL,
    "codigo" TEXT NOT NULL,
    "anio" INTEGER NOT NULL,
    "semestre" INTEGER NOT NULL,
    "fecha_inicio" DATE NOT NULL,
    "fecha_fin" DATE NOT NULL,
    "es_activo" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "periodo_academico_pkey" PRIMARY KEY ("id_periodo")
);

-- CreateTable
CREATE TABLE "asignatura_practica" (
    "id_asignatura" SERIAL NOT NULL,
    "codigo" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "numero_practica" INTEGER NOT NULL,

    CONSTRAINT "asignatura_practica_pkey" PRIMARY KEY ("id_asignatura")
);

-- CreateTable
CREATE TABLE "seccion_practica" (
    "id_seccion" SERIAL NOT NULL,
    "numero_seccion" INTEGER NOT NULL,
    "id_carrera" INTEGER NOT NULL,
    "id_asignatura" INTEGER NOT NULL,
    "id_periodo" INTEGER NOT NULL,

    CONSTRAINT "seccion_practica_pkey" PRIMARY KEY ("id_seccion")
);

-- CreateTable
CREATE TABLE "empresa" (
    "id_empresa" SERIAL NOT NULL,
    "rut_empresa" TEXT NOT NULL,
    "razon_social" TEXT NOT NULL,
    "direccion" TEXT,
    "telefono" TEXT,

    CONSTRAINT "empresa_pkey" PRIMARY KEY ("id_empresa")
);

-- CreateTable
CREATE TABLE "supervisor_externo" (
    "id_supervisor" SERIAL NOT NULL,
    "nombre_completo" TEXT NOT NULL,
    "cargo" TEXT,
    "correo" TEXT NOT NULL,
    "telefono" TEXT,
    "id_empresa" INTEGER NOT NULL,

    CONSTRAINT "supervisor_externo_pkey" PRIMARY KEY ("id_supervisor")
);

-- CreateTable
CREATE TABLE "inscripcion_practica" (
    "id_inscripcion" SERIAL NOT NULL,
    "fecha_inscripcion" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "nombre_proyecto" TEXT,
    "descripcion_proyecto" TEXT,
    "estado" "EstadoInscripcion" NOT NULL DEFAULT 'EN_CURSO',
    "id_estudiante" INTEGER NOT NULL,
    "id_seccion" INTEGER NOT NULL,
    "id_empresa" INTEGER,
    "id_supervisor" INTEGER,

    CONSTRAINT "inscripcion_practica_pkey" PRIMARY KEY ("id_inscripcion")
);

-- CreateTable
CREATE TABLE "categoria_consulta" (
    "id_categoria" SERIAL NOT NULL,
    "nombre" TEXT NOT NULL,
    "descripcion" TEXT,

    CONSTRAINT "categoria_consulta_pkey" PRIMARY KEY ("id_categoria")
);

-- CreateTable
CREATE TABLE "consulta" (
    "id_consulta" SERIAL NOT NULL,
    "fecha_hora" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "medio_atencion" "MedioAtencion" NOT NULL DEFAULT 'PRESENCIAL',
    "descripcion" TEXT NOT NULL,
    "respuesta" TEXT,
    "id_inscripcion" INTEGER NOT NULL,
    "id_usuario" INTEGER NOT NULL,
    "id_categoria" INTEGER NOT NULL,

    CONSTRAINT "consulta_pkey" PRIMARY KEY ("id_consulta")
);

-- CreateTable
CREATE TABLE "reunion" (
    "id_reunion" SERIAL NOT NULL,
    "fecha_hora" TIMESTAMP(3) NOT NULL,
    "duracion_minutos" INTEGER,
    "tipo" "TipoReunion" NOT NULL,
    "minuta" TEXT,
    "id_usuario" INTEGER NOT NULL,

    CONSTRAINT "reunion_pkey" PRIMARY KEY ("id_reunion")
);

-- CreateTable
CREATE TABLE "acuerdo" (
    "id_acuerdo" SERIAL NOT NULL,
    "descripcion" TEXT NOT NULL,
    "responsable" "ResponsableAcuerdo" NOT NULL,
    "fecha_limite" DATE NOT NULL,
    "estado" "EstadoAcuerdo" NOT NULL DEFAULT 'PENDIENTE',
    "fecha_cumplimiento" DATE,
    "id_reunion" INTEGER NOT NULL,

    CONSTRAINT "acuerdo_pkey" PRIMARY KEY ("id_acuerdo")
);

-- CreateTable
CREATE TABLE "tipo_observacion" (
    "id_tipo_observacion" SERIAL NOT NULL,
    "nombre" TEXT NOT NULL,
    "descripcion" TEXT,

    CONSTRAINT "tipo_observacion_pkey" PRIMARY KEY ("id_tipo_observacion")
);

-- CreateTable
CREATE TABLE "observacion" (
    "id_observacion" SERIAL NOT NULL,
    "fecha_hora" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "contenido" TEXT NOT NULL,
    "id_inscripcion" INTEGER NOT NULL,
    "id_usuario" INTEGER NOT NULL,
    "id_tipo_observacion" INTEGER NOT NULL,

    CONSTRAINT "observacion_pkey" PRIMARY KEY ("id_observacion")
);

-- CreateTable
CREATE TABLE "asignado_a" (
    "id_usuario" INTEGER NOT NULL,
    "id_seccion" INTEGER NOT NULL,
    "fecha_asignacion" DATE NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "asignado_a_pkey" PRIMARY KEY ("id_usuario","id_seccion")
);

-- CreateTable
CREATE TABLE "guia" (
    "id_usuario" INTEGER NOT NULL,
    "id_inscripcion" INTEGER NOT NULL,

    CONSTRAINT "guia_pkey" PRIMARY KEY ("id_usuario","id_inscripcion")
);

-- CreateTable
CREATE TABLE "participa" (
    "id_inscripcion" INTEGER NOT NULL,
    "id_reunion" INTEGER NOT NULL,

    CONSTRAINT "participa_pkey" PRIMARY KEY ("id_inscripcion","id_reunion")
);

-- CreateTable
CREATE TABLE "asiste" (
    "id_usuario" INTEGER NOT NULL,
    "id_reunion" INTEGER NOT NULL,

    CONSTRAINT "asiste_pkey" PRIMARY KEY ("id_usuario","id_reunion")
);

-- CreateTable
CREATE TABLE "concurre" (
    "id_supervisor" INTEGER NOT NULL,
    "id_reunion" INTEGER NOT NULL,

    CONSTRAINT "concurre_pkey" PRIMARY KEY ("id_supervisor","id_reunion")
);

-- CreateIndex
CREATE UNIQUE INDEX "rol_nombre_key" ON "rol"("nombre");

-- CreateIndex
CREATE UNIQUE INDEX "usuario_rut_key" ON "usuario"("rut");

-- CreateIndex
CREATE UNIQUE INDEX "usuario_correo_institucional_key" ON "usuario"("correo_institucional");

-- CreateIndex
CREATE INDEX "usuario_id_rol_idx" ON "usuario"("id_rol");

-- CreateIndex
CREATE UNIQUE INDEX "carrera_codigo_key" ON "carrera"("codigo");

-- CreateIndex
CREATE UNIQUE INDEX "sede_nombre_key" ON "sede"("nombre");

-- CreateIndex
CREATE UNIQUE INDEX "estudiante_rut_key" ON "estudiante"("rut");

-- CreateIndex
CREATE UNIQUE INDEX "estudiante_correo_institucional_key" ON "estudiante"("correo_institucional");

-- CreateIndex
CREATE INDEX "estudiante_id_carrera_idx" ON "estudiante"("id_carrera");

-- CreateIndex
CREATE INDEX "estudiante_id_sede_idx" ON "estudiante"("id_sede");

-- CreateIndex
CREATE UNIQUE INDEX "periodo_academico_codigo_key" ON "periodo_academico"("codigo");

-- CreateIndex
CREATE UNIQUE INDEX "asignatura_practica_codigo_key" ON "asignatura_practica"("codigo");

-- CreateIndex
CREATE INDEX "seccion_practica_id_asignatura_idx" ON "seccion_practica"("id_asignatura");

-- CreateIndex
CREATE INDEX "seccion_practica_id_periodo_idx" ON "seccion_practica"("id_periodo");

-- CreateIndex
CREATE UNIQUE INDEX "seccion_practica_id_carrera_id_asignatura_id_periodo_numero_key" ON "seccion_practica"("id_carrera", "id_asignatura", "id_periodo", "numero_seccion");

-- CreateIndex
CREATE UNIQUE INDEX "empresa_rut_empresa_key" ON "empresa"("rut_empresa");

-- CreateIndex
CREATE INDEX "supervisor_externo_id_empresa_idx" ON "supervisor_externo"("id_empresa");

-- CreateIndex
CREATE INDEX "inscripcion_practica_id_seccion_idx" ON "inscripcion_practica"("id_seccion");

-- CreateIndex
CREATE INDEX "inscripcion_practica_id_empresa_idx" ON "inscripcion_practica"("id_empresa");

-- CreateIndex
CREATE INDEX "inscripcion_practica_id_supervisor_idx" ON "inscripcion_practica"("id_supervisor");

-- CreateIndex
CREATE UNIQUE INDEX "inscripcion_practica_id_estudiante_id_seccion_key" ON "inscripcion_practica"("id_estudiante", "id_seccion");

-- CreateIndex
CREATE UNIQUE INDEX "categoria_consulta_nombre_key" ON "categoria_consulta"("nombre");

-- CreateIndex
CREATE INDEX "consulta_fecha_hora_idx" ON "consulta"("fecha_hora");

-- CreateIndex
CREATE INDEX "consulta_id_inscripcion_idx" ON "consulta"("id_inscripcion");

-- CreateIndex
CREATE INDEX "consulta_id_usuario_idx" ON "consulta"("id_usuario");

-- CreateIndex
CREATE INDEX "consulta_id_categoria_idx" ON "consulta"("id_categoria");

-- CreateIndex
CREATE INDEX "reunion_id_usuario_idx" ON "reunion"("id_usuario");

-- CreateIndex
CREATE INDEX "reunion_fecha_hora_idx" ON "reunion"("fecha_hora");

-- CreateIndex
CREATE INDEX "acuerdo_id_reunion_idx" ON "acuerdo"("id_reunion");

-- CreateIndex
CREATE INDEX "acuerdo_estado_idx" ON "acuerdo"("estado");

-- CreateIndex
CREATE UNIQUE INDEX "tipo_observacion_nombre_key" ON "tipo_observacion"("nombre");

-- CreateIndex
CREATE INDEX "observacion_id_inscripcion_idx" ON "observacion"("id_inscripcion");

-- CreateIndex
CREATE INDEX "observacion_id_usuario_idx" ON "observacion"("id_usuario");

-- CreateIndex
CREATE INDEX "observacion_id_tipo_observacion_idx" ON "observacion"("id_tipo_observacion");

-- CreateIndex
CREATE INDEX "asignado_a_id_seccion_idx" ON "asignado_a"("id_seccion");

-- CreateIndex
CREATE INDEX "guia_id_inscripcion_idx" ON "guia"("id_inscripcion");

-- CreateIndex
CREATE INDEX "participa_id_reunion_idx" ON "participa"("id_reunion");

-- CreateIndex
CREATE INDEX "asiste_id_reunion_idx" ON "asiste"("id_reunion");

-- CreateIndex
CREATE INDEX "concurre_id_reunion_idx" ON "concurre"("id_reunion");

-- AddForeignKey
ALTER TABLE "usuario" ADD CONSTRAINT "usuario_id_rol_fkey" FOREIGN KEY ("id_rol") REFERENCES "rol"("id_rol") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "estudiante" ADD CONSTRAINT "estudiante_id_carrera_fkey" FOREIGN KEY ("id_carrera") REFERENCES "carrera"("id_carrera") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "estudiante" ADD CONSTRAINT "estudiante_id_sede_fkey" FOREIGN KEY ("id_sede") REFERENCES "sede"("id_sede") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "seccion_practica" ADD CONSTRAINT "seccion_practica_id_carrera_fkey" FOREIGN KEY ("id_carrera") REFERENCES "carrera"("id_carrera") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "seccion_practica" ADD CONSTRAINT "seccion_practica_id_asignatura_fkey" FOREIGN KEY ("id_asignatura") REFERENCES "asignatura_practica"("id_asignatura") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "seccion_practica" ADD CONSTRAINT "seccion_practica_id_periodo_fkey" FOREIGN KEY ("id_periodo") REFERENCES "periodo_academico"("id_periodo") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "supervisor_externo" ADD CONSTRAINT "supervisor_externo_id_empresa_fkey" FOREIGN KEY ("id_empresa") REFERENCES "empresa"("id_empresa") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inscripcion_practica" ADD CONSTRAINT "inscripcion_practica_id_estudiante_fkey" FOREIGN KEY ("id_estudiante") REFERENCES "estudiante"("id_estudiante") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inscripcion_practica" ADD CONSTRAINT "inscripcion_practica_id_seccion_fkey" FOREIGN KEY ("id_seccion") REFERENCES "seccion_practica"("id_seccion") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inscripcion_practica" ADD CONSTRAINT "inscripcion_practica_id_empresa_fkey" FOREIGN KEY ("id_empresa") REFERENCES "empresa"("id_empresa") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inscripcion_practica" ADD CONSTRAINT "inscripcion_practica_id_supervisor_fkey" FOREIGN KEY ("id_supervisor") REFERENCES "supervisor_externo"("id_supervisor") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "consulta" ADD CONSTRAINT "consulta_id_inscripcion_fkey" FOREIGN KEY ("id_inscripcion") REFERENCES "inscripcion_practica"("id_inscripcion") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "consulta" ADD CONSTRAINT "consulta_id_usuario_fkey" FOREIGN KEY ("id_usuario") REFERENCES "usuario"("id_usuario") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "consulta" ADD CONSTRAINT "consulta_id_categoria_fkey" FOREIGN KEY ("id_categoria") REFERENCES "categoria_consulta"("id_categoria") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reunion" ADD CONSTRAINT "reunion_id_usuario_fkey" FOREIGN KEY ("id_usuario") REFERENCES "usuario"("id_usuario") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "acuerdo" ADD CONSTRAINT "acuerdo_id_reunion_fkey" FOREIGN KEY ("id_reunion") REFERENCES "reunion"("id_reunion") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "observacion" ADD CONSTRAINT "observacion_id_inscripcion_fkey" FOREIGN KEY ("id_inscripcion") REFERENCES "inscripcion_practica"("id_inscripcion") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "observacion" ADD CONSTRAINT "observacion_id_usuario_fkey" FOREIGN KEY ("id_usuario") REFERENCES "usuario"("id_usuario") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "observacion" ADD CONSTRAINT "observacion_id_tipo_observacion_fkey" FOREIGN KEY ("id_tipo_observacion") REFERENCES "tipo_observacion"("id_tipo_observacion") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "asignado_a" ADD CONSTRAINT "asignado_a_id_usuario_fkey" FOREIGN KEY ("id_usuario") REFERENCES "usuario"("id_usuario") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "asignado_a" ADD CONSTRAINT "asignado_a_id_seccion_fkey" FOREIGN KEY ("id_seccion") REFERENCES "seccion_practica"("id_seccion") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "guia" ADD CONSTRAINT "guia_id_usuario_fkey" FOREIGN KEY ("id_usuario") REFERENCES "usuario"("id_usuario") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "guia" ADD CONSTRAINT "guia_id_inscripcion_fkey" FOREIGN KEY ("id_inscripcion") REFERENCES "inscripcion_practica"("id_inscripcion") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "participa" ADD CONSTRAINT "participa_id_inscripcion_fkey" FOREIGN KEY ("id_inscripcion") REFERENCES "inscripcion_practica"("id_inscripcion") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "participa" ADD CONSTRAINT "participa_id_reunion_fkey" FOREIGN KEY ("id_reunion") REFERENCES "reunion"("id_reunion") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "asiste" ADD CONSTRAINT "asiste_id_usuario_fkey" FOREIGN KEY ("id_usuario") REFERENCES "usuario"("id_usuario") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "asiste" ADD CONSTRAINT "asiste_id_reunion_fkey" FOREIGN KEY ("id_reunion") REFERENCES "reunion"("id_reunion") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "concurre" ADD CONSTRAINT "concurre_id_supervisor_fkey" FOREIGN KEY ("id_supervisor") REFERENCES "supervisor_externo"("id_supervisor") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "concurre" ADD CONSTRAINT "concurre_id_reunion_fkey" FOREIGN KEY ("id_reunion") REFERENCES "reunion"("id_reunion") ON DELETE CASCADE ON UPDATE CASCADE;

