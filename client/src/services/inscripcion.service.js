import { API_URL } from './config.js';
import { cabecerasAuth, pedir, revisarSesion } from './http.js';

export const obtenerCatalogosInscripcion = () => pedir('/inscripciones/catalogos');
export const buscarEstudianteParaInscripcion = (rut) =>
  pedir('/inscripciones/buscar-estudiante', { method: 'POST', body: { rut } });
export const sugerirEstudiantesParaInscripcion = (prefijo) =>
  pedir('/inscripciones/sugerir-estudiantes', { method: 'POST', body: { prefijo } });
export const verificarCorreoEstudiante = (correo) =>
  pedir('/inscripciones/verificar-correo-estudiante', { method: 'POST', body: { correo } });
export const listarInscripcionesPaginadas = (filtros) => {
  const parametros = new URLSearchParams();
  Object.entries(filtros).forEach(([clave, valor]) => {
    if (valor !== '' && valor !== undefined) parametros.set(clave, String(valor));
  });
  return pedir(`/inscripciones/paginadas?${parametros}`);
};
export const registrarInscripcion = (datos) =>
  pedir('/inscripciones', { method: 'POST', body: datos });
export const actualizarInscripcion = (id, datos) =>
  pedir(`/inscripciones/${id}`, { method: 'PUT', body: datos });

export const importarInscripciones = async (archivo) => {
  const datos = new FormData();
  datos.append('archivo', archivo);
  const respuesta = await fetch(`${API_URL}/inscripciones/importar`, {
    method: 'POST',
    headers: cabecerasAuth(),
    body: datos,
  });
  revisarSesion(respuesta);
  const resultado = await respuesta.json();
  if (!respuesta.ok) {
    const error = new Error(resultado.mensaje || 'No se pudo importar el archivo.');
    error.errores = resultado.errores;
    throw error;
  }
  return resultado;
};
