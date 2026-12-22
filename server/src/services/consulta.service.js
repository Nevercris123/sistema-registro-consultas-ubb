import prisma from '../config/prisma.js';
import { MEDIOS_ATENCION, ESTADOS_CONSULTA } from '../schemas/consulta.schemas.js';

const errorHttp = (mensaje, statusCode) => {
  const error = new Error(mensaje);
  error.statusCode = statusCode;
  return error;
};

// Datos del usuario que se exponen al frontend (nunca el password_hash)
const USUARIO_PUBLICO = {
  select: {
    id_usuario: true,
    nombres: true,
    apellido_paterno: true,
    apellido_materno: true,
    rol: { select: { nombre: true } },
  },
};

const INCLUDE_INSCRIPCION = {
  estudiante: { include: { carrera: true, sede: true } },
  seccion: { include: { asignatura: true, carrera: true, periodo: true } },
};

const INCLUDE_CONSULTA = {
  inscripcion: { include: INCLUDE_INSCRIPCION },
  categoria: true,
  usuario: USUARIO_PUBLICO,
};

// ---------- Catálogos para los formularios ----------
export const obtenerCatalogosService = async () => {
  const [categorias, carreras, sedes, secciones] = await Promise.all([
    prisma.categoriaConsulta.findMany({ orderBy: { id_categoria: 'asc' } }),
    prisma.carrera.findMany({ orderBy: { codigo: 'asc' } }),
    prisma.sede.findMany({ orderBy: { nombre: 'asc' } }),
    // Solo secciones del periodo activo: ahí se inscriben los estudiantes nuevos
    prisma.seccionPractica.findMany({
      where: { periodo: { es_activo: true } },
      include: { asignatura: true, carrera: true, periodo: true },
      orderBy: [{ id_carrera: 'asc' }, { id_asignatura: 'asc' }, { numero_seccion: 'asc' }],
    }),
  ]);

  return { categorias, carreras, sedes, secciones, medios: MEDIOS_ATENCION, estados: ESTADOS_CONSULTA };
};

// ---------- Inscripciones (estudiante + sección de práctica) ----------
export const listarInscripcionesService = async (busqueda = '') => {
  const filtro = busqueda.trim();
  return await prisma.inscripcionPractica.findMany({
    where: filtro
      ? {
          estudiante: {
            OR: [
              { rut: { contains: filtro, mode: 'insensitive' } },
              { nombres: { contains: filtro, mode: 'insensitive' } },
              { apellido_paterno: { contains: filtro, mode: 'insensitive' } },
              { apellido_materno: { contains: filtro, mode: 'insensitive' } },
              { correo_institucional: { contains: filtro, mode: 'insensitive' } },
            ],
          },
        }
      : undefined,
    include: INCLUDE_INSCRIPCION,
    orderBy: [
      { estudiante: { apellido_paterno: 'asc' } },
      { estudiante: { nombres: 'asc' } },
      { fecha_inscripcion: 'desc' },
    ],
  });
};

// Crea el estudiante y lo inscribe en la sección indicada (todo o nada).
// Profesor guía: quien registra si es PROFESOR; si es COORDINADOR, los profesores
// asignados a la sección (o el propio coordinador si la sección no tiene ninguno).
export const crearEstudianteService = async ({ estudiante, id_seccion }, usuario) => {
  const [rutExiste, correoExiste] = await Promise.all([
    prisma.estudiante.findUnique({ where: { rut: estudiante.rut }, select: { id_estudiante: true } }),
    prisma.estudiante.findUnique({
      where: { correo_institucional: estudiante.correo_institucional },
      select: { id_estudiante: true },
    }),
  ]);
  if (rutExiste) throw errorHttp('Ya existe un estudiante registrado con ese RUT.', 400);
  if (correoExiste) throw errorHttp('Ya existe un estudiante registrado con ese correo institucional.', 400);

  const [carrera, sede, seccion] = await Promise.all([
    prisma.carrera.findUnique({ where: { id_carrera: estudiante.id_carrera } }),
    prisma.sede.findUnique({ where: { id_sede: estudiante.id_sede } }),
    prisma.seccionPractica.findUnique({
      where: { id_seccion },
      include: { profesores: { select: { id_usuario: true } } },
    }),
  ]);
  if (!carrera) throw errorHttp('La carrera seleccionada no existe.', 400);
  if (!sede) throw errorHttp('La sede seleccionada no existe.', 400);
  if (!seccion) throw errorHttp('La sección de práctica seleccionada no existe.', 400);
  if (seccion.id_carrera !== carrera.id_carrera) {
    throw errorHttp('La sección de práctica no corresponde a la carrera del estudiante.', 400);
  }

  const guias =
    usuario.rol === 'PROFESOR' || seccion.profesores.length === 0
      ? [Number(usuario.id)]
      : seccion.profesores.map((p) => p.id_usuario);

  return await prisma.$transaction(async (tx) => {
    const creado = await tx.estudiante.create({ data: estudiante });
    return await tx.inscripcionPractica.create({
      data: {
        id_estudiante: creado.id_estudiante,
        id_seccion,
        guias: { create: guias.map((id_usuario) => ({ id_usuario })) },
      },
      include: INCLUDE_INSCRIPCION,
    });
  });
};

