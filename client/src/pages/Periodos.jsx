import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, CalendarCheck, CalendarDays, Check, ListChecks, Pencil, Plus, Trash2 } from 'lucide-react';
import AppHeader from '../components/AppHeader.jsx';
import Modal from '../components/Modal.jsx';
import {
  activarPeriodo,
  actualizarPeriodo,
  crearPeriodo,
  eliminarPeriodo,
  listarPeriodos,
} from '../services/periodo.service.js';
import { filtrarPeriodos, paginarPeriodos } from '../utils/periodos.js';
import '../styles/AppUbb.css';
import '../styles/Periodos.css';

const formularioVacio = () => ({
  anio: String(new Date().getFullYear()),
  semestre: '1',
  fecha_inicio: '',
  fecha_fin: '',
  es_activo: false,
});

const fechaParaInput = (fecha) => String(fecha ?? '').slice(0, 10);

const formatearFecha = (fecha) => {
  const [anio, mes, dia] = fechaParaInput(fecha).split('-');
  return anio && mes && dia ? `${dia}-${mes}-${anio}` : '—';
};

function ConfirmarEliminacion({ periodo, guardando, error, onCancelar, onConfirmar }) {
  const [paso, setPaso] = useState(1);
  const dialogoRef = useRef(null);
  const cancelarRef = useRef(null);

  useEffect(() => {
    const dialogo = dialogoRef.current;
    dialogo.showModal();
    return () => dialogo.close();
  }, []);

  useEffect(() => {
    cancelarRef.current?.focus();
  }, [paso]);

  return (
    <dialog className="periodos-confirmacion" ref={dialogoRef}
      aria-labelledby="periodos-confirmacion-titulo" aria-describedby="periodos-confirmacion-detalle"
      onKeyDown={(evento) => {
        if (evento.key === 'Escape') {
          evento.preventDefault();
          evento.stopPropagation();
          if (!guardando) onCancelar();
        }
      }}
      onCancel={(evento) => { evento.preventDefault(); if (!guardando) onCancelar(); }}>
      <div className="periodos-confirmacion-icono"><AlertTriangle size={25} aria-hidden="true" /></div>
      <span className="periodos-confirmacion-paso">CONFIRMACIÓN {paso} DE 2</span>
      <h2 id="periodos-confirmacion-titulo" aria-live="polite">
        {paso === 1 ? '¿Eliminar este período?' : '¿Estás completamente seguro?'}
      </h2>
      <p id="periodos-confirmacion-detalle">
        {paso === 1
          ? <>Solicitaste eliminar el período <strong>{periodo.codigo}</strong>. Comprueba que sea el período correcto antes de continuar.</>
          : <>Se eliminará el período <strong>{periodo.codigo}</strong>. Esta acción no se puede deshacer.</>}
      </p>
      <p className="periodos-confirmacion-nota">
        No se puede eliminar un período activo o con secciones asociadas.
      </p>
      {error && <div className="alerta-error" role="alert">{error}</div>}
      <div className="periodos-confirmacion-acciones">
        <button ref={cancelarRef} type="button" className="btn-cancelar" onClick={onCancelar} disabled={guardando}>
          Cancelar
        </button>
        {paso === 1 ? (
          <button type="button" className="periodos-confirmacion-continuar" onClick={() => setPaso(2)}>
            Sí, continuar
          </button>
        ) : (
          <button type="button" className="periodos-confirmacion-eliminar" onClick={onConfirmar} disabled={guardando}>
            {guardando ? 'Eliminando...' : 'Sí, eliminar definitivamente'}
          </button>
        )}
      </div>
    </dialog>
  );
}

