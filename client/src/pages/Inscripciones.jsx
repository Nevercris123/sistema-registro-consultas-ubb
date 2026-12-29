import { useEffect, useMemo, useState } from 'react';
import { ChevronDown, ClipboardList, FileSpreadsheet, GraduationCap, UploadCloud, Users } from 'lucide-react';
import AppHeader from '../components/AppHeader.jsx';
import Campo, { ErrorCampoInscripcion } from '../components/CampoInscripcion.jsx';
import EditarInscripcion from '../components/EditarInscripcion.jsx';
import { getUsuarioActual } from '../services/auth.service.js';
import {
  buscarEstudianteParaInscripcion,
  importarInscripciones,
  listarInscripcionesPaginadas,
  obtenerCatalogosInscripcion,
  registrarInscripcion,
  sugerirEstudiantesParaInscripcion,
  verificarCorreoEstudiante,
} from '../services/inscripcion.service.js';
import { formatearRut, limpiarRut, rutEmpresaEsValido, rutEsValido, rutExcedeLimite } from '../utils/rut.js';
import { campoErrorInscripcion, correoEstudianteEsValido, validarFormularioInscripcion } from '../utils/validarInscripcion.js';
import '../styles/AppUbb.css';
import '../styles/Inscripciones.css';

const formularioVacio = () => ({
  rut: '', nombres: '', apellido_paterno: '', apellido_materno: '',
  correo_institucional: '', telefono: '', codigo_plan: '', anio_ingreso: '',
  id_carrera: '', id_sede: '', id_periodo: '', practica: '', id_seccion: '', numero_seccion: '1',
  id_profesores_guias: [],
  rut_empresa: '', razon_social: '', direccion_empresa: '', telefono_empresa: '',
  supervisor_nombre: '', supervisor_cargo: '', supervisor_correo: '', supervisor_telefono: '',
  nombre_proyecto: '', descripcion_proyecto: '',
});

const catalogosVacios = { carreras: [], sedes: [], periodos: [], secciones: [], profesores: [] };
const filtrosVacios = () => ({ q: '', id_carrera: '', practica: '', id_periodo: '', numero_seccion: '' });
const nombreCompleto = (persona) =>
  [persona.nombres, persona.apellido_paterno, persona.apellido_materno].filter(Boolean).join(' ');

const ejemploPlanilla = [
  { campo: 'rut', correcto: '12.345.678-5', incorrecto: '12.345.678-0', error: 'Dígito verificador incorrecto.' },
  { campo: 'nombres', correcto: 'Ana' },
  { campo: 'apellido_paterno', correcto: 'Rojas' },
  { campo: 'apellido_materno', correcto: 'Pérez', opcional: true },
  { campo: 'correo_institucional', correcto: 'ana.rojas@alumnos.ubiobio.cl', incorrecto: 'ana.rojas@gmail.com', error: 'Debe ser correo institucional de estudiante.' },
  { campo: 'codigo_plan', correcto: 'ICINF-2016' },
  { campo: 'anio_ingreso', correcto: '2023' },
  { campo: 'carrera_codigo', correcto: 'ICInf' },
  { campo: 'sede', correcto: 'Concepción' },
  { campo: 'periodo', correcto: '2026-2' },
  { campo: 'practica', correcto: '1', incorrecto: '3', error: 'La práctica debe ser 1 o 2.' },
  { campo: 'profesores_guias', correcto: 'profesor1@ubiobio.cl|profesor2@ubiobio.cl', incorrecto: 'profesor1@ubiobio.cl, profesor2@ubiobio.cl', error: 'Separa los correos con |, no con coma.' },
  { campo: 'numero_seccion', correcto: '1', incorrecto: '0', error: 'La sección debe ser un número positivo.', opcional: true },
  { campo: 'rut_empresa', correcto: '76.543.210-3' },
  { campo: 'razon_social', correcto: 'Empresa Ejemplo SpA', incorrecto: '(vacío)', error: 'Es obligatoria si se ingresan datos de empresa.' },
  { campo: 'supervisor_nombre', correcto: 'Ana Soto' },
  { campo: 'supervisor_correo', correcto: 'ana@empresa.cl' },
];

