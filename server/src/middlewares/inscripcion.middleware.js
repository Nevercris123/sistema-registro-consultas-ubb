import multer from 'multer';
import { validarDetallesInscripcion } from '../schemas/consulta.schemas.js';
import { ValidationError, manejarError } from '../utils/errores.js';

const MAX_TAMANO_ARCHIVO = 5 * 1024 * 1024;
const subirArchivo = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_TAMANO_ARCHIVO, files: 1 },
  fileFilter: (req, archivo, callback) => {
    const extension = archivo.originalname.split('.').pop()?.toLowerCase();
    if (!['csv', 'xlsx'].includes(extension)) {
      return callback(new Error('Formato no admitido. Sube un archivo .csv o .xlsx.'));
    }
    callback(null, true);
  },
});

export const recibirArchivoInscripciones = (req, res, next) => {
  subirArchivo.single('archivo')(req, res, (error) => {
    if (!error) return next();

    if (error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE') {
      return res.status(413).json({ mensaje: 'El archivo no puede superar los 5 MB.' });
    }
    if (error instanceof multer.MulterError) {
      return res.status(400).json({ mensaje: 'Envía un único archivo en el campo "archivo".' });
    }
    return res.status(400).json({ mensaje: error.message });
  });
};

export const validarArchivoInscripciones = (req, res, next) => {
  if (!req.file) {
    return res.status(400).json({ mensaje: 'Debes adjuntar un archivo en el campo "archivo".' });
  }
  next();
};

export const validarListadoInscripciones = (req, res, next) => {
  try {
    const entero = (campo, { defecto, maximo = 2147483647 } = {}) => {
      const valor = req.query[campo];
      if (valor === undefined || valor === '') return defecto;
      if (typeof valor !== 'string' || !/^\d+$/.test(valor)) {
        throw new ValidationError(`El campo ${campo} debe ser un entero positivo.`, campo);
      }
      const numero = Number(valor);
      if (!Number.isSafeInteger(numero) || numero < 1 || numero > maximo) {
        throw new ValidationError(`El campo ${campo} está fuera del rango permitido.`, campo);
      }
      return numero;
    };
    const q = req.query.q ?? '';
    if (typeof q !== 'string' || q.length > 100) {
      throw new ValidationError('La búsqueda debe ser texto de hasta 100 caracteres.', 'q');
    }
    const pagina = entero('pagina', { defecto: 1 });
    const porPagina = entero('por_pagina', { defecto: 10, maximo: 100 });
    if ((pagina - 1) * porPagina > 2147483647) {
      throw new ValidationError('La página solicitada está fuera del rango permitido.', 'pagina');
    }
    req.filtrosInscripciones = {
      q: q.trim(),
      pagina,
      porPagina,
      idCarrera: entero('id_carrera'),
      idPeriodo: entero('id_periodo'),
      practica: entero('practica', { maximo: 2 }),
      numeroSeccion: entero('numero_seccion'),
    };
    next();
  } catch (error) {
    return manejarError(res, error);
  }
};

export const validarActualizacionInscripcion = (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const idSeccion = Number(req.body?.id_seccion);
    if (!Number.isSafeInteger(id) || id <= 0 || !/^\d+$/.test(req.params.id)) {
      throw new ValidationError('El ID de inscripción no es válido.', 'id');
    }
    if (!Number.isSafeInteger(idSeccion) || idSeccion <= 0 ||
      typeof req.body?.id_seccion === 'boolean') {
      throw new ValidationError('Debes seleccionar una sección válida.', 'id_seccion');
    }
    if (!Array.isArray(req.body?.id_profesores_guias) || req.body.id_profesores_guias.length === 0) {
      throw new ValidationError('Debes indicar al menos un profesor guía.', 'id_profesores_guias');
    }
    for (const campo of ['empresa', 'supervisor', 'nombre_proyecto', 'descripcion_proyecto']) {
      if (!Object.hasOwn(req.body, campo)) {
        throw new ValidationError(`Debes indicar el campo ${campo}; usa null si no corresponde.`, campo);
      }
    }
    req.idInscripcion = id;
    req.body = { id_seccion: idSeccion, ...validarDetallesInscripcion(req.body) };
    next();
  } catch (error) {
    return manejarError(res, error);
  }
};
