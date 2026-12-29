import { useState } from 'react';
import Modal from './Modal.jsx';
import Campo, { ErrorCampoInscripcion } from './CampoInscripcion.jsx';
import { actualizarInscripcion } from '../services/inscripcion.service.js';
import { formatearRut, rutEmpresaEsValido, rutExcedeLimite } from '../utils/rut.js';
import { campoErrorInscripcion, validarFormularioInscripcion } from '../utils/validarInscripcion.js';

const nombreCompleto = (persona) =>
  [persona.nombres, persona.apellido_paterno, persona.apellido_materno].filter(Boolean).join(' ');

export default function EditarInscripcion({ inscripcion, catalogos, onCerrar, onGuardado }) {
  const [formulario, setFormulario] = useState(() => ({
    id_seccion: String(inscripcion.id_seccion),
    id_profesores_guias: inscripcion.guias.map((guia) => guia.id_usuario),
    rut_empresa: inscripcion.empresa?.rut_empresa ?? '',
    razon_social: inscripcion.empresa?.razon_social ?? '',
    direccion_empresa: inscripcion.empresa?.direccion ?? '',
    telefono_empresa: inscripcion.empresa?.telefono ?? '',
    supervisor_nombre: inscripcion.supervisor?.nombre_completo ?? '',
    supervisor_cargo: inscripcion.supervisor?.cargo ?? '',
    supervisor_correo: inscripcion.supervisor?.correo ?? '',
    supervisor_telefono: inscripcion.supervisor?.telefono ?? '',
    nombre_proyecto: inscripcion.nombre_proyecto ?? '',
    descripcion_proyecto: inscripcion.descripcion_proyecto ?? '',
  }));
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const [errorLimiteRut, setErrorLimiteRut] = useState(false);
  const [mostrarErrores, setMostrarErrores] = useState(false);
  const [erroresServidor, setErroresServidor] = useState({});
  const opcionesValidacion = {
    edicion: true,
    profesoresActivos: catalogos.profesores.map((profesor) => profesor.id_usuario),
  };
  const errores = {
    ...(mostrarErrores ? validarFormularioInscripcion(formulario, opcionesValidacion) : {}),
    ...erroresServidor,
    ...(errorLimiteRut ? { rut_empresa: 'El RUT admite como máximo 8 dígitos y un verificador. Corrige el valor ingresado.' } : {}),
  };
  const profesores = [...catalogos.profesores];
  inscripcion.guias.forEach(({ usuario }) => {
    if (!profesores.some((profesor) => profesor.id_usuario === usuario.id_usuario)) {
      profesores.push({ ...usuario, inactivo: true });
    }
  });

  const actualizar = (evento) => {
    const { name, value } = evento.target;
    if (name === 'rut_empresa') {
      const excede = rutExcedeLimite(value);
      setErrorLimiteRut(excede);
      if (excede) return;
    }
    setErroresServidor((actual) => {
      const nuevos = { ...actual };
      delete nuevos[name];
      return nuevos;
    });
    setFormulario((actual) => ({ ...actual, [name]: value }));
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

  const guardar = async (evento) => {
    evento.preventDefault();
    setError('');
    setMostrarErrores(true);
    setErroresServidor({});
    if (errorLimiteRut || Object.keys(validarFormularioInscripcion(formulario, opcionesValidacion)).length) return;
    const hayEmpresa = ['rut_empresa', 'razon_social', 'direccion_empresa', 'telefono_empresa']
      .some((campo) => formulario[campo].trim());
    const haySupervisor = ['supervisor_nombre', 'supervisor_cargo', 'supervisor_correo', 'supervisor_telefono']
      .some((campo) => formulario[campo].trim());
    const datos = {
      id_seccion: Number(formulario.id_seccion),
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
      await actualizarInscripcion(inscripcion.id_inscripcion, datos);
      onGuardado();
    } catch (errorRespuesta) {
      const campo = campoErrorInscripcion(errorRespuesta.campo);
      if (campo && Object.hasOwn(formulario, campo)) {
        setErroresServidor({ [campo]: errorRespuesta.message });
      } else {
        setError(errorRespuesta.message);
      }
    } finally {
      setGuardando(false);
    }
  };

  return (
    <Modal abierto onCerrar={() => { if (!guardando) onCerrar(); }}
      titulo={`Editar inscripción · ${nombreCompleto(inscripcion.estudiante)}`}>
      {error && <div className="alerta-error" role="alert">{error}</div>}
      <form onSubmit={guardar} className="inscripciones-edicion" noValidate>
        <div className="campo">
          <label htmlFor="editar-seccion">Práctica, período y sección *</label>
          <select id="editar-seccion" name="id_seccion" value={formulario.id_seccion} onChange={actualizar} required
            aria-invalid={!!errores.id_seccion} aria-describedby={errores.id_seccion ? 'error-editar-seccion' : undefined}>
            <option value="">Selecciona una sección</option>
            {catalogos.secciones.filter((seccion) => seccion.id_carrera === inscripcion.estudiante.id_carrera).map((seccion) => {
              const periodo = catalogos.periodos.find((item) => item.id_periodo === seccion.id_periodo);
              return <option key={seccion.id_seccion} value={seccion.id_seccion}>
                {periodo?.codigo ?? `Período ${seccion.id_periodo}`} · Práctica {seccion.asignatura.numero_practica} · Sección {seccion.numero_seccion}
              </option>;
            })}
          </select>
          <ErrorCampoInscripcion id="editar-seccion" error={errores.id_seccion} />
        </div>
        <fieldset className="inscripciones-guias" aria-describedby={errores.id_profesores_guias ? 'error-editar-guias' : undefined}>
          <legend>Profesores guía *</legend>
          <p>Selecciona al menos un profesor activo.</p>
          <div className="inscripciones-lista-guias">
            {profesores.map((profesor) => (
              <label key={profesor.id_usuario}>
                <input type="checkbox" checked={formulario.id_profesores_guias.includes(profesor.id_usuario)}
                  disabled={profesor.inactivo && !formulario.id_profesores_guias.includes(profesor.id_usuario)}
                  onChange={() => cambiarGuia(profesor.id_usuario)} />
                <span><strong>{nombreCompleto(profesor)}</strong><small>{profesor.correo_institucional}{profesor.inactivo ? ' · Inactivo: debe retirarse' : ''}</small></span>
              </label>
            ))}
          </div>
          <ErrorCampoInscripcion id="editar-guias" error={errores.id_profesores_guias} />
        </fieldset>
        <p className="inscripciones-nota">Los datos de empresas y supervisores compartidos no se modifican automáticamente.</p>
        <p className="inscripciones-nota">
          Si ingresas datos de empresa o supervisor, completa los campos marcados de la empresa.
          Si ingresas datos del supervisor, completa también sus campos marcados.
        </p>
        <h4>Empresa</h4>
        <div className="fila-2">
          <div className="campo"><label htmlFor="editar-rut-empresa">RUT de empresa *</label>
            <input id="editar-rut-empresa" name="rut_empresa" value={formulario.rut_empresa} onChange={actualizar}
              aria-invalid={!!errores.rut_empresa} aria-describedby={errores.rut_empresa ? 'error-editar-rut-empresa' : undefined}
              onBlur={() => {
                if (rutEmpresaEsValido(formulario.rut_empresa)) {
                  setFormulario((actual) => ({ ...actual, rut_empresa: formatearRut(actual.rut_empresa) }));
                }
              }} />
            <ErrorCampoInscripcion id="editar-rut-empresa" error={errores.rut_empresa} />
          </div>
          <Campo id="editar-razon-social" label="Razón social *" nombre="razon_social" valor={formulario.razon_social} onChange={actualizar} error={errores.razon_social} maxLength={150} />
          <Campo id="editar-direccion" label="Dirección" nombre="direccion_empresa" valor={formulario.direccion_empresa} onChange={actualizar} error={errores.direccion_empresa} maxLength={200} />
          <Campo id="editar-telefono-empresa" label="Teléfono de empresa" nombre="telefono_empresa" valor={formulario.telefono_empresa} onChange={actualizar} error={errores.telefono_empresa} maxLength={30} />
        </div>
        <h4>Supervisor externo</h4>
        <div className="fila-2">
          <Campo id="editar-supervisor" label="Nombre completo *" nombre="supervisor_nombre" valor={formulario.supervisor_nombre} onChange={actualizar} error={errores.supervisor_nombre} maxLength={120} />
          <Campo id="editar-cargo" label="Cargo" nombre="supervisor_cargo" valor={formulario.supervisor_cargo} onChange={actualizar} error={errores.supervisor_cargo} maxLength={100} />
          <Campo id="editar-correo" label="Correo *" nombre="supervisor_correo" type="email" valor={formulario.supervisor_correo} onChange={actualizar} error={errores.supervisor_correo} maxLength={150} />
          <Campo id="editar-telefono-supervisor" label="Teléfono" nombre="supervisor_telefono" valor={formulario.supervisor_telefono} onChange={actualizar} error={errores.supervisor_telefono} maxLength={30} />
        </div>
        <h4>Proyecto</h4>
        <Campo id="editar-proyecto" label="Nombre del proyecto" nombre="nombre_proyecto" valor={formulario.nombre_proyecto} onChange={actualizar} error={errores.nombre_proyecto} maxLength={200} />
        <div className="campo"><label htmlFor="editar-descripcion">Descripción</label>
          <textarea id="editar-descripcion" name="descripcion_proyecto" value={formulario.descripcion_proyecto}
            onChange={actualizar} maxLength={2000} rows="3" aria-invalid={!!errores.descripcion_proyecto}
            aria-describedby={errores.descripcion_proyecto ? 'error-editar-descripcion' : undefined} />
          <ErrorCampoInscripcion id="editar-descripcion" error={errores.descripcion_proyecto} />
        </div>
        <div className="modal-footer">
          <button type="button" className="btn-cancelar" onClick={onCerrar} disabled={guardando}>Cancelar</button>
          <button type="submit" className="btn-primario-inline" disabled={guardando}>{guardando ? 'Guardando...' : 'Guardar cambios'}</button>
        </div>
      </form>
    </Modal>
  );
}
