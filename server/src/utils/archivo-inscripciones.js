import ExcelJS from 'exceljs';

const MAX_FILAS = 1000;
const ENCABEZADOS_REQUERIDOS = [
  'rut',
  'nombres',
  'apellido_paterno',
  'correo_institucional',
  'codigo_plan',
  'anio_ingreso',
  'carrera_codigo',
  'sede',
  'periodo',
  'practica',
  'profesores_guias',
];
const ENCABEZADOS_OPCIONALES = [
  'apellido_materno', 'telefono', 'numero_seccion', 'rut_empresa', 'razon_social',
  'direccion_empresa', 'telefono_empresa', 'supervisor_nombre', 'supervisor_cargo',
  'supervisor_correo', 'supervisor_telefono', 'nombre_proyecto', 'descripcion_proyecto',
];

const normalizarEncabezado = (valor) =>
  String(valor ?? '')
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');

const errorArchivo = (mensaje, statusCode = 400) => {
  const error = new Error(mensaje);
  error.statusCode = statusCode;
  return error;
};

const elegirDelimitador = (texto) => {
  const candidatos = [',', ';', '\t'];
  const conteos = new Map(candidatos.map((caracter) => [caracter, 0]));
  let entreComillas = false;

  for (let i = 0; i < texto.length; i++) {
    const caracter = texto[i];
    if (caracter === '"') {
      if (entreComillas && texto[i + 1] === '"') {
        i++;
      } else {
        entreComillas = !entreComillas;
      }
    } else if (!entreComillas && caracter === '\n') {
      break;
    } else if (!entreComillas && conteos.has(caracter)) {
      conteos.set(caracter, conteos.get(caracter) + 1);
    }
  }

  return candidatos.reduce((mejor, actual) =>
    conteos.get(actual) > conteos.get(mejor) ? actual : mejor
  );
};

const parsearCsv = (contenido) => {
  const texto = contenido.replace(/^\uFEFF/, '');
  const delimitador = elegirDelimitador(texto);
  const filas = [];
  let fila = [];
  let celda = '';
  let entreComillas = false;
  let despuesDeComilla = false;
  let linea = 1;
  let inicioFila = 1;

  for (let i = 0; i < texto.length; i++) {
    const caracter = texto[i];

    if (entreComillas) {
      if (caracter === '"' && texto[i + 1] === '"') {
        celda += '"';
        i++;
      } else if (caracter === '"') {
        entreComillas = false;
        despuesDeComilla = true;
      } else {
        celda += caracter;
        if (caracter === '\n' || (caracter === '\r' && texto[i + 1] !== '\n')) linea++;
      }
      continue;
    }

    if (despuesDeComilla && caracter !== delimitador && caracter !== '\r' && caracter !== '\n' && caracter !== ' ') {
      throw errorArchivo('El CSV tiene comillas o datos mal formateados.');
    }

    if (caracter === '"' && celda.length === 0) {
      entreComillas = true;
      despuesDeComilla = false;
    } else if (caracter === delimitador) {
      fila.push(celda.trim());
      celda = '';
      despuesDeComilla = false;
    } else if (caracter === '\n' || caracter === '\r') {
      if (caracter === '\r' && texto[i + 1] === '\n') i++;
      fila.push(celda.trim());
      if (fila.some((valor) => valor !== '')) filas.push({ numero: inicioFila, valores: fila });
      fila = [];
      celda = '';
      despuesDeComilla = false;
      linea++;
      inicioFila = linea;
    } else {
      celda += caracter;
      if (caracter !== ' ') despuesDeComilla = false;
    }
  }

  if (entreComillas) throw errorArchivo('El CSV contiene una celda con comillas sin cerrar.');
  if (celda || fila.length) {
    fila.push(celda.trim());
    if (fila.some((valor) => valor !== '')) filas.push({ numero: inicioFila, valores: fila });
  }

  return filas;
};

