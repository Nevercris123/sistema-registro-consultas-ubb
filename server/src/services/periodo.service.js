import prisma from '../config/prisma.js';

const errorHttp = (mensaje, statusCode) => {
  const error = new Error(mensaje);
  error.statusCode = statusCode;
  return error;
};

const convertirErrorPrisma = (error) => {
  if (error.code === 'P2002') {
    return errorHttp('Ya existe un período académico para ese año y semestre.', 409);
  }
  if (error.code === 'P2003') {
    return errorHttp('No se puede eliminar el período porque tiene secciones asociadas.', 409);
  }
  if (error.code === 'P2025') {
    return errorHttp('El período académico no existe.', 404);
  }
  if (error.code === 'P2034') {
    return errorHttp('El período activo fue modificado simultáneamente. Intenta nuevamente.', 409);
  }
  return error;
};

const conErroresPeriodo = async (operacion) => {
  try {
    return await operacion();
  } catch (error) {
    throw convertirErrorPrisma(error);
  }
};

const opcionesTransaccionSerializable = { isolationLevel: 'Serializable' };

const validarSinCruceDeFechas = async (tx, fecha_inicio, fecha_fin, excluirId) => {
  const periodoEnConflicto = await tx.periodoAcademico.findFirst({
    where: {
      ...(excluirId ? { id_periodo: { not: excluirId } } : {}),
      fecha_inicio: { lte: fecha_fin },
      fecha_fin: { gte: fecha_inicio },
    },
    select: { codigo: true },
  });

  if (periodoEnConflicto) {
    throw errorHttp(
      `Las fechas se superponen con el período académico ${periodoEnConflicto.codigo}.`,
      409
    );
  }
};

export const listarPeriodosService = () =>
  prisma.periodoAcademico.findMany({
    orderBy: [{ anio: 'desc' }, { semestre: 'desc' }],
  });

export const obtenerPeriodoService = async (id) => {
  const periodo = await prisma.periodoAcademico.findUnique({ where: { id_periodo: id } });
  if (!periodo) throw errorHttp('El período académico no existe.', 404);
  return periodo;
};

export const crearPeriodoService = (datos) =>
  conErroresPeriodo(async () => {
    return prisma.$transaction(async (tx) => {
      await validarSinCruceDeFechas(tx, datos.fecha_inicio, datos.fecha_fin);

      const periodoActivo = await tx.periodoAcademico.findFirst({
        where: { es_activo: true },
        select: { id_periodo: true },
      });
      const activar = datos.es_activo || !periodoActivo;

      if (activar) {
        await tx.periodoAcademico.updateMany({ data: { es_activo: false } });
      }

      return tx.periodoAcademico.create({
        data: { ...datos, es_activo: activar },
      });
    }, opcionesTransaccionSerializable);
  });

export const actualizarPeriodoService = (id, datos) =>
  conErroresPeriodo(() =>
    prisma.$transaction(async (tx) => {
      const actual = await tx.periodoAcademico.findUnique({ where: { id_periodo: id } });
      if (!actual) throw errorHttp('El período académico no existe.', 404);

      if (datos.anio !== actual.anio || datos.semestre !== actual.semestre) {
        throw errorHttp('El año y el semestre de un período no se pueden modificar.', 400);
      }

      if (datos.es_activo === false && actual.es_activo) {
        throw errorHttp('Activa otro período antes de desactivar el período actual.', 400);
      }

      await validarSinCruceDeFechas(tx, datos.fecha_inicio, datos.fecha_fin, id);

      const { es_activo, ...datosPeriodo } = datos;
      if (es_activo === true) {
        await tx.periodoAcademico.updateMany({ data: { es_activo: false } });
      }

      return tx.periodoAcademico.update({
        where: { id_periodo: id },
        data: {
          ...datosPeriodo,
          ...(es_activo !== undefined ? { es_activo } : {}),
        },
      });
    }, opcionesTransaccionSerializable)
  );

export const activarPeriodoService = (id) =>
  conErroresPeriodo(() =>
    prisma.$transaction(async (tx) => {
      const periodo = await tx.periodoAcademico.findUnique({ where: { id_periodo: id } });
      if (!periodo) throw errorHttp('El período académico no existe.', 404);
      if (periodo.es_activo) return periodo;

      await tx.periodoAcademico.updateMany({ data: { es_activo: false } });
      return tx.periodoAcademico.update({
        where: { id_periodo: id },
        data: { es_activo: true },
      });
    }, opcionesTransaccionSerializable)
  );

export const eliminarPeriodoService = (id) =>
  conErroresPeriodo(() =>
    prisma.$transaction(async (tx) => {
      const periodo = await tx.periodoAcademico.findUnique({
        where: { id_periodo: id },
        include: { secciones: { select: { id_seccion: true }, take: 1 } },
      });
      if (!periodo) throw errorHttp('El período académico no existe.', 404);
      if (periodo.es_activo) {
        throw errorHttp('No se puede eliminar el período activo. Activa otro período primero.', 409);
      }
      if (periodo.secciones.length > 0) {
        throw errorHttp('No se puede eliminar el período porque tiene secciones asociadas.', 409);
      }

      await tx.periodoAcademico.delete({ where: { id_periodo: id } });
    }, opcionesTransaccionSerializable)
  );
