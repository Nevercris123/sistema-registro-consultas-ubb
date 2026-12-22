import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

// Devuelve una fecha de hace "dias" días, a la hora indicada
function hace(dias, hora = 10, minutos = 0) {
  const f = new Date();
  f.setDate(f.getDate() - dias);
  f.setHours(hora, minutos, 0, 0);
  return f;
}

// Devuelve una fecha dentro de "dias" días (para plazos de acuerdos)
function enDias(dias) {
  return hace(-dias, 0, 0);
}

// ---------- Catálogos ----------
const ROLES = [
  { nombre: "COORDINADOR", descripcion: "Coordinador de prácticas: ve y gestiona todas las atenciones" },
  { nombre: "PROFESOR", descripcion: "Profesor de práctica: gestiona sus propias atenciones" },
];

const CARRERAS = [
  { codigo: "ICInf", nombre: "Ingeniería Civil en Informática" },
  { codigo: "IECI", nombre: "Ingeniería de Ejecución en Computación e Informática" },
];

const SEDES = ["Concepción", "Chillán"];

const PERIODOS = [
  {
    codigo: "2026-1",
    anio: 2026,
    semestre: 1,
    fecha_inicio: new Date("2026-03-09"),
    fecha_fin: new Date("2026-07-17"),
    es_activo: false,
  },
  {
    codigo: "2026-2",
    anio: 2026,
    semestre: 2,
    fecha_inicio: new Date("2026-08-10"),
    fecha_fin: new Date("2027-01-15"),
    es_activo: true,
  },
];

const ASIGNATURAS = [
  { codigo: "PRACTICA-1", nombre: "Práctica Profesional 1", numero_practica: 1 },
  { codigo: "PRACTICA-2", nombre: "Práctica Profesional 2", numero_practica: 2 },
];

const CATEGORIAS = [
  { nombre: "Validación de proyecto", descripcion: "Revisión del alcance y pertinencia del proyecto de práctica" },
  { nombre: "Problema técnico", descripcion: "Dificultades técnicas durante el desarrollo de la práctica" },
  { nombre: "Problema con empresa o supervisor", descripcion: "Situaciones con la empresa o el supervisor externo" },
  { nombre: "Plazos o informes", descripcion: "Fechas de entrega, extensiones e informes" },
  { nombre: "Administrativo", descripcion: "Inscripción, documentos y trámites" },
];

const TIPOS_OBSERVACION = [
  { nombre: "Desempeño", descripcion: "Observaciones sobre el avance y desempeño del estudiante" },
  { nombre: "Alerta temprana", descripcion: "Riesgo de no cumplir con los objetivos de la práctica" },
  { nombre: "Administrativa", descripcion: "Situaciones administrativas o documentales" },
];

const PLAN_POR_CARRERA = { ICInf: "ICINF-2016", IECI: "IECI-2016" };