// ---------- Consultas ----------
export const listarConsultasService = async ({ rol, usuarioId, filtros = {} }) => {
  const where = {
    anulada: false,
    ...(rol === 'COORDINADOR' ? {} : { id_usuario: Number(usuarioId) }),
  };
  const inscripcion = {};

  if (filtros.carrera && filtros.carrera !== 'TODAS') {
    inscripcion.estudiante = { carrera: { codigo: filtros.carrera } };
  }

  if (filtros.practica && filtros.practica !== 'TODAS') {
    inscripcion.seccion = { asignatura: { numero_practica: Number(filtros.practica) } };
  }

  if (Object.keys(inscripcion).length) {
    where.inscripcion = inscripcion;
  }

  if (filtros.id_categoria && filtros.id_categoria !== 'TODOS') {
    where.id_categoria = Number(filtros.id_categoria);
  }

  if (filtros.estado && filtros.estado !== 'TODOS') {
    where.estado = String(filtros.estado).toUpperCase();
  }

  if (filtros.id_usuario && filtros.id_usuario !== 'TODOS' && rol === 'COORDINADOR') {
    where.id_usuario = Number(filtros.id_usuario);
  }

  if (filtros.q && filtros.q.trim()) {
    const q = filtros.q.trim();
    const enEstudiante = (campo) => ({
      inscripcion: { estudiante: { [campo]: { contains: q, mode: 'insensitive' } } },
    });
    where.OR = [
      { descripcion: { contains: q, mode: 'insensitive' } },
      { respuesta: { contains: q, mode: 'insensitive' } },
      { categoria: { nombre: { contains: q, mode: 'insensitive' } } },
      enEstudiante('nombres'),
      enEstudiante('apellido_paterno'),
      enEstudiante('apellido_materno'),
      enEstudiante('rut'),
    ];
  }

  return await prisma.consulta.findMany({
    where,
    include: INCLUDE_CONSULTA,
    orderBy: [{ fecha_hora: 'desc' }, { id_consulta: 'desc' }],
  });
};

export const registrarConsultaService = async (data, idUsuario) => {
  const { id_inscripcion, id_categoria, medio_atencion, descripcion, respuesta, estado } = data;

  const [inscripcion, categoria] = await Promise.all([
    prisma.inscripcionPractica.findUnique({ where: { id_inscripcion }, select: { id_inscripcion: true } }),
    prisma.categoriaConsulta.findUnique({ where: { id_categoria }, select: { id_categoria: true } }),
  ]);
  if (!inscripcion) throw errorHttp('La inscripción de práctica seleccionada no existe.', 404);
  if (!categoria) throw errorHttp('La categoría seleccionada no existe.', 400);

  return await prisma.consulta.create({
    data: {
      id_inscripcion,
      id_categoria,
      medio_atencion,
      descripcion,
      respuesta,
      estado,
      id_usuario: Number(idUsuario),
    },
    include: INCLUDE_CONSULTA,
  });
};

const verificarPermisoConsulta = async (consultaId, usuario) => {
  const id = Number(consultaId);
  if (!Number.isInteger(id) || id <= 0) {
    throw errorHttp('ID de consulta inválido.', 400);
  }

  const consulta = await prisma.consulta.findUnique({ where: { id_consulta: id } });
  if (!consulta || consulta.anulada) {
    throw errorHttp('La consulta no existe o fue anulada.', 404);
  }

  if (usuario.rol !== 'COORDINADOR' && consulta.id_usuario !== Number(usuario.id)) {
    throw errorHttp('No tienes permisos para modificar esta consulta.', 403);
  }

  return consulta;
};

export const actualizarConsultaService = async (consultaId, data, usuario) => {
  const consulta = await verificarPermisoConsulta(consultaId, usuario);

  const categoria = await prisma.categoriaConsulta.findUnique({
    where: { id_categoria: data.id_categoria },
    select: { id_categoria: true },
  });
  if (!categoria) throw errorHttp('La categoría seleccionada no existe.', 400);

  return await prisma.consulta.update({
    where: { id_consulta: consulta.id_consulta },
    data: {
      id_categoria: data.id_categoria,
      medio_atencion: data.medio_atencion,
      descripcion: data.descripcion,
      respuesta: data.respuesta,
      estado: data.estado,
    },
    include: INCLUDE_CONSULTA,
  });
};

// Cambia el estado; si no se indica uno válido, alterna PENDIENTE <-> RESUELTA
export const cambiarEstadoConsultaService = async (consultaId, nuevoEstado, usuario) => {
  const consulta = await verificarPermisoConsulta(consultaId, usuario);
  const solicitado = String(nuevoEstado ?? '').toUpperCase();
  const estado = ESTADOS_CONSULTA.includes(solicitado)
    ? solicitado
    : consulta.estado === 'PENDIENTE'
    ? 'RESUELTA'
    : 'PENDIENTE';

  return await prisma.consulta.update({
    where: { id_consulta: consulta.id_consulta },
    data: { estado },
    include: INCLUDE_CONSULTA,
  });
};

// Borrado lógico: la consulta se oculta de la bitácora pero se conserva para auditoría
export const anularConsultaService = async (consultaId, usuario) => {
  const consulta = await verificarPermisoConsulta(consultaId, usuario);

  return await prisma.consulta.update({
    where: { id_consulta: consulta.id_consulta },
    data: { anulada: true },
  });
};
