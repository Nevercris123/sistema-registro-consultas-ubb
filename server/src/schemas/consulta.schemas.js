import { ValidationError } from '../utils/errores.js';
import { rutEsValido, rutEmpresaEsValido, formatearRut } from '../utils/rut.js';

export const MEDIOS_ATENCION = ['PRESENCIAL', 'VIDEOLLAMADA', 'CORREO', 'OTRO'];
export const ESTADOS_CONSULTA = ['PENDIENTE', 'RESUELTA'];

const TIENE_LETRAS_REGEX = /[a-zA-ZáéíóúÁÉÍÓÚñÑüÜ]/;
export const CORREO_ALUMNO_REGEX = /^[^\s@]+@alumnos\.ubiobio\.cl$/i;
const NOMBRE_REGEX = /^[a-zA-ZáéíóúÁÉÍÓÚñÑüÜ][a-zA-ZáéíóúÁÉÍÓÚñÑüÜ\s'.-]*$/;
const TELEFONO_REGEX = /^(\+?56)?9\d{8}$/;
const CODIGO_PLAN_REGEX = /^[a-zA-Z0-9-]+$/;

const MAX_NOMBRE = 60;
const MAX_APELLIDO = 40;
export const MAX_CORREO = 100;
const MAX_CODIGO_PLAN = 20;
const MAX_TEXTO_LARGO = 2000;
const ANIO_INGRESO_MIN = 1990;

// Convierte a entero positivo o lanza error de validación
const idValido = (valor, campo, mensaje) => {
  const id = Number(valor);
  if (!Number.isInteger(id) || id <= 0) {
    throw new ValidationError(mensaje, campo);
  }
  return id;
};

export const validarNumeroSeccion = (valor) => {
  const numero = Number(valor);
  if (!['string', 'number'].includes(typeof valor) ||
    !Number.isSafeInteger(numero) || numero < 1 || numero > 2147483647) {
    throw new ValidationError('El número de sección debe ser un entero entre 1 y 2147483647.', 'numero_seccion');
  }
  return numero;
};

// Nombre o apellido: solo letras, espacios y ' . -
const textoNombre = (valor, campo, etiqueta, max, { opcional = false } = {}) => {
  const limpio = String(valor ?? '').trim().replace(/\s+/g, ' ');
  if (opcional && limpio === '') return null;
  if (limpio.length < 2 || !NOMBRE_REGEX.test(limpio)) {
    throw new ValidationError(`${etiqueta} solo puede tener letras y espacios (mínimo 2 caracteres)`, campo);
  }
  if (limpio.length > max) {
    throw new ValidationError(`${etiqueta} no puede superar los ${max} caracteres`, campo);
  }
  return limpio;
};

const validarDescripcion = (descripcion) => {
  const texto = String(descripcion ?? '').trim();
  if (texto.length < 5 || !TIENE_LETRAS_REGEX.test(texto)) {
    throw new ValidationError(
      'El detalle de la consulta es obligatorio y debe contener texto descriptivo',
      'descripcion'
    );
  }
  if (texto.length > MAX_TEXTO_LARGO) {
    throw new ValidationError(`El detalle no puede superar los ${MAX_TEXTO_LARGO} caracteres`, 'descripcion');
  }
  return texto;
};

const validarRespuesta = (respuesta) => {
  const texto = respuesta ? String(respuesta).trim() : '';
  if (texto.length > MAX_TEXTO_LARGO) {
    throw new ValidationError(`La respuesta no puede superar los ${MAX_TEXTO_LARGO} caracteres`, 'respuesta');
  }
  return texto || null;
};

const validarMedio = (medio) => {
  const limpio = String(medio || 'PRESENCIAL').toUpperCase();
  if (!MEDIOS_ATENCION.includes(limpio)) {
    throw new ValidationError(
      `El medio de atención debe ser uno de: ${MEDIOS_ATENCION.join(', ')}`,
      'medio_atencion'
    );
  }
  return limpio;
};

// Si no se indica estado: RESUELTA cuando hay respuesta, PENDIENTE si no
const validarEstado = (estado, respuesta) => {
  if (estado === undefined || estado === null || estado === '') {
    return respuesta ? 'RESUELTA' : 'PENDIENTE';
  }
  const limpio = String(estado).toUpperCase();
  if (!ESTADOS_CONSULTA.includes(limpio)) {
    throw new ValidationError(`El estado debe ser uno de: ${ESTADOS_CONSULTA.join(', ')}`, 'estado');
  }
  return limpio;
};

const validarCampo = (errores, validar) => {
  try {
    return validar();
  } catch (error) {
    if (!errores || !(error instanceof ValidationError)) throw error;
    errores.push(error);
    return undefined;
  }
};

const validarDetallesInscripcionInterno = (body, errores) => {
  const profesoresGuias = validarCampo(errores, () => {
    const ids = body?.id_profesores_guias;
    if (ids !== undefined && !Array.isArray(ids)) {
      throw new ValidationError('Los profesores guía deben enviarse como una lista de IDs.', 'id_profesores_guias');
    }
    return [...new Set((ids ?? []).map((id) => {
      if (!['string', 'number'].includes(typeof id) || !Number.isSafeInteger(Number(id))) {
        throw new ValidationError('Debes seleccionar profesores guía válidos', 'id_profesores_guias');
      }
      return idValido(id, 'id_profesores_guias', 'Debes seleccionar profesores guía válidos');
    }))];
  });

  let empresa = body?.empresa ?? null;
  if (empresa !== null) {
    const esObjeto = validarCampo(errores, () => {
      if (typeof empresa !== 'object' || Array.isArray(empresa)) {
        throw new ValidationError('Los datos de la empresa no son válidos.', 'empresa');
      }
      return true;
    });
    if (esObjeto) {
      const rut = validarCampo(errores, () => {
        if (!rutEmpresaEsValido(empresa.rut_empresa)) {
          throw new ValidationError('El RUT de la empresa no es válido. Ejemplo: 76.543.210-3.', 'empresa.rut_empresa');
        }
        return formatearRut(empresa.rut_empresa);
      });
      const razonSocial = validarCampo(errores, () => {
        const valor = String(empresa.razon_social ?? '').trim();
        if (valor.length < 2 || valor.length > 150) {
          throw new ValidationError('La razón social debe tener entre 2 y 150 caracteres.', 'empresa.razon_social');
        }
        return valor;
      });
      const direccion = String(empresa.direccion ?? '').trim() || null;
      const telefono = String(empresa.telefono ?? '').trim() || null;
      validarCampo(errores, () => {
        if (direccion?.length > 200 || telefono?.length > 30) {
          throw new ValidationError('La dirección o teléfono de la empresa supera el largo permitido.', 'empresa');
        }
      });
      empresa = { rut_empresa: rut, razon_social: razonSocial, direccion, telefono };
    } else {
      empresa = null;
    }
  }

  let supervisor = body?.supervisor ?? null;
  if (supervisor !== null) {
    const esObjeto = validarCampo(errores, () => {
      if (typeof supervisor !== 'object' || Array.isArray(supervisor)) {
        throw new ValidationError('El supervisor externo requiere datos de una empresa.', 'supervisor');
      }
      return true;
    });
    if (esObjeto) {
      validarCampo(errores, () => {
        if (!empresa) throw new ValidationError('El supervisor externo requiere datos de una empresa.', 'supervisor');
      });
      const nombre = validarCampo(errores, () => {
        const valor = String(supervisor.nombre_completo ?? '').trim();
        if (valor.length < 2 || valor.length > 120) {
          throw new ValidationError('El nombre del supervisor debe tener entre 2 y 120 caracteres.', 'supervisor.nombre_completo');
        }
        return valor;
      });
      const correo = validarCampo(errores, () => {
        const valor = String(supervisor.correo ?? '').trim().toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(valor) || valor.length > 150) {
          throw new ValidationError('El correo del supervisor externo no es válido.', 'supervisor.correo');
        }
        return valor;
      });
      const cargo = String(supervisor.cargo ?? '').trim() || null;
      const telefono = String(supervisor.telefono ?? '').trim() || null;
      validarCampo(errores, () => {
        if (cargo?.length > 100 || telefono?.length > 30) {
          throw new ValidationError('El cargo o teléfono del supervisor supera el largo permitido.', 'supervisor');
        }
      });
      supervisor = { nombre_completo: nombre, correo, cargo, telefono };
    }
  }

  const nombre_proyecto = String(body?.nombre_proyecto ?? '').trim() || null;
  const descripcion_proyecto = String(body?.descripcion_proyecto ?? '').trim() || null;
  validarCampo(errores, () => {
    if (nombre_proyecto?.length > 200 || descripcion_proyecto?.length > 2000) {
      throw new ValidationError('Los datos del proyecto superan el largo permitido.', 'proyecto');
    }
  });
  return { id_profesores_guias: profesoresGuias, empresa, supervisor, nombre_proyecto, descripcion_proyecto };
};

