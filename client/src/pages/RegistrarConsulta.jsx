import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { getUsuarioActual, logout } from '../services/auth.service.js';
import {
  obtenerEstudiantes,
  crearEstudiante,
  obtenerConsultas,
  registrarConsulta,
} from '../services/consulta.service.js';
import { formatearRut, rutEsValido } from '../utils/rut.js';
import Modal from '../components/Modal.jsx';
import '../styles/AppUbb.css';

const TIENE_LETRAS_REGEX = /[a-zA-ZáéíóúÁÉÍÓÚñÑüÜ]/;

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

  // Buscador filtrable de Estudiante (mismo patrón de Incidentes.jsx)
  const [busquedaEstudiante, setBusquedaEstudiante] = useState('');
  const [mostrarListaEstudiantes, setMostrarListaEstudiantes] = useState(false);

  const [formConsulta, setFormConsulta] = useState({
    estudianteId: '',
    medio: 'PRESENCIAL',
    motivo: 'Validación de centro de práctica',
    descripcion: '',
    respuesta: '',
    acuerdos: '',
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

  const handleSubmitConsulta = async (e) => {
    e.preventDefault();
    setMensaje(null);

    if (!formConsulta.estudianteId) {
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

    setCargando(true);
    try {
      await registrarConsulta({
        ...formConsulta,
        estudianteId: Number(formConsulta.estudianteId),
        descripcion: formConsulta.descripcion.trim(),
        respuesta: formConsulta.respuesta.trim(),
        acuerdos: formConsulta.acuerdos.trim(),
      });

      setFormConsulta({
        estudianteId: '',
        medio: 'PRESENCIAL',
        motivo: 'Validación de centro de práctica',
        descripcion: '',
        respuesta: '',
        acuerdos: '',
      });
      setBusquedaEstudiante('');
      setModalConsultaAbierto(false);
      setMensaje({
        tipo: 'exito',
        texto: 'Consulta registrada correctamente en la bitácora.',
      });
      cargarDatos();
    } catch (error) {
      setMensaje({
        tipo: 'error',
        texto: error.message || 'Error al intentar registrar la consulta.',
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

  const handleCerrarSesion = async () => {
    await logout();
    navigate('/');
  };

  const estudiantesFiltrados = estudiantes.filter((est) => {
    if (formConsulta.estudianteId) return true;
    const q = busquedaEstudiante.trim().toLowerCase();
    if (!q) return true;
    const texto = `${est.rut} ${est.nombres} ${est.apellidos} ${est.email} ${est.carrera}`.toLowerCase();
    return texto.includes(q);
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

        <section className="tarjeta">
          <div className="tarjeta-header">
            <div>
              <h3>Bitácora de Consultas ({consultas.length})</h3>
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
                onClick={() => {
                  setMensaje(null);
                  setModalConsultaAbierto(true);
                }}
              >
                + Registrar Consulta
              </button>
            </div>
          </div>

          <div className="tabla-responsive">
            <table className="tabla-ubb">
              <thead>
                <tr>
                  <th>FECHA</th>
                  <th>ESTUDIANTE</th>
                  <th>PRÁCTICA</th>
                  <th>MOTIVO Y DETALLE</th>
                  <th>ATENDIDO POR</th>
                </tr>
              </thead>
              <tbody>
                {consultas.length === 0 ? (
                  <tr>
                    <td colSpan="5" style={{ textAlign: 'center', padding: '28px', color: '#94a3b8' }}>
                      No hay consultas registradas aún. Haz clic en "+ Registrar Consulta" para comenzar.
                    </td>
                  </tr>
                ) : (
                  consultas.map((c) => (
                    <tr key={c.id}>
                      <td>{new Date(c.fecha).toLocaleDateString('es-CL')}</td>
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
                        {c.atendidoPor?.nombre}
                        <br />
                        <small>{c.atendidoPor?.rol}</small>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </main>

      {/* MODAL 1: REGISTRAR CONSULTA */}
      <Modal
        abierto={modalConsultaAbierto}
        onCerrar={() => setModalConsultaAbierto(false)}
        titulo="Registrar Nueva Consulta / Atención"
      >
        {mensaje && (
          <div className={mensaje.tipo === 'exito' ? 'alerta-exito' : 'alerta-error'}>
            {mensaje.texto}
          </div>
        )}

        <form onSubmit={handleSubmitConsulta}>
          {/* Buscador filtrable de Estudiante UBB */}
          <div className="campo busq-wrap">
            <label>Estudiante UBB *</label>
            <div className="busq-input-box">
              <input
                type="text"
                value={busquedaEstudiante}
                onFocus={() => setMostrarListaEstudiantes(true)}
                onBlur={() => setTimeout(() => setMostrarListaEstudiantes(false), 150)}
                onChange={(e) => {
                  setBusquedaEstudiante(e.target.value);
                  if (formConsulta.estudianteId) {
                    setFormConsulta((prev) => ({ ...prev, estudianteId: '' }));
                  }
                  setMostrarListaEstudiantes(true);
                }}
                placeholder="Buscar por RUT, nombre o apellido..."
                className={`busq-input ${
                  busquedaEstudiante.trim() && !formConsulta.estudianteId ? 'aviso' : ''
                }`}
              />
              {busquedaEstudiante && (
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

            {mostrarListaEstudiantes && (
              <div className="busq-dropdown">
                {estudiantesFiltrados.length === 0 ? (
                  <div className="busq-vacio">
                    No se encontraron estudiantes con "{busquedaEstudiante}"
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
                <option value="Validación de centro de práctica">
                  Validación de centro de práctica
                </option>
                <option value="Problema con empresa o supervisor">
                  Problema con empresa o supervisor
                </option>
                <option value="Revisión de informe o plazos">
                  Revisión de informe o plazos
                </option>
                <option value="Cambio o caída de práctica">
                  Cambio o caída de práctica
                </option>
                <option value="Consulta administrativa">Consulta administrativa</option>
              </select>
            </div>
          </div>

          <div className="campo">
            <label>Detalle de la Consulta *</label>
            <textarea
              rows="3"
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
              value={formConsulta.respuesta}
              onChange={(e) => setFormConsulta({ ...formConsulta, respuesta: e.target.value })}
              placeholder="Orientación o solución entregada..."
            />
          </div>

          <div className="campo">
            <label>Acuerdos / Compromisos</label>
            <input
              type="text"
              value={formConsulta.acuerdos}
              onChange={(e) => setFormConsulta({ ...formConsulta, acuerdos: e.target.value })}
              placeholder="Ej: Enviar formulario F1 corregido antes del viernes"
            />
          </div>

          <div className="modal-footer">
            <button
              type="button"
              className="btn-cancelar"
              onClick={() => setModalConsultaAbierto(false)}
            >
              Cancelar
            </button>
            <button type="submit" disabled={cargando} className="btn-primario-inline">
              {cargando ? 'Guardando...' : 'Registrar Consulta'}
            </button>
          </div>
        </form>
      </Modal>

      {/* MODAL 2: REGISTRAR NUEVO ESTUDIANTE */}
      <Modal
        abierto={modalEstudianteAbierto}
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
                value={formEstudiante.nombres}
                onChange={(e) => setFormEstudiante({ ...formEstudiante, nombres: e.target.value })}
                required
              />
            </div>
            <div className="campo">
              <label>Apellidos *</label>
              <input
                placeholder="Ej: Pérez Soto"
                value={formEstudiante.apellidos}
                onChange={(e) => setFormEstudiante({ ...formEstudiante, apellidos: e.target.value })}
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
                value={formEstudiante.telefono}
                onChange={(e) => setFormEstudiante({ ...formEstudiante, telefono: e.target.value })}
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
    </div>
  );
}