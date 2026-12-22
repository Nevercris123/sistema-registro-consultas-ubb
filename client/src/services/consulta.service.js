import { pedir } from './http.js';

// { categorias, carreras, sedes, secciones (periodo activo), medios }
export function obtenerCatalogos() {
  return pedir('/consultas/catalogos');
}

// Inscripciones de práctica (estudiante + sección), a las que se asocia cada consulta
export function obtenerInscripciones(q = '') {
  const query = q ? `?q=${encodeURIComponent(q)}` : '';
  return pedir(`/consultas/inscripciones${query}`);
}

// Crea el estudiante y lo inscribe en la sección indicada (id_seccion)
export function crearEstudiante(datos) {
  return pedir('/consultas/estudiantes', { method: 'POST', body: datos });
}

export function obtenerConsultas(filtros = {}) {
  const params = new URLSearchParams();
  Object.entries(filtros).forEach(([k, v]) => {
    if (v && v !== 'TODOS' && v !== 'TODAS') {
      params.append(k, v);
    }
  });
  const qs = params.toString();
  return pedir(`/consultas${qs ? `?${qs}` : ''}`);
}

export function registrarConsulta(datos) {
  return pedir('/consultas', { method: 'POST', body: datos });
}

export function actualizarConsulta(id, datos) {
  return pedir(`/consultas/${id}`, { method: 'PUT', body: datos });
}

export function cambiarEstadoConsulta(id, estado) {
  return pedir(`/consultas/${id}/estado`, { method: 'PATCH', body: { estado } });
}

export function anularConsulta(id) {
  return pedir(`/consultas/${id}`, { method: 'DELETE' });
}