// numero_practica: sección de práctica (del periodo activo) en la que queda inscrito
const ESTUDIANTES = [
  { rut: "21.738.432-K", nombres: "Sebastián Ignacio", apellido_paterno: "Bustos", apellido_materno: "Montecinos", correo_institucional: "sebastian.bustos2301@alumnos.ubiobio.cl", telefono: "+56 9 45538926", carrera: "ICInf", sede: "Concepción", anio_ingreso: 2023, numero_practica: 2 },
  { rut: "20.456.789-1", nombres: "Camila Fernanda", apellido_paterno: "Rojas", apellido_materno: "Silva", correo_institucional: "camila.rojas2201@alumnos.ubiobio.cl", telefono: "+56 9 87654321", carrera: "IECI", sede: "Chillán", anio_ingreso: 2022, numero_practica: 1 },
  { rut: "21.345.678-4", nombres: "Matías Alejandro", apellido_paterno: "Fuentes", apellido_materno: "Araya", correo_institucional: "matias.fuentes2301@alumnos.ubiobio.cl", telefono: "+56 9 61234567", carrera: "ICInf", sede: "Concepción", anio_ingreso: 2023, numero_practica: 1 },
  { rut: "20.987.654-K", nombres: "Valentina Paz", apellido_paterno: "Soto", apellido_materno: "Contreras", correo_institucional: "valentina.soto2201@alumnos.ubiobio.cl", telefono: "+56 9 72345678", carrera: "ICInf", sede: "Concepción", anio_ingreso: 2022, numero_practica: 2 },
  { rut: "21.123.987-5", nombres: "Diego Andrés", apellido_paterno: "Muñoz", apellido_materno: "Pereira", correo_institucional: "diego.munoz2301@alumnos.ubiobio.cl", telefono: "+56 9 83456789", carrera: "IECI", sede: "Chillán", anio_ingreso: 2023, numero_practica: 1 },
  { rut: "20.765.432-9", nombres: "Javiera Constanza", apellido_paterno: "Navarro", apellido_materno: "Vidal", correo_institucional: "javiera.navarro2201@alumnos.ubiobio.cl", telefono: "+56 9 94567890", carrera: "IECI", sede: "Concepción", anio_ingreso: 2022, numero_practica: 2 },
  { rut: "21.456.123-9", nombres: "Felipe Nicolás", apellido_paterno: "Castillo", apellido_materno: "Reyes", correo_institucional: "felipe.castillo2301@alumnos.ubiobio.cl", telefono: "+56 9 55678901", carrera: "ICInf", sede: "Chillán", anio_ingreso: 2023, numero_practica: 1 },
  { rut: "20.321.654-8", nombres: "Francisca Belén", apellido_paterno: "Henríquez", apellido_materno: "Mora", correo_institucional: "francisca.henriquez2201@alumnos.ubiobio.cl", telefono: "+56 9 66789012", carrera: "ICInf", sede: "Concepción", anio_ingreso: 2022, numero_practica: 2 },
  { rut: "21.876.543-2", nombres: "Benjamín Esteban", apellido_paterno: "Vargas", apellido_materno: "Lagos", correo_institucional: "benjamin.vargas2301@alumnos.ubiobio.cl", telefono: "+56 9 77890123", carrera: "IECI", sede: "Chillán", anio_ingreso: 2023, numero_practica: 1 },
  { rut: "20.654.321-3", nombres: "Antonia Ignacia", apellido_paterno: "Parra", apellido_materno: "Sepúlveda", correo_institucional: "antonia.parra2201@alumnos.ubiobio.cl", telefono: "+56 9 88901234", carrera: "IECI", sede: "Concepción", anio_ingreso: 2022, numero_practica: 2 },
  { rut: "21.234.567-9", nombres: "Nicolás Ricardo", apellido_paterno: "Riquelme", apellido_materno: "Tapia", correo_institucional: "nicolas.riquelme2301@alumnos.ubiobio.cl", telefono: "+56 9 49012345", carrera: "ICInf", sede: "Chillán", anio_ingreso: 2023, numero_practica: 1 },
  { rut: "20.112.233-3", nombres: "Constanza Alejandra", apellido_paterno: "Orellana", apellido_materno: "Pinto", correo_institucional: "constanza.orellana2201@alumnos.ubiobio.cl", telefono: "+56 9 50123456", carrera: "IECI", sede: "Concepción", anio_ingreso: 2022, numero_practica: 2 },
];