const valorCeldaExcel = (valor, celda, errores) => {
  if (valor === null || valor === undefined) return '';
  if (typeof valor === 'object') {
    if (valor instanceof Date) return valor.toISOString().slice(0, 10);
    if (Object.hasOwn(valor, 'formula') || Object.hasOwn(valor, 'sharedFormula')) {
      errores.push({
        fila: celda.row,
        campo: `columna ${celda.address.replace(/\d+$/, '')}`,
        mensaje: 'La celda contiene una fórmula. Reemplázala por su valor.',
      });
      return '';
    }
    if (Array.isArray(valor.richText)) {
      return valor.richText.map((fragmento) => fragmento.text ?? '').join('').trim();
    }
    throw errorArchivo('La planilla contiene un tipo de celda no soportado.');
  }
  return String(valor).trim();
};

const convertirFilas = (filas, { profesor = false } = {}) => {
  if (filas.length < 2) throw errorArchivo('El archivo debe tener encabezados y al menos una fila de estudiantes.');

  const encabezados = filas[0].valores.map(normalizarEncabezado);
  if (encabezados.some((encabezado) => !encabezado)) {
    throw errorArchivo('Todos los encabezados de columna deben tener un nombre.');
  }
  if (new Set(encabezados).size !== encabezados.length) {
    throw errorArchivo('El archivo tiene encabezados duplicados.');
  }

  const faltantes = ENCABEZADOS_REQUERIDOS.filter((encabezado) =>
    !encabezados.includes(encabezado) && !(profesor && encabezado === 'profesores_guias')
  );
  if (faltantes.length) {
    throw errorArchivo(`Faltan columnas requeridas: ${faltantes.join(', ')}.`);
  }
  const desconocidos = encabezados.filter((encabezado) =>
    !ENCABEZADOS_REQUERIDOS.includes(encabezado) && !ENCABEZADOS_OPCIONALES.includes(encabezado)
  );
  if (desconocidos.length) {
    throw errorArchivo(`Hay columnas no reconocidas: ${desconocidos.join(', ')}. Usa los encabezados de la plantilla.`);
  }

  const filasDatos = filas.slice(1).filter(({ valores }) => valores.some((valor) => String(valor ?? '').trim() !== ''));
  if (!filasDatos.length) throw errorArchivo('El archivo no contiene filas con datos.');
  if (filasDatos.length > MAX_FILAS) {
    throw errorArchivo(`El archivo supera el máximo de ${MAX_FILAS} filas por carga.`, 413);
  }

  return filasDatos.map(({ numero, valores }) => {
    if (valores.slice(encabezados.length).some((valor) => String(valor ?? '').trim() !== '')) {
      throw errorArchivo(`La fila ${numero} tiene valores sin encabezado.`);
    }
    return {
      _fila: numero,
      ...Object.fromEntries(encabezados.map((encabezado, columna) => [
        encabezado,
        String(valores[columna] ?? '').trim(),
      ])),
    };
  });
};

export const parsearArchivoInscripciones = async (archivo, opciones) => {
  const extension = archivo.originalname.split('.').pop()?.toLowerCase();
  let filas;

  if (extension === 'csv') {
    filas = parsearCsv(archivo.buffer.toString('utf8'));
  } else if (extension === 'xlsx') {
    const workbook = new ExcelJS.Workbook();
    try {
      await workbook.xlsx.load(archivo.buffer);
    } catch {
      throw errorArchivo('No se pudo leer el Excel. Verifica que sea un archivo .xlsx válido.');
    }
    const worksheet = workbook.worksheets[0];
    if (!worksheet) throw errorArchivo('El Excel no contiene hojas de cálculo.');
    filas = [];
    const errores = [];
    worksheet.eachRow({ includeEmpty: false }, (row) => {
      if (filas.length >= MAX_FILAS + 1) {
        throw errorArchivo(`El archivo supera el máximo de ${MAX_FILAS} filas por carga.`, 413);
      }
      filas.push({
        numero: row.number,
        valores: Array.from(row.values.slice(1), (valor, indice) =>
          valorCeldaExcel(valor, row.getCell(indice + 1), errores)),
      });
    });
    if (errores.length) {
      const error = errorArchivo('La planilla no puede contener fórmulas. Corrige las celdas indicadas.');
      error.errores = errores;
      throw error;
    }
  } else {
    throw errorArchivo('Formato no admitido. Sube un archivo .csv o .xlsx.');
  }

  return convertirFilas(filas, opciones);
};
