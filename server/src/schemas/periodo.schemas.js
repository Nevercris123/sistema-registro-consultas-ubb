import { ValidationError } from '../utils/errores.js';

const validarObjeto = (body) => {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new ValidationError('Debes enviar los datos del período académico.', 'body');
  }
};

const validarAnio = (valor) => {
  const anio = Number(valor);
  if (!Number.isInteger(anio) || anio < 1900 || anio > 9999) {
    throw new ValidationError('El año debe ser un número entre 1900 y 9999.', 'anio');
  }
  return anio;
};

const validarSemestre = (valor) => {
  const semestre = Number(valor);
  if (typeof valor === 'boolean' || !Number.isInteger(semestre) || ![1, 2].includes(semestre)) {
    throw new ValidationError('El semestre debe ser 1 o 2.', 'semestre');
  }
  return semestre;
};

const validarFecha = (valor, campo) => {
  if (typeof valor !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(valor)) {
    throw new ValidationError('La fecha debe tener el formato YYYY-MM-DD.', campo);
  }

  const fecha = new Date(`${valor}T00:00:00.000Z`);
  if (Number.isNaN(fecha.getTime()) || fecha.toISOString().slice(0, 10) !== valor) {
    throw new ValidationError('La fecha ingresada no es válida.', campo);
  }
  return fecha;
};

const validarDatosPeriodo = (body, { crear = false } = {}) => {
  validarObjeto(body);

  const anio = validarAnio(body.anio);
  const semestre = validarSemestre(body.semestre);
  const fecha_inicio = validarFecha(body.fecha_inicio, 'fecha_inicio');
  const fecha_fin = validarFecha(body.fecha_fin, 'fecha_fin');

  if (fecha_inicio > fecha_fin) {
    throw new ValidationError('La fecha de inicio no puede ser posterior a la fecha de término.', 'fecha_fin');
  }

  if (body.es_activo !== undefined && typeof body.es_activo !== 'boolean') {
    throw new ValidationError('El campo es_activo debe ser verdadero o falso.', 'es_activo');
  }

  return {
    codigo: `${anio}-${semestre}`,
    anio,
    semestre,
    fecha_inicio,
    fecha_fin,
    ...(crear ? { es_activo: body.es_activo ?? false } : {}),
    ...(!crear && body.es_activo !== undefined ? { es_activo: body.es_activo } : {}),
  };
};

export const validarCrearPeriodo = (body) => validarDatosPeriodo(body, { crear: true });
export const validarActualizarPeriodo = (body) => validarDatosPeriodo(body);

export const validarIdPeriodo = (valor) => {
  const id = Number(valor);
  if (!Number.isInteger(id) || id <= 0) {
    throw new ValidationError('El ID del período académico no es válido.', 'id');
  }
  return id;
};
