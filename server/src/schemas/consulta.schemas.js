import { ValidationError } from '../utils/errores.js';
import { rutEsValido, formatearRut } from '../utils/rut.js';

export const CARRERAS_VALIDAS = ['ICInf', 'IECI'];
export const PRACTICAS_VALIDAS = ['PRACTICA_1', 'PRACTICA_2'];
export const MEDIOS_ATENCION = ['PRESENCIAL', 'VIDEOCONFERENCIA', 'CORREO', 'OTRO'];
export const ESTADOS_CONSULTA = ['PENDIENTE', 'RESUELTA'];

const TIENE_LETRAS_REGEX = /[a-zA-ZáéíóúÁÉÍÓÚñÑüÜ]/;
const CORREO_ALUMNO_REGEX = /^[^\s@]+@alumnos\.ubiobio\.cl$/i;
const SEMESTRE_REGEX = /^\d{4}-[12]$/;
const NOMBRE_REGEX = /^[a-zA-ZáéíóúÁÉÍÓÚñÑüÜ][a-zA-ZáéíóúÁÉÍÓÚñÑüÜ\s'.-]*$/;
const TELEFONO_REGEX = /^(\+?56)?9\d{8}$/;

const MAX_NOMBRE = 60;
const MAX_APELLIDOS = 80;
const MAX_CORREO = 100;
const MAX_MOTIVO = 100;
const MAX_TEXTO_LARGO = 2000;
const MAX_ACUERDOS = 1000;

export const validarCrearEstudiante = (body) => {
  const { rut, nombres, apellidos, email, telefono, carrera, practica, semestre } = body ?? {};

  if (!rutEsValido(rut)) {
    throw new ValidationError('El RUT del estudiante no es válido', 'rut');
  }
  const rutLimpio = formatearRut(rut);

  const nombresLimpios = String(nombres ?? '').trim().replace(/\s+/g, ' ');
  if (nombresLimpios.length < 2 || !NOMBRE_REGEX.test(nombresLimpios)) {
    throw new ValidationError('Los nombres solo pueden tener letras y espacios (mínimo 2 caracteres)', 'nombres');
  }
  if (nombresLimpios.length > MAX_NOMBRE) {
    throw new ValidationError(`Los nombres no pueden superar los ${MAX_NOMBRE} caracteres`, 'nombres');
  }

  const apellidosLimpios = String(apellidos ?? '').trim().replace(/\s+/g, ' ');
  if (apellidosLimpios.length < 2 || !NOMBRE_REGEX.test(apellidosLimpios)) {
    throw new ValidationError('Los apellidos solo pueden tener letras y espacios (mínimo 2 caracteres)', 'apellidos');
  }
  if (apellidosLimpios.length > MAX_APELLIDOS) {
    throw new ValidationError(`Los apellidos no pueden superar los ${MAX_APELLIDOS} caracteres`, 'apellidos');
  }

  if (!email || !CORREO_ALUMNO_REGEX.test(String(email).trim())) {
    throw new ValidationError('El correo debe ser institucional (@alumnos.ubiobio.cl)', 'email');
  }
  const emailLimpio = String(email).trim().toLowerCase();
  if (emailLimpio.length > MAX_CORREO) {
    throw new ValidationError(`El correo no puede superar los ${MAX_CORREO} caracteres`, 'email');
  }

  if (!carrera || !CARRERAS_VALIDAS.includes(String(carrera))) {
    throw new ValidationError(`La carrera debe ser una de: ${CARRERAS_VALIDAS.join(', ')}`, 'carrera');
  }

  if (!practica || !PRACTICAS_VALIDAS.includes(String(practica))) {
    throw new ValidationError(`La práctica debe ser una de: ${PRACTICAS_VALIDAS.join(', ')}`, 'practica');
  }

  const semestreLimpio = String(semestre ?? '').trim();
  if (!SEMESTRE_REGEX.test(semestreLimpio)) {
    throw new ValidationError('El semestre debe tener formato AAAA-1 o AAAA-2 (ej: 2026-2)', 'semestre');
  }

  let telefonoLimpio = null;
  const telefonoCrudo = String(telefono ?? '').replace(/[\s-]/g, '');
  if (telefonoCrudo !== '') {
    if (!TELEFONO_REGEX.test(telefonoCrudo)) {
      throw new ValidationError('El teléfono debe ser un celular chileno, ej: +56 9 12345678', 'telefono');
    }
    const ultimos8 = telefonoCrudo.slice(-8);
    telefonoLimpio = `+56 9 ${ultimos8}`;
  }

  return {
    rut: rutLimpio,
    nombres: nombresLimpios,
    apellidos: apellidosLimpios,
    email: emailLimpio,
    telefono: telefonoLimpio,
    carrera: String(carrera),
    practica: String(practica),
    semestre: semestreLimpio,
  };
};

export const validarCrearConsulta = (body) => {
  const { estudianteId, medio, motivo, descripcion, respuesta, acuerdos, estado } = body ?? {};

  const idEst = Number(estudianteId);
  if (!Number.isInteger(idEst) || idEst <= 0) {
    throw new ValidationError('Debes seleccionar un estudiante válido de la lista', 'estudianteId');
  }

  const medioLimpio = String(medio || 'PRESENCIAL').toUpperCase();
  if (!MEDIOS_ATENCION.includes(medioLimpio)) {
    throw new ValidationError(`El medio de atención debe ser uno de: ${MEDIOS_ATENCION.join(', ')}`, 'medio');
  }

  if (!motivo || String(motivo).trim().length < 3 || !TIENE_LETRAS_REGEX.test(String(motivo))) {
    throw new ValidationError('El motivo de la consulta es obligatorio', 'motivo');
  }
  const motivoLimpio = String(motivo).trim();
  if (motivoLimpio.length > MAX_MOTIVO) {
    throw new ValidationError(`El motivo no puede superar los ${MAX_MOTIVO} caracteres`, 'motivo');
  }

  if (!descripcion || String(descripcion).trim().length < 5 || !TIENE_LETRAS_REGEX.test(String(descripcion))) {
    throw new ValidationError(
      'El detalle de la consulta es obligatorio y debe contener texto descriptivo',
      'descripcion'
    );
  }
  const descLimpia = String(descripcion).trim();
  if (descLimpia.length > MAX_TEXTO_LARGO) {
    throw new ValidationError(`El detalle no puede superar los ${MAX_TEXTO_LARGO} caracteres`, 'descripcion');
  }

  const respuestaLimpia = respuesta ? String(respuesta).trim() : '';
  if (respuestaLimpia.length > MAX_TEXTO_LARGO) {
    throw new ValidationError(`La respuesta no puede superar los ${MAX_TEXTO_LARGO} caracteres`, 'respuesta');
  }

  const acuerdosLimpios = acuerdos ? String(acuerdos).trim() : '';
  if (acuerdosLimpios.length > MAX_ACUERDOS) {
    throw new ValidationError(`Los acuerdos no pueden superar los ${MAX_ACUERDOS} caracteres`, 'acuerdos');
  }

  let estadoLimpio = acuerdosLimpios ? 'PENDIENTE' : 'RESUELTA';
  if (estado && ESTADOS_CONSULTA.includes(String(estado).toUpperCase())) {
    estadoLimpio = String(estado).toUpperCase();
  }

  return {
    estudianteId: idEst,
    medio: medioLimpio,
    motivo: motivoLimpio,
    descripcion: descLimpia,
    respuesta: respuestaLimpia || null,
    acuerdos: acuerdosLimpios || null,
    estado: estadoLimpio,
  };
};

export const validarActualizarConsulta = (body) => {
  const { medio, motivo, descripcion, respuesta, acuerdos, estado } = body ?? {};

  const medioLimpio = String(medio || 'PRESENCIAL').toUpperCase();
  if (!MEDIOS_ATENCION.includes(medioLimpio)) {
    throw new ValidationError(`El medio de atención debe ser uno de: ${MEDIOS_ATENCION.join(', ')}`, 'medio');
  }

  if (!motivo || String(motivo).trim().length < 3 || !TIENE_LETRAS_REGEX.test(String(motivo))) {
    throw new ValidationError('El motivo de la consulta es obligatorio', 'motivo');
  }
  const motivoLimpio = String(motivo).trim();
  if (motivoLimpio.length > MAX_MOTIVO) {
    throw new ValidationError(`El motivo no puede superar los ${MAX_MOTIVO} caracteres`, 'motivo');
  }

  if (!descripcion || String(descripcion).trim().length < 5 || !TIENE_LETRAS_REGEX.test(String(descripcion))) {
    throw new ValidationError('El detalle de la consulta es obligatorio', 'descripcion');
  }
  const descLimpia = String(descripcion).trim();
  if (descLimpia.length > MAX_TEXTO_LARGO) {
    throw new ValidationError(`El detalle no puede superar los ${MAX_TEXTO_LARGO} caracteres`, 'descripcion');
  }

  const respuestaLimpia = respuesta ? String(respuesta).trim() : '';
  if (respuestaLimpia.length > MAX_TEXTO_LARGO) {
    throw new ValidationError(`La respuesta no puede superar los ${MAX_TEXTO_LARGO} caracteres`, 'respuesta');
  }

  const acuerdosLimpios = acuerdos ? String(acuerdos).trim() : '';
  if (acuerdosLimpios.length > MAX_ACUERDOS) {
    throw new ValidationError(`Los acuerdos no pueden superar los ${MAX_ACUERDOS} caracteres`, 'acuerdos');
  }

  let estadoLimpio = acuerdosLimpios ? 'PENDIENTE' : 'RESUELTA';
  if (estado && ESTADOS_CONSULTA.includes(String(estado).toUpperCase())) {
    estadoLimpio = String(estado).toUpperCase();
  }

  return {
    medio: medioLimpio,
    motivo: motivoLimpio,
    descripcion: descLimpia,
    respuesta: respuestaLimpia || null,
    acuerdos: acuerdosLimpios || null,
    estado: estadoLimpio,
  };
};