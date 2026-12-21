import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { getUsuarioActual, logout } from '../services/auth.service.js';
import {
  obtenerEstudiantes,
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

const MOTIVOS_OPCIONES = [
  'Validación de proyecto',
  'Problema técnico',
  'Problema con empresa o supervisor',
  'Plazos o informes',
  'Administrativo',
];

export default function RegistrarConsulta() {
  const navigate = useNavigate();
  const usuario = getUsuarioActual();

  const [estudiantes, setEstudiantes] = useState([]);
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
  const [filtroMotivo, setFiltroMotivo] = useState('TODOS');
  const [filtroEstado, setFiltroEstado] = useState('TODOS');
  const [filtroAtendidoPor, setFiltroAtendidoPor] = useState('TODOS');
  const [paginaActual, setPaginaActual] = useState(1);

  // Buscador filtrable de Estudiante dentro del Modal
  const [busquedaEstudiante, setBusquedaEstudiante] = useState('');
  const [mostrarListaEstudiantes, setMostrarListaEstudiantes] = useState(false);

  const [formConsulta, setFormConsulta] = useState({
    estudianteId: '',
    medio: 'PRESENCIAL',
    motivo: 'Validación de proyecto',
    descripcion: '',
    respuesta: '',
    acuerdos: '',
    estado: 'RESUELTA',
  });

  const [formEstudiante, setFormEstudiante] = useState({
    rut: '',
    nombres: '',
    apellidos: '',
    email: '',
    telefono: '',
    carrera: 'ICInf',
    practica: 'PRACTICA_2',
    semestre: '2026-2',
  });

  useEffect(() => {
    cargarDatos();
  }, []);

  const cargarDatos = async () => {
    try {
      const [resEst, resCons] = await Promise.all([
        obtenerEstudiantes(),
        obtenerConsultas(),
      ]);
      const listaEst = resEst?.data || resEst || [];
      const listaCons = resCons?.data || resCons || [];
      setEstudiantes(Array.isArray(listaEst) ? listaEst : []);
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
      if (c.atendidoPor?.id) {
        mapa.set(c.atendidoPor.id, c.atendidoPor.nombre);
      }
    });
    return Array.from(mapa.entries()).map(([id, nombre]) => ({ id, nombre }));
  }, [consultas]);

  const consultasFiltradas = useMemo(() => {
    const q = filtroTexto.trim().toLowerCase();
    const qRutLimpio = q.replace(/[.-]/g, '');

    return consultas.filter((c) => {
      if (filtroCarrera !== 'TODAS' && c.estudiante?.carrera !== filtroCarrera) return false;
      if (filtroPractica !== 'TODAS' && c.estudiante?.practica !== filtroPractica) return false;
      if (filtroMotivo !== 'TODOS' && c.motivo !== filtroMotivo) return false;
      if (filtroEstado !== 'TODOS' && c.estado !== filtroEstado) return false;
      if (
        filtroAtendidoPor !== 'TODOS' &&
        String(c.atendidoPor?.id) !== String(filtroAtendidoPor)
      ) {
        return false;
      }

      if (q) {
        const nombreCompleto = `${c.estudiante?.nombres || ''} ${c.estudiante?.apellidos || ''}`.toLowerCase();
        const rutNorm = (c.estudiante?.rut || '').toLowerCase().replace(/[.-]/g, '');
        const detalle = `${c.motivo} ${c.descripcion} ${c.respuesta || ''} ${c.acuerdos || ''}`.toLowerCase();

        const coincide =
          nombreCompleto.includes(q) ||
          (qRutLimpio && rutNorm.includes(qRutLimpio)) ||
          detalle.includes(q);
        if (!coincide) return false;
      }

      return true;
    });
  }, [
    consultas,
    filtroTexto,
    filtroCarrera,
    filtroPractica,
    filtroMotivo,
    filtroEstado,
    filtroAtendidoPor,
  ]);

  useEffect(() => {
    setPaginaActual(1);
  }, [filtroTexto, filtroCarrera, filtroPractica, filtroMotivo, filtroEstado, filtroAtendidoPor]);

  const kpis = useMemo(() => {
    const total = consultas.length;
    const pendientes = consultas.filter((c) => c.estado === 'PENDIENTE').length;
    const resueltas = consultas.filter((c) => c.estado === 'RESUELTA').length;

    const conteoMotivos = {};
    consultas.forEach((c) => {
      conteoMotivos[c.motivo] = (conteoMotivos[c.motivo] || 0) + 1;
    });
    const motivoTop = Object.entries(conteoMotivos).sort((a, b) => b[1] - a[1])[0];

    return {
      total,
      pendientes,
      resueltas,
      motivoTop: motivoTop ? `${motivoTop[0]} (${motivoTop[1]})` : 'Sin datos',
    };
  }, [consultas]);

  const expedientesAgrupados = useMemo(() => {
    const mapa = new Map();
    consultasFiltradas.forEach((c) => {
      const est = c.estudiante;
      if (!est) return;
      if (!mapa.has(est.id)) {
        mapa.set(est.id, {
          estudiante: est,
          consultas: [],
          pendientes: 0,
          ultimaFecha: c.fecha,
        });
      }
      const grupo = mapa.get(est.id);
      grupo.consultas.push(c);
      if (c.estado === 'PENDIENTE') grupo.pendientes += 1;
      if (new Date(c.fecha) > new Date(grupo.ultimaFecha)) {
        grupo.ultimaFecha = c.fecha;
      }
    });
    return Array.from(mapa.values()).sort(
      (a, b) => new Date(b.ultimaFecha) - new Date(a.ultimaFecha)
    );
  }, [consultasFiltradas]);

  const totalPaginas = Math.max(1, Math.ceil(consultasFiltradas.length / ITEMS_POR_PAGINA));
  const consultasPaginadas = consultasFiltradas.slice(
    (paginaActual - 1) * ITEMS_POR_PAGINA,
    paginaActual * ITEMS_POR_PAGINA
  );

  const cantidadFiltrosActivos = [
    filtroCarrera !== 'TODAS',
    filtroPractica !== 'TODAS',
    filtroMotivo !== 'TODOS',
    filtroEstado !== 'TODOS',
    filtroAtendidoPor !== 'TODOS',
  ].filter(Boolean).length;

  const hayFiltrosActivos = filtroTexto !== '' || cantidadFiltrosActivos > 0;

  const limpiarFiltros = () => {
    setFiltroTexto('');
    setFiltroCarrera('TODAS');
    setFiltroPractica('TODAS');
    setFiltroMotivo('TODOS');
    setFiltroEstado('TODOS');
    setFiltroAtendidoPor('TODOS');
  };

  const handleSeleccionarEstudiante = (est) => {
    if (!est) {
      setFormConsulta((prev) => ({ ...prev, estudianteId: '' }));
      setBusquedaEstudiante('');
      setMostrarListaEstudiantes(false);
      return;
    }

    const etiqueta = `${est.rut} - ${est.apellidos}, ${est.nombres} (${est.carrera} - ${
      est.practica === 'PRACTICA_1' ? 'P1' : 'P2'
    })`;
    setFormConsulta((prev) => ({ ...prev, estudianteId: String(est.id) }));
    setBusquedaEstudiante(etiqueta);
    setMostrarListaEstudiantes(false);
  };

  const abrirModalNuevaConsulta = () => {
    setMensaje(null);
    setConsultaEditando(null);
    setFormConsulta({
      estudianteId: '',
      medio: 'PRESENCIAL',
      motivo: 'Validación de proyecto',
      descripcion: '',
      respuesta: '',
      acuerdos: '',
      estado: 'RESUELTA',
    });
    setBusquedaEstudiante('');
    setModalConsultaAbierto(true);
  };

  const abrirModalEditarConsulta = (c) => {
    setMensaje(null);
    setConsultaEditando(c);
    setFormConsulta({
      estudianteId: String(c.estudianteId),
      medio: c.medio,
      motivo: c.motivo,
      descripcion: c.descripcion,
      respuesta: c.respuesta || '',
      acuerdos: c.acuerdos || '',
      estado: c.estado,
    });
    setBusquedaEstudiante(
      `${c.estudiante?.rut} - ${c.estudiante?.apellidos}, ${c.estudiante?.nombres}`
    );
    setModalConsultaAbierto(true);
  };

  const handleToggleEstado = async (c) => {
    const nuevoEstado = c.estado === 'PENDIENTE' ? 'RESUELTA' : 'PENDIENTE';
    try {
      await cambiarEstadoConsulta(c.id, nuevoEstado);
      setMensaje({
        tipo: 'exito',
        texto:
          nuevoEstado === 'RESUELTA'
            ? 'Acuerdo marcado como resuelto.'
            : 'Consulta reabierta como pendiente.',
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
      `¿Seguro que deseas anular esta consulta de ${c.estudiante?.nombres} ${c.estudiante?.apellidos}? El registro quedará oculto de la bitácora manteniendo auditoría.`
    );
    if (!confirmar) return;

    try {
      await anularConsulta(c.id);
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

    if (!consultaEditando && !formConsulta.estudianteId) {
      setMensaje({
        tipo: 'error',
        texto: 'Debes seleccionar un estudiante válido de la lista desplegable.',
      });
      return;
    }

    if (!TIENE_LETRAS_REGEX.test(formConsulta.descripcion.trim())) {
      setMensaje({
        tipo: 'error',
        texto: 'El detalle de la consulta debe incluir texto explicativo.',
      });
      return;
    }

    const acuerdosTrim = formConsulta.acuerdos.trim();
    const estadoFinal = consultaEditando
      ? formConsulta.estado
      : acuerdosTrim
      ? 'PENDIENTE'
      : 'RESUELTA';

    setCargando(true);
    try {
      if (consultaEditando) {
        await actualizarConsulta(consultaEditando.id, {
          medio: formConsulta.medio,
          motivo: formConsulta.motivo,
          descripcion: formConsulta.descripcion.trim(),
          respuesta: formConsulta.respuesta.trim(),
          acuerdos: acuerdosTrim,
          estado: estadoFinal,
        });
        setMensaje({
          tipo: 'exito',
          texto: 'Consulta actualizada correctamente.',
        });
      } else {
        await registrarConsulta({
          ...formConsulta,
          estudianteId: Number(formConsulta.estudianteId),
          descripcion: formConsulta.descripcion.trim(),
          respuesta: formConsulta.respuesta.trim(),
          acuerdos: acuerdosTrim,
          estado: estadoFinal,
        });
        setMensaje({
          tipo: 'exito',
          texto: 'Consulta registrada correctamente en la bitácora.',
        });
      }

      setConsultaEditando(null);
      setFormConsulta({
        estudianteId: '',
        medio: 'PRESENCIAL',
        motivo: 'Validación de proyecto',
        descripcion: '',
        respuesta: '',
        acuerdos: '',
        estado: 'RESUELTA',
      });
      setBusquedaEstudiante('');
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

    setCargando(true);
    try {
      const res = await crearEstudiante({
        ...formEstudiante,
        rut: formatearRut(formEstudiante.rut),
      });
      const creado = res?.data || res;

      setFormEstudiante({
        rut: '',
        nombres: '',
        apellidos: '',
        email: '',
        telefono: '',
        carrera: 'ICInf',
        practica: 'PRACTICA_2',
        semestre: '2026-2',
      });
      setModalEstudianteAbierto(false);
      await cargarDatos();
      if (creado?.id) {
        handleSeleccionarEstudiante(creado);
      }
      setMensaje({
        tipo: 'exito',
        texto: 'Estudiante UBB registrado correctamente.',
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
    const texto = busquedaEstudiante.trim();
    const pareceRut = /^[0-9kK.-]+$/.test(texto);
    setFormEstudiante((prev) => ({
      ...prev,
      rut: pareceRut ? formatearRut(texto) : '',
      nombres: !pareceRut ? texto : '',
    }));
    setMostrarListaEstudiantes(false);
    setModalEstudianteAbierto(true);
  };

  const handleCerrarSesion = async () => {
    await logout();
    navigate('/');
  };

  const estudiantesFiltrados = estudiantes.filter((est) => {
    if (formConsulta.estudianteId) return true;
    const q = busquedaEstudiante.trim().toLowerCase();
    if (!q) return true;
    const qRut = q.replace(/[.-]/g, '');
    const estRut = est.rut.toLowerCase().replace(/[.-]/g, '');
    const texto = `${est.nombres} ${est.apellidos} ${est.email} ${est.carrera}`.toLowerCase();
    return texto.includes(q) || (qRut && estRut.includes(qRut));
  });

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
            title="Haz clic para filtrar acuerdos pendientes"
          >
            <div className="kpi-titulo pendiente">ACUERDOS PENDIENTES</div>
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
            <div className="kpi-titulo">MOTIVO MÁS FRECUENTE</div>
            <div className="kpi-valor-texto">{kpis.motivoTop}</div>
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
              <button
                type="button"
                className="btn-primario-inline"
                onClick={abrirModalNuevaConsulta}
              >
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
                placeholder="Buscar por nombre, RUT, detalle o acuerdo..."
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
                  <option value="ICInf">ICInf (Civil)</option>
                  <option value="IECI">IECI (Ejecución)</option>
                </select>

                <select
                  className="select-filtro"
                  value={filtroPractica}
                  onChange={(e) => setFiltroPractica(e.target.value)}
                >
                  <option value="TODAS">Práctica: Todas</option>
                  <option value="PRACTICA_1">Práctica 1</option>
                  <option value="PRACTICA_2">Práctica 2</option>
                </select>

                <select
                  className="select-filtro"
                  value={filtroMotivo}
                  onChange={(e) => setFiltroMotivo(e.target.value)}
                >
                  <option value="TODOS">Motivo: Todos</option>
                  {MOTIVOS_OPCIONES.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>

                <select
                  className="select-filtro"
                  value={filtroEstado}
                  onChange={(e) => setFiltroEstado(e.target.value)}
                >
                  <option value="TODOS">Estado: Todos</option>
                  <option value="PENDIENTE">Pendiente (Con acuerdo)</option>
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
                  <button
                    type="button"
                    className="btn-limpiar-filtros"
                    onClick={limpiarFiltros}
                  >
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
                      <th>MOTIVO Y DETALLE</th>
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
                      consultasPaginadas.map((c) => (
                        <tr key={c.id}>
                          <td>
                            {new Date(c.fecha).toLocaleString('es-CL', {
                              dateStyle: 'short',
                              timeStyle: 'short',
                            })}
                          </td>
                          <td>
                            <strong>
                              {c.estudiante?.nombres} {c.estudiante?.apellidos}
                            </strong>
                            <br />
                            <small>{c.estudiante?.rut}</small>
                          </td>
                          <td>
                            <span className="tag-carrera">{c.estudiante?.carrera}</span>
                            <br />
                            <small>
                              {c.estudiante?.practica === 'PRACTICA_1' ? 'Práctica 1' : 'Práctica 2'}
                            </small>
                          </td>
                          <td>
                            <strong>{c.motivo}</strong> ({c.medio})
                            <p className="texto-detalle">{c.descripcion}</p>
                            {c.respuesta && (
                              <p className="texto-respuesta">
                                <strong>Resp:</strong> {c.respuesta}
                              </p>
                            )}
                            {c.acuerdos && (
                              <p className="texto-acuerdo">
                                <strong>Acuerdo:</strong> {c.acuerdos}
                              </p>
                            )}
                          </td>
                          <td>
                            <button
                              type="button"
                              onClick={() => handleToggleEstado(c)}
                              title="Clic para cambiar estado"
                              className={`badge-estado ${
                                c.estado === 'PENDIENTE' ? 'pendiente' : 'resuelta'
                              }`}
                            >
                              {c.estado === 'PENDIENTE' ? 'PENDIENTE' : 'RESUELTA'}
                            </button>
                          </td>
                          <td>
                            {c.atendidoPor?.nombre}
                            <br />
                            <small>{c.atendidoPor?.rol}</small>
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
                      ))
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
                <div className="celda-vacia">
                  No hay expedientes que coincidan con los filtros.
                </div>
              ) : (
                expedientesAgrupados.map((grupo) => (
                  <div key={grupo.estudiante.id} className="card-expediente">
                    <div>
                      <div className="expediente-titulo">
                        <strong className="expediente-nombre">
                          {grupo.estudiante.nombres} {grupo.estudiante.apellidos}
                        </strong>
                        <span className="tag-carrera">{grupo.estudiante.carrera}</span>
                        <span className="expediente-practica">
                          {grupo.estudiante.practica === 'PRACTICA_1' ? 'Práctica 1' : 'Práctica 2'}
                        </span>
                      </div>
                      <div className="expediente-sub">
                        RUT: {grupo.estudiante.rut} • {grupo.estudiante.email} • Última atención:{' '}
                        {new Date(grupo.ultimaFecha).toLocaleDateString('es-CL')}
                      </div>
                    </div>

                    <div className="expediente-acciones">
                      <span className="pill-consultas">
                        {grupo.consultas.length}{' '}
                        {grupo.consultas.length === 1 ? 'consulta' : 'consultas'}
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
        titulo={
          consultaEditando
            ? 'Editar Consulta / Seguimiento'
            : 'Registrar Nueva Consulta / Atención'
        }
      >
        {mensaje && (
          <div className={mensaje.tipo === 'exito' ? 'alerta-exito' : 'alerta-error'}>
            {mensaje.texto}
          </div>
        )}

        <form onSubmit={handleSubmitConsulta}>
          <div className="campo busq-wrap">
            <label>Estudiante UBB *</label>
            <div className="busq-input-box">
              <input
                type="text"
                disabled={Boolean(consultaEditando)}
                value={busquedaEstudiante}
                onFocus={() => !consultaEditando && setMostrarListaEstudiantes(true)}
                onBlur={() => setTimeout(() => setMostrarListaEstudiantes(false), 150)}
                onChange={(e) => {
                  setBusquedaEstudiante(e.target.value);
                  if (formConsulta.estudianteId) {
                    setFormConsulta((prev) => ({ ...prev, estudianteId: '' }));
                  }
                  setMostrarListaEstudiantes(true);
                }}
                placeholder="Buscar por RUT, nombre, apellido o correo..."
                className={`busq-input ${
                  busquedaEstudiante.trim() && !formConsulta.estudianteId ? 'aviso' : ''
                }`}
              />
              {busquedaEstudiante && !consultaEditando && (
                <button
                  type="button"
                  onClick={() => handleSeleccionarEstudiante(null)}
                  title="Limpiar estudiante"
                  className="busq-limpiar"
                >
                  ✕
                </button>
              )}
            </div>

            {mostrarListaEstudiantes && !consultaEditando && (
              <div className="busq-dropdown">
                {estudiantesFiltrados.length === 0 ? (
                  <div className="busq-vacio">
                    <span>No se encontraron estudiantes con "{busquedaEstudiante}"</span>
                    <button
                      type="button"
                      onMouseDown={handleCrearEstudianteDesdeBusqueda}
                      className="btn-primario-inline btn-crear-rapido"
                    >
                      + Registrar "{busquedaEstudiante}" como Nuevo Estudiante
                    </button>
                  </div>
                ) : (
                  estudiantesFiltrados.map((est) => {
                    const seleccionado = String(formConsulta.estudianteId) === String(est.id);
                    return (
                      <div
                        key={est.id}
                        onMouseDown={() => handleSeleccionarEstudiante(est)}
                        className={`busq-opcion ${seleccionado ? 'seleccionado' : ''}`}
                      >
                        <span>
                          <strong>{est.rut}</strong> — {est.apellidos}, {est.nombres}
                        </span>
                        <span className="busq-opcion-tag">
                          {est.carrera} ({est.practica === 'PRACTICA_1' ? 'P1' : 'P2'})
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
                value={formConsulta.medio}
                onChange={(e) => setFormConsulta({ ...formConsulta, medio: e.target.value })}
              >
                <option value="PRESENCIAL">Presencial</option>
                <option value="VIDEOCONFERENCIA">Videollamada (Zoom/Meet)</option>
                <option value="CORREO">Correo Electrónico</option>
                <option value="OTRO">Otro</option>
              </select>
            </div>

            <div className="campo">
              <label>Motivo / Categoría</label>
              <select
                value={formConsulta.motivo}
                onChange={(e) => setFormConsulta({ ...formConsulta, motivo: e.target.value })}
              >
                {MOTIVOS_OPCIONES.map((m) => (
                  <option key={m} value={m}>
                    {m}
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
              onChange={(e) => setFormConsulta({ ...formConsulta, respuesta: e.target.value })}
              placeholder="Orientación o solución entregada..."
            />
          </div>

          <div className="fila-2">
            <div className="campo">
              <label>Acuerdos / Compromisos</label>
              <input
                type="text"
                maxLength={1000}
                value={formConsulta.acuerdos}
                onChange={(e) => {
                  const val = e.target.value;
                  setFormConsulta((prev) => ({
                    ...prev,
                    acuerdos: val,
                    estado: !consultaEditando
                      ? val.trim()
                        ? 'PENDIENTE'
                        : 'RESUELTA'
                      : prev.estado,
                  }));
                }}
                placeholder="Ej: Enviar formulario F1 corregido antes del viernes"
              />
            </div>

            <div className="campo">
              <label>Estado de Seguimiento</label>
              <select
                value={formConsulta.estado}
                onChange={(e) => setFormConsulta({ ...formConsulta, estado: e.target.value })}
              >
                <option value="RESUELTA">Resuelta / Cerrada</option>
                <option value="PENDIENTE">Pendiente de cumplimiento</option>
              </select>
            </div>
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
              {cargando
                ? 'Guardando...'
                : consultaEditando
                ? 'Guardar Cambios'
                : 'Registrar Consulta'}
            </button>
          </div>
        </form>
      </Modal>

      {/* MODAL 2: REGISTRAR NUEVO ESTUDIANTE */}
      <Modal
        abierto={modalEstudianteAbierto}
        cerrarAlHacerClickAfuera={false}
        onCerrar={() => setModalEstudianteAbierto(false)}
        titulo="Registrar Nuevo Estudiante UBB"
      >
        {mensaje && (
          <div className={mensaje.tipo === 'exito' ? 'alerta-exito' : 'alerta-error'}>
            {mensaje.texto}
          </div>
        )}

        <form onSubmit={handleSubmitEstudiante}>
          <div className="fila-2">
            <div className="campo">
              <label>RUT *</label>
              <input
                placeholder="Ej: 21.123.456-7"
                value={formEstudiante.rut}
                onChange={(e) =>
                  setFormEstudiante({ ...formEstudiante, rut: formatearRut(e.target.value) })
                }
                required
              />
            </div>
            <div className="campo">
              <label>Correo Institucional *</label>
              <input
                type="email"
                maxLength={100}
                placeholder="nombre@alumnos.ubiobio.cl"
                value={formEstudiante.email}
                onChange={(e) => setFormEstudiante({ ...formEstudiante, email: e.target.value })}
                required
              />
            </div>
          </div>

          <div className="fila-2">
            <div className="campo">
              <label>Nombres *</label>
              <input
                placeholder="Ej: María José"
                maxLength={60}
                value={formEstudiante.nombres}
                onChange={(e) =>
                  setFormEstudiante({
                    ...formEstudiante,
                    nombres: e.target.value.replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑüÜ\s'.-]/g, ''),
                  })
                }
                required
              />
            </div>
            <div className="campo">
              <label>Apellidos *</label>
              <input
                placeholder="Ej: Pérez Soto"
                maxLength={80}
                value={formEstudiante.apellidos}
                onChange={(e) =>
                  setFormEstudiante({
                    ...formEstudiante,
                    apellidos: e.target.value.replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑüÜ\s'.-]/g, ''),
                  })
                }
                required
              />
            </div>
          </div>

          <div className="fila-2">
            <div className="campo">
              <label>Carrera *</label>
              <select
                value={formEstudiante.carrera}
                onChange={(e) => setFormEstudiante({ ...formEstudiante, carrera: e.target.value })}
              >
                <option value="ICInf">ICInf (Civil Informática)</option>
                <option value="IECI">IECI (Ejecución Informática)</option>
              </select>
            </div>
            <div className="campo">
              <label>Práctica *</label>
              <select
                value={formEstudiante.practica}
                onChange={(e) => setFormEstudiante({ ...formEstudiante, practica: e.target.value })}
              >
                <option value="PRACTICA_1">Práctica 1</option>
                <option value="PRACTICA_2">Práctica 2</option>
              </select>
            </div>
          </div>

          <div className="fila-2">
            <div className="campo">
              <label>Semestre *</label>
              <input
                placeholder="2026-2"
                value={formEstudiante.semestre}
                onChange={(e) => setFormEstudiante({ ...formEstudiante, semestre: e.target.value })}
                required
              />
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
          </div>

          <div className="modal-footer">
            <button
              type="button"
              className="btn-cancelar"
              onClick={() => setModalEstudianteAbierto(false)}
            >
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
          expedienteSeleccionado
            ? `Expediente: ${expedienteSeleccionado.estudiante.nombres} ${expedienteSeleccionado.estudiante.apellidos}`
            : ''
        }
      >
        {expedienteSeleccionado && (
          <div className="expediente-modal-body">
            <div className="expediente-ficha">
              <strong>RUT:</strong> {expedienteSeleccionado.estudiante.rut} |{' '}
              <strong>Carrera:</strong> {expedienteSeleccionado.estudiante.carrera} (
              {expedienteSeleccionado.estudiante.practica === 'PRACTICA_1'
                ? 'Práctica 1'
                : 'Práctica 2'}
              ) | <strong>Correo:</strong> {expedienteSeleccionado.estudiante.email}
            </div>

            <div className="expediente-timeline">
              {expedienteSeleccionado.consultas.map((c) => (
                <div key={c.id} className="timeline-item">
                  <div className="timeline-header">
                    <span>
                      {new Date(c.fecha).toLocaleString('es-CL', {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      })}{' '}
                      • Atendido por <strong>{c.atendidoPor?.nombre}</strong>
                    </span>
                    <span
                      className={
                        c.estado === 'PENDIENTE'
                          ? 'timeline-estado-pendiente'
                          : 'timeline-estado-resuelta'
                      }
                    >
                      {c.estado}
                    </span>
                  </div>

                  <div className="timeline-motivo">
                    {c.motivo} ({c.medio})
                  </div>
                  <p className="timeline-desc">{c.descripcion}</p>
                  {c.respuesta && (
                    <p className="texto-respuesta">
                      <strong>Resp:</strong> {c.respuesta}
                    </p>
                  )}
                  {c.acuerdos && (
                    <p className="texto-acuerdo">
                      <strong>Acuerdo:</strong> {c.acuerdos}
                    </p>
                  )}
                </div>
              ))}
            </div>

            <div className="modal-footer">
              <button
                type="button"
                className="btn-cancelar"
                onClick={() => setExpedienteSeleccionado(null)}
              >
                Cerrar Expediente
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}