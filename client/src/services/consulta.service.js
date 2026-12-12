import { pedir } from './http.js';

export function obtenerEstudiantes(q = '') {
  const query = q ? `?q=${encodeURIComponent(q)}` : '';
  return pedir(`/consultas/estudiantes${query}`);
}

export function crearEstudiante(datos) {
  return pedir('/consultas/estudiantes', { method: 'POST', body: datos });
}

export function obtenerConsultas() {
  return pedir('/consultas');
}

export function registrarConsulta(datos) {
  return pedir('/consultas', { method: 'POST', body: datos });
}