export const validarDetallesInscripcion = (body) => validarDetallesInscripcionInterno(body);

const validarCrearEstudianteInterno = (body, errores) => {
  const {
    rut,
    nombres,
    apellido_paterno,
    apellido_materno,
    correo_institucional,
    telefono,
    codigo_plan,
    anio_ingreso,
    id_carrera,
    id_sede,
    id_seccion,
  } = body ?? {};

  const rutLimpio = validarCampo(errores, () => {
    if (!rutEsValido(rut)) throw new ValidationError('El RUT del estudiante no es válido', 'rut');
    return formatearRut(rut);
  });
  const correo = validarCampo(errores, () => {
    const limpio = String(correo_institucional ?? '').trim().toLowerCase();
    if (!CORREO_ALUMNO_REGEX.test(limpio)) {
      throw new ValidationError('El correo debe ser institucional (@alumnos.ubiobio.cl)', 'correo_institucional');
    }
    if (limpio.length > MAX_CORREO) {
      throw new ValidationError(`El correo no puede superar los ${MAX_CORREO} caracteres`, 'correo_institucional');
    }
    return limpio;
  });
  const plan = validarCampo(errores, () => {
    const limpio = String(codigo_plan ?? '').trim().toUpperCase();
    if (!limpio || !CODIGO_PLAN_REGEX.test(limpio) || limpio.length > MAX_CODIGO_PLAN) {
      throw new ValidationError(
        `El código de plan es obligatorio (letras, números o guion, máximo ${MAX_CODIGO_PLAN})`,
        'codigo_plan'
      );
    }
    return limpio;
  });
  const anio = validarCampo(errores, () => {
    const anioActual = new Date().getFullYear();
    const valor = Number(anio_ingreso);
    if (!Number.isInteger(valor) || valor < ANIO_INGRESO_MIN || valor > anioActual) {
      throw new ValidationError(
        `El año de ingreso debe estar entre ${ANIO_INGRESO_MIN} y ${anioActual}`,
        'anio_ingreso'
      );
    }
    return valor;
  });
  const telefonoLimpio = validarCampo(errores, () => {
    const valor = String(telefono ?? '').replace(/[\s-]/g, '');
    if (valor && !TELEFONO_REGEX.test(valor)) {
      throw new ValidationError('El teléfono debe ser un celular chileno, ej: +56 9 12345678', 'telefono');
    }
    return valor ? `+56 9 ${valor.slice(-8)}` : null;
  });

  const detalles = validarDetallesInscripcionInterno(body, errores);
  const crearSeccion = id_seccion === undefined || id_seccion === null || id_seccion === '';
  const seccion = crearSeccion ? validarCampo(errores, () => {
    const practica = idValido(body?.practica, 'practica', 'Debes seleccionar una práctica válida');
    if (![1, 2].includes(practica)) {
      throw new ValidationError('La práctica debe ser 1 o 2.', 'practica');
    }
    return {
      id_periodo: idValido(body?.id_periodo, 'id_periodo', 'Debes seleccionar un período válido'),
      practica,
      numero_seccion: validarNumeroSeccion(body?.numero_seccion),
    };
  }) : undefined;

  return {
    estudiante: {
      rut: rutLimpio,
      nombres: validarCampo(errores, () => textoNombre(nombres, 'nombres', 'Los nombres', MAX_NOMBRE)),
      apellido_paterno: validarCampo(errores, () => textoNombre(apellido_paterno, 'apellido_paterno', 'El apellido paterno', MAX_APELLIDO)),
      apellido_materno: validarCampo(errores, () => textoNombre(apellido_materno, 'apellido_materno', 'El apellido materno', MAX_APELLIDO, {
        opcional: true,
      })),
      correo_institucional: correo,
      telefono: telefonoLimpio,
      codigo_plan: plan,
      anio_ingreso: anio,
      id_carrera: validarCampo(errores, () => idValido(id_carrera, 'id_carrera', 'Debes seleccionar una carrera')),
      id_sede: validarCampo(errores, () => idValido(id_sede, 'id_sede', 'Debes seleccionar una sede')),
    },
    ...(crearSeccion ? { seccion } : {
      id_seccion: validarCampo(errores, () => idValido(id_seccion, 'id_seccion', 'Debes seleccionar la sección de práctica')),
    }),
    ...detalles,
  };
};

