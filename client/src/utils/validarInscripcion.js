import { rutEmpresaEsValido, rutEsValido } from './rut.js';

const NOMBRE = /^[a-zA-ZáéíóúÁÉÍÓÚñÑüÜ][a-zA-ZáéíóúÁÉÍÓÚñÑüÜ\s'.-]*$/;
const CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CORREO_ALUMNO = /^[^\s@]+@alumnos\.ubiobio\.cl$/i;
const TELEFONO = /^(\+?56)?9\d{8}$/;

export const correoEstudianteEsValido = (correo) =>
  CORREO_ALUMNO.test(correo.trim()) && correo.trim().length <= 100;

export function validarFormularioInscripcion(formulario, { edicion = false, exigirGuias = true, profesoresActivos } = {}) {
  const errores = {};
  const texto = (campo) => formulario[campo].trim();

  if (!edicion) {
    if (!rutEsValido(formulario.rut)) errores.rut = 'Ingresa un RUT de estudiante válido.';
    for (const [campo, etiqueta, maximo, opcional] of [
      ['nombres', 'Los nombres', 60, false],
      ['apellido_paterno', 'El apellido paterno', 40, false],
      ['apellido_materno', 'El apellido materno', 40, true],
    ]) {
      const valor = texto(campo).replace(/\s+/g, ' ');
      if ((!opcional || valor) && (valor.length < 2 || valor.length > maximo || !NOMBRE.test(valor))) {
        errores[campo] = `${etiqueta} ${campo === 'nombres' ? 'deben' : 'debe'} contener entre 2 y ${maximo} caracteres válidos.`;
      }
    }
    const correo = texto('correo_institucional');
    if (!correoEstudianteEsValido(correo)) {
      errores.correo_institucional = 'Ingresa un correo institucional válido (@alumnos.ubiobio.cl).';
    }
    const telefono = texto('telefono').replace(/[\s-]/g, '');
    if (telefono && !TELEFONO.test(telefono)) errores.telefono = 'Ingresa un celular chileno válido.';
    const plan = texto('codigo_plan');
    if (!plan || plan.length > 20 || !/^[a-zA-Z0-9-]+$/.test(plan)) {
      errores.codigo_plan = 'Ingresa el código de plan usando letras, números o guiones.';
    }
    const anio = Number(formulario.anio_ingreso);
    if (!Number.isInteger(anio) || anio < 1990 || anio > new Date().getFullYear()) {
      errores.anio_ingreso = `Ingresa un año entre 1990 y ${new Date().getFullYear()}.`;
    }
    for (const [campo, mensaje] of [
      ['id_sede', 'Selecciona una sede.'],
      ['id_carrera', 'Selecciona una carrera.'],
      ['id_periodo', 'Selecciona un período.'],
      ['practica', 'Selecciona una práctica.'],
      ['id_seccion', 'Selecciona una sección.'],
    ]) {
      if (!formulario[campo]) errores[campo] = mensaje;
    }
    if (formulario.id_seccion === 'nueva') {
      const numero = Number(formulario.numero_seccion);
      if (!Number.isInteger(numero) || numero < 1 || numero > 2147483647) {
        errores.numero_seccion = 'Ingresa un número de sección válido.';
      }
    }
  } else if (!formulario.id_seccion) {
    errores.id_seccion = 'Selecciona una sección.';
  }

  if (exigirGuias && !formulario.id_profesores_guias.length) {
    errores.id_profesores_guias = 'Selecciona al menos un profesor guía activo.';
  } else if (profesoresActivos && formulario.id_profesores_guias.some((id) => !profesoresActivos.includes(id))) {
    errores.id_profesores_guias = 'Retira los profesores guía inactivos.';
  }

  const hayEmpresa = ['rut_empresa', 'razon_social', 'direccion_empresa', 'telefono_empresa']
    .some((campo) => texto(campo));
  const haySupervisor = ['supervisor_nombre', 'supervisor_cargo', 'supervisor_correo', 'supervisor_telefono']
    .some((campo) => texto(campo));
  if (hayEmpresa || haySupervisor) {
    if (!texto('rut_empresa')) errores.rut_empresa = 'Ingresa el RUT de la empresa.';
    else if (!rutEmpresaEsValido(formulario.rut_empresa)) errores.rut_empresa = 'Ingresa un RUT de empresa válido.';
    if (texto('razon_social').length < 2) errores.razon_social = 'Ingresa la razón social de la empresa (mínimo 2 caracteres).';
  }
  if (haySupervisor) {
    if (texto('supervisor_nombre').length < 2) {
      errores.supervisor_nombre = 'Ingresa el nombre completo del supervisor (mínimo 2 caracteres).';
    }
    if (!CORREO.test(texto('supervisor_correo'))) {
      errores.supervisor_correo = 'Ingresa un correo válido para el supervisor.';
    }
  }
  return errores;
}

const CAMPOS_SERVIDOR = {
  'empresa.rut_empresa': 'rut_empresa',
  'empresa.razon_social': 'razon_social',
  'supervisor.nombre_completo': 'supervisor_nombre',
  'supervisor.correo': 'supervisor_correo',
};

export function campoErrorInscripcion(campo) {
  return CAMPOS_SERVIDOR[campo] ?? campo;
}
