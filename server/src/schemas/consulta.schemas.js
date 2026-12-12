import { ValidationError } from '../utils/errores.js';

export const CARRERAS_VALIDAS = ['ICInf', 'IECI'];
export const PRACTICAS_VALIDAS = ['PRACTICA_1', 'PRACTICA_2'];
export const MEDIOS_ATENCION = ['PRESENCIAL', 'VIDEOCONFERENCIA', 'CORREO', 'OTRO'];

const TIENE_LETRAS_REGEX = /[a-zA-ZáéíóúÁÉÍÓÚñÑüÜ]/;
const CORREO_ALUMNO_REGEX = /^[^\s@]+@alumnos\.ubiobio\.cl$/i;
const SEMESTRE_REGEX = /^\d{4}-[12]$/;

export const validarCrearEstudiante = (body) => {
  const { rut, nombres, apellidos, email, telefono, carrera, practica, semestre } = body ?? {};

  // 1. RUT
  if (rut === undefined || rut === null || String(rut).trim().length < 8) {
    throw new ValidationError('El RUT del estudiante es obligatorio y debe tener formato válido', 'rut');
  }
  const rutLimpio = String(rut).trim().toUpperCase();

  // 2. Nombres y apellidos
  if (!nombres || String(nombres).trim().length < 2 || !TIENE_LETRAS_REGEX.test(String(nombres))) {
    throw new ValidationError('Los nombres del estudiante son obligatorios', 'nombres');
  }
  const nombresLimpios = String(nombres).trim();

  if (!apellidos || String(apellidos).trim().length < 2 || !TIENE_LETRAS_REGEX.test(String(apellidos))) {
    throw new ValidationError('Los apellidos del estudiante son obligatorios', 'apellidos');
  }
  const apellidosLimpios = String(apellidos).trim();

  // 3. Correo institucional
  if (!email || !CORREO_ALUMNO_REGEX.test(String(email).trim())) {
    throw new ValidationError('El correo debe ser institucional (@alumnos.ubiobio.cl)', 'email');
  }
  const emailLimpio = String(email).trim().toLowerCase();

  // 4. Carrera y práctica
  if (!carrera || !CARRERAS_VALIDAS.includes(String(carrera))) {
    throw new ValidationError(`La carrera debe ser una de: ${CARRERAS_VALIDAS.join(', ')}`, 'carrera');
  }

  if (!practica || !PRACTICAS_VALIDAS.includes(String(practica))) {
    throw new ValidationError(`La práctica debe ser una de: ${PRACTICAS_VALIDAS.join(', ')}`, 'practica');
  }

  // 5. Semestre
  const semestreLimpio = String(semestre ?? '').trim();
  if (!SEMESTRE_REGEX.test(semestreLimpio)) {
    throw new ValidationError('El semestre debe tener formato AAAA-1 o AAAA-2 (ej: 2026-2)', 'semestre');
  }

  return {
    rut: rutLimpio,
    nombres: nombresLimpios,
    apellidos: apellidosLimpios,
    email: emailLimpio,
    telefono: telefono ? String(telefono).trim() : null,
    carrera: String(carrera),
    practica: String(practica),
    semestre: semestreLimpio,
  };
};

export const validarCrearConsulta = (body) => {
  const { estudianteId, medio, motivo, descripcion, respuesta, acuerdos } = body ?? {};

  // 1. Estudiante
  const idEst = Number(estudianteId);
  if (!Number.isInteger(idEst) || idEst <= 0) {
    throw new ValidationError('Debes seleccionar un estudiante válido de la lista', 'estudianteId');
  }

  // 2. Medio de atención
  const medioLimpio = String(medio || 'PRESENCIAL').toUpperCase();
  if (!MEDIOS_ATENCION.includes(medioLimpio)) {
    throw new ValidationError(`El medio de atención debe ser uno de: ${MEDIOS_ATENCION.join(', ')}`, 'medio');
  }

  // 3. Motivo
  if (!motivo || String(motivo).trim().length < 3 || !TIENE_LETRAS_REGEX.test(String(motivo))) {
    throw new ValidationError('El motivo de la consulta es obligatorio', 'motivo');
  }
  const motivoLimpio = String(motivo).trim();

  // 4. Descripción
  if (!descripcion || String(descripcion).trim().length < 5 || !TIENE_LETRAS_REGEX.test(String(descripcion))) {
    throw new ValidationError(
      'El detalle de la consulta es obligatorio y debe contener texto descriptivo',
      'descripcion'
    );
  }
  const descLimpia = String(descripcion).trim();

  return {
    estudianteId: idEst,
    medio: medioLimpio,
    motivo: motivoLimpio,
    descripcion: descLimpia,
    respuesta: respuesta && String(respuesta).trim() !== '' ? String(respuesta).trim() : null,
    acuerdos: acuerdos && String(acuerdos).trim() !== '' ? String(acuerdos).trim() : null,
  };
};