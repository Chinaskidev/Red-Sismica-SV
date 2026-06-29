-- CreateEnum
CREATE TYPE "tipo_necesidad" AS ENUM ('ATRAPADO', 'MEDICO', 'AGUA', 'COMIDA', 'REFUGIO', 'DESAPARECIDO', 'OTRO');

-- CreateEnum
CREATE TYPE "estado_reporte" AS ENUM ('ACTIVO', 'EN_ATENCION', 'RESUELTO');

-- CreateEnum
CREATE TYPE "fuente_reporte" AS ENUM ('WEB', 'SMS');

-- CreateTable
CREATE TABLE "reportes" (
    "id" TEXT NOT NULL,
    "creado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizado_en" TIMESTAMP(3) NOT NULL,
    "lat" DOUBLE PRECISION,
    "lng" DOUBLE PRECISION,
    "texto_ubicacion" TEXT,
    "tipo" "tipo_necesidad" NOT NULL,
    "descripcion" TEXT,
    "cantidad_personas" INTEGER,
    "estado" "estado_reporte" NOT NULL DEFAULT 'ACTIVO',
    "fuente" "fuente_reporte" NOT NULL DEFAULT 'WEB',
    "telefono" TEXT,
    "hash_ip" TEXT,

    CONSTRAINT "reportes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "reportes_estado_idx" ON "reportes"("estado");

-- CreateIndex
CREATE INDEX "reportes_tipo_idx" ON "reportes"("tipo");

-- CreateIndex
CREATE INDEX "reportes_creado_en_idx" ON "reportes"("creado_en");
