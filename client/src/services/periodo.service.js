import { pedir } from './http.js';

export const listarPeriodos = () => pedir('/periodos');

export const crearPeriodo = (datos) =>
  pedir('/periodos', { method: 'POST', body: datos });

export const actualizarPeriodo = (id, datos) =>
  pedir(`/periodos/${id}`, { method: 'PUT', body: datos });

export const activarPeriodo = (id) =>
  pedir(`/periodos/${id}/activo`, { method: 'PATCH' });

export const eliminarPeriodo = (id) =>
  pedir(`/periodos/${id}`, { method: 'DELETE' });