export default function Periodos() {
  const [periodos, setPeriodos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [accionandoId, setAccionandoId] = useState(null);
  const [modalAbierto, setModalAbierto] = useState(false);
  const [periodoEditando, setPeriodoEditando] = useState(null);
  const [formulario, setFormulario] = useState(formularioVacio);
  const [mensaje, setMensaje] = useState(null);
  const [periodoAEliminar, setPeriodoAEliminar] = useState(null);
  const [errorEliminar, setErrorEliminar] = useState('');
  const [filtros, setFiltros] = useState({ busqueda: '', estado: '', semestre: '' });
  const [pagina, setPagina] = useState(1);
  const [porPagina, setPorPagina] = useState(10);

  useEffect(() => {
    if (mensaje?.tipo !== 'exito') return undefined;

    const temporizador = window.setTimeout(() => setMensaje(null), 3000);
    return () => window.clearTimeout(temporizador);
  }, [mensaje]);

  const cargarPeriodos = useCallback(async () => {
    setCargando(true);
    try {
      const respuesta = await listarPeriodos();
      setPeriodos(respuesta.data ?? []);
      setErrorCarga(false);
      return true;
    } catch (error) {
      setErrorCarga(true);
      setMensaje({ tipo: 'error', texto: error.message });
      return false;
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    let vigente = true;

    const cargarInicial = async () => {
      try {
        const respuesta = await listarPeriodos();
        if (vigente) {
          setPeriodos(respuesta.data ?? []);
          setErrorCarga(false);
        }
      } catch (error) {
        if (vigente) {
          setErrorCarga(true);
          setMensaje({ tipo: 'error', texto: error.message });
        }
      } finally {
        if (vigente) setCargando(false);
      }
    };

    cargarInicial();
    return () => {
      vigente = false;
    };
  }, []);

  const abrirCrear = () => {
    setPeriodoEditando(null);
    setFormulario(formularioVacio());
    setMensaje(null);
    setModalAbierto(true);
  };

  const abrirEditar = (periodo) => {
    setPeriodoEditando(periodo);
    setFormulario({
      anio: String(periodo.anio),
      semestre: String(periodo.semestre),
      fecha_inicio: fechaParaInput(periodo.fecha_inicio),
      fecha_fin: fechaParaInput(periodo.fecha_fin),
      es_activo: periodo.es_activo,
    });
    setMensaje(null);
    setModalAbierto(true);
  };

  const actualizarCampo = (evento) => {
    const { name, value, checked, type } = evento.target;
    if (name === 'anio' && value.length > 4) return;
    if ((name === 'fecha_inicio' || name === 'fecha_fin') &&
      value && !/^\d{4}-\d{2}-\d{2}$/.test(value)) return;
    setFormulario((actual) => ({
      ...actual,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  const guardarPeriodo = async (evento) => {
    evento.preventDefault();
    setMensaje(null);

    if (formulario.fecha_inicio > formulario.fecha_fin) {
      setMensaje({
        tipo: 'error',
        texto: 'La fecha de inicio no puede ser posterior a la fecha de término.',
      });
      return;
    }

    const datos = {
      anio: Number(formulario.anio),
      semestre: Number(formulario.semestre),
      fecha_inicio: formulario.fecha_inicio,
      fecha_fin: formulario.fecha_fin,
    };

    setGuardando(true);
    try {
      if (periodoEditando) {
        await actualizarPeriodo(periodoEditando.id_periodo, datos);
        setMensaje({ tipo: 'exito', texto: 'Período actualizado correctamente.' });
      } else {
        await crearPeriodo({ ...datos, es_activo: formulario.es_activo });
        setMensaje({ tipo: 'exito', texto: 'Período creado correctamente.' });
      }
      const actualizado = await cargarPeriodos();
      if (actualizado) {
        window.setTimeout(() => {
          setMensaje(null);
          setPeriodoEditando(null);
          setModalAbierto(false);
        }, 1200);
      } else {
        setModalAbierto(false);
      }
    } catch (error) {
      setMensaje({ tipo: 'error', texto: error.message });
    } finally {
      setGuardando(false);
    }
  };

  const handleActivar = async (periodo) => {
    setMensaje(null);
    setAccionandoId(periodo.id_periodo);
    try {
      await activarPeriodo(periodo.id_periodo);
      setMensaje({ tipo: 'exito', texto: `El período ${periodo.codigo} está activo.` });
      await cargarPeriodos();
    } catch (error) {
      setMensaje({ tipo: 'error', texto: error.message });
    } finally {
      setAccionandoId(null);
    }
  };

  const handleEliminar = async () => {
    const periodo = periodoAEliminar;
    setMensaje(null);
    setErrorEliminar('');
    setAccionandoId(periodo.id_periodo);
    try {
      await eliminarPeriodo(periodo.id_periodo);
      setPeriodoAEliminar(null);
      setMensaje({ tipo: 'exito', texto: `El período ${periodo.codigo} fue eliminado.` });
      await cargarPeriodos();
    } catch (error) {
      setErrorEliminar(error.message);
    } finally {
      setAccionandoId(null);
    }
  };

  const periodoActivo = periodos.find((periodo) => periodo.es_activo);
  const filtrados = filtrarPeriodos(periodos, filtros);
  const paginacion = paginarPeriodos(filtrados, pagina, porPagina);
  const cambiarFiltro = (evento) => {
    const { name, value } = evento.target;
    setFiltros((actual) => ({ ...actual, [name]: value }));
    setPagina(1);
  };

  return (
    <div className="layout-ubb">
      <AppHeader />

      <main className="contenido-principal periodos">
        <div className="periodos-encabezado">
          <div>
            <span className="periodos-etiqueta">GESTIÓN ACADÉMICA</span>
            <h1>Períodos académicos</h1>
            <p>Administra los semestres y define el período activo para las prácticas.</p>
          </div>
          <button type="button" className="btn-primario-inline periodos-nuevo" onClick={abrirCrear}>
            <Plus size={18} aria-hidden="true" /> Nuevo período
          </button>
        </div>

        <div className="periodos-resumen-grid">
          <div className="periodos-resumen-activo" aria-live="polite">
            <span className="periodos-icono periodos-icono-activo"><CalendarCheck size={22} aria-hidden="true" /></span>
            <div className="periodos-resumen-contenido">
              <span className="periodos-resumen-titulo">Período activo</span>
              <strong>{cargando ? 'Cargando...' : errorCarga ? 'No disponible' : periodoActivo?.codigo ?? 'Sin período activo'}</strong>
              {!cargando && !errorCarga && (
                <span className="periodos-resumen-detalle">
                  {periodoActivo
                    ? `${formatearFecha(periodoActivo.fecha_inicio)} al ${formatearFecha(periodoActivo.fecha_fin)}`
                    : 'Selecciona un período para activarlo.'}
                </span>
              )}
            </div>
            {!cargando && !errorCarga && periodoActivo && <span className="periodos-indicador">Activo</span>}
          </div>
          <div className="periodos-resumen-total">
            <span className="periodos-icono"><ListChecks size={22} aria-hidden="true" /></span>
            <div className="periodos-resumen-contenido">
              <span className="periodos-resumen-titulo">Períodos registrados</span>
              <strong>{cargando || errorCarga ? '—' : periodos.length}</strong>
              <span className="periodos-resumen-detalle">Semestres en el sistema</span>
            </div>
          </div>
        </div>

        <section className="tarjeta periodos-listado" aria-labelledby="periodos-titulo-listado">
          <div className="periodos-listado-header">
            <span className="periodos-icono"><CalendarDays size={21} aria-hidden="true" /></span>
            <div className="periodos-listado-texto">
              <h2 id="periodos-titulo-listado">Períodos registrados</h2>
              <p>Consulta las fechas y administra cada semestre.</p>
            </div>
          </div>

          {mensaje && (
            <div
              className={mensaje.tipo === 'exito' ? 'alerta-exito' : 'alerta-error'}
              role={mensaje.tipo === 'exito' ? 'status' : 'alert'}
              aria-live="polite"
            >
              {mensaje.texto}
            </div>
          )}

          <div className="periodos-filtros" aria-label="Filtros de períodos">
            <div className="campo">
              <label htmlFor="periodos-busqueda">Código o año</label>
              <input id="periodos-busqueda" name="busqueda" type="search" value={filtros.busqueda}
                onChange={cambiarFiltro} placeholder="Ej. 2026-2" maxLength={20} />
            </div>
            <div className="campo">
              <label htmlFor="periodos-estado">Estado</label>
              <select id="periodos-estado" name="estado" value={filtros.estado} onChange={cambiarFiltro}>
                <option value="">Todos</option>
                <option value="activo">Activo</option>
                <option value="inactivo">Inactivo</option>
              </select>
            </div>
            <div className="campo">
              <label htmlFor="periodos-semestre-filtro">Semestre</label>
              <select id="periodos-semestre-filtro" name="semestre" value={filtros.semestre} onChange={cambiarFiltro}>
                <option value="">Todos</option>
                <option value="1">Semestre 1</option>
                <option value="2">Semestre 2</option>
              </select>
            </div>
            <button type="button" className="btn-cancelar periodos-limpiar" onClick={() => {
              setFiltros({ busqueda: '', estado: '', semestre: '' }); setPagina(1);
            }}>Limpiar filtros</button>
          </div>

          <p className="periodos-ayuda-tabla">Desliza la tabla para ver todas las columnas.</p>
          <div className="tabla-responsive periodos-tabla">
            <table className="tabla-ubb">
              <thead>
                <tr>
                  <th scope="col">Código</th>
                  <th scope="col">Año</th>
                  <th scope="col">Semestre</th>
                  <th scope="col">Inicio</th>
                  <th scope="col">Término</th>
                  <th scope="col">Estado</th>
                  <th scope="col">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {cargando ? (
                  <tr>
                    <td colSpan="7" className="celda-vacia">Cargando períodos...</td>
                  </tr>
                ) : errorCarga ? (
                  <tr><td colSpan="7" className="celda-vacia">No se pudieron cargar los períodos.</td></tr>
                ) : periodos.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="celda-vacia">
                      No hay períodos académicos registrados.
                    </td>
                  </tr>
                ) : filtrados.length === 0 ? (
                  <tr><td colSpan="7" className="celda-vacia">No se encontraron períodos con estos filtros.</td></tr>
                ) : (
                  paginacion.datos.map((periodo) => (
                    <tr key={periodo.id_periodo} className={periodo.es_activo ? 'periodos-fila-activa' : undefined}>
                      <td><strong>{periodo.codigo}</strong></td>
                      <td>{periodo.anio}</td>
                      <td>{periodo.semestre}</td>
                      <td>{formatearFecha(periodo.fecha_inicio)}</td>
                      <td>{formatearFecha(periodo.fecha_fin)}</td>
                      <td>
                        <span
                          className={`estado-periodo ${periodo.es_activo ? 'activo' : 'inactivo'}`}
                        >
                          {periodo.es_activo ? 'Activo' : 'Inactivo'}
                        </span>
                      </td>
                      <td>
                        <div className="acciones-periodo">
                          <button
                            type="button"
                            className="btn-accion-periodo"
                            onClick={() => abrirEditar(periodo)}
                            disabled={accionandoId !== null}
                          >
                            <Pencil size={14} aria-hidden="true" /> Editar
                          </button>
                          {!periodo.es_activo && (
                            <button
                              type="button"
                              className="btn-accion-periodo"
                              onClick={() => handleActivar(periodo)}
                              disabled={accionandoId !== null}
                            >
                              <Check size={14} aria-hidden="true" /> {accionandoId === periodo.id_periodo ? 'Activando...' : 'Activar'}
                            </button>
                          )}
                          <button
                            type="button"
                            className="btn-accion-periodo eliminar"
                            onClick={() => { setErrorEliminar(''); setPeriodoAEliminar(periodo); }}
                            disabled={periodo.es_activo || accionandoId !== null}
                            title={
                              periodo.es_activo
                                ? 'Activa otro período antes de eliminar este.'
                                : 'Eliminar período'
                            }
                          >
                            <Trash2 size={14} aria-hidden="true" /> {accionandoId === periodo.id_periodo ? 'Procesando...' : 'Eliminar'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <div className="periodos-paginacion" role="navigation" aria-label="Paginación de períodos">
            <div className="periodos-tamano-pagina">
              <label htmlFor="periodos-por-pagina">Por página</label>
              <select id="periodos-por-pagina" value={porPagina} onChange={(evento) => {
                setPorPagina(Number(evento.target.value)); setPagina(1);
              }}>
                {[5, 10, 25, 50].map((cantidad) => <option key={cantidad} value={cantidad}>{cantidad}</option>)}
              </select>
            </div>
            <span aria-live="polite">
              {cargando ? 'Cargando resultados...' : errorCarga ? 'Resultados no disponibles'
                : `${paginacion.desde}–${paginacion.hasta} de ${paginacion.total}`}
            </span>
            <div className="periodos-controles-pagina">
              <button type="button" className="btn-secundario" disabled={cargando || errorCarga || paginacion.paginaActual <= 1}
                onClick={() => setPagina(paginacion.paginaActual - 1)}>Anterior</button>
              <span>Página {paginacion.paginaActual} de {paginacion.totalPaginas}</span>
              <button type="button" className="btn-secundario"
                disabled={cargando || errorCarga || paginacion.paginaActual >= paginacion.totalPaginas}
                onClick={() => setPagina(paginacion.paginaActual + 1)}>Siguiente</button>
            </div>
          </div>
        </section>
      </main>

      {periodoAEliminar && (
        <ConfirmarEliminacion periodo={periodoAEliminar} guardando={accionandoId !== null} error={errorEliminar}
          onCancelar={() => setPeriodoAEliminar(null)} onConfirmar={handleEliminar} />
      )}

      <Modal
        abierto={modalAbierto}
        onCerrar={() => setModalAbierto(false)}
        titulo={periodoEditando ? `Editar período ${periodoEditando.codigo}` : 'Nuevo período académico'}
      >
        {mensaje && (
          <div className={mensaje.tipo === 'exito' ? 'alerta-exito' : 'alerta-error'}>
            {mensaje.texto}
          </div>
        )}
        <form onSubmit={guardarPeriodo}>
          <div className="fila-2">
            <div className="campo">
              <label htmlFor="periodo-anio">Año</label>
              <input
                id="periodo-anio"
                name="anio"
                type="number"
                min="1900"
                max="9999"
                step="1"
                value={formulario.anio}
                onChange={actualizarCampo}
                required
              />
            </div>
            <div className="campo">
              <label htmlFor="periodo-semestre">Semestre</label>
              <select
                id="periodo-semestre"
                name="semestre"
                value={formulario.semestre}
                onChange={actualizarCampo}
                disabled={Boolean(periodoEditando)}
                required
              >
                <option value="1">1</option>
                <option value="2">2</option>
              </select>
            </div>
          </div>

          <div className="fila-2">
            <div className="campo">
              <label htmlFor="periodo-inicio">Fecha de inicio</label>
              <input
                id="periodo-inicio"
                name="fecha_inicio"
                type="date"
                min="0001-01-01"
                max="9999-12-31"
                value={formulario.fecha_inicio}
                onChange={actualizarCampo}
                required
              />
            </div>
            <div className="campo">
              <label htmlFor="periodo-fin">Fecha de término</label>
              <input
                id="periodo-fin"
                name="fecha_fin"
                type="date"
                min="0001-01-01"
                max="9999-12-31"
                value={formulario.fecha_fin}
                onChange={actualizarCampo}
                required
              />
            </div>
          </div>

          {!periodoEditando && (
            <label className="campo-periodo-activo">
              <input
                name="es_activo"
                type="checkbox"
                checked={formulario.es_activo}
                onChange={actualizarCampo}
              />
              Crear como período activo
            </label>
          )}

          <div className="modal-footer">
            <button
              type="button"
              className="btn-cancelar"
              onClick={() => setModalAbierto(false)}
              disabled={guardando}
            >
              Cancelar
            </button>
            <button type="submit" className="btn-primario-inline" disabled={guardando}>
              {guardando ? 'Guardando...' : periodoEditando ? 'Guardar cambios' : 'Crear período'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
