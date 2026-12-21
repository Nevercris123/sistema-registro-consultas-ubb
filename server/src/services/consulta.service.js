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

export const listarConsultasService = async ({ rol, usuarioId, filtros = {} }) => {
  const where = {
    anulada: false,
    ...(rol === 'COORDINADOR' ? {} : { atendidoPorId: Number(usuarioId) }),
  };

  if (filtros.carrera && filtros.carrera !== 'TODAS') {
    where.estudiante = { ...where.estudiante, carrera: filtros.carrera };
  }

  if (filtros.practica && filtros.practica !== 'TODAS') {
    where.estudiante = { ...where.estudiante, practica: filtros.practica };
  }

  if (filtros.motivo && filtros.motivo !== 'TODOS') {
    where.motivo = filtros.motivo;
  }

  if (filtros.estado && filtros.estado !== 'TODOS') {
    where.estado = filtros.estado;
  }

  if (filtros.atendidoPorId && filtros.atendidoPorId !== 'TODOS' && rol === 'COORDINADOR') {
    where.atendidoPorId = Number(filtros.atendidoPorId);
  }

  if (filtros.q && filtros.q.trim()) {
    const q = filtros.q.trim();
    where.OR = [
      { motivo: { contains: q, mode: 'insensitive' } },
      { descripcion: { contains: q, mode: 'insensitive' } },
      { acuerdos: { contains: q, mode: 'insensitive' } },
      { estudiante: { nombres: { contains: q, mode: 'insensitive' } } },
      { estudiante: { apellidos: { contains: q, mode: 'insensitive' } } },
      { estudiante: { rut: { contains: q, mode: 'insensitive' } } },
    ];
  }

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
  const { estudianteId, medio, motivo, descripcion, respuesta, acuerdos, estado } = data;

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
      estado,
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

const verificarPermisoConsulta = async (consultaId, usuario) => {
  const id = Number(consultaId);
  if (!Number.isInteger(id) || id <= 0) {
    const error = new Error('ID de consulta inválido.');
    error.statusCode = 400;
    throw error;
  }

  const consulta = await prisma.consulta.findUnique({ where: { id } });
  if (!consulta || consulta.anulada) {
    const error = new Error('La consulta no existe o fue anulada.');
    error.statusCode = 404;
    throw error;
  }

  if (usuario.rol !== 'COORDINADOR' && consulta.atendidoPorId !== Number(usuario.id)) {
    const error = new Error('No tienes permisos para modificar esta consulta.');
    error.statusCode = 403;
    throw error;
  }

  return consulta;
};

export const actualizarConsultaService = async (consultaId, data, usuario) => {
  const consulta = await verificarPermisoConsulta(consultaId, usuario);

  return await prisma.consulta.update({
    where: { id: consulta.id },
    data: {
      medio: data.medio,
      motivo: data.motivo,
      descripcion: data.descripcion,
      respuesta: data.respuesta,
      acuerdos: data.acuerdos,
      estado: data.estado,
    },
    include: {
      estudiante: true,
      atendidoPor: {
        select: { id: true, nombre: true, rol: true },
      },
    },
  });
};

export const cambiarEstadoConsultaService = async (consultaId, nuevoEstado, usuario) => {
  const consulta = await verificarPermisoConsulta(consultaId, usuario);
  const estadoValido = ['PENDIENTE', 'RESUELTA'].includes(String(nuevoEstado).toUpperCase())
    ? String(nuevoEstado).toUpperCase()
    : consulta.estado === 'PENDIENTE'
    ? 'RESUELTA'
    : 'PENDIENTE';

  return await prisma.consulta.update({
    where: { id: consulta.id },
    data: { estado: estadoValido },
    include: {
      estudiante: true,
      atendidoPor: {
        select: { id: true, nombre: true, rol: true },
      },
    },
  });
};

export const anularConsultaService = async (consultaId, usuario) => {
  const consulta = await verificarPermisoConsulta(consultaId, usuario);

  return await prisma.consulta.update({
    where: { id: consulta.id },
    data: { anulada: true },
  });
};