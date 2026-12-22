import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { getUsuarioActual, logout } from '../services/auth.service.js';
import {
  obtenerCatalogos,
  obtenerInscripciones,
  crearEstudiante,
  obtenerConsultas,
  registrarConsulta,
  actualizarConsulta,
  cambiarEstadoConsulta,
  anularConsulta,
} from '../services/consulta.service.js';
import { formatearRut, rutEsValido } from '../utils/rut.js';
import Modal from '../components/Modal.jsx';
import '../styles/AppUbb.css';

const TIENE_LETRAS_REGEX = /[a-zA-ZáéíóúÁÉÍÓÚñÑüÜ]/;
const ITEMS_POR_PAGINA = 10;
const ANIO_ACTUAL = new Date().getFullYear();

const MEDIOS_ATENCION = {
  PRESENCIAL: 'Presencial',
  VIDEOLLAMADA: 'Videollamada (Zoom/Meet)',
  CORREO: 'Correo electrónico',
  OTRO: 'Otro',
};

// ---------- Helpers de presentación ----------
const apellidosDe = (p) => [p?.apellido_paterno, p?.apellido_materno].filter(Boolean).join(' ');
const nombreCompleto = (p) => [p?.nombres, apellidosDe(p)].filter(Boolean).join(' ');
const numeroPractica = (insc) => insc?.seccion?.asignatura?.numero_practica;
const etiquetaPractica = (insc) => {
  const n = numeroPractica(insc);
  return n ? `Práctica ${n}` : '';
};
const etiquetaInscripcion = (insc) => {
  const est = insc?.estudiante;
  if (!est) return '';
  return `${est.rut} - ${apellidosDe(est)}, ${est.nombres} (${est.carrera?.codigo} - P${numeroPractica(
    insc
  )} ${insc.seccion?.periodo?.codigo ?? ''})`;
};
const ESTADOS_CONSULTA = {
  PENDIENTE: 'Pendiente',
  RESUELTA: 'Resuelta',
};

const primeraSeccionDe = (secciones, idCarrera) => {
  const s = secciones.find((sec) => String(sec.id_carrera) === String(idCarrera));
  return s ? String(s.id_seccion) : '';
};

const consultaVacia = (categorias = []) => ({
  id_inscripcion: '',
  medio_atencion: 'PRESENCIAL',
  id_categoria: categorias[0] ? String(categorias[0].id_categoria) : '',
  descripcion: '',
  respuesta: '',
  estado: 'PENDIENTE',
});

const estudianteVacio = ({ carreras = [], sedes = [], secciones = [] } = {}) => {
  const idCarrera = carreras[0] ? String(carreras[0].id_carrera) : '';
  return {
    rut: '',
    nombres: '',
    apellido_paterno: '',
    apellido_materno: '',
    correo_institucional: '',
    telefono: '',
    codigo_plan: '',
    anio_ingreso: '',
    id_carrera: idCarrera,
    id_sede: sedes[0] ? String(sedes[0].id_sede) : '',
    id_seccion: primeraSeccionDe(secciones, idCarrera),
  };
};

const soloLetras = (valor) => valor.replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑüÜ\s'.-]/g, '');

