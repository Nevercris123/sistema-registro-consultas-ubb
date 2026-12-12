import prisma from '../config/prisma.js';

export const listarEstudiantesService = async (busqueda = '') => {
  const filtro = busqueda.trim();
  return await prisma.estudiante.findMany({
    where: filtro
      ? {
          OR: [
            { rut: { contains: filtro, mode: 'insensitive' } },
            { nombres: { contains: filtro, mode: 'insensitive' } },
            { apellidos: { contains: filtro, mode: 'insensitive' } },
            { email: { contains: filtro, mode: 'insensitive' } },
          ],
        }
      : undefined,
    orderBy: { apellidos: 'asc' },
  });
};

export const crearEstudianteService = async (datos) => {
  const rutExiste = await prisma.estudiante.findUnique({
    where: { rut: datos.rut },
  });
  if (rutExiste) {
    const error = new Error('Ya existe un estudiante registrado con ese RUT.');
    error.statusCode = 400;
    throw error;
  }

  const emailExiste = await prisma.estudiante.findUnique({
    where: { email: datos.email },
  });
  if (emailExiste) {
    const error = new Error('Ya existe un estudiante registrado con ese correo institucional.');
    error.statusCode = 400;
    throw error;
  }

  return await prisma.estudiante.create({ data: datos });
};

export const listarConsultasService = async ({ rol, usuarioId }) => {
  const where = rol === 'COORDINADOR' ? {} : { atendidoPorId: Number(usuarioId) };

  return await prisma.consulta.findMany({
    where,
    include: {
      estudiante: true,
      atendidoPor: {
        select: { id: true, nombre: true, rol: true },
      },
    },
    orderBy: [{ fecha: 'desc' }, { id: 'desc' }],
  });
};

export const registrarConsultaService = async (data, atendidoPorId) => {
  const { estudianteId, medio, motivo, descripcion, respuesta, acuerdos } = data;

  const estudianteExiste = await prisma.estudiante.findUnique({
    where: { id: Number(estudianteId) },
    select: { id: true },
  });

  if (!estudianteExiste) {
    const error = new Error('El estudiante seleccionado no existe.');
    error.statusCode = 404;
    throw error;
  }

  return await prisma.consulta.create({
    data: {
      estudianteId: Number(estudianteId),
      medio,
      motivo,
      descripcion,
      respuesta,
      acuerdos,
      atendidoPorId: Number(atendidoPorId),
    },
    include: {
      estudiante: true,
      atendidoPor: {
        select: { id: true, nombre: true, rol: true },
      },
    },
  });
};