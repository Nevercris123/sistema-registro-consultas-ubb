import prisma from '../config/prisma.js';
import { CORREO_ALUMNO_REGEX, MAX_CORREO, validarEstudianteParaCarga, validarNumeroSeccion } from '../schemas/consulta.schemas.js';
import { formatearRut, rutEsValido } from '../utils/rut.js';
import { parsearArchivoInscripciones } from '../utils/archivo-inscripciones.js';
import { ValidationError } from '../utils/errores.js';

const errorHttp = (mensaje, statusCode, errores) => {
  const error = new Error(mensaje);
  error.statusCode = statusCode;
  if (errores) error.errores = errores;
  return error;
};

const transaccionSerializable = {
  isolationLevel: 'Serializable',
  maxWait: 10_000,
  timeout: 60_000,
};

const INCLUDE_INSCRIPCION = {
  estudiante: { include: { carrera: true, sede: true } },
  seccion: { include: { asignatura: true, carrera: true, periodo: true } },
  empresa: true,
  supervisor: true,
  guias: {
    include: {
      usuario: {
        select: {
          id_usuario: true,
          nombres: true,
          apellido_paterno: true,
          apellido_materno: true,
          correo_institucional: true,
        },
      },
    },
  },
};

const normalizarTexto = (valor) => String(valor ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
const CAMPOS_ESTUDIANTE = [
  'nombres', 'apellido_paterno', 'apellido_materno', 'correo_institucional',
  'telefono', 'codigo_plan', 'anio_ingreso', 'id_carrera', 'id_sede',
];
const camposDistintos = (existente, recibido, campos) =>
  campos.filter((campo) => normalizarTexto(existente[campo]) !== normalizarTexto(recibido[campo]));

export const buscarEstudianteParaInscripcionService = async (rut) => {
  if (typeof rut !== 'string' ||
    !/^(?:\d{7,8}-?[\dkK]|\d{1,2}\.\d{3}\.\d{3}-[\dkK])$/.test(rut.trim()) ||
    !rutEsValido(rut.trim())) {
    throw errorHttp('Ingresa un RUT de estudiante válido.', 400);
  }
  return prisma.estudiante.findUnique({
    where: { rut: formatearRut(rut.trim()) },
    select: {
      rut: true, nombres: true, apellido_paterno: true, apellido_materno: true,
      correo_institucional: true, telefono: true, codigo_plan: true, anio_ingreso: true,
      id_carrera: true, id_sede: true,
    },
  });
};

export const verificarCorreoEstudianteService = async (correo) => {
  if (typeof correo !== 'string' || !CORREO_ALUMNO_REGEX.test(correo.trim()) ||
    correo.trim().length > MAX_CORREO) {
    throw errorHttp('Ingresa un correo institucional de estudiante válido.', 400);
  }
  const estudiante = await prisma.estudiante.findUnique({
    where: { correo_institucional: correo.trim().toLowerCase() },
    select: { id_estudiante: true },
  });
  return Boolean(estudiante);
};

export const sugerirEstudiantesParaInscripcionService = async (prefijo) => {
  if (typeof prefijo !== 'string' || !/^\d{4,8}[\dKk]?$/.test(prefijo)) {
    throw errorHttp('Ingresa entre 4 y 9 caracteres válidos del RUT.', 400);
  }
  const limpio = prefijo.toUpperCase();
  const prefijos = [7, 8].filter((largo) => limpio.length <= largo + 1).map((largo) => {
    const cuerpo = limpio.slice(0, largo);
    let formato = '';
    for (let i = 0; i < cuerpo.length; i++) {
      if (i > 0 && (largo - i) % 3 === 0) formato += '.';
      formato += cuerpo[i];
    }
    return limpio.length > largo ? `${formato}-${limpio.slice(largo)}` : formato;
  });
  return prisma.estudiante.findMany({
    where: { OR: prefijos.map((inicio) => ({ rut: { startsWith: inicio, mode: 'insensitive' } })) },
    select: { rut: true, nombres: true, apellido_paterno: true, apellido_materno: true },
    orderBy: { rut: 'asc' },
    take: 8,
  });
};

export const obtenerCatalogosInscripcionService = async () => {
  const [carreras, sedes, periodos, secciones, profesores] = await Promise.all([
    prisma.carrera.findMany({ orderBy: { nombre: 'asc' } }),
    prisma.sede.findMany({ orderBy: { nombre: 'asc' } }),
    prisma.periodoAcademico.findMany({ orderBy: [{ anio: 'desc' }, { semestre: 'desc' }] }),
    prisma.seccionPractica.findMany({
      include: { asignatura: true },
      orderBy: [{ id_periodo: 'desc' }, { numero_seccion: 'asc' }],
    }),
    prisma.usuario.findMany({
      where: { activo: true, rol: { nombre: 'PROFESOR' } },
      select: {
        id_usuario: true,
        nombres: true,
        apellido_paterno: true,
        apellido_materno: true,
        correo_institucional: true,
      },
      orderBy: [{ apellido_paterno: 'asc' }, { nombres: 'asc' }],
    }),
  ]);
  return { carreras, sedes, periodos, secciones, profesores };
};

const obtenerGuias = async (tx, idsSolicitados, profesoresSeccion, usuario, numeroFila) => {
  let ids = idsSolicitados;

  if (usuario.rol === 'PROFESOR') {
    const idUsuario = Number(usuario.id);
    if (ids.length && ids.some((id) => id !== idUsuario)) {
      throw errorHttp('Un profesor solo puede asignarse a sí mismo como guía.', 403);
    }
    ids = [idUsuario];
  } else if (ids.length === 0) {
    ids = profesoresSeccion.map((profesor) => profesor.id_usuario);
  }

  ids = [...new Set(ids.map(Number))];
  if (!ids.length) {
    throw errorHttp('Debes asignar al menos un profesor guía a la inscripción.', 400, numeroFila && [
      { fila: numeroFila, campo: 'profesores_guias', mensaje: 'Debes asignar al menos un profesor guía.' },
    ]);
  }

  const profesores = await tx.usuario.findMany({
    where: { id_usuario: { in: ids }, activo: true, rol: { nombre: 'PROFESOR' } },
    select: { id_usuario: true },
  });
  if (profesores.length !== ids.length) {
    throw errorHttp('Uno o más profesores guía no existen, están inactivos o no tienen el rol PROFESOR.', 400);
  }
  return ids;
};

const obtenerEstudiante = async (tx, datosEstudiante) => {
  const [porRut, porCorreo] = await Promise.all([
    tx.estudiante.findUnique({ where: { rut: datosEstudiante.rut } }),
    tx.estudiante.findUnique({ where: { correo_institucional: datosEstudiante.correo_institucional } }),
  ]);

  if (porRut || porCorreo) {
    if (!porRut || !porCorreo || porRut.id_estudiante !== porCorreo.id_estudiante) {
      const conflictos = [];
      if (porRut) conflictos.push('El RUT ya está registrado con otro correo.');
      if (porCorreo) conflictos.push('El correo ya está registrado con otro RUT.');
      throw errorHttp(conflictos.join(' '), 409);
    }
    const diferencias = camposDistintos(porRut, datosEstudiante, CAMPOS_ESTUDIANTE);
    if (diferencias.length) {
      throw errorHttp(`Los datos del estudiante registrado no coinciden: ${diferencias.join(', ')}.`, 409);
    }
    return porRut;
  }

  return tx.estudiante.create({ data: datosEstudiante });
};

const guardarEmpresa = async (tx, datosEmpresa, numeroFila, cache) => {
  if (!datosEmpresa) return null;
  const existente = cache?.get(datosEmpresa.rut_empresa) ??
    await tx.empresa.findUnique({ where: { rut_empresa: datosEmpresa.rut_empresa } });
  if (existente) {
    const campos = ['razon_social', 'direccion', 'telefono'].filter((campo) =>
      datosEmpresa[campo] && normalizarTexto(existente[campo]) !== normalizarTexto(datosEmpresa[campo])
    );
    if (campos.length) {
      throw errorHttp(
        `La empresa ya existe con datos diferentes: ${campos.join(', ')}.`,
        409,
        numeroFila && [{ fila: numeroFila, campo: 'empresa', mensaje: `Datos diferentes: ${campos.join(', ')}.` }]
      );
    }
    cache?.set(datosEmpresa.rut_empresa, existente);
    return existente;
  }
  const creada = await tx.empresa.create({ data: datosEmpresa });
  cache?.set(datosEmpresa.rut_empresa, creada);
  return creada;
};

const guardarSupervisor = async (tx, datosSupervisor, empresa, numeroFila, cache) => {
  if (!datosSupervisor) return null;
  if (!empresa) {
    throw errorHttp('Debes proporcionar una empresa para asociar al supervisor externo.', 400, numeroFila && [
      { fila: numeroFila, campo: 'supervisor', mensaje: 'El supervisor requiere datos de empresa.' },
    ]);
  }

  const cacheKey = `${empresa.id_empresa}:${datosSupervisor.correo}`;
  let existente = cache?.get(cacheKey);
  if (!existente) {
    const encontrados = await tx.supervisorExterno.findMany({
      where: { correo: datosSupervisor.correo, id_empresa: empresa.id_empresa },
      take: 2,
    });
    if (encontrados.length > 1) {
      throw errorHttp('Hay supervisores duplicados con el mismo correo para esta empresa.', 409,
        numeroFila && [{ fila: numeroFila, campo: 'supervisor_correo', mensaje: 'Hay supervisores duplicados para esta empresa.' }]);
    }
    existente = encontrados[0];
  }
  if (existente) {
    const campos = ['nombre_completo', 'cargo', 'telefono'].filter((campo) =>
      datosSupervisor[campo] && normalizarTexto(existente[campo]) !== normalizarTexto(datosSupervisor[campo])
    );
    if (campos.length) {
      throw errorHttp(
        `El supervisor ya existe con datos diferentes: ${campos.join(', ')}.`,
        409,
        numeroFila && [{ fila: numeroFila, campo: 'supervisor_correo', mensaje: `Datos diferentes: ${campos.join(', ')}.` }]
      );
    }
    cache?.set(cacheKey, existente);
    return existente;
  }

  const creado = await tx.supervisorExterno.create({
    data: { ...datosSupervisor, id_empresa: empresa.id_empresa },
  });
  cache?.set(cacheKey, creado);
  return creado;
};

const crearInscripcionTx = async (tx, datos, usuario, numeroFila) => {
  const [carrera, sede] = await Promise.all([
    tx.carrera.findUnique({ where: { id_carrera: datos.estudiante.id_carrera }, select: { id_carrera: true } }),
    tx.sede.findUnique({ where: { id_sede: datos.estudiante.id_sede }, select: { id_sede: true } }),
  ]);
  if (!carrera) throw errorHttp('La carrera seleccionada no existe.', 400);
  if (!sede) throw errorHttp('La sede seleccionada no existe.', 400);

  let idSeccion = datos.id_seccion;
  if (datos.seccion) {
    const [periodo, asignaturas] = await Promise.all([
      tx.periodoAcademico.findUnique({ where: { id_periodo: datos.seccion.id_periodo } }),
      tx.asignaturaPractica.findMany({ where: { numero_practica: datos.seccion.practica } }),
    ]);
    if (!periodo) throw errorHttp('El período académico seleccionado no existe.', 400);
    if (asignaturas.length !== 1) {
      throw errorHttp('La práctica seleccionada no tiene una asignatura única configurada.', 400);
    }
    const clave = {
      id_carrera: datos.estudiante.id_carrera,
      id_asignatura: asignaturas[0].id_asignatura,
      id_periodo: datos.seccion.id_periodo,
      numero_seccion: datos.seccion.numero_seccion,
    };
    const creada = await tx.seccionPractica.upsert({
      where: { id_carrera_id_asignatura_id_periodo_numero_seccion: clave },
      update: {},
      create: clave,
    });
    idSeccion = creada.id_seccion;
  }
  const seccion = await tx.seccionPractica.findUnique({
    where: { id_seccion: idSeccion },
    include: { asignatura: true, profesores: { select: { id_usuario: true } } },
  });
  if (!seccion) throw errorHttp('La sección de práctica seleccionada no existe.', 400);
  if (seccion.id_carrera !== datos.estudiante.id_carrera) {
    throw errorHttp('La sección de práctica no corresponde a la carrera del estudiante.', 400);
  }

  const idsGuias = await obtenerGuias(
    tx,
    datos.id_profesores_guias ?? [],
    seccion.profesores,
    usuario,
    numeroFila
  );
  const estudiante = await obtenerEstudiante(tx, datos.estudiante);
  const duplicada = await tx.inscripcionPractica.findFirst({
    where: {
      id_estudiante: estudiante.id_estudiante,
      seccion: { id_periodo: seccion.id_periodo, asignatura: { numero_practica: seccion.asignatura.numero_practica } },
    },
    select: { id_inscripcion: true },
  });
  if (duplicada) {
    throw errorHttp('El estudiante ya está inscrito en esta práctica y período.', 409);
  }
  const empresa = await guardarEmpresa(tx, datos.empresa, numeroFila);
  const supervisor = await guardarSupervisor(tx, datos.supervisor, empresa, numeroFila);

  return tx.inscripcionPractica.create({
    data: {
      id_estudiante: estudiante.id_estudiante,
      id_seccion: idSeccion,
      id_empresa: empresa?.id_empresa ?? null,
      id_supervisor: supervisor?.id_supervisor ?? null,
      nombre_proyecto: datos.nombre_proyecto,
      descripcion_proyecto: datos.descripcion_proyecto,
      guias: { create: idsGuias.map((id_usuario) => ({ id_usuario })) },
    },
    include: INCLUDE_INSCRIPCION,
  });
};

export const crearEstudianteService = async (datos, usuario) => {
  try {
    return await prisma.$transaction(
      (tx) => crearInscripcionTx(tx, datos, usuario),
      transaccionSerializable
    );
  } catch (error) {
    if (error.code === 'P2002') {
      throw errorHttp('La inscripción entró en conflicto con datos ya registrados.', 409);
    }
    if (error.code === 'P2034') {
      throw errorHttp('La inscripción entró en conflicto con otra operación. Intenta nuevamente.', 409);
    }
    throw error;
  }
};

export const listarInscripcionesService = async (busqueda = '', usuario) => {
  const filtro = busqueda.trim();
  return prisma.inscripcionPractica.findMany({
    where: {
      ...(usuario.rol === 'PROFESOR' ? { guias: { some: { id_usuario: Number(usuario.id) } } } : {}),
      ...(filtro ? {
          estudiante: {
            OR: [
              { rut: { contains: filtro, mode: 'insensitive' } },
              { nombres: { contains: filtro, mode: 'insensitive' } },
              { apellido_paterno: { contains: filtro, mode: 'insensitive' } },
              { apellido_materno: { contains: filtro, mode: 'insensitive' } },
              { correo_institucional: { contains: filtro, mode: 'insensitive' } },
            ],
          },
        } : {}),
    },
    include: INCLUDE_INSCRIPCION,
    orderBy: [
      { estudiante: { apellido_paterno: 'asc' } },
      { estudiante: { nombres: 'asc' } },
      { fecha_inscripcion: 'desc' },
    ],
  });
};

export const listarInscripcionesPaginadasService = async (filtros, usuario) => {
  const { q, pagina, porPagina, idCarrera, idPeriodo, practica, numeroSeccion } = filtros;
  const terminos = q ? q.split(/\s+/) : [];
  const rutSinFormato = /^[\d.kK-]+$/.test(q) ? q.replace(/[.-]/g, '') : '';
  const busquedaRut = [{ estudiante: { rut: { contains: q, mode: 'insensitive' } } }];
  if (/^\d{7,8}[\dKk]$/.test(rutSinFormato)) {
    busquedaRut.push({ estudiante: { rut: { contains: formatearRut(rutSinFormato), mode: 'insensitive' } } });
  }
  const where = {
    ...(usuario.rol === 'PROFESOR' ? { guias: { some: { id_usuario: Number(usuario.id) } } } : {}),
    ...(q ? {
      OR: [
        ...busquedaRut,
        { estudiante: { AND: terminos.map((termino) => ({
          OR: ['nombres', 'apellido_paterno', 'apellido_materno'].map((campo) => ({
            [campo]: { contains: termino, mode: 'insensitive' },
          })),
        })) } },
      ],
    } : {}),
    ...((idCarrera || idPeriodo || practica || numeroSeccion) ? {
      seccion: {
        ...(idCarrera ? { id_carrera: idCarrera } : {}),
        ...(idPeriodo ? { id_periodo: idPeriodo } : {}),
        ...(practica ? { asignatura: { numero_practica: practica } } : {}),
        ...(numeroSeccion ? { numero_seccion: numeroSeccion } : {}),
      },
    } : {}),
  };

  return prisma.$transaction(async (tx) => {
    const total = await tx.inscripcionPractica.count({ where });
    const totalPaginas = Math.max(1, Math.ceil(total / porPagina));
    const paginaActual = Math.min(pagina, totalPaginas);
    const inscripciones = await tx.inscripcionPractica.findMany({
      where,
      include: INCLUDE_INSCRIPCION,
      orderBy: [
        { estudiante: { apellido_paterno: 'asc' } },
        { estudiante: { nombres: 'asc' } },
        { fecha_inscripcion: 'desc' },
        { id_inscripcion: 'asc' },
      ],
      skip: (paginaActual - 1) * porPagina,
      take: porPagina,
    });
    return {
      data: inscripciones,
      paginacion: { pagina: paginaActual, por_pagina: porPagina, total, total_paginas: totalPaginas },
    };
  }, { isolationLevel: 'RepeatableRead' });
};

export const actualizarInscripcionService = async (id, datos, usuario) => {
  try {
    return await prisma.$transaction(async (tx) => {
      const actual = await tx.inscripcionPractica.findUnique({
        where: { id_inscripcion: id },
        include: {
          estudiante: true,
          seccion: { include: { asignatura: true } },
          _count: { select: { consultas: true, reuniones: true, observaciones: true } },
        },
      });
      if (!actual) throw errorHttp('La inscripción no existe.', 404);

      const seccion = await tx.seccionPractica.findUnique({
        where: { id_seccion: datos.id_seccion },
        include: { asignatura: true, profesores: { select: { id_usuario: true } } },
      });
      if (!seccion) throw errorHttp('La sección de práctica seleccionada no existe.', 400);
      if (seccion.id_carrera !== actual.estudiante.id_carrera) {
        throw errorHttp('La sección no corresponde a la carrera del estudiante.', 400);
      }
      const cambiaPracticaOPeriodo = seccion.id_periodo !== actual.seccion.id_periodo ||
        seccion.asignatura.numero_practica !== actual.seccion.asignatura.numero_practica;
      if (cambiaPracticaOPeriodo &&
        (actual._count.consultas || actual._count.reuniones || actual._count.observaciones)) {
        throw errorHttp('No se puede cambiar la práctica o el período de una inscripción con historial asociado.', 409);
      }

      const duplicada = await tx.inscripcionPractica.findFirst({
        where: {
          id_inscripcion: { not: id },
          id_estudiante: actual.id_estudiante,
          seccion: {
            id_periodo: seccion.id_periodo,
            asignatura: { numero_practica: seccion.asignatura.numero_practica },
          },
        },
        select: { id_inscripcion: true },
      });
      if (duplicada) throw errorHttp('El estudiante ya está inscrito en esta práctica y período.', 409);

      const idsGuias = await obtenerGuias(tx, datos.id_profesores_guias, seccion.profesores, usuario);
      const empresa = await guardarEmpresa(tx, datos.empresa);
      const supervisor = await guardarSupervisor(tx, datos.supervisor, empresa);
      return tx.inscripcionPractica.update({
        where: { id_inscripcion: id },
        data: {
          id_seccion: seccion.id_seccion,
          id_empresa: empresa?.id_empresa ?? null,
          id_supervisor: supervisor?.id_supervisor ?? null,
          nombre_proyecto: datos.nombre_proyecto,
          descripcion_proyecto: datos.descripcion_proyecto,
          guias: { deleteMany: {}, create: idsGuias.map((id_usuario) => ({ id_usuario })) },
        },
        include: INCLUDE_INSCRIPCION,
      });
    }, transaccionSerializable);
  } catch (error) {
    if (error.code === 'P2002' || error.code === 'P2034') {
      throw errorHttp('La inscripción entró en conflicto con otra operación. Revisa los datos e intenta nuevamente.', 409);
    }
    throw error;
  }
};

const errorDeFila = (fila, campo, mensaje) => ({ fila, campo, mensaje });

const prepararFilas = async (tx, filas, usuario) => {
  const [carreras, sedes, periodos, asignaturas, profesores] = await Promise.all([
    tx.carrera.findMany(),
    tx.sede.findMany(),
    tx.periodoAcademico.findMany(),
    tx.asignaturaPractica.findMany(),
    tx.usuario.findMany({
      where: { activo: true, rol: { nombre: 'PROFESOR' } },
      select: { id_usuario: true, correo_institucional: true },
    }),
  ]);

  const carreraPorCodigo = new Map(carreras.map((carrera) => [normalizarTexto(carrera.codigo), carrera]));
  const sedePorNombre = new Map(sedes.map((sede) => [normalizarTexto(sede.nombre), sede]));
  const periodoPorCodigo = new Map(periodos.map((periodo) => [periodo.codigo.toLowerCase(), periodo]));
  const profesorPorCorreo = new Map(profesores.map((profesor) => [
    profesor.correo_institucional.toLowerCase(),
    profesor,
  ]));
  const profesorActual = usuario.rol === 'PROFESOR'
    ? profesores.find((profesor) => profesor.id_usuario === Number(usuario.id))
    : null;
  if (usuario.rol === 'PROFESOR' && !profesorActual) {
    throw errorHttp('Tu cuenta de profesor no está activa o ya no tiene el rol PROFESOR.', 403);
  }

  const preparados = [];
  const errores = [];

  for (const fila of filas) {
    const numeroFila = fila._fila;
    const carrera = carreraPorCodigo.get(normalizarTexto(fila.carrera_codigo));
    const sede = sedePorNombre.get(normalizarTexto(fila.sede));
    const periodo = periodoPorCodigo.get(normalizarTexto(fila.periodo));
    const practica = Number(fila.practica);
    const asignaturasPractica = asignaturas.filter((asignatura) => asignatura.numero_practica === practica);
    const asignatura = asignaturasPractica[0];
    const erroresFila = [];

    if (!carrera) erroresFila.push(errorDeFila(numeroFila, 'carrera_codigo', 'La carrera no existe.'));
    if (!sede) erroresFila.push(errorDeFila(numeroFila, 'sede', 'La sede no existe.'));
    if (!periodo) erroresFila.push(errorDeFila(numeroFila, 'periodo', 'El período académico no existe.'));
    if (!Number.isInteger(practica) || ![1, 2].includes(practica) || asignaturasPractica.length !== 1) {
      erroresFila.push(errorDeFila(numeroFila, 'practica', 'La práctica debe ser 1 o 2 y tener una asignatura única configurada.'));
    }

    let numeroSeccion;
    try {
      numeroSeccion = validarNumeroSeccion(String(fila.numero_seccion ?? '').trim() === '' ? 1 : fila.numero_seccion);
    } catch (error) {
      if (!(error instanceof ValidationError)) throw error;
      erroresFila.push(errorDeFila(numeroFila, error.field, error.message));
    }

    const correosGuias = String(fila.profesores_guias ?? '')
      .split('|')
      .map((correo) => correo.trim().toLowerCase())
      .filter(Boolean);
    if (!profesorActual && !correosGuias.length) {
      erroresFila.push(errorDeFila(numeroFila, 'profesores_guias', 'Debes indicar al menos un correo de profesor, separado por |.'));
    }
    if (new Set(correosGuias).size !== correosGuias.length) {
      erroresFila.push(errorDeFila(numeroFila, 'profesores_guias', 'No repitas correos de profesor en la misma celda.'));
    }
    let guias;
    if (profesorActual) {
      if (correosGuias.some((correo) => correo !== profesorActual.correo_institucional.toLowerCase())) {
        erroresFila.push(errorDeFila(numeroFila, 'profesores_guias',
          'Solo puedes asignarte a ti mismo. Deja la celda vacía o indica únicamente tu correo institucional.'));
      }
      guias = [profesorActual];
    } else {
      guias = correosGuias.map((correo) => profesorPorCorreo.get(correo));
      correosGuias.forEach((correo, indice) => {
        if (!guias[indice]) {
          erroresFila.push(errorDeFila(numeroFila, 'profesores_guias', `No existe un profesor activo con correo ${correo}.`));
        }
      });
    }

    const empresaColumnas = ['rut_empresa', 'razon_social', 'direccion_empresa', 'telefono_empresa'];
    const datosEmpresa = empresaColumnas.some((campo) => String(fila[campo] ?? '').trim())
      ? {
          rut_empresa: fila.rut_empresa,
          razon_social: fila.razon_social,
          direccion: fila.direccion_empresa,
          telefono: fila.telefono_empresa,
        }
      : null;
    const supervisorColumnas = [
      'supervisor_nombre',
      'supervisor_cargo',
      'supervisor_correo',
      'supervisor_telefono',
    ];
    const datosSupervisor = supervisorColumnas.some((campo) => String(fila[campo] ?? '').trim())
      ? {
          nombre_completo: fila.supervisor_nombre,
          cargo: fila.supervisor_cargo,
          correo: fila.supervisor_correo,
          telefono: fila.supervisor_telefono,
        }
      : null;

    if (datosSupervisor && !datosEmpresa) {
      erroresFila.push(errorDeFila(numeroFila, 'supervisor_nombre', 'Los datos del supervisor requieren datos de empresa.'));
    }

    const validacion = validarEstudianteParaCarga({
      ...fila,
      id_carrera: carrera?.id_carrera ?? 1,
      id_sede: sede?.id_sede ?? 1,
      id_seccion: 1,
      id_profesores_guias: guias.filter(Boolean).map((profesor) => profesor.id_usuario),
      empresa: datosEmpresa,
      supervisor: datosSupervisor,
      nombre_proyecto: fila.nombre_proyecto,
      descripcion_proyecto: fila.descripcion_proyecto,
    });
    for (const error of validacion.errores) {
      erroresFila.push(errorDeFila(numeroFila, error.field ?? 'fila', error.message));
    }

    if (erroresFila.length) {
      errores.push(...erroresFila);
      continue;
    }
    const validado = validacion.datos;
    const estudiante = validado.estudiante;
    if (validado.empresa) Object.assign(datosEmpresa, validado.empresa);
    if (validado.supervisor) Object.assign(datosSupervisor, validado.supervisor);

    preparados.push({
      fila: numeroFila,
      estudiante,
      carrera,
      sede,
      periodo,
      asignatura,
      numeroSeccion,
      id_profesores_guias: guias.map((profesor) => profesor.id_usuario),
      empresa: datosEmpresa ? {
        ...datosEmpresa,
        rut_empresa: formatearRut(datosEmpresa.rut_empresa),
      } : null,
      supervisor: datosSupervisor ? {
        ...datosSupervisor,
        correo: String(datosSupervisor.correo).trim().toLowerCase(),
        cargo: String(datosSupervisor.cargo ?? '').trim() || null,
        telefono: String(datosSupervisor.telefono ?? '').trim() || null,
      } : null,
      nombre_proyecto: String(fila.nombre_proyecto ?? '').trim() || null,
      descripcion_proyecto: String(fila.descripcion_proyecto ?? '').trim() || null,
    });
  }

  const filaPorRut = new Map();
  const filaPorCorreo = new Map();
  for (const preparado of preparados) {
    const { estudiante, fila } = preparado;
    const porRut = filaPorRut.get(estudiante.rut);
    const porCorreo = filaPorCorreo.get(estudiante.correo_institucional);
    if (porRut && porRut.estudiante.correo_institucional !== estudiante.correo_institucional) {
      errores.push(errorDeFila(fila, 'rut', `El RUT se repite con otro correo en la fila ${porRut.fila}.`));
    } else if (porRut && camposDistintos(porRut.estudiante, estudiante, CAMPOS_ESTUDIANTE).length) {
      errores.push(errorDeFila(fila, 'rut', `El estudiante se repite con datos incompatibles en la fila ${porRut.fila}.`));
    }
    if (porCorreo && porCorreo.estudiante.rut !== estudiante.rut) {
      errores.push(errorDeFila(fila, 'correo_institucional', `El correo se repite con otro RUT en la fila ${porCorreo.fila}.`));
    }
    if (!porRut) filaPorRut.set(estudiante.rut, preparado);
    if (!porCorreo) filaPorCorreo.set(estudiante.correo_institucional, preparado);
  }

  const ruts = [...new Set(preparados.map((fila) => fila.estudiante.rut))];
  const correos = [...new Set(preparados.map((fila) => fila.estudiante.correo_institucional))];
  const existentes = preparados.length ? await tx.estudiante.findMany({
    where: {
      OR: [
        { rut: { in: ruts } },
        { correo_institucional: { in: correos } },
      ],
    },
  }) : [];
  const existentePorRut = new Map(existentes.map((estudiante) => [estudiante.rut, estudiante]));
  const existentePorCorreo = new Map(existentes.map((estudiante) => [estudiante.correo_institucional, estudiante]));

  let hayConflictosRegistrados = false;
  for (const preparado of preparados) {
    const { estudiante, fila } = preparado;
    const porRut = existentePorRut.get(estudiante.rut);
    const porCorreo = existentePorCorreo.get(estudiante.correo_institucional);
    if (porRut && (!porCorreo || porRut.id_estudiante !== porCorreo.id_estudiante)) {
      errores.push(errorDeFila(fila, 'rut', 'El RUT ya está registrado con otro correo.'));
      hayConflictosRegistrados = true;
    }
    if (porCorreo && (!porRut || porRut.id_estudiante !== porCorreo.id_estudiante)) {
      errores.push(errorDeFila(fila, 'correo_institucional', 'El correo ya está registrado con otro RUT.'));
      hayConflictosRegistrados = true;
    }
    if (porRut && porCorreo && porRut.id_estudiante === porCorreo.id_estudiante) {
      const diferencias = camposDistintos(porRut, estudiante, CAMPOS_ESTUDIANTE);
      if (diferencias.length) {
        errores.push(errorDeFila(fila, 'estudiante', `Los datos registrados no coinciden: ${diferencias.join(', ')}.`));
        hayConflictosRegistrados = true;
      }
    }
  }

  const idsEstudiantesExistentes = [...existentePorRut.values()].map((estudiante) => estudiante.id_estudiante);
  const inscripcionesExistentes = idsEstudiantesExistentes.length
    ? await tx.inscripcionPractica.findMany({
        where: {
          id_estudiante: { in: idsEstudiantesExistentes },
          seccion: { id_periodo: { in: [...new Set(preparados.map((fila) => fila.periodo.id_periodo))] } },
        },
        select: {
          id_estudiante: true,
          seccion: { select: { id_periodo: true, asignatura: { select: { numero_practica: true } } } },
        },
      })
    : [];
  const keysExistentes = new Set(
    inscripcionesExistentes.map((inscripcion) =>
      `${inscripcion.id_estudiante}:${inscripcion.seccion.id_periodo}:${inscripcion.seccion.asignatura.numero_practica}`
    )
  );
  const idsEstudiantePorRut = new Map(
    [...existentePorRut].map(([rut, estudiante]) => [rut, estudiante.id_estudiante])
  );
  const repetidas = new Set();
  for (const preparado of preparados) {
    const clave = `${preparado.estudiante.rut}:${preparado.periodo.id_periodo}:${preparado.asignatura.numero_practica}`;
    if (repetidas.has(clave)) {
      errores.push(errorDeFila(preparado.fila, 'practica', 'La inscripción está duplicada en el archivo.'));
    }
    repetidas.add(clave);
    const idExistente = idsEstudiantePorRut.get(preparado.estudiante.rut);
    if (idExistente && keysExistentes.has(`${idExistente}:${preparado.periodo.id_periodo}:${preparado.asignatura.numero_practica}`)) {
      errores.push(errorDeFila(preparado.fila, 'periodo', 'El estudiante ya tiene esta inscripción.'));
      hayConflictosRegistrados = true;
    }
  }

  if (errores.length) {
    throw errorHttp('El archivo contiene errores. Corrígelos y vuelve a cargarlo.', hayConflictosRegistrados ? 409 : 400, errores);
  }
  return { preparados, existentePorRut };
};

export const importarInscripcionesService = async (archivo, usuario) => {
  if (!usuario || !['COORDINADOR', 'PROFESOR'].includes(usuario.rol)) {
    throw errorHttp('Permiso insuficiente para realizar esta acción.', 403);
  }
  const filas = await parsearArchivoInscripciones(archivo, { profesor: usuario.rol === 'PROFESOR' });

  try {
    return await prisma.$transaction(async (tx) => {
      const { preparados, existentePorRut } = await prepararFilas(tx, filas, usuario);
      const secciones = new Map();
      for (const preparado of preparados) {
        const clave = [
          preparado.carrera.id_carrera,
          preparado.asignatura.id_asignatura,
          preparado.periodo.id_periodo,
          preparado.numeroSeccion,
        ].join(':');
        if (!secciones.has(clave)) {
          const datosClave = {
            id_carrera: preparado.carrera.id_carrera,
            id_asignatura: preparado.asignatura.id_asignatura,
            id_periodo: preparado.periodo.id_periodo,
            numero_seccion: preparado.numeroSeccion,
          };
          const seccion = await tx.seccionPractica.upsert({
            where: { id_carrera_id_asignatura_id_periodo_numero_seccion: datosClave },
            update: {},
            create: datosClave,
          });
          secciones.set(clave, seccion.id_seccion);
        }
        preparado.id_seccion = secciones.get(clave);
      }

      const empresas = new Map();
      const supervisores = new Map();
      const idsEstudiantePorRut = new Map(
        [...existentePorRut].map(([rut, estudiante]) => [rut, estudiante.id_estudiante])
      );
      const estudianteIds = new Map(idsEstudiantePorRut);
      const resultados = [];
      for (const preparado of preparados) {
        let idEstudiante = estudianteIds.get(preparado.estudiante.rut);
        if (!idEstudiante) {
          const creado = await tx.estudiante.create({ data: preparado.estudiante });
          idEstudiante = creado.id_estudiante;
          estudianteIds.set(preparado.estudiante.rut, idEstudiante);
        }

        const idsGuias = preparado.id_profesores_guias;
        const empresa = await guardarEmpresa(tx, preparado.empresa, preparado.fila, empresas);
        const supervisor = await guardarSupervisor(
          tx,
          preparado.supervisor,
          empresa,
          preparado.fila,
          supervisores
        );

        const inscripcion = await tx.inscripcionPractica.create({
          data: {
            id_estudiante: idEstudiante,
            id_seccion: preparado.id_seccion,
            id_empresa: empresa?.id_empresa ?? null,
            id_supervisor: supervisor?.id_supervisor ?? null,
            nombre_proyecto: preparado.nombre_proyecto,
            descripcion_proyecto: preparado.descripcion_proyecto,
            guias: { create: idsGuias.map((id_usuario) => ({ id_usuario })) },
          },
          select: { id_inscripcion: true },
        });
        resultados.push({
          fila: preparado.fila,
          id_inscripcion: inscripcion.id_inscripcion,
          rut: preparado.estudiante.rut,
          id_seccion: preparado.id_seccion,
        });
      }

      return resultados;
    }, transaccionSerializable);
  } catch (error) {
    if (error.code === 'P2002') {
      throw errorHttp('La carga contiene datos duplicados o una inscripción que ya existe.', 409);
    }
    if (error.code === 'P2034') {
      throw errorHttp('La carga entró en conflicto con otra operación. Intenta nuevamente.', 409);
    }
    throw error;
  }
};