export default function RegistrarConsulta() {
  const navigate = useNavigate();
  const usuario = getUsuarioActual();

  const [catalogos, setCatalogos] = useState({
    categorias: [],
    carreras: [],
    sedes: [],
    secciones: [],
  });
  const [inscripciones, setInscripciones] = useState([]);
  const [consultas, setConsultas] = useState([]);
  const [mensaje, setMensaje] = useState(null);
  const [cargando, setCargando] = useState(false);

  // Modales
  const [modalConsultaAbierto, setModalConsultaAbierto] = useState(false);
  const [modalEstudianteAbierto, setModalEstudianteAbierto] = useState(false);
  const [consultaEditando, setConsultaEditando] = useState(null);
  const [expedienteSeleccionado, setExpedienteSeleccionado] = useState(null);

  // Vista y Filtros de Bitácora
  const [modoVista, setModoVista] = useState('CRONOLOGICA');
  const [mostrarFiltros, setMostrarFiltros] = useState(false);
  const [filtroTexto, setFiltroTexto] = useState('');
  const [filtroCarrera, setFiltroCarrera] = useState('TODAS');
  const [filtroPractica, setFiltroPractica] = useState('TODAS');
  const [filtroCategoria, setFiltroCategoria] = useState('TODOS');
  const [filtroEstado, setFiltroEstado] = useState('TODOS');
  const [filtroAtendidoPor, setFiltroAtendidoPor] = useState('TODOS');
  const [paginaActual, setPaginaActual] = useState(1);

  // Buscador filtrable de inscripción (estudiante + práctica) dentro del Modal
  const [busquedaInscripcion, setBusquedaInscripcion] = useState('');
  const [mostrarListaInscripciones, setMostrarListaInscripciones] = useState(false);

  const [formConsulta, setFormConsulta] = useState(consultaVacia());
  const [formEstudiante, setFormEstudiante] = useState(estudianteVacio());

  useEffect(() => {
    cargarCatalogos();
    cargarDatos();
  }, []);

  const cargarCatalogos = async () => {
    try {
      const res = await obtenerCatalogos();
      const datos = res?.data || {};
      const nuevos = {
        categorias: datos.categorias || [],
        carreras: datos.carreras || [],
        sedes: datos.sedes || [],
        secciones: datos.secciones || [],
      };
      setCatalogos(nuevos);
      setFormConsulta(consultaVacia(nuevos.categorias));
      setFormEstudiante(estudianteVacio(nuevos));
    } catch (error) {
      setMensaje({
        tipo: 'error',
        texto: error.message || 'Error al cargar los catálogos del sistema.',
      });
    }
  };

  const cargarDatos = async () => {
    try {
      const [resInsc, resCons] = await Promise.all([obtenerInscripciones(), obtenerConsultas()]);
      const listaInsc = resInsc?.data || [];
      const listaCons = resCons?.data || [];
      setInscripciones(Array.isArray(listaInsc) ? listaInsc : []);
      setConsultas(Array.isArray(listaCons) ? listaCons : []);
    } catch (error) {
      setMensaje({
        tipo: 'error',
        texto: error.message || 'Error al cargar los datos del sistema.',
      });
    }
  };

  const listaProfesionales = useMemo(() => {
    const mapa = new Map();
    consultas.forEach((c) => {
      if (c.usuario?.id_usuario) {
        mapa.set(c.usuario.id_usuario, nombreCompleto(c.usuario));
      }
    });
    return Array.from(mapa.entries()).map(([id, nombre]) => ({ id, nombre }));
  }, [consultas]);

  const consultasFiltradas = useMemo(() => {
    const q = filtroTexto.trim().toLowerCase();
    const qRutLimpio = q.replace(/[.-]/g, '');

    return consultas.filter((c) => {
      const est = c.inscripcion?.estudiante;
      if (filtroCarrera !== 'TODAS' && est?.carrera?.codigo !== filtroCarrera) return false;
      if (filtroPractica !== 'TODAS' && String(numeroPractica(c.inscripcion)) !== filtroPractica) {
        return false;
      }
      if (filtroCategoria !== 'TODOS' && String(c.id_categoria) !== filtroCategoria) return false;
      if (filtroEstado !== 'TODOS' && c.estado !== filtroEstado) return false;
      if (filtroAtendidoPor !== 'TODOS' && String(c.usuario?.id_usuario) !== String(filtroAtendidoPor)) {
        return false;
      }

      if (q) {
        const nombre = nombreCompleto(est).toLowerCase();
        const rutNorm = (est?.rut || '').toLowerCase().replace(/[.-]/g, '');
        const detalle = `${c.categoria?.nombre || ''} ${c.descripcion} ${c.respuesta || ''}`.toLowerCase();

        const coincide =
          nombre.includes(q) || (qRutLimpio && rutNorm.includes(qRutLimpio)) || detalle.includes(q);
        if (!coincide) return false;
      }

      return true;
    });
  }, [consultas, filtroTexto, filtroCarrera, filtroPractica, filtroCategoria, filtroEstado, filtroAtendidoPor]);

  useEffect(() => {
    setPaginaActual(1);
  }, [filtroTexto, filtroCarrera, filtroPractica, filtroCategoria, filtroEstado, filtroAtendidoPor]);

  const kpis = useMemo(() => {
    const total = consultas.length;
    const pendientes = consultas.filter((c) => c.estado === 'PENDIENTE').length;
    const resueltas = consultas.filter((c) => c.estado === 'RESUELTA').length;

    const conteoCategorias = {};
    consultas.forEach((c) => {
      const nombre = c.categoria?.nombre || 'Sin categoría';
      conteoCategorias[nombre] = (conteoCategorias[nombre] || 0) + 1;
    });
    const categoriaTop = Object.entries(conteoCategorias).sort((a, b) => b[1] - a[1])[0];

    return {
      total,
      pendientes,
      resueltas,
      categoriaTop: categoriaTop ? `${categoriaTop[0]} (${categoriaTop[1]})` : 'Sin datos',
    };
  }, [consultas]);

  const expedientesAgrupados = useMemo(() => {
    const mapa = new Map();
    consultasFiltradas.forEach((c) => {
      const est = c.inscripcion?.estudiante;
      if (!est) return;
      if (!mapa.has(est.id_estudiante)) {
        mapa.set(est.id_estudiante, {
          estudiante: est,
          consultas: [],
          practicas: new Set(),
          pendientes: 0,
          ultimaFecha: c.fecha_hora,
        });
      }
      const grupo = mapa.get(est.id_estudiante);
      grupo.consultas.push(c);
      grupo.practicas.add(etiquetaPractica(c.inscripcion));
      if (c.estado === 'PENDIENTE') grupo.pendientes += 1;
      if (new Date(c.fecha_hora) > new Date(grupo.ultimaFecha)) {
        grupo.ultimaFecha = c.fecha_hora;
      }
    });
    return Array.from(mapa.values())
      .map((g) => ({ ...g, practicas: Array.from(g.practicas).filter(Boolean).join(', ') }))
      .sort((a, b) => new Date(b.ultimaFecha) - new Date(a.ultimaFecha));
  }, [consultasFiltradas]);

  const totalPaginas = Math.max(1, Math.ceil(consultasFiltradas.length / ITEMS_POR_PAGINA));
  const consultasPaginadas = consultasFiltradas.slice(
    (paginaActual - 1) * ITEMS_POR_PAGINA,
    paginaActual * ITEMS_POR_PAGINA
  );

  const cantidadFiltrosActivos = [
    filtroCarrera !== 'TODAS',
    filtroPractica !== 'TODAS',
    filtroCategoria !== 'TODOS',
    filtroEstado !== 'TODOS',
    filtroAtendidoPor !== 'TODOS',
  ].filter(Boolean).length;

  const hayFiltrosActivos = filtroTexto !== '' || cantidadFiltrosActivos > 0;

  const limpiarFiltros = () => {
    setFiltroTexto('');
    setFiltroCarrera('TODAS');
    setFiltroPractica('TODAS');
    setFiltroCategoria('TODOS');
    setFiltroEstado('TODOS');
    setFiltroAtendidoPor('TODOS');
  };

  const handleSeleccionarInscripcion = (insc) => {
    if (!insc) {
      setFormConsulta((prev) => ({ ...prev, id_inscripcion: '' }));
      setBusquedaInscripcion('');
      setMostrarListaInscripciones(false);
      return;
    }

    setFormConsulta((prev) => ({ ...prev, id_inscripcion: String(insc.id_inscripcion) }));
    setBusquedaInscripcion(etiquetaInscripcion(insc));
    setMostrarListaInscripciones(false);
  };

  const abrirModalNuevaConsulta = () => {
    setMensaje(null);
    setConsultaEditando(null);
    setFormConsulta(consultaVacia(catalogos.categorias));
    setBusquedaInscripcion('');
    setModalConsultaAbierto(true);
  };

  const abrirModalEditarConsulta = (c) => {
    setMensaje(null);
    setConsultaEditando(c);
    setFormConsulta({
      id_inscripcion: String(c.id_inscripcion),
      medio_atencion: c.medio_atencion,
      id_categoria: String(c.id_categoria),
      descripcion: c.descripcion,
      respuesta: c.respuesta || '',
      estado: c.estado,
    });
    setBusquedaInscripcion(etiquetaInscripcion(c.inscripcion));
    setModalConsultaAbierto(true);
  };

  const handleToggleEstado = async (c) => {
    const nuevoEstado = c.estado === 'PENDIENTE' ? 'RESUELTA' : 'PENDIENTE';
    try {
      await cambiarEstadoConsulta(c.id_consulta, nuevoEstado);
      setMensaje({
        tipo: 'exito',
        texto: nuevoEstado === 'RESUELTA' ? 'Consulta marcada como resuelta.' : 'Consulta reabierta como pendiente.',
      });
      cargarDatos();
    } catch (error) {
      setMensaje({
        tipo: 'error',
        texto: error.message || 'No se pudo actualizar el estado.',
      });
    }
  };

  const handleAnularConsulta = async (c) => {
    const confirmar = window.confirm(
      `¿Seguro que deseas anular esta consulta de ${nombreCompleto(
        c.inscripcion?.estudiante
      )}? El registro quedará oculto de la bitácora manteniendo auditoría.`
    );
    if (!confirmar) return;

    try {
      await anularConsulta(c.id_consulta);
      setMensaje({
        tipo: 'exito',
        texto: 'Registro anulado correctamente.',
      });
      cargarDatos();
    } catch (error) {
      setMensaje({
        tipo: 'error',
        texto: error.message || 'No se pudo anular el registro.',
      });
    }
  };

  const handleSubmitConsulta = async (e) => {
    e.preventDefault();
    setMensaje(null);

    if (!consultaEditando && !formConsulta.id_inscripcion) {
      setMensaje({
        tipo: 'error',
        texto: 'Debes seleccionar un estudiante válido de la lista desplegable.',
      });
      return;
    }

    if (!formConsulta.id_categoria) {
      setMensaje({ tipo: 'error', texto: 'Debes seleccionar una categoría.' });
      return;
    }

    if (!TIENE_LETRAS_REGEX.test(formConsulta.descripcion.trim())) {
      setMensaje({
        tipo: 'error',
        texto: 'El detalle de la consulta debe incluir texto explicativo.',
      });
      return;
    }

    const datos = {
      id_categoria: Number(formConsulta.id_categoria),
      medio_atencion: formConsulta.medio_atencion,
      descripcion: formConsulta.descripcion.trim(),
      respuesta: formConsulta.respuesta.trim(),
      estado: formConsulta.estado,
    };

    setCargando(true);
    try {
      if (consultaEditando) {
        await actualizarConsulta(consultaEditando.id_consulta, datos);
        setMensaje({
          tipo: 'exito',
          texto: 'Consulta actualizada correctamente.',
        });
      } else {
        await registrarConsulta({ ...datos, id_inscripcion: Number(formConsulta.id_inscripcion) });
        setMensaje({
          tipo: 'exito',
          texto: 'Consulta registrada correctamente en la bitácora.',
        });
      }

      setConsultaEditando(null);
      setFormConsulta(consultaVacia(catalogos.categorias));
      setBusquedaInscripcion('');
      setModalConsultaAbierto(false);
      cargarDatos();
    } catch (error) {
      setMensaje({
        tipo: 'error',
        texto: error.message || 'Error al guardar la consulta.',
      });
    } finally {
      setCargando(false);
    }
  };

  const handleSubmitEstudiante = async (e) => {
    e.preventDefault();
    setMensaje(null);

    if (!rutEsValido(formEstudiante.rut)) {
      setMensaje({
        tipo: 'error',
        texto: 'El RUT ingresado no es válido.',
      });
      return;
    }

    if (!formEstudiante.id_seccion) {
      setMensaje({
        tipo: 'error',
        texto: 'No hay una sección de práctica disponible para la carrera seleccionada en el periodo activo.',
      });
      return;
    }

    setCargando(true);
    try {
      const res = await crearEstudiante({
        ...formEstudiante,
        rut: formatearRut(formEstudiante.rut),
        anio_ingreso: Number(formEstudiante.anio_ingreso),
        id_carrera: Number(formEstudiante.id_carrera),
        id_sede: Number(formEstudiante.id_sede),
        id_seccion: Number(formEstudiante.id_seccion),
      });
      const inscripcionCreada = res?.data;

      setFormEstudiante(estudianteVacio(catalogos));
      setModalEstudianteAbierto(false);
      await cargarDatos();
      if (inscripcionCreada?.id_inscripcion) {
        handleSeleccionarInscripcion(inscripcionCreada);
      }
      setMensaje({
        tipo: 'exito',
        texto: 'Estudiante UBB registrado e inscrito correctamente.',
      });
    } catch (error) {
      setMensaje({
        tipo: 'error',
        texto: error.message || 'Error al registrar el estudiante.',
      });
    } finally {
      setCargando(false);
    }
  };

  const handleCrearEstudianteDesdeBusqueda = () => {
    const texto = busquedaInscripcion.trim();
    const pareceRut = /^[0-9kK.-]+$/.test(texto);
    setFormEstudiante((prev) => ({
      ...prev,
      rut: pareceRut ? formatearRut(texto) : '',
      nombres: !pareceRut ? soloLetras(texto) : '',
    }));
    setMostrarListaInscripciones(false);
    setModalEstudianteAbierto(true);
  };

  const handleCerrarSesion = async () => {
    await logout();
    navigate('/');
  };

  const inscripcionesFiltradas = inscripciones.filter((insc) => {
    if (formConsulta.id_inscripcion) return true;
    const q = busquedaInscripcion.trim().toLowerCase();
    if (!q) return true;
    const est = insc.estudiante;
    const qRut = q.replace(/[.-]/g, '');
    const estRut = est.rut.toLowerCase().replace(/[.-]/g, '');
    const texto = `${nombreCompleto(est)} ${est.correo_institucional} ${est.carrera?.codigo}`.toLowerCase();
    return texto.includes(q) || (qRut && estRut.includes(qRut));
  });

  const seccionesDeCarrera = catalogos.secciones.filter(
    (s) => String(s.id_carrera) === String(formEstudiante.id_carrera)
  );

  return (
    <div className="layout-ubb">
      <header className="topbar-ubb">
        <div>
          <strong>INTRANET PRÁCTICAS UBB</strong> — Registro y Seguimiento de Consultas
        </div>
        <div className="usuario-info">
          <span>
            {usuario?.nombre} <span className="badge-rol">{usuario?.rol}</span>
          </span>
          <button onClick={handleCerrarSesion} className="btn-salir">
            Cerrar sesión
          </button>
        </div>
      </header>

      <main className="contenido-principal">
        {mensaje && !modalConsultaAbierto && !modalEstudianteAbierto && (
          <div className={mensaje.tipo === 'exito' ? 'alerta-exito' : 'alerta-error'}>
            {mensaje.texto}
          </div>
        )}

        {/* PANEL DE MÉTRICAS RÁPIDAS (KPIs) */}
        <div className="kpis-grid">
          <div className="kpi-card">
            <div className="kpi-titulo">TOTAL CONSULTAS</div>
            <div className="kpi-valor">{kpis.total}</div>
          </div>

          <div
            onClick={() => setFiltroEstado(filtroEstado === 'PENDIENTE' ? 'TODOS' : 'PENDIENTE')}
            className={`kpi-card clickeable ${filtroEstado === 'PENDIENTE' ? 'activo-pendiente' : ''}`}
            title="Haz clic para filtrar consultas pendientes"
          >
            <div className="kpi-titulo pendiente">CONSULTAS PENDIENTES</div>
            <div className="kpi-valor pendiente">{kpis.pendientes}</div>
          </div>

          <div
            onClick={() => setFiltroEstado(filtroEstado === 'RESUELTA' ? 'TODOS' : 'RESUELTA')}
            className={`kpi-card clickeable ${filtroEstado === 'RESUELTA' ? 'activo-resuelta' : ''}`}
            title="Haz clic para filtrar consultas resueltas"
          >
            <div className="kpi-titulo resuelta">CONSULTAS RESUELTAS</div>
            <div className="kpi-valor resuelta">{kpis.resueltas}</div>
          </div>

          <div className="kpi-card">
            <div className="kpi-titulo">CATEGORÍA MÁS FRECUENTE</div>
            <div className="kpi-valor-texto">{kpis.categoriaTop}</div>
          </div>
        </div>

        <section className="tarjeta">
          <div className="tarjeta-header">
            <div>
              <h3>
                Bitácora de Consultas ({consultasFiltradas.length}
                {consultasFiltradas.length !== consultas.length ? ` de ${consultas.length}` : ''})
              </h3>
              <small className="subtexto-header">
                {usuario?.rol === 'COORDINADOR'
                  ? 'Vista global de Coordinación (todas las atenciones)'
                  : 'Mis atenciones registradas'}
              </small>
            </div>

            <div className="acciones-header">
              <button
                type="button"
                className="btn-secundario"
                onClick={() => {
                  setMensaje(null);
                  setModalEstudianteAbierto(true);
                }}
              >
                + Nuevo Estudiante
              </button>
              <button type="button" className="btn-primario-inline" onClick={abrirModalNuevaConsulta}>
                + Registrar Consulta
              </button>
            </div>
          </div>

          {/* BARRA DE BÚSQUEDA, BOTÓN DE FILTROS DESPLEGABLE Y CAMBIO DE VISTA */}
          <div className="barra-controles">
            <div className="barra-fila-principal">
              <input
                type="text"
                className="input-busqueda-global"
                value={filtroTexto}
                onChange={(e) => setFiltroTexto(e.target.value)}
                placeholder="Buscar por nombre, RUT, categoría, detalle o respuesta..."
              />

              <button
                type="button"
                onClick={() => setMostrarFiltros((prev) => !prev)}
                className={`btn-toggle-filtros ${
                  mostrarFiltros || cantidadFiltrosActivos > 0 ? 'activo' : ''
                }`}
              >
                <span>Filtros</span>
                {cantidadFiltrosActivos > 0 && (
                  <span className="badge-contador-filtros">{cantidadFiltrosActivos}</span>
                )}
                <span className="flecha-filtro">{mostrarFiltros ? '▲' : '▼'}</span>
              </button>

              <div className="switch-vista">
                <button
                  type="button"
                  onClick={() => setModoVista('CRONOLOGICA')}
                  className={`btn-vista ${modoVista === 'CRONOLOGICA' ? 'activo' : ''}`}
                >
                  Lista Cronológica
                </button>
                <button
                  type="button"
                  onClick={() => setModoVista('ESTUDIANTE')}
                  className={`btn-vista ${modoVista === 'ESTUDIANTE' ? 'activo' : ''}`}
                >
                  Agrupado por Estudiante ({expedientesAgrupados.length})
                </button>
              </div>
            </div>

            {mostrarFiltros && (
              <div className="panel-filtros-grid">
                <select
                  className="select-filtro"
                  value={filtroCarrera}
                  onChange={(e) => setFiltroCarrera(e.target.value)}
                >
                  <option value="TODAS">Carrera: Todas</option>
                  {catalogos.carreras.map((c) => (
                    <option key={c.id_carrera} value={c.codigo}>
                      {c.codigo}
                    </option>
                  ))}
                </select>

                <select
                  className="select-filtro"
                  value={filtroPractica}
                  onChange={(e) => setFiltroPractica(e.target.value)}
                >
                  <option value="TODAS">Práctica: Todas</option>
                  <option value="1">Práctica 1</option>
                  <option value="2">Práctica 2</option>
                </select>

                <select
                  className="select-filtro"
                  value={filtroCategoria}
                  onChange={(e) => setFiltroCategoria(e.target.value)}
                >
                  <option value="TODOS">Categoría: Todas</option>
                  {catalogos.categorias.map((cat) => (
                    <option key={cat.id_categoria} value={String(cat.id_categoria)}>
                      {cat.nombre}
                    </option>
                  ))}
                </select>

                <select
                  className="select-filtro"
                  value={filtroEstado}
                  onChange={(e) => setFiltroEstado(e.target.value)}
                >
                  <option value="TODOS">Estado: Todos</option>
                  <option value="PENDIENTE">Pendiente</option>
                  <option value="RESUELTA">Resuelta</option>
                </select>

                {usuario?.rol === 'COORDINADOR' && (
                  <select
                    className="select-filtro"
                    value={filtroAtendidoPor}
                    onChange={(e) => setFiltroAtendidoPor(e.target.value)}
                  >
                    <option value="TODOS">Atendido por: Todos</option>
                    {listaProfesionales.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nombre}
                      </option>
                    ))}
                  </select>
                )}

                {hayFiltrosActivos && (
                  <button type="button" className="btn-limpiar-filtros" onClick={limpiarFiltros}>
                    Limpiar filtros
                  </button>
                )}
              </div>
            )}
          </div>

          {/* MODO 1: TABLA CRONOLÓGICA */}
          {modoVista === 'CRONOLOGICA' ? (
            <>
              <div className="tabla-responsive">
                <table className="tabla-ubb">
                  <thead>
                    <tr>
                      <th>FECHA</th>
                      <th>ESTUDIANTE</th>
                      <th>PRÁCTICA</th>
                      <th>CATEGORÍA Y DETALLE</th>
                      <th>ESTADO</th>
                      <th>ATENDIDO POR</th>
                      <th>ACCIONES</th>
                    </tr>
                  </thead>
                  <tbody>
                    {consultasPaginadas.length === 0 ? (
                      <tr>
                        <td colSpan="7" className="celda-vacia">
                          {hayFiltrosActivos
                            ? 'No hay consultas que coincidan con los filtros aplicados.'
                            : 'No hay consultas registradas aún. Haz clic en "+ Registrar Consulta" para comenzar.'}
                        </td>
                      </tr>
                    ) : (
                      consultasPaginadas.map((c) => {
                        const est = c.inscripcion?.estudiante;
                        return (
                          <tr key={c.id_consulta}>
                            <td>
                              {new Date(c.fecha_hora).toLocaleString('es-CL', {
                                dateStyle: 'short',
                                timeStyle: 'short',
                              })}
                            </td>
                            <td>
                              <strong>{nombreCompleto(est)}</strong>
                              <br />
                              <small>{est?.rut}</small>
                            </td>
                            <td>
                              <span className="tag-carrera">{est?.carrera?.codigo}</span>
                              <br />
                              <small>
                                {etiquetaPractica(c.inscripcion)} · {c.inscripcion?.seccion?.periodo?.codigo}
                              </small>
                            </td>
                            <td>
                              <strong>{c.categoria?.nombre}</strong> ({MEDIOS_ATENCION[c.medio_atencion]})
                              <p className="texto-detalle">{c.descripcion}</p>
                              {c.respuesta && (
                                <p className="texto-respuesta">
                                  <strong>Resp:</strong> {c.respuesta}
                                </p>
                              )}
                            </td>
                            <td>
                              <button
                                type="button"
                                onClick={() => handleToggleEstado(c)}
                                title="Clic para cambiar estado"
                                className={`badge-estado ${c.estado === 'PENDIENTE' ? 'pendiente' : 'resuelta'}`}
                              >
                                {c.estado}
                              </button>
                            </td>
                            <td>
                              {nombreCompleto(c.usuario)}
                              <br />
                              <small>{c.usuario?.rol?.nombre}</small>
                            </td>
                            <td>
                              <div className="acciones-fila">
                                <button
                                  type="button"
                                  className="btn-accion-tabla"
                                  onClick={() => abrirModalEditarConsulta(c)}
                                  title="Editar registro"
                                >
                                  Editar
                                </button>
                                <button
                                  type="button"
                                  className="btn-accion-tabla anular"
                                  onClick={() => handleAnularConsulta(c)}
                                  title="Anular registro"
                                >
                                  Anular
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {totalPaginas > 1 && (
                <div className="paginacion-bar">
                  <span>
                    Página {paginaActual} de {totalPaginas}
                  </span>
                  <div className="paginacion-botones">
                    <button
                      type="button"
                      className="btn-secundario"
                      disabled={paginaActual === 1}
                      onClick={() => setPaginaActual((p) => Math.max(1, p - 1))}
                    >
                      Anterior
                    </button>
                    <button
                      type="button"
                      className="btn-secundario"
                      disabled={paginaActual === totalPaginas}
                      onClick={() => setPaginaActual((p) => Math.min(totalPaginas, p + 1))}
                    >
                      Siguiente
                    </button>
                  </div>
                </div>
              )}
            </>
          ) : (
            /* MODO 2: VISTA AGRUPADA POR EXPEDIENTE DE ESTUDIANTE */
            <div className="lista-expedientes">
              {expedientesAgrupados.length === 0 ? (
                <div className="celda-vacia">No hay expedientes que coincidan con los filtros.</div>
              ) : (
                expedientesAgrupados.map((grupo) => (
                  <div key={grupo.estudiante.id_estudiante} className="card-expediente">
                    <div>
                      <div className="expediente-titulo">
                        <strong className="expediente-nombre">{nombreCompleto(grupo.estudiante)}</strong>
                        <span className="tag-carrera">{grupo.estudiante.carrera?.codigo}</span>
                        <span className="expediente-practica">{grupo.practicas}</span>
                      </div>
                      <div className="expediente-sub">
                        RUT: {grupo.estudiante.rut} • {grupo.estudiante.correo_institucional} • Última
                        atención: {new Date(grupo.ultimaFecha).toLocaleDateString('es-CL')}
                      </div>
                    </div>

                    <div className="expediente-acciones">
                      <span className="pill-consultas">
                        {grupo.consultas.length} {grupo.consultas.length === 1 ? 'consulta' : 'consultas'}
                      </span>

                      {grupo.pendientes > 0 && (
                        <span className="pill-pendientes">
                          {grupo.pendientes} pendiente{grupo.pendientes > 1 ? 's' : ''}
                        </span>
                      )}

                      <button
                        type="button"
                        className="btn-primario-inline"
                        onClick={() => setExpedienteSeleccionado(grupo)}
                      >
                        Ver Historial
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </section>
      </main>

      {/* MODAL 1: REGISTRAR O EDITAR CONSULTA */}
      <Modal
        abierto={modalConsultaAbierto}
        cerrarAlHacerClickAfuera={false}
        onCerrar={() => {
          setModalConsultaAbierto(false);
          setConsultaEditando(null);
        }}
        titulo={consultaEditando ? 'Editar Consulta / Seguimiento' : 'Registrar Nueva Consulta / Atención'}
      >
        {mensaje && (
          <div className={mensaje.tipo === 'exito' ? 'alerta-exito' : 'alerta-error'}>{mensaje.texto}</div>
        )}

        <form onSubmit={handleSubmitConsulta}>
          <div className="campo busq-wrap">
            <label>Estudiante UBB (inscripción de práctica) *</label>
            <div className="busq-input-box">
              <input
                type="text"
                disabled={Boolean(consultaEditando)}
                value={busquedaInscripcion}
                onFocus={() => !consultaEditando && setMostrarListaInscripciones(true)}
                onBlur={() => setTimeout(() => setMostrarListaInscripciones(false), 150)}
                onChange={(e) => {
                  setBusquedaInscripcion(e.target.value);
                  if (formConsulta.id_inscripcion) {
                    setFormConsulta((prev) => ({ ...prev, id_inscripcion: '' }));
                  }
                  setMostrarListaInscripciones(true);
                }}
                placeholder="Buscar por RUT, nombre, apellido o correo..."
                className={`busq-input ${
                  busquedaInscripcion.trim() && !formConsulta.id_inscripcion ? 'aviso' : ''
                }`}
              />
              {busquedaInscripcion && !consultaEditando && (
                <button
                  type="button"
                  onClick={() => handleSeleccionarInscripcion(null)}
                  title="Limpiar estudiante"
                  className="busq-limpiar"
                >
                  ✕
                </button>
              )}
            </div>

            {mostrarListaInscripciones && !consultaEditando && (
              <div className="busq-dropdown">
                {inscripcionesFiltradas.length === 0 ? (
                  <div className="busq-vacio">
                    <span>No se encontraron estudiantes con "{busquedaInscripcion}"</span>
                    <button
                      type="button"
                      onMouseDown={handleCrearEstudianteDesdeBusqueda}
                      className="btn-primario-inline btn-crear-rapido"
                    >
                      + Registrar "{busquedaInscripcion}" como Nuevo Estudiante
                    </button>
                  </div>
                ) : (
                  inscripcionesFiltradas.map((insc) => {
                    const est = insc.estudiante;
                    const seleccionado = String(formConsulta.id_inscripcion) === String(insc.id_inscripcion);
                    return (
                      <div
                        key={insc.id_inscripcion}
                        onMouseDown={() => handleSeleccionarInscripcion(insc)}
                        className={`busq-opcion ${seleccionado ? 'seleccionado' : ''}`}
                      >
                        <span>
                          <strong>{est.rut}</strong> — {apellidosDe(est)}, {est.nombres}
                        </span>
                        <span className="busq-opcion-tag">
                          {est.carrera?.codigo} (P{numeroPractica(insc)} {insc.seccion?.periodo?.codigo})
                        </span>
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </div>

          <div className="fila-2">
            <div className="campo">
              <label>Medio de Atención</label>
              <select
                value={formConsulta.medio_atencion}
                onChange={(e) => setFormConsulta({ ...formConsulta, medio_atencion: e.target.value })}
              >
                {Object.entries(MEDIOS_ATENCION).map(([valor, etiqueta]) => (
                  <option key={valor} value={valor}>
                    {etiqueta}
                  </option>
                ))}
              </select>
            </div>

            <div className="campo">
              <label>Categoría *</label>
              <select
                value={formConsulta.id_categoria}
                onChange={(e) => setFormConsulta({ ...formConsulta, id_categoria: e.target.value })}
                required
              >
                {catalogos.categorias.map((cat) => (
                  <option key={cat.id_categoria} value={String(cat.id_categoria)}>
                    {cat.nombre}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="campo">
            <label>Detalle de la Consulta *</label>
            <textarea
              rows="3"
              maxLength={2000}
              value={formConsulta.descripcion}
              onChange={(e) => setFormConsulta({ ...formConsulta, descripcion: e.target.value })}
              placeholder="Describe el problema o consulta planteada por el estudiante..."
              required
            />
          </div>

          <div className="campo">
            <label>Respuesta Entregada</label>
            <textarea
              rows="2"
              maxLength={2000}
              value={formConsulta.respuesta}
              onChange={(e) => {
                const val = e.target.value;
                setFormConsulta((prev) => ({
                  ...prev,
                  respuesta: val,
                  // Al registrar, se sugiere RESUELTA si hay respuesta (se puede cambiar abajo)
                  estado: !consultaEditando ? (val.trim() ? 'RESUELTA' : 'PENDIENTE') : prev.estado,
                }));
              }}
              placeholder="Orientación o solución entregada..."
            />
          </div>

          <div className="campo">
            <label>Estado de Seguimiento</label>
            <select
              value={formConsulta.estado}
              onChange={(e) => setFormConsulta({ ...formConsulta, estado: e.target.value })}
            >
              {Object.entries(ESTADOS_CONSULTA).map(([valor, etiqueta]) => (
                <option key={valor} value={valor}>
                  {etiqueta}
                </option>
              ))}
            </select>
          </div>

          <div className="modal-footer">
            <button
              type="button"
              className="btn-cancelar"
              onClick={() => {
                setModalConsultaAbierto(false);
                setConsultaEditando(null);
              }}
            >
              Cancelar
            </button>
            <button type="submit" disabled={cargando} className="btn-primario-inline">
              {cargando ? 'Guardando...' : consultaEditando ? 'Guardar Cambios' : 'Registrar Consulta'}
            </button>
          </div>
        </form>
      </Modal>

      {/* MODAL 2: REGISTRAR NUEVO ESTUDIANTE (Y SU INSCRIPCIÓN) */}
      <Modal
        abierto={modalEstudianteAbierto}
        cerrarAlHacerClickAfuera={false}
        onCerrar={() => setModalEstudianteAbierto(false)}
        titulo="Registrar Nuevo Estudiante UBB"
      >
        {mensaje && (
          <div className={mensaje.tipo === 'exito' ? 'alerta-exito' : 'alerta-error'}>{mensaje.texto}</div>
        )}

        <form onSubmit={handleSubmitEstudiante}>
          <div className="fila-2">
            <div className="campo">
              <label>RUT *</label>
              <input
                placeholder="Ej: 21.123.456-7"
                value={formEstudiante.rut}
                onChange={(e) => setFormEstudiante({ ...formEstudiante, rut: formatearRut(e.target.value) })}
                required
              />
            </div>
            <div className="campo">
              <label>Correo Institucional *</label>
              <input
                type="email"
                maxLength={100}
                placeholder="nombre@alumnos.ubiobio.cl"
                value={formEstudiante.correo_institucional}
                onChange={(e) =>
                  setFormEstudiante({ ...formEstudiante, correo_institucional: e.target.value })
                }
                required
              />
            </div>
          </div>

          <div className="campo">
            <label>Nombres *</label>
            <input
              placeholder="Ej: María José"
              maxLength={60}
              value={formEstudiante.nombres}
              onChange={(e) => setFormEstudiante({ ...formEstudiante, nombres: soloLetras(e.target.value) })}
              required
            />
          </div>

          <div className="fila-2">
            <div className="campo">
              <label>Apellido Paterno *</label>
              <input
                placeholder="Ej: Pérez"
                maxLength={40}
                value={formEstudiante.apellido_paterno}
                onChange={(e) =>
                  setFormEstudiante({ ...formEstudiante, apellido_paterno: soloLetras(e.target.value) })
                }
                required
              />
            </div>
            <div className="campo">
              <label>Apellido Materno</label>
              <input
                placeholder="Ej: Soto"
                maxLength={40}
                value={formEstudiante.apellido_materno}
                onChange={(e) =>
                  setFormEstudiante({ ...formEstudiante, apellido_materno: soloLetras(e.target.value) })
                }
              />
            </div>
          </div>

          <div className="fila-2">
            <div className="campo">
              <label>Carrera *</label>
              <select
                value={formEstudiante.id_carrera}
                onChange={(e) =>
                  setFormEstudiante({
                    ...formEstudiante,
                    id_carrera: e.target.value,
                    id_seccion: primeraSeccionDe(catalogos.secciones, e.target.value),
                  })
                }
                required
              >
                {catalogos.carreras.map((c) => (
                  <option key={c.id_carrera} value={String(c.id_carrera)}>
                    {c.codigo} ({c.nombre})
                  </option>
                ))}
              </select>
            </div>
            <div className="campo">
              <label>Sede *</label>
              <select
                value={formEstudiante.id_sede}
                onChange={(e) => setFormEstudiante({ ...formEstudiante, id_sede: e.target.value })}
                required
              >
                {catalogos.sedes.map((s) => (
                  <option key={s.id_sede} value={String(s.id_sede)}>
                    {s.nombre}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="campo">
            <label>Práctica / Sección (periodo activo) *</label>
            <select
              value={formEstudiante.id_seccion}
              onChange={(e) => setFormEstudiante({ ...formEstudiante, id_seccion: e.target.value })}
              required
            >
              {seccionesDeCarrera.length === 0 ? (
                <option value="">No hay secciones disponibles para esta carrera</option>
              ) : (
                seccionesDeCarrera.map((s) => (
                  <option key={s.id_seccion} value={String(s.id_seccion)}>
                    {s.asignatura?.nombre} — Sección {s.numero_seccion} ({s.periodo?.codigo})
                  </option>
                ))
              )}
            </select>
          </div>

          <div className="fila-2">
            <div className="campo">
              <label>Código de Plan *</label>
              <input
                placeholder="Ej: ICINF-2016"
                maxLength={20}
                value={formEstudiante.codigo_plan}
                onChange={(e) =>
                  setFormEstudiante({
                    ...formEstudiante,
                    codigo_plan: e.target.value.replace(/[^a-zA-Z0-9-]/g, '').toUpperCase(),
                  })
                }
                required
              />
            </div>
            <div className="campo">
              <label>Año de Ingreso (cohorte) *</label>
              <input
                type="number"
                min={1990}
                max={ANIO_ACTUAL}
                placeholder={String(ANIO_ACTUAL - 3)}
                value={formEstudiante.anio_ingreso}
                onChange={(e) => setFormEstudiante({ ...formEstudiante, anio_ingreso: e.target.value })}
                required
              />
            </div>
          </div>

          <div className="campo">
            <label>Teléfono (Opcional)</label>
            <input
              placeholder="+56 9 12345678"
              maxLength={16}
              value={formEstudiante.telefono}
              onChange={(e) =>
                setFormEstudiante({
                  ...formEstudiante,
                  telefono: e.target.value.replace(/[^0-9+\s]/g, ''),
                })
              }
            />
          </div>

          <div className="modal-footer">
            <button type="button" className="btn-cancelar" onClick={() => setModalEstudianteAbierto(false)}>
              Cancelar
            </button>
            <button type="submit" disabled={cargando} className="btn-primario-inline">
              {cargando ? 'Guardando...' : 'Guardar Estudiante'}
            </button>
          </div>
        </form>
      </Modal>

      {/* MODAL 3: EXPEDIENTE / LÍNEA DE TIEMPO DEL ESTUDIANTE */}
      <Modal
        abierto={Boolean(expedienteSeleccionado)}
        onCerrar={() => setExpedienteSeleccionado(null)}
        titulo={
          expedienteSeleccionado ? `Expediente: ${nombreCompleto(expedienteSeleccionado.estudiante)}` : ''
        }
      >
        {expedienteSeleccionado && (
          <div className="expediente-modal-body">
            <div className="expediente-ficha">
              <strong>RUT:</strong> {expedienteSeleccionado.estudiante.rut} | <strong>Carrera:</strong>{' '}
              {expedienteSeleccionado.estudiante.carrera?.codigo} ({expedienteSeleccionado.practicas}) |{' '}
              <strong>Sede:</strong> {expedienteSeleccionado.estudiante.sede?.nombre} |{' '}
              <strong>Correo:</strong> {expedienteSeleccionado.estudiante.correo_institucional}
            </div>

            <div className="expediente-timeline">
              {expedienteSeleccionado.consultas.map((c) => {
                return (
                  <div key={c.id_consulta} className="timeline-item">
                    <div className="timeline-header">
                      <span>
                        {new Date(c.fecha_hora).toLocaleString('es-CL', {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        })}{' '}
                        • Atendido por <strong>{nombreCompleto(c.usuario)}</strong>
                      </span>
                      <span
                        className={
                          c.estado === 'PENDIENTE' ? 'timeline-estado-pendiente' : 'timeline-estado-resuelta'
                        }
                      >
                        {c.estado}
                      </span>
                    </div>

                    <div className="timeline-motivo">
                      {c.categoria?.nombre} ({MEDIOS_ATENCION[c.medio_atencion]}) · {etiquetaPractica(c.inscripcion)}
                    </div>
                    <p className="timeline-desc">{c.descripcion}</p>
                    {c.respuesta && (
                      <p className="texto-respuesta">
                        <strong>Resp:</strong> {c.respuesta}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="modal-footer">
              <button type="button" className="btn-cancelar" onClick={() => setExpedienteSeleccionado(null)}>
                Cerrar Expediente
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