function EjemploPlanilla({ conErrores = false, esCoordinador }) {
  return (
    <article className={`inscripciones-ejemplo ${conErrores ? 'con-errores' : 'correcto'}`}>
      <h4>{conErrores ? 'Ejemplo con errores' : 'Ejemplo correcto'}</h4>
      <p>{conErrores ? 'Estos datos deben corregirse antes de cargar la planilla.' : 'Así se puede completar una fila de la planilla.'}</p>
      <table>
        <thead><tr><th scope="col">Columna</th><th scope="col">Valor de ejemplo</th></tr></thead>
        <tbody>
          {ejemploPlanilla.map((ejemplo) => {
            const { campo, opcional } = ejemplo;
            const datos = campo === 'profesores_guias' && !esCoordinador
              ? { correcto: '(vacío)', incorrecto: 'otro.profesor@ubiobio.cl', error: 'Solo puedes asignarte a ti mismo.' }
              : ejemplo;
            return (
              <tr key={campo}>
                <th scope="row">{campo}{(opcional || (campo === 'profesores_guias' && !esCoordinador)) && ' (opcional)'}</th>
                <td className={conErrores && datos.error ? 'valor-incorrecto' : undefined}>
                  {conErrores ? datos.incorrecto ?? datos.correcto : datos.correcto}
                  {conErrores && datos.error && <small>Error: {datos.error}</small>}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </article>
  );
}

export default function Inscripciones() {
  const usuario = getUsuarioActual();
  const esCoordinador = usuario?.rol === 'COORDINADOR';
  const [catalogos, setCatalogos] = useState(catalogosVacios);
  const [inscripciones, setInscripciones] = useState([]);
  const [filtros, setFiltros] = useState(filtrosVacios);
  const [pagina, setPagina] = useState(1);
  const [paginaDestino, setPaginaDestino] = useState('1');
  const [porPagina, setPorPagina] = useState(10);
  const [paginacion, setPaginacion] = useState({ pagina: 1, total: 0, total_paginas: 1 });
  const [versionListado, setVersionListado] = useState(0);
  const [cargandoListado, setCargandoListado] = useState(true);
  const [errorListado, setErrorListado] = useState('');
  const [formulario, setFormulario] = useState(formularioVacio);
  const [vista, setVista] = useState('individual');
  const [archivo, setArchivo] = useState(null);
  const [claveArchivo, setClaveArchivo] = useState(0);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState(null);
  const [erroresArchivo, setErroresArchivo] = useState([]);
  const [editando, setEditando] = useState(null);
  const [rutEmpresaRevisado, setRutEmpresaRevisado] = useState(false);
  const [erroresLimiteRut, setErroresLimiteRut] = useState({ rut: false, rut_empresa: false });
  const [mostrarErrores, setMostrarErrores] = useState(false);
  const [erroresServidor, setErroresServidor] = useState({});
  const [rutBusqueda, setRutBusqueda] = useState('');
  const [buscandoEstudiante, setBuscandoEstudiante] = useState(false);
  const [resultadoEstudiante, setResultadoEstudiante] = useState(null);
  const [mensajeBusqueda, setMensajeBusqueda] = useState(null);
  const [estudianteSeleccionado, setEstudianteSeleccionado] = useState(false);
  const [sugerencias, setSugerencias] = useState([]);
  const [buscandoSugerencias, setBuscandoSugerencias] = useState(false);
  const [errorSugerencias, setErrorSugerencias] = useState('');
  const [prefijoConsultado, setPrefijoConsultado] = useState('');
  const [avisoRut, setAvisoRut] = useState(null);
  const [avisoCorreo, setAvisoCorreo] = useState(null);

  const rutManual = rutEsValido(formulario.rut) ? formulario.rut : '';
  const correoManual = correoEstudianteEsValido(formulario.correo_institucional)
    ? formulario.correo_institucional : '';
  const errorRutEmpresa = rutEmpresaRevisado && formulario.rut_empresa.trim() !== '' &&
    !rutEmpresaEsValido(formulario.rut_empresa);
  const errores = {
    ...(mostrarErrores ? validarFormularioInscripcion(formulario, { exigirGuias: esCoordinador }) : {}),
    ...erroresServidor,
    ...(errorRutEmpresa ? { rut_empresa: 'RUT inválido. Revisa el formato y el dígito verificador.' } : {}),
    ...(erroresLimiteRut.rut ? { rut: 'El RUT admite como máximo 8 dígitos y un verificador. Corrige el valor ingresado.' } : {}),
    ...(erroresLimiteRut.rut_empresa ? { rut_empresa: 'El RUT admite como máximo 8 dígitos y un verificador. Corrige el valor ingresado.' } : {}),
  };

  useEffect(() => {
    let vigente = true;
    obtenerCatalogosInscripcion()
      .then((catalogosRespuesta) => {
        if (!vigente) return;
        const datos = catalogosRespuesta.data;
        setCatalogos(datos);
        const activo = datos.periodos.find((periodo) => periodo.es_activo);
        if (activo) setFormulario((actual) => ({ ...actual, id_periodo: String(activo.id_periodo) }));
      })
      .catch((error) => {
        if (vigente) setMensaje({ tipo: 'error', texto: error.message });
      })
      .finally(() => {
        if (vigente) setCargando(false);
      });
    return () => { vigente = false; };
  }, []);

  useEffect(() => {
    let vigente = true;
    const temporizador = window.setTimeout(async () => {
      setCargandoListado(true);
      setErrorListado('');
      try {
        const respuesta = await listarInscripcionesPaginadas({
          ...filtros, pagina, por_pagina: porPagina,
        });
        if (!vigente) return;
        setInscripciones(respuesta.data);
        setPaginacion(respuesta.paginacion);
        setPaginaDestino(String(respuesta.paginacion.pagina));
        if (respuesta.paginacion.pagina !== pagina) setPagina(respuesta.paginacion.pagina);
      } catch (error) {
        if (vigente) setErrorListado(error.message);
      } finally {
        if (vigente) setCargandoListado(false);
      }
    }, 250);
    return () => { vigente = false; window.clearTimeout(temporizador); };
  }, [filtros, pagina, porPagina, versionListado]);

  useEffect(() => {
    const prefijo = limpiarRut(rutBusqueda);
    if (prefijo.length < 4 || estudianteSeleccionado || buscandoEstudiante ||
      resultadoEstudiante || mensajeBusqueda || vista !== 'individual') return undefined;
    let vigente = true;
    const temporizador = window.setTimeout(async () => {
      setBuscandoSugerencias(true);
      setErrorSugerencias('');
      try {
        const respuesta = await sugerirEstudiantesParaInscripcion(prefijo);
        if (vigente) {
          setSugerencias(respuesta.data);
          setPrefijoConsultado(prefijo);
        }
      } catch (error) {
        if (vigente) setErrorSugerencias(`No se pudieron cargar las sugerencias: ${error.message}`);
      } finally {
        if (vigente) setBuscandoSugerencias(false);
      }
    }, 300);
    return () => { vigente = false; window.clearTimeout(temporizador); };
  }, [rutBusqueda, estudianteSeleccionado, buscandoEstudiante, resultadoEstudiante, mensajeBusqueda, vista]);

  useEffect(() => {
    if (!rutManual || estudianteSeleccionado || vista !== 'individual') return undefined;
    let vigente = true;
    const temporizador = window.setTimeout(async () => {
      try {
        const respuesta = await buscarEstudianteParaInscripcion(formatearRut(limpiarRut(rutManual)));
        if (vigente) setAvisoRut({ valor: rutManual, texto: respuesta.data
          ? 'Este RUT ya tiene una ficha. Búscala arriba y selecciona al estudiante para inscribirlo.' : '' });
      } catch {
        if (vigente) setAvisoRut({ valor: rutManual, texto: 'No se pudo verificar el RUT. Se validará al guardar.' });
      }
    }, 350);
    return () => { vigente = false; window.clearTimeout(temporizador); };
  }, [rutManual, estudianteSeleccionado, vista]);

  useEffect(() => {
    if (!correoManual || estudianteSeleccionado || vista !== 'individual') return undefined;
    let vigente = true;
    const temporizador = window.setTimeout(async () => {
      try {
        const respuesta = await verificarCorreoEstudiante(correoManual);
        if (vigente) setAvisoCorreo({ valor: correoManual, texto: respuesta.data.existe
          ? 'Este correo ya está asociado a una ficha. Busca al estudiante por su RUT.' : '' });
      } catch {
        if (vigente) setAvisoCorreo({ valor: correoManual, texto: 'No se pudo verificar el correo. Se validará al guardar.' });
      }
    }, 350);
    return () => { vigente = false; window.clearTimeout(temporizador); };
  }, [correoManual, estudianteSeleccionado, vista]);

  const seccionesDisponibles = useMemo(() => catalogos.secciones.filter((seccion) =>
    String(seccion.id_carrera) === formulario.id_carrera &&
    String(seccion.id_periodo) === formulario.id_periodo &&
    String(seccion.asignatura?.numero_practica) === formulario.practica
  ), [catalogos.secciones, formulario.id_carrera, formulario.id_periodo, formulario.practica]);

  const actualizar = (evento) => {
    const { name, value } = evento.target;
    if (name === 'rut' || name === 'rut_empresa') {
      const excede = rutExcedeLimite(value);
      setErroresLimiteRut((actual) => ({ ...actual, [name]: excede }));
      if (excede) return;
    }
    if ((name === 'anio_ingreso' && value.length > 4) ||
      (name === 'numero_seccion' && value.length > 10)) return;
    if (name === 'rut') setAvisoRut(null);
    if (name === 'correo_institucional') setAvisoCorreo(null);
    setErroresServidor((actual) => {
      const nuevos = { ...actual };
      delete nuevos[name];
      return nuevos;
    });
    setFormulario((actual) => ({
      ...actual,
      [name]: value,
      ...(['id_carrera', 'id_periodo', 'practica'].includes(name) ? { id_seccion: '' } : {}),
    }));
  };

  const cambiarGuia = (id) => {
    setErroresServidor((actual) => {
      const nuevos = { ...actual };
      delete nuevos.id_profesores_guias;
      return nuevos;
    });
    setFormulario((actual) => ({
      ...actual,
      id_profesores_guias: actual.id_profesores_guias.includes(id)
        ? actual.id_profesores_guias.filter((guia) => guia !== id)
        : [...actual.id_profesores_guias, id],
    }));
  };

  const buscarEstudiante = async (rut = rutBusqueda) => {
    setMensajeBusqueda(null);
    setResultadoEstudiante(null);
    setSugerencias([]);
    setBuscandoSugerencias(false);
    setErrorSugerencias('');
    setPrefijoConsultado('');
    if (rutExcedeLimite(rut) || !rutEsValido(rut)) {
      setMensajeBusqueda({ tipo: 'error', texto: 'Ingresa un RUT de estudiante válido.' });
      return;
    }
    setRutBusqueda(formatearRut(rut));
    setBuscandoEstudiante(true);
    try {
      const respuesta = await buscarEstudianteParaInscripcion(rut);
      if (respuesta.data) {
        setResultadoEstudiante(respuesta.data);
      } else {
        setMensajeBusqueda({ tipo: 'info', texto: 'No se encontró un estudiante con ese RUT. Puedes ingresar sus datos manualmente.' });
      }
    } catch (error) {
      setMensajeBusqueda({ tipo: 'error', texto: `No se pudo buscar al estudiante: ${error.message}` });
    } finally {
      setBuscandoEstudiante(false);
    }
  };

  const seleccionarEstudiante = () => {
    const estudiante = resultadoEstudiante;
    setFormulario((actual) => ({
      ...actual,
      rut: estudiante.rut,
      nombres: estudiante.nombres,
      apellido_paterno: estudiante.apellido_paterno,
      apellido_materno: estudiante.apellido_materno ?? '',
      correo_institucional: estudiante.correo_institucional,
      telefono: estudiante.telefono ?? '',
      codigo_plan: estudiante.codigo_plan,
      anio_ingreso: String(estudiante.anio_ingreso),
      id_carrera: String(estudiante.id_carrera),
      id_sede: String(estudiante.id_sede),
      id_seccion: '',
    }));
    setErroresServidor({});
    setAvisoRut(null);
    setAvisoCorreo(null);
    setErroresLimiteRut((actual) => ({ ...actual, rut: false }));
    setEstudianteSeleccionado(true);
    setResultadoEstudiante(null);
    setMensajeBusqueda(null);
  };

  const limpiarFormulario = () => {
    setFormulario({ ...formularioVacio(), id_periodo: formulario.id_periodo });
    setRutBusqueda('');
    setResultadoEstudiante(null);
    setMensajeBusqueda(null);
    setSugerencias([]);
    setBuscandoSugerencias(false);
    setErrorSugerencias('');
    setPrefijoConsultado('');
    setEstudianteSeleccionado(false);
    setErroresServidor({});
    setAvisoRut(null);
    setAvisoCorreo(null);
    setErroresLimiteRut({ rut: false, rut_empresa: false });
    setRutEmpresaRevisado(false);
    setMostrarErrores(false);
  };

  const refrescarInscripciones = () => setVersionListado((actual) => actual + 1);

  const cambiarFiltro = (evento) => {
    const { name, value } = evento.target;
    if (name === 'numero_seccion' && (!/^\d*$/.test(value) ||
      (value !== '' && (Number(value) < 1 || Number(value) > 2147483647)))) return;
    setFiltros((actual) => ({ ...actual, [name]: value }));
    setPagina(1);
    setPaginaDestino('1');
  };

  const guardar = async (evento) => {
    evento.preventDefault();
    setMensaje(null);
    setMostrarErrores(true);
    setErroresServidor({});
    const erroresValidacion = validarFormularioInscripcion(formulario, { exigirGuias: esCoordinador });
    if (Object.keys(erroresValidacion).length || erroresLimiteRut.rut || erroresLimiteRut.rut_empresa) return;

    const hayEmpresa = ['rut_empresa', 'razon_social', 'direccion_empresa', 'telefono_empresa']
      .some((campo) => formulario[campo].trim());
    const haySupervisor = ['supervisor_nombre', 'supervisor_cargo', 'supervisor_correo', 'supervisor_telefono']
      .some((campo) => formulario[campo].trim());
    const datos = {
      rut: formulario.rut, nombres: formulario.nombres, apellido_paterno: formulario.apellido_paterno,
      apellido_materno: formulario.apellido_materno, correo_institucional: formulario.correo_institucional,
      telefono: formulario.telefono, codigo_plan: formulario.codigo_plan, anio_ingreso: Number(formulario.anio_ingreso),
      id_carrera: Number(formulario.id_carrera), id_sede: Number(formulario.id_sede),
      ...(formulario.id_seccion === 'nueva'
        ? { id_periodo: Number(formulario.id_periodo), practica: Number(formulario.practica), numero_seccion: Number(formulario.numero_seccion) }
        : { id_seccion: Number(formulario.id_seccion) }),
      id_profesores_guias: formulario.id_profesores_guias,
      empresa: hayEmpresa ? {
        rut_empresa: formulario.rut_empresa, razon_social: formulario.razon_social,
        direccion: formulario.direccion_empresa, telefono: formulario.telefono_empresa,
      } : null,
      supervisor: haySupervisor ? {
        nombre_completo: formulario.supervisor_nombre, cargo: formulario.supervisor_cargo,
        correo: formulario.supervisor_correo, telefono: formulario.supervisor_telefono,
      } : null,
      nombre_proyecto: formulario.nombre_proyecto,
      descripcion_proyecto: formulario.descripcion_proyecto,
    };
    setGuardando(true);
    try {
      await registrarInscripcion(datos);
      limpiarFormulario();
      refrescarInscripciones();
      try {
        const catalogosRespuesta = await obtenerCatalogosInscripcion();
        setCatalogos(catalogosRespuesta.data);
        setMensaje({ tipo: 'exito', texto: 'Inscripción registrada correctamente.' });
      } catch {
        setMensaje({ tipo: 'error', texto: 'La inscripción se guardó, pero no se pudieron actualizar los catálogos. Recarga la página.' });
      }
    } catch (error) {
      const campo = campoErrorInscripcion(error.campo);
      const campoVisible = campo !== 'id_profesores_guias' || esCoordinador;
      const seccionVisible = campo !== 'numero_seccion' || formulario.id_seccion === 'nueva';
      if (campo && Object.hasOwn(formulario, campo) && campoVisible && seccionVisible) {
        setErroresServidor({ [campo]: error.message });
      } else {
        setMensaje({ tipo: 'error', texto: error.message });
      }
    } finally {
      setGuardando(false);
    }
  };

  const importar = async (evento) => {
    evento.preventDefault();
    setMensaje(null);
    setErroresArchivo([]);
    if (!archivo) {
      setMensaje({ tipo: 'error', texto: 'Selecciona un archivo CSV o Excel.' });
      return;
    }
    if (!/\.(csv|xlsx)$/i.test(archivo.name) || archivo.size > 5 * 1024 * 1024) {
      setMensaje({ tipo: 'error', texto: 'El archivo debe ser CSV o XLSX y pesar como máximo 5 MB.' });
      return;
    }
    setGuardando(true);
    try {
      const resultado = await importarInscripciones(archivo);
      setArchivo(null);
      setClaveArchivo((actual) => actual + 1);
      refrescarInscripciones();
      try {
        const catalogosRespuesta = await obtenerCatalogosInscripcion();
        setCatalogos(catalogosRespuesta.data);
        setMensaje({ tipo: 'exito', texto: resultado.mensaje });
      } catch {
        setMensaje({ tipo: 'error', texto: 'La carga se completó, pero no se pudo actualizar la página. Recárgala para ver los datos.' });
      }
    } catch (error) {
      setMensaje({ tipo: 'error', texto: error.message });
      setErroresArchivo(Array.isArray(error.errores) ? error.errores : []);
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className="layout-ubb">
      <AppHeader />
      <main className="contenido-principal inscripciones">
        <div className="inscripciones-encabezado">
          <div>
            <span className="inscripciones-etiqueta">GESTIÓN ACADÉMICA</span>
            <h1>Inscripción de practicantes</h1>
            <p>Registra estudiantes en sus prácticas y organiza su carga semestral.</p>
          </div>
          <div className="inscripciones-resumen">
            <Users size={20} aria-hidden="true" />
            <span><strong>{cargandoListado || errorListado ? '—' : paginacion.total}</strong> inscripciones encontradas</span>
          </div>
        </div>

        <div className="inscripciones-pestanas" aria-label="Tipo de inscripción">
          <button type="button" className={vista === 'individual' ? 'activa' : ''} aria-pressed={vista === 'individual'}
            onClick={() => { setVista('individual'); setMensaje(null); setErroresArchivo([]); }}>
            <GraduationCap size={18} aria-hidden="true" /> Inscripción individual
          </button>
          <button type="button" className={vista === 'masiva' ? 'activa' : ''} aria-pressed={vista === 'masiva'}
            onClick={() => { setVista('masiva'); setMensaje(null); setErroresArchivo([]); }}>
            <FileSpreadsheet size={18} aria-hidden="true" /> Carga masiva
          </button>
        </div>

        {mensaje && (
          <div className={mensaje.tipo === 'exito' ? 'alerta-exito' : 'alerta-error'}
            role={mensaje.tipo === 'exito' ? 'status' : 'alert'}>
            {mensaje.texto}
            {erroresArchivo.length > 0 && (
              <ul className="inscripciones-errores">
                {erroresArchivo.map((error, indice) => (
                  <li key={`${error.fila}-${error.campo}-${indice}`}>Fila {error.fila} · {error.campo}: {error.mensaje}</li>
                ))}
              </ul>
            )}
          </div>
        )}

        {cargando ? <section className="tarjeta">Cargando datos de inscripción...</section> : vista === 'individual' ? (
          <form onSubmit={guardar} className="inscripciones-formulario" noValidate>
            <section className="tarjeta inscripciones-bloque">
              <div className="inscripciones-titulo"><span><GraduationCap size={20} aria-hidden="true" /></span>
                <div><h2>Datos del estudiante</h2><p>Identificación y antecedentes académicos.</p></div>
              </div>
              <div className="inscripciones-buscar-estudiante">
                {estudianteSeleccionado ? (
                  <>
                    <p role="status">Estudiante seleccionado. Sus datos se muestran sin opción de edición.</p>
                    <button type="button" className="btn-secundario" disabled={guardando}
                      onClick={limpiarFormulario}>Cambiar estudiante y limpiar formulario</button>
                  </>
                ) : (
                  <>
                    <div className="inscripciones-buscar-controles">
                      <Campo label="Buscar estudiante por RUT" nombre="rut_busqueda" valor={rutBusqueda}
                        onChange={(evento) => {
                          const limpio = evento.target.value.replace(/[.\-\s]/g, '').toUpperCase();
                          if (!/^(?:\d{0,9}|\d{0,8}K)$/.test(limpio)) {
                            setMensajeBusqueda({ tipo: 'error', texto: 'Ingresa hasta 8 dígitos y un verificador válido.' });
                            setSugerencias([]);
                            setBuscandoSugerencias(false);
                            setPrefijoConsultado('');
                            return;
                          }
                          setRutBusqueda(formatearRut(limpio));
                          setResultadoEstudiante(null);
                          setMensajeBusqueda(null);
                          setSugerencias([]);
                          setBuscandoSugerencias(false);
                          setErrorSugerencias('');
                          setPrefijoConsultado('');
                        }}
                        onKeyDown={(evento) => {
                          if (evento.key === 'Enter') {
                            evento.preventDefault();
                            if (!buscandoEstudiante && !guardando) buscarEstudiante();
                          }
                        }}
                        maxLength={12}
                        placeholder="12.345.678-5" disabled={buscandoEstudiante || guardando}
                        error={mensajeBusqueda?.tipo === 'error' ? mensajeBusqueda.texto : undefined} />
                      <button type="button" className="btn-secundario" onClick={() => buscarEstudiante()}
                        disabled={buscandoEstudiante || guardando}>
                        {buscandoEstudiante ? 'Buscando...' : 'Buscar'}
                      </button>
                    </div>
                    <p></p>
                    {buscandoSugerencias && <p role="status">Buscando coincidencias...</p>}
                    {errorSugerencias && <p className="inscripciones-error-campo" role="alert">{errorSugerencias}</p>}
                    {!buscandoSugerencias && !errorSugerencias && prefijoConsultado && sugerencias.length === 0 && (
                      <p role="status">No se encontraron coincidencias para los dígitos ingresados.</p>
                    )}
                    {sugerencias.length > 0 && (
                      <div className="inscripciones-sugerencias">
                        <p>Coincidencias: Selecciona una para ver su ficha.</p>
                        <ul>
                          {sugerencias.map((estudiante) => (
                            <li key={estudiante.rut}>
                              <button type="button" onClick={() => buscarEstudiante(estudiante.rut)}
                                disabled={buscandoEstudiante || guardando}>
                                <strong>{nombreCompleto(estudiante)}</strong><span>{estudiante.rut}</span>
                              </button>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {mensajeBusqueda?.tipo === 'info' && <p role="status">{mensajeBusqueda.texto}</p>}
                    {resultadoEstudiante && (
                      <div className="inscripciones-estudiante-encontrado">
                        <h3>Ficha encontrada</h3>
                        <dl>
                          <div><dt>RUT</dt><dd>{resultadoEstudiante.rut}</dd></div>
                          <div><dt>Nombres</dt><dd>{resultadoEstudiante.nombres}</dd></div>
                          <div><dt>Apellido paterno</dt><dd>{resultadoEstudiante.apellido_paterno}</dd></div>
                          <div><dt>Apellido materno</dt><dd>{resultadoEstudiante.apellido_materno || 'No informado'}</dd></div>
                          <div><dt>Correo institucional</dt><dd>{resultadoEstudiante.correo_institucional}</dd></div>
                          <div><dt>Teléfono</dt><dd>{resultadoEstudiante.telefono || 'No informado'}</dd></div>
                          <div><dt>Código de plan</dt><dd>{resultadoEstudiante.codigo_plan}</dd></div>
                          <div><dt>Año de ingreso</dt><dd>{resultadoEstudiante.anio_ingreso}</dd></div>
                          <div><dt>Carrera</dt><dd>{catalogos.carreras.find((item) => item.id_carrera === resultadoEstudiante.id_carrera)?.nombre ?? `ID ${resultadoEstudiante.id_carrera}`}</dd></div>
                          <div><dt>Sede</dt><dd>{catalogos.sedes.find((item) => item.id_sede === resultadoEstudiante.id_sede)?.nombre ?? `ID ${resultadoEstudiante.id_sede}`}</dd></div>
                        </dl>
                        <button type="button" className="btn-secundario" onClick={seleccionarEstudiante}
                          disabled={guardando}>Usar este estudiante</button>
                      </div>
                    )}
                  </>
                )}
              </div>
              <p className="inscripciones-nota">
                Si encuentras y seleccionas una ficha, estos datos se completarán automáticamente.
                Si no existe, ingrésalos manualmente para crear la ficha y asociarla a la inscripción.
              </p>
              <div className="inscripciones-grid">
                <Campo label="RUT" nombre="rut" valor={formulario.rut} onChange={actualizar} requerido
                  placeholder="12.345.678-5" error={errores.rut} readOnly={estudianteSeleccionado}
                  aviso={!estudianteSeleccionado && avisoRut?.valor === rutManual ? avisoRut.texto : ''}
                  onBlur={() => {
                    if (rutEsValido(formulario.rut)) setFormulario((actual) => ({ ...actual, rut: formatearRut(actual.rut) }));
                  }} />
                <Campo label="Nombres" nombre="nombres" valor={formulario.nombres} onChange={actualizar} error={errores.nombres} readOnly={estudianteSeleccionado} requerido maxLength={60} />
                <Campo label="Apellido paterno" nombre="apellido_paterno" valor={formulario.apellido_paterno} onChange={actualizar} error={errores.apellido_paterno} readOnly={estudianteSeleccionado} requerido maxLength={40} />
                <Campo label="Apellido materno" nombre="apellido_materno" valor={formulario.apellido_materno} onChange={actualizar} error={errores.apellido_materno} readOnly={estudianteSeleccionado} maxLength={40} />
                <Campo label="Correo institucional" nombre="correo_institucional" valor={formulario.correo_institucional} onChange={actualizar} error={errores.correo_institucional} aviso={!estudianteSeleccionado && avisoCorreo?.valor === correoManual ? avisoCorreo.texto : ''} readOnly={estudianteSeleccionado} requerido type="email" placeholder="nombre@alumnos.ubiobio.cl" maxLength={100} />
                <Campo label="Teléfono" nombre="telefono" valor={formulario.telefono} onChange={actualizar} error={errores.telefono} readOnly={estudianteSeleccionado} placeholder="+56 9 12345678" maxLength={16} />
                <Campo label="Código de plan" nombre="codigo_plan" valor={formulario.codigo_plan} onChange={actualizar} error={errores.codigo_plan} readOnly={estudianteSeleccionado} requerido maxLength={20} />
                <Campo label="Año de ingreso" nombre="anio_ingreso" valor={formulario.anio_ingreso} onChange={actualizar} error={errores.anio_ingreso} readOnly={estudianteSeleccionado} requerido type="number" min="1990" max={new Date().getFullYear()} />
                <div className="campo"><label htmlFor="ins-id_sede">Sede *</label>
                  <select id="ins-id_sede" name="id_sede" value={formulario.id_sede} onChange={actualizar} disabled={estudianteSeleccionado} required aria-invalid={!!errores.id_sede} aria-describedby={errores.id_sede ? 'error-ins-id_sede' : undefined}>
                    <option value="">Selecciona una sede</option>
                    {catalogos.sedes.map((sede) => <option key={sede.id_sede} value={sede.id_sede}>{sede.nombre}</option>)}
                  </select>
                  <ErrorCampoInscripcion id="ins-id_sede" error={errores.id_sede} />
                </div>
              </div>
            </section>

            <section className="tarjeta inscripciones-bloque">
              <div className="inscripciones-titulo"><span><ClipboardList size={20} aria-hidden="true" /></span>
                <div><h2>Asignación académica</h2><p>Selecciona la carrera, el semestre y la sección correspondiente.</p></div>
              </div>
              <div className="inscripciones-grid">
                <div className="campo"><label htmlFor="ins-id_carrera">Carrera *</label>
                  <select id="ins-id_carrera" name="id_carrera" value={formulario.id_carrera} onChange={actualizar} disabled={estudianteSeleccionado} required aria-invalid={!!errores.id_carrera} aria-describedby={errores.id_carrera ? 'error-ins-id_carrera' : undefined}>
                    <option value="">Selecciona una carrera</option>
                    {catalogos.carreras.map((carrera) => <option key={carrera.id_carrera} value={carrera.id_carrera}>{carrera.nombre}</option>)}
                  </select>
                  <ErrorCampoInscripcion id="ins-id_carrera" error={errores.id_carrera} />
                </div>
                <div className="campo"><label htmlFor="ins-id_periodo">Período académico *</label>
                  <select id="ins-id_periodo" name="id_periodo" value={formulario.id_periodo} onChange={actualizar} required aria-invalid={!!errores.id_periodo} aria-describedby={errores.id_periodo ? 'error-ins-id_periodo' : undefined}>
                    <option value="">Selecciona un período</option>
                    {catalogos.periodos.map((periodo) => <option key={periodo.id_periodo} value={periodo.id_periodo}>{periodo.codigo}{periodo.es_activo ? ' · Activo' : ''}</option>)}
                  </select>
                  <ErrorCampoInscripcion id="ins-id_periodo" error={errores.id_periodo} />
                </div>
                <div className="campo"><label htmlFor="ins-practica">Práctica *</label>
                  <select id="ins-practica" name="practica" value={formulario.practica} onChange={actualizar} required aria-invalid={!!errores.practica} aria-describedby={errores.practica ? 'error-ins-practica' : undefined}>
                    <option value="">Selecciona una práctica</option><option value="1">Práctica 1</option><option value="2">Práctica 2</option>
                  </select>
                  <ErrorCampoInscripcion id="ins-practica" error={errores.practica} />
                </div>
                <div className="campo"><label htmlFor="ins-id_seccion">Sección *</label>
                  <select id="ins-id_seccion" name="id_seccion" value={formulario.id_seccion} onChange={actualizar} required aria-invalid={!!errores.id_seccion} aria-describedby={errores.id_seccion ? 'error-ins-id_seccion' : undefined}>
                    <option value="">Selecciona una sección</option>
                    {seccionesDisponibles.map((seccion) => <option key={seccion.id_seccion} value={seccion.id_seccion}>Sección {seccion.numero_seccion} · {seccion.asignatura.nombre}</option>)}
                    <option value="nueva">Crear o usar sección por número</option>
                  </select>
                  <ErrorCampoInscripcion id="ins-id_seccion" error={errores.id_seccion} />
                  {formulario.id_carrera && formulario.id_periodo && formulario.practica && seccionesDisponibles.length === 0 && (
                    <small>No existen secciones para esta selección. Puedes crear una al registrar.</small>
                  )}
                </div>
                {formulario.id_seccion === 'nueva' && (
                  <Campo label="Número de sección" nombre="numero_seccion" valor={formulario.numero_seccion}
                    onChange={actualizar} error={errores.numero_seccion} requerido type="number" min="1" max="2147483647" step="1" />
                )}
              </div>
              {esCoordinador ? (
                <fieldset className="inscripciones-guias" aria-describedby={errores.id_profesores_guias ? 'error-ins-guias' : undefined}>
                  <legend>Profesores guía *</legend>
                  <p>Selecciona uno o más profesores activos.</p>
                  {catalogos.profesores.length === 0 ? <p>No hay profesores activos disponibles.</p> : (
                    <div className="inscripciones-lista-guias">
                      {catalogos.profesores.map((profesor) => (
                        <label key={profesor.id_usuario}>
                          <input type="checkbox" checked={formulario.id_profesores_guias.includes(profesor.id_usuario)}
                            onChange={() => cambiarGuia(profesor.id_usuario)} />
                          <span><strong>{nombreCompleto(profesor)}</strong><small>{profesor.correo_institucional}</small></span>
                        </label>
                      ))}
                    </div>
                  )}
                  <ErrorCampoInscripcion id="ins-guias" error={errores.id_profesores_guias} />
                </fieldset>
              ) : <p className="inscripciones-nota">Quedarás asignado como profesor guía de esta inscripción.</p>}
            </section>

            <section className="tarjeta inscripciones-bloque">
              <div className="inscripciones-titulo"><span><Users size={20} aria-hidden="true" /></span>
                <div><h2>Centro de práctica y proyecto</h2><p>Información opcional al inscribir al estudiante.</p></div>
              </div>
              <p className="inscripciones-nota">
                Si ingresas datos de empresa o supervisor, completa los campos marcados de la empresa.
                Si ingresas datos del supervisor, completa también sus campos marcados.
              </p>
              <h3 className="inscripciones-subtitulo">Empresa</h3>
              <div className="inscripciones-grid">
                <div className="campo">
                  <label htmlFor="ins-rut_empresa">RUT de empresa *</label>
                  <input
                    id="ins-rut_empresa"
                    name="rut_empresa"
                    value={formulario.rut_empresa}
                    onChange={actualizar}
                    onBlur={() => {
                      setRutEmpresaRevisado(true);
                      if (rutEmpresaEsValido(formulario.rut_empresa)) {
                        setFormulario((actual) => ({ ...actual, rut_empresa: formatearRut(actual.rut_empresa) }));
                      }
                    }}
                    placeholder="76.543.210-3"
                    aria-invalid={!!errores.rut_empresa}
                    aria-describedby={errores.rut_empresa ? 'error-ins-rut_empresa' : undefined}
                  />
                  <ErrorCampoInscripcion id="ins-rut_empresa" error={errores.rut_empresa} />
                </div>
                <Campo label="Razón social *" nombre="razon_social" valor={formulario.razon_social} onChange={actualizar} error={errores.razon_social} maxLength={150} />
                <Campo label="Dirección" nombre="direccion_empresa" valor={formulario.direccion_empresa} onChange={actualizar} error={errores.direccion_empresa} maxLength={200} />
                <Campo label="Teléfono de empresa" nombre="telefono_empresa" valor={formulario.telefono_empresa} onChange={actualizar} error={errores.telefono_empresa} maxLength={30} />
              </div>
              <h3 className="inscripciones-subtitulo">Supervisor externo</h3>
              <div className="inscripciones-grid">
                <Campo label="Nombre completo *" nombre="supervisor_nombre" valor={formulario.supervisor_nombre} onChange={actualizar} error={errores.supervisor_nombre} maxLength={120} />
                <Campo label="Cargo" nombre="supervisor_cargo" valor={formulario.supervisor_cargo} onChange={actualizar} error={errores.supervisor_cargo} maxLength={100} />
                <Campo label="Correo *" nombre="supervisor_correo" valor={formulario.supervisor_correo} onChange={actualizar} error={errores.supervisor_correo} type="email" maxLength={150} />
                <Campo label="Teléfono" nombre="supervisor_telefono" valor={formulario.supervisor_telefono} onChange={actualizar} error={errores.supervisor_telefono} maxLength={30} />
              </div>
              <h3 className="inscripciones-subtitulo">Proyecto</h3>
              <div className="inscripciones-grid">
                <Campo label="Nombre del proyecto" nombre="nombre_proyecto" valor={formulario.nombre_proyecto} onChange={actualizar} error={errores.nombre_proyecto} maxLength={200} />
                <div className="campo"><label htmlFor="ins-descripcion_proyecto">Descripción</label>
                  <textarea id="ins-descripcion_proyecto" name="descripcion_proyecto" value={formulario.descripcion_proyecto}
                    onChange={actualizar} rows="3" maxLength={2000} aria-invalid={!!errores.descripcion_proyecto}
                    aria-describedby={errores.descripcion_proyecto ? 'error-ins-descripcion_proyecto' : undefined} />
                  <ErrorCampoInscripcion id="ins-descripcion_proyecto" error={errores.descripcion_proyecto} />
                </div>
              </div>
              <div className="inscripciones-acciones">
                <span>Los campos con * son obligatorios según lo indicado en cada sección.</span>
                <button className="btn-primario-inline" type="submit" disabled={guardando || buscandoEstudiante}>
                  {guardando ? 'Guardando...' : 'Registrar inscripción'}
                </button>
              </div>
            </section>
          </form>
        ) : (
          <section className="tarjeta inscripciones-carga">
            <div className="inscripciones-titulo"><span><UploadCloud size={20} aria-hidden="true" /></span>
              <div><h2>Carga semestral</h2><p>Inscribe varios practicantes a partir de una planilla.</p></div>
            </div>
            <div className="inscripciones-pasos">
              <div><strong>01</strong><span>Descarga la plantilla</span><small>Usa sus columnas para preparar la información.</small></div>
              <div><strong>02</strong><span>Completa los datos</span><small>{esCoordinador
                ? 'Verifica período, práctica y profesores existentes.'
                : 'Verifica período y práctica. Serás asignado como profesor guía.'}</small></div>
              <div><strong>03</strong><span>Sube el archivo</span><small>Si hay errores, no se guarda ninguna inscripción.</small></div>
            </div>
            <a className="inscripciones-descarga" href={`${import.meta.env.BASE_URL}plantilla_inscripcion_practicantes.xlsx`} download>
              <FileSpreadsheet size={18} aria-hidden="true" /> Descargar plantilla Excel
            </a>
            {!esCoordinador && <p className="inscripciones-nota">
              Se te asignará automáticamente como profesor guía. En la columna profesores_guias deja las celdas vacías
              o escribe únicamente tu correo institucional. Si indicas otro profesor, se rechazará toda la carga.
            </p>}
            <details className="inscripciones-ejemplos">
              <summary>
                <span>Ver ejemplos de cómo completar la planilla</span>
                <ChevronDown className="inscripciones-ejemplos-icono" size={20} aria-hidden="true" />
              </summary>
              <p>
                Son ejemplos ilustrativos, no archivos para cargar. Usa datos reales sin duplicados y verifica
                que la carrera, sede, período y profesores activos estén registrados en el sistema.
              </p>
              <div className="inscripciones-ejemplos-grid">
                <EjemploPlanilla esCoordinador={esCoordinador} />
                <EjemploPlanilla conErrores esCoordinador={esCoordinador} />
              </div>
              <p>
                La empresa, el supervisor y el proyecto son opcionales. Si ingresas empresa, completa su RUT y
                razón social; si ingresas supervisor, completa también su nombre y correo.
              </p>
            </details>
            <form onSubmit={importar} className="inscripciones-subida">
              <label htmlFor="archivo-inscripciones"><UploadCloud size={27} aria-hidden="true" />
                <strong>{archivo ? archivo.name : 'Selecciona tu planilla'}</strong>
                <span>Excel .xlsx o CSV UTF-8 · máximo 5 MB y 1000 filas</span>
              </label>
              <input key={claveArchivo} id="archivo-inscripciones" type="file" accept=".csv,.xlsx" required
                onChange={(evento) => setArchivo(evento.target.files[0] ?? null)} />
              <button type="submit" className="btn-primario-inline" disabled={guardando || !archivo}>
                {guardando ? 'Importando...' : 'Importar inscripciones'}
              </button>
            </form>
          </section>
        )}

        <section className="tarjeta inscripciones-tabla">
          <div className="inscripciones-titulo"><span><ClipboardList size={20} aria-hidden="true" /></span>
            <div><h2>Inscripciones registradas</h2><p>Busca y filtra estudiantes asociados a una sección de práctica.</p></div>
          </div>
          <div className="inscripciones-filtros">
            <div className="campo inscripciones-busqueda">
              <label htmlFor="filtro-busqueda">Nombre o RUT</label>
              <input id="filtro-busqueda" name="q" type="search" value={filtros.q}
                onChange={cambiarFiltro} maxLength={100} placeholder="Buscar estudiante" />
            </div>
            <div className="campo"><label htmlFor="filtro-carrera">Carrera</label>
              <select id="filtro-carrera" name="id_carrera" value={filtros.id_carrera} onChange={cambiarFiltro}>
                <option value="">Todas</option>
                {catalogos.carreras.map((carrera) => <option key={carrera.id_carrera} value={carrera.id_carrera}>{carrera.nombre}</option>)}
              </select>
            </div>
            <div className="campo"><label htmlFor="filtro-practica">Práctica</label>
              <select id="filtro-practica" name="practica" value={filtros.practica} onChange={cambiarFiltro}>
                <option value="">Todas</option><option value="1">Práctica 1</option><option value="2">Práctica 2</option>
              </select>
            </div>
            <div className="campo"><label htmlFor="filtro-periodo">Período</label>
              <select id="filtro-periodo" name="id_periodo" value={filtros.id_periodo} onChange={cambiarFiltro}>
                <option value="">Todos</option>
                {catalogos.periodos.map((periodo) => <option key={periodo.id_periodo} value={periodo.id_periodo}>{periodo.codigo}</option>)}
              </select>
            </div>
            <div className="campo"><label htmlFor="filtro-seccion">Sección</label>
              <input id="filtro-seccion" name="numero_seccion" type="text" inputMode="numeric"
                maxLength={10} value={filtros.numero_seccion} onChange={cambiarFiltro} placeholder="Número" />
            </div>
            <button type="button" className="btn-cancelar inscripciones-limpiar"
              onClick={() => { setFiltros(filtrosVacios()); setPagina(1); setPaginaDestino('1'); }}>Limpiar filtros</button>
          </div>
          {errorListado && <div className="alerta-error" role="alert">
            No se pudo cargar el listado: {errorListado}{' '}
            <button type="button" className="btn-secundario" onClick={refrescarInscripciones}>Reintentar</button>
          </div>}
          <div className="tabla-responsive"><table className="tabla-ubb">
            <thead><tr><th>Estudiante</th><th>RUT</th><th>Carrera</th><th>Práctica</th><th>Período</th><th>Sección</th>{esCoordinador && <th>Acciones</th>}</tr></thead>
            <tbody>{cargandoListado ? <tr><td colSpan={esCoordinador ? 7 : 6} className="celda-vacia">Cargando...</td></tr>
              : errorListado ? <tr><td colSpan={esCoordinador ? 7 : 6} className="celda-vacia">No se pudo cargar el listado.</td></tr>
              : inscripciones.length === 0 ? <tr><td colSpan={esCoordinador ? 7 : 6} className="celda-vacia">No se encontraron inscripciones con estos filtros.</td></tr>
                : inscripciones.map((inscripcion) => <tr key={inscripcion.id_inscripcion}>
                  <td>{nombreCompleto(inscripcion.estudiante)}</td><td>{inscripcion.estudiante.rut}</td>
                  <td>{inscripcion.estudiante.carrera?.codigo}</td>
                  <td>Práctica {inscripcion.seccion.asignatura?.numero_practica}</td>
                  <td>{inscripcion.seccion.periodo?.codigo}</td><td>{inscripcion.seccion.numero_seccion}</td>
                  {esCoordinador && <td><button type="button" className="btn-accion-periodo"
                    onClick={() => setEditando(inscripcion)}>Editar</button></td>}
                </tr>)}</tbody>
          </table></div>
          <div className="inscripciones-paginacion" aria-label="Paginación de inscripciones">
            <div className="inscripciones-pagina-tamano">
              <label htmlFor="inscripciones-por-pagina">Por página</label>
              <select id="inscripciones-por-pagina" value={porPagina} onChange={(evento) => {
                setPorPagina(Number(evento.target.value)); setPagina(1); setPaginaDestino('1');
              }}>
                {[10, 25, 50, 100].map((cantidad) => <option key={cantidad} value={cantidad}>{cantidad}</option>)}
              </select>
            </div>
            <span aria-live="polite">
              {errorListado ? 'Resultados no disponibles' : cargandoListado ? 'Actualizando resultados...'
                : `${paginacion.total ? (paginacion.pagina - 1) * porPagina + 1 : 0}–${Math.min(paginacion.pagina * porPagina, paginacion.total)} de ${paginacion.total}`}
            </span>
            <div className="inscripciones-controles-pagina">
              <button type="button" className="btn-secundario" disabled={cargandoListado || Boolean(errorListado) || pagina <= 1}
                onClick={() => setPagina((actual) => actual - 1)}>Anterior</button>
              <span>Página {paginacion.pagina} de {paginacion.total_paginas}</span>
              <button type="button" className="btn-secundario"
                disabled={cargandoListado || Boolean(errorListado) || pagina >= paginacion.total_paginas}
                onClick={() => setPagina((actual) => actual + 1)}>Siguiente</button>
              <form className="inscripciones-ir-pagina" onSubmit={(evento) => {
                evento.preventDefault(); setPagina(Number(paginaDestino));
              }}>
                <label htmlFor="inscripciones-pagina">Ir a página</label>
                <input id="inscripciones-pagina" type="number" min="1" max={paginacion.total_paginas} step="1"
                  value={paginaDestino} onChange={(evento) => {
                    if (evento.target.value.length <= 10) setPaginaDestino(evento.target.value);
                  }} disabled={cargandoListado || Boolean(errorListado)} required />
                <button type="submit" className="btn-secundario" disabled={cargandoListado || Boolean(errorListado)}>Ir</button>
              </form>
            </div>
          </div>
        </section>
      </main>
      {editando && <EditarInscripcion inscripcion={editando} catalogos={catalogos} onCerrar={() => setEditando(null)}
        onGuardado={() => {
          setEditando(null);
          refrescarInscripciones();
          setMensaje({ tipo: 'exito', texto: 'Inscripción actualizada correctamente.' });
        }} />}
    </div>
  );
}
