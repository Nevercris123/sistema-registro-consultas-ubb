import { ValidationError } from '../utils/errores.js';
import { rutEsValido, formatearRut } from '../utils/rut.js';

export const MEDIOS_ATENCION = ['PRESENCIAL', 'VIDEOLLAMADA', 'CORREO', 'OTRO'];
export const ESTADOS_CONSULTA = ['PENDIENTE', 'RESUELTA'];

const TIENE_LETRAS_REGEX = /[a-zA-ZáéíóúÁÉÍÓÚñÑüÜ]/;
const CORREO_ALUMNO_REGEX = /^[^\s@]+@alumnos\.ubiobio\.cl$/i;
const NOMBRE_REGEX = /^[a-zA-ZáéíóúÁÉÍÓÚñÑüÜ][a-zA-ZáéíóúÁÉÍÓÚñÑüÜ\s'.-]*$/;
const TELEFONO_REGEX = /^(\+?56)?9\d{8}$/;
const CODIGO_PLAN_REGEX = /^[a-zA-Z0-9-]+$/;

const MAX_NOMBRE = 60;
const MAX_APELLIDO = 40;
const MAX_CORREO = 100;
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

// Estudiante + sección en la que queda inscrito (se crean juntos)
export const validarCrearEstudiante = (body) => {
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

  if (!rutEsValido(rut)) {
    throw new ValidationError('El RUT del estudiante no es válido', 'rut');
  }

  const correo = String(correo_institucional ?? '').trim().toLowerCase();
  if (!CORREO_ALUMNO_REGEX.test(correo)) {
    throw new ValidationError('El correo debe ser institucional (@alumnos.ubiobio.cl)', 'correo_institucional');
  }
  if (correo.length > MAX_CORREO) {
    throw new ValidationError(`El correo no puede superar los ${MAX_CORREO} caracteres`, 'correo_institucional');
  }

  const plan = String(codigo_plan ?? '').trim().toUpperCase();
  if (!plan || !CODIGO_PLAN_REGEX.test(plan) || plan.length > MAX_CODIGO_PLAN) {
    throw new ValidationError(
      `El código de plan es obligatorio (letras, números o guion, máximo ${MAX_CODIGO_PLAN})`,
      'codigo_plan'
    );
  }

  const anioActual = new Date().getFullYear();
  const anio = Number(anio_ingreso);
  if (!Number.isInteger(anio) || anio < ANIO_INGRESO_MIN || anio > anioActual) {
    throw new ValidationError(
      `El año de ingreso debe estar entre ${ANIO_INGRESO_MIN} y ${anioActual}`,
      'anio_ingreso'
    );
  }

  let telefonoLimpio = null;
  const telefonoCrudo = String(telefono ?? '').replace(/[\s-]/g, '');
  if (telefonoCrudo !== '') {
    if (!TELEFONO_REGEX.test(telefonoCrudo)) {
      throw new ValidationError('El teléfono debe ser un celular chileno, ej: +56 9 12345678', 'telefono');
    }
    telefonoLimpio = `+56 9 ${telefonoCrudo.slice(-8)}`;
  }

  return {
    estudiante: {
      rut: formatearRut(rut),
      nombres: textoNombre(nombres, 'nombres', 'Los nombres', MAX_NOMBRE),
      apellido_paterno: textoNombre(apellido_paterno, 'apellido_paterno', 'El apellido paterno', MAX_APELLIDO),
      apellido_materno: textoNombre(apellido_materno, 'apellido_materno', 'El apellido materno', MAX_APELLIDO, {
        opcional: true,
      }),
      correo_institucional: correo,
      telefono: telefonoLimpio,
      codigo_plan: plan,
      anio_ingreso: anio,
      id_carrera: idValido(id_carrera, 'id_carrera', 'Debes seleccionar una carrera'),
      id_sede: idValido(id_sede, 'id_sede', 'Debes seleccionar una sede'),
    },
    id_seccion: idValido(id_seccion, 'id_seccion', 'Debes seleccionar la sección de práctica'),
  };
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
