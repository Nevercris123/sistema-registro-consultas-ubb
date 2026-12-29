export function filtrarPeriodos(periodos, { busqueda, estado, semestre }) {
  const texto = busqueda.trim().toLowerCase();
  return periodos.filter((periodo) =>
    (!texto || periodo.codigo.toLowerCase().includes(texto) || String(periodo.anio).includes(texto)) &&
    (!estado || (estado === 'activo' ? periodo.es_activo : !periodo.es_activo)) &&
    (!semestre || String(periodo.semestre) === semestre)
  );
}

export function paginarPeriodos(periodos, pagina, porPagina) {
  const total = periodos.length;
  const totalPaginas = Math.max(1, Math.ceil(total / porPagina));
  const paginaActual = Math.min(Math.max(1, pagina), totalPaginas);
  const inicio = (paginaActual - 1) * porPagina;
  return {
    datos: periodos.slice(inicio, inicio + porPagina),
    total,
    totalPaginas,
    paginaActual,
    desde: total ? inicio + 1 : 0,
    hasta: Math.min(inicio + porPagina, total),
  };
}