async function main() {
  const passwordHash = await bcrypt.hash("123456", 10);

  // ---------- Catálogos ----------
  const roles = {};
  for (const r of ROLES) {
    roles[r.nombre] = await prisma.rol.upsert({ where: { nombre: r.nombre }, update: {}, create: r });
  }

  const carreras = {};
  for (const c of CARRERAS) {
    carreras[c.codigo] = await prisma.carrera.upsert({ where: { codigo: c.codigo }, update: {}, create: c });
  }

  const sedes = {};
  for (const nombre of SEDES) {
    sedes[nombre] = await prisma.sede.upsert({ where: { nombre }, update: {}, create: { nombre } });
  }

  const periodos = {};
  for (const p of PERIODOS) {
    periodos[p.codigo] = await prisma.periodoAcademico.upsert({
      where: { codigo: p.codigo },
      update: { es_activo: p.es_activo },
      create: p,
    });
  }
  const periodoActivo = periodos["2026-2"];

  const asignaturas = {};
  for (const a of ASIGNATURAS) {
    asignaturas[a.numero_practica] = await prisma.asignaturaPractica.upsert({
      where: { codigo: a.codigo },
      update: {},
      create: a,
    });
  }

  const categorias = {};
  for (const c of CATEGORIAS) {
    categorias[c.nombre] = await prisma.categoriaConsulta.upsert({ where: { nombre: c.nombre }, update: {}, create: c });
  }

  const tiposObservacion = {};
  for (const t of TIPOS_OBSERVACION) {
    tiposObservacion[t.nombre] = await prisma.tipoObservacion.upsert({ where: { nombre: t.nombre }, update: {}, create: t });
  }

  // ---------- Usuarios ----------
  const coordinador = await prisma.usuario.upsert({
    where: { correo_institucional: "coordinador@ubiobio.cl" },
    update: {},
    create: {
      rut: "11.111.111-1",
      nombres: "Carlos",
      apellido_paterno: "Coordinador",
      apellido_materno: "UBB",
      correo_institucional: "coordinador@ubiobio.cl",
      password_hash: passwordHash,
      id_rol: roles.COORDINADOR.id_rol,
    },
  });

  const profesor = await prisma.usuario.upsert({
    where: { correo_institucional: "profesor@ubiobio.cl" },
    update: {},
    create: {
      rut: "22.222.222-2",
      nombres: "Patricio",
      apellido_paterno: "Profesor",
      apellido_materno: "Práctica",
      correo_institucional: "profesor@ubiobio.cl",
      password_hash: passwordHash,
      id_rol: roles.PROFESOR.id_rol,
    },
  });

  // ---------- Secciones del periodo activo (una por carrera y práctica) ----------
  // secciones["ICInf-2"] -> sección 1 de Práctica 2 de ICInf
  const secciones = {};
  for (const carrera of Object.values(carreras)) {
    for (const asignatura of Object.values(asignaturas)) {
      const clave = {
        id_carrera: carrera.id_carrera,
        id_asignatura: asignatura.id_asignatura,
        id_periodo: periodoActivo.id_periodo,
        numero_seccion: 1,
      };
      const seccion = await prisma.seccionPractica.upsert({
        where: { id_carrera_id_asignatura_id_periodo_numero_seccion: clave },
        update: {},
        create: clave,
      });
      secciones[`${carrera.codigo}-${asignatura.numero_practica}`] = seccion;

      // El coordinador asigna al profesor a todas las secciones
      await prisma.asignadoA.upsert({
        where: { id_usuario_id_seccion: { id_usuario: profesor.id_usuario, id_seccion: seccion.id_seccion } },
        update: {},
        create: { id_usuario: profesor.id_usuario, id_seccion: seccion.id_seccion },
      });
    }
  }

  // ---------- Empresa y supervisor externo (datos ficticios) ----------
  const empresa = await prisma.empresa.upsert({
    where: { rut_empresa: "76.543.210-3" },
    update: {},
    create: {
      rut_empresa: "76.543.210-3",
      razon_social: "Soluciones Digitales Ñuble SpA",
      direccion: "Av. Ejemplo 1234, Concepción",
      telefono: "+56 41 2345678",
    },
  });

  let supervisor = await prisma.supervisorExterno.findFirst({
    where: { correo: "rodrigo.alarcon@ejemplo.cl" },
  });
  if (!supervisor) {
    supervisor = await prisma.supervisorExterno.create({
      data: {
        nombre_completo: "Rodrigo Alarcón Fuentealba",
        cargo: "Jefe de Desarrollo",
        correo: "rodrigo.alarcon@ejemplo.cl",
        telefono: "+56 9 11223344",
        id_empresa: empresa.id_empresa,
      },
    });
  }

  // Estudiantes con proyecto y empresa ya definidos
  const PROYECTOS = {
    "sebastian.bustos2301@alumnos.ubiobio.cl": {
      nombre_proyecto: "Automatización de reportes de ventas",
      descripcion_proyecto: "Generación automática de reportes semanales a partir del ERP de la empresa.",
    },
    "valentina.soto2201@alumnos.ubiobio.cl": {
      nombre_proyecto: "Portal de autoatención para clientes",
      descripcion_proyecto: "Aplicación web para consultar el estado de pedidos y descargar documentos.",
    },
  };

  // ---------- Estudiantes e inscripciones ----------
  const inscripcionPorCorreo = {};
  for (const e of ESTUDIANTES) {
    const { carrera, sede, numero_practica, ...datos } = e;

    const estudiante = await prisma.estudiante.upsert({
      where: { correo_institucional: e.correo_institucional },
      update: { rut: e.rut },
      create: {
        ...datos,
        codigo_plan: PLAN_POR_CARRERA[carrera],
        id_carrera: carreras[carrera].id_carrera,
        id_sede: sedes[sede].id_sede,
      },
    });

    const seccion = secciones[`${carrera}-${numero_practica}`];
    const proyecto = PROYECTOS[e.correo_institucional];

    const inscripcion = await prisma.inscripcionPractica.upsert({
      where: {
        id_estudiante_id_seccion: { id_estudiante: estudiante.id_estudiante, id_seccion: seccion.id_seccion },
      },
      update: {},
      create: {
        id_estudiante: estudiante.id_estudiante,
        id_seccion: seccion.id_seccion,
        ...(proyecto && {
          ...proyecto,
          id_empresa: empresa.id_empresa,
          id_supervisor: supervisor.id_supervisor,
        }),
      },
    });

    // El profesor es guía de todas las inscripciones
    await prisma.guia.upsert({
      where: {
        id_usuario_id_inscripcion: { id_usuario: profesor.id_usuario, id_inscripcion: inscripcion.id_inscripcion },
      },
      update: {},
      create: { id_usuario: profesor.id_usuario, id_inscripcion: inscripcion.id_inscripcion },
    });

    inscripcionPorCorreo[e.correo_institucional] = inscripcion;
  }

  // ---------- Consultas de ejemplo ----------
  const consultas = [
    {
      correo: "sebastian.bustos2301@alumnos.ubiobio.cl",
      usuario: profesor,
      fecha_hora: hace(12, 10, 30),
      medio_atencion: "PRESENCIAL",
      categoria: "Validación de proyecto",
      descripcion: "El estudiante consulta si el proyecto de automatización de reportes en su empresa cumple con los requisitos de la Práctica 2.",
      respuesta: "Se revisó el alcance del proyecto y se confirmó que cumple. Debe enviar la descripción formal por correo.",
      estado: "PENDIENTE", // queda pendiente hasta que envíe la descripción formal
    },
    {
      correo: "camila.rojas2201@alumnos.ubiobio.cl",
      usuario: profesor,
      fecha_hora: hace(9, 15, 0),
      medio_atencion: "VIDEOLLAMADA",
      categoria: "Problema con empresa o supervisor",
      descripcion: "La estudiante indica que su supervisor externo no está disponible para firmar la bitácora semanal.",
      respuesta: "Se sugirió coordinar un horario fijo semanal con el supervisor y avisar si persiste para contactar a la empresa.",
    },
    {
      correo: "matias.fuentes2301@alumnos.ubiobio.cl",
      usuario: coordinador,
      fecha_hora: hace(7, 11, 15),
      medio_atencion: "CORREO",
      categoria: "Administrativo",
      descripcion: "Consulta por el proceso de inscripción de Práctica 1 y los documentos que debe entregar para el seguro escolar.",
      respuesta: "Se enviaron por correo los formularios y se explicó el plazo de entrega en secretaría.",
    },
    {
      correo: "valentina.soto2201@alumnos.ubiobio.cl",
      usuario: profesor,
      fecha_hora: hace(4, 9, 45),
      medio_atencion: "PRESENCIAL",
      categoria: "Plazos o informes",
      descripcion: "Pide una extensión de plazo para entregar el informe parcial por carga laboral en la empresa.",
      respuesta: "Se acordó una extensión de 5 días corridos, sin afectar la fecha del informe final.",
    },
    {
      correo: "diego.munoz2301@alumnos.ubiobio.cl",
      usuario: profesor,
      fecha_hora: hace(2, 16, 30),
      medio_atencion: "VIDEOLLAMADA",
      categoria: "Problema técnico",
      descripcion: "El estudiante tiene dificultades para configurar el entorno de desarrollo asignado por la empresa (acceso VPN y base de datos).",
      respuesta: null,
    },
    {
      correo: "javiera.navarro2201@alumnos.ubiobio.cl",
      usuario: coordinador,
      fecha_hora: hace(1, 12, 0),
      medio_atencion: "OTRO",
      categoria: "Validación de proyecto",
      descripcion: "Consulta telefónica sobre si puede cambiar el tema de su proyecto a mitad de la práctica.",
      respuesta: null,
    },
  ];

  for (const c of consultas) {
    const inscripcion = inscripcionPorCorreo[c.correo];

    // Evita duplicar la consulta si se vuelve a ejecutar el seed
    const existe = await prisma.consulta.findFirst({
      where: { id_inscripcion: inscripcion.id_inscripcion, descripcion: c.descripcion },
    });
    if (existe) continue;

    await prisma.consulta.create({
      data: {
        fecha_hora: c.fecha_hora,
        medio_atencion: c.medio_atencion,
        descripcion: c.descripcion,
        respuesta: c.respuesta,
        estado: c.estado ?? (c.respuesta ? "RESUELTA" : "PENDIENTE"),
        id_inscripcion: inscripcion.id_inscripcion,
        id_usuario: c.usuario.id_usuario,
        id_categoria: categorias[c.categoria].id_categoria,
      },
    });
  }

  // ---------- Reunión grupal de ejemplo, con acuerdos ----------
  const MINUTA = "Revisión de avance de proyectos de Práctica 2 con estudiantes y supervisor externo.";
  const reunionExiste = await prisma.reunion.findFirst({ where: { minuta: MINUTA } });
  if (!reunionExiste) {
    const sebastian = inscripcionPorCorreo["sebastian.bustos2301@alumnos.ubiobio.cl"];
    const valentina = inscripcionPorCorreo["valentina.soto2201@alumnos.ubiobio.cl"];

    await prisma.reunion.create({
      data: {
        fecha_hora: hace(3, 11, 0),
        duracion_minutos: 45,
        tipo: "GRUPAL",
        minuta: MINUTA,
        id_usuario: profesor.id_usuario,
        inscripciones: {
          create: [{ id_inscripcion: sebastian.id_inscripcion }, { id_inscripcion: valentina.id_inscripcion }],
        },
        asistentes: { create: [{ id_usuario: profesor.id_usuario }] },
        supervisores: { create: [{ id_supervisor: supervisor.id_supervisor }] },
        acuerdos: {
          create: [
            {
              descripcion: "Enviar descripción formal del proyecto al profesor guía.",
              responsable: "ESTUDIANTE",
              fecha_limite: enDias(4),
            },
            {
              descripcion: "Entregar informe parcial con la extensión acordada.",
              responsable: "ESTUDIANTE",
              fecha_limite: enDias(2),
            },
            {
              descripcion: "Confirmar con la empresa el horario semanal de supervisión.",
              responsable: "PROFESOR",
              fecha_limite: hace(1, 0, 0),
              estado: "CUMPLIDO",
              fecha_cumplimiento: hace(1, 0, 0),
            },
          ],
        },
      },
    });
  }

  // ---------- Observación de ejemplo ----------
  const diego = inscripcionPorCorreo["diego.munoz2301@alumnos.ubiobio.cl"];
  const CONTENIDO_OBS = "Lleva más de una semana sin acceso al entorno de desarrollo; riesgo de atraso en la bitácora.";
  const obsExiste = await prisma.observacion.findFirst({
    where: { id_inscripcion: diego.id_inscripcion, contenido: CONTENIDO_OBS },
  });
  if (!obsExiste) {
    await prisma.observacion.create({
      data: {
        contenido: CONTENIDO_OBS,
        fecha_hora: hace(2, 17, 0),
        id_inscripcion: diego.id_inscripcion,
        id_usuario: profesor.id_usuario,
        id_tipo_observacion: tiposObservacion["Alerta temprana"].id_tipo_observacion,
      },
    });
  }

  console.log(
    `Datos cargados: ${ESTUDIANTES.length} estudiantes inscritos, ${Object.keys(secciones).length} secciones y ${consultas.length} consultas.`
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