export const validarCrearEstudiante = (body) => validarCrearEstudianteInterno(body);

export const validarEstudianteParaCarga = (body) => {
  const errores = [];
  const datos = validarCrearEstudianteInterno(body, errores);
  return { datos: errores.length ? null : datos, errores };
};

export const validarCrearConsulta = (body) => {
  const { id_inscripcion, id_categoria, medio_atencion, descripcion, respuesta, estado } = body ?? {};
  const respuestaLimpia = validarRespuesta(respuesta);

  return {
    id_inscripcion: idValido(
      id_inscripcion,
      'id_inscripcion',
      'Debes seleccionar un estudiante (inscripción) válido de la lista'
    ),
    id_categoria: idValido(id_categoria, 'id_categoria', 'Debes seleccionar una categoría'),
    medio_atencion: validarMedio(medio_atencion),
    descripcion: validarDescripcion(descripcion),
    respuesta: respuestaLimpia,
    estado: validarEstado(estado, respuestaLimpia),
  };
};

export const validarActualizarConsulta = (body) => {
  const { id_categoria, medio_atencion, descripcion, respuesta, estado } = body ?? {};
  const respuestaLimpia = validarRespuesta(respuesta);

  return {
    id_categoria: idValido(id_categoria, 'id_categoria', 'Debes seleccionar una categoría'),
    medio_atencion: validarMedio(medio_atencion),
    descripcion: validarDescripcion(descripcion),
    respuesta: respuestaLimpia,
    estado: validarEstado(estado, respuestaLimpia),
  };
};
