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

const ESTUDIANTES = [
  {
    rut: "21.738.432-K",
    nombres: "Sebastián Ignacio",
    apellidos: "Bustos Montecinos",
    email: "sebastian.bustos2301@alumnos.ubiobio.cl",
    telefono: "+56 9 45538926",
    carrera: "ICInf",
    practica: "PRACTICA_2",
    semestre: "2026-2",
  },
  {
    rut: "20.456.789-1",
    nombres: "Camila Fernanda",
    apellidos: "Rojas Silva",
    email: "camila.rojas2201@alumnos.ubiobio.cl",
    telefono: "+56 9 87654321",
    carrera: "IECI",
    practica: "PRACTICA_1",
    semestre: "2026-2",
  },
  {
    rut: "21.345.678-4",
    nombres: "Matías Alejandro",
    apellidos: "Fuentes Araya",
    email: "matias.fuentes2301@alumnos.ubiobio.cl",
    telefono: "+56 9 61234567",
    carrera: "ICInf",
    practica: "PRACTICA_1",
    semestre: "2026-2",
  },
  {
    rut: "20.987.654-K",
    nombres: "Valentina Paz",
    apellidos: "Soto Contreras",
    email: "valentina.soto2201@alumnos.ubiobio.cl",
    telefono: "+56 9 72345678",
    carrera: "ICInf",
    practica: "PRACTICA_2",
    semestre: "2026-2",
  },
  {
    rut: "21.123.987-5",
    nombres: "Diego Andrés",
    apellidos: "Muñoz Pereira",
    email: "diego.munoz2301@alumnos.ubiobio.cl",
    telefono: "+56 9 83456789",
    carrera: "IECI",
    practica: "PRACTICA_1",
    semestre: "2026-2",
  },
  {
    rut: "20.765.432-9",
    nombres: "Javiera Constanza",
    apellidos: "Navarro Vidal",
    email: "javiera.navarro2201@alumnos.ubiobio.cl",
    telefono: "+56 9 94567890",
    carrera: "IECI",
    practica: "PRACTICA_2",
    semestre: "2026-2",
  },
  {
    rut: "21.456.123-9",
    nombres: "Felipe Nicolás",
    apellidos: "Castillo Reyes",
    email: "felipe.castillo2301@alumnos.ubiobio.cl",
    telefono: "+56 9 55678901",
    carrera: "ICInf",
    practica: "PRACTICA_1",
    semestre: "2026-2",
  },
  {
    rut: "20.321.654-8",
    nombres: "Francisca Belén",
    apellidos: "Henríquez Mora",
    email: "francisca.henriquez2201@alumnos.ubiobio.cl",
    telefono: "+56 9 66789012",
    carrera: "ICInf",
    practica: "PRACTICA_2",
    semestre: "2026-2",
  },
  {
    rut: "21.876.543-2",
    nombres: "Benjamín Esteban",
    apellidos: "Vargas Lagos",
    email: "benjamin.vargas2301@alumnos.ubiobio.cl",
    telefono: "+56 9 77890123",
    carrera: "IECI",
    practica: "PRACTICA_1",
    semestre: "2026-2",
  },
  {
    rut: "20.654.321-3",
    nombres: "Antonia Ignacia",
    apellidos: "Parra Sepúlveda",
    email: "antonia.parra2201@alumnos.ubiobio.cl",
    telefono: "+56 9 88901234",
    carrera: "IECI",
    practica: "PRACTICA_2",
    semestre: "2026-2",
  },
  {
    rut: "21.234.567-9",
    nombres: "Nicolás Ricardo",
    apellidos: "Riquelme Tapia",
    email: "nicolas.riquelme2301@alumnos.ubiobio.cl",
    telefono: "+56 9 49012345",
    carrera: "ICInf",
    practica: "PRACTICA_1",
    semestre: "2026-2",
  },
  {
    rut: "20.112.233-3",
    nombres: "Constanza Alejandra",
    apellidos: "Orellana Pinto",
    email: "constanza.orellana2201@alumnos.ubiobio.cl",
    telefono: "+56 9 50123456",
    carrera: "IECI",
    practica: "PRACTICA_2",
    semestre: "2026-2",
  },
];

async function main() {
  const passwordHash = await bcrypt.hash("123456", 10);

  // ---------- Usuarios ----------
  const coordinador = await prisma.usuario.upsert({
    where: { email: "coordinador@ubiobio.cl" },
    update: {},
    create: {
      rut: "11.111.111-1",
      nombre: "Carlos Coordinador UBB",
      email: "coordinador@ubiobio.cl",
      password: passwordHash,
      rol: "COORDINADOR",
    },
  });

  const profesor = await prisma.usuario.upsert({
    where: { email: "profesor@ubiobio.cl" },
    update: {},
    create: {
      rut: "22.222.222-2",
      nombre: "Patricio Profesor Práctica",
      email: "profesor@ubiobio.cl",
      password: passwordHash,
      rol: "PROFESOR",
    },
  });

  // ---------- Estudiantes ----------
  const porEmail = {};
  for (const e of ESTUDIANTES) {
    // Se busca por correo: si ya existía con otro RUT, se corrige
    porEmail[e.email] = await prisma.estudiante.upsert({
      where: { email: e.email },
      update: { rut: e.rut },
      create: e,
    });
  }

  // ---------- Consultas de ejemplo ----------
  const consultas = [
    {
      email: "sebastian.bustos2301@alumnos.ubiobio.cl",
      atendidoPor: profesor,
      fecha: hace(12, 10, 30),
      medio: "PRESENCIAL",
      motivo: "Validación de proyecto",
      descripcion: "El estudiante consulta si el proyecto de automatización de reportes en su empresa cumple con los requisitos de la Práctica 2.",
      respuesta: "Se revisó el alcance del proyecto y se confirmó que cumple. Debe enviar la descripción formal por correo.",
      acuerdos: "Enviar descripción formal del proyecto antes del viernes.",
    },
    {
      email: "camila.rojas2201@alumnos.ubiobio.cl",
      atendidoPor: profesor,
      fecha: hace(9, 15, 0),
      medio: "VIDEOCONFERENCIA",
      motivo: "Problema con empresa o supervisor",
      descripcion: "La estudiante indica que su supervisor externo no está disponible para firmar la bitácora semanal.",
      respuesta: "Se sugirió coordinar un horario fijo semanal con el supervisor y avisar si persiste para contactar a la empresa.",
      acuerdos: "Agendar reunión fija con el supervisor y avisar al profesor en una semana.",
    },
    {
      email: "matias.fuentes2301@alumnos.ubiobio.cl",
      atendidoPor: coordinador,
      fecha: hace(7, 11, 15),
      medio: "CORREO",
      motivo: "Administrativo",
      descripcion: "Consulta por el proceso de inscripción de Práctica 1 y los documentos que debe entregar para el seguro escolar.",
      respuesta: "Se enviaron por correo los formularios y se explicó el plazo de entrega en secretaría.",
      acuerdos: null,
    },
    {
      email: "valentina.soto2201@alumnos.ubiobio.cl",
      atendidoPor: profesor,
      fecha: hace(4, 9, 45),
      medio: "PRESENCIAL",
      motivo: "Plazos o informes",
      descripcion: "Pide una extensión de plazo para entregar el informe parcial por carga laboral en la empresa.",
      respuesta: "Se acordó una extensión de 5 días corridos, sin afectar la fecha del informe final.",
      acuerdos: "Entregar informe parcial el próximo lunes.",
    },
    {
      email: "diego.munoz2301@alumnos.ubiobio.cl",
      atendidoPor: profesor,
      fecha: hace(2, 16, 30),
      medio: "VIDEOCONFERENCIA",
      motivo: "Problema técnico",
      descripcion: "El estudiante tiene dificultades para configurar el entorno de desarrollo asignado por la empresa (acceso VPN y base de datos).",
      respuesta: "Se le recomendó pedir soporte al área de TI de la empresa y documentar los pasos como parte de la bitácora.",
      acuerdos: "Informar si queda resuelto en 48 horas.",
    },
    {
      email: "javiera.navarro2201@alumnos.ubiobio.cl",
      atendidoPor: coordinador,
      fecha: hace(1, 12, 0),
      medio: "OTRO",
      motivo: "Validación de proyecto",
      descripcion: "Consulta telefónica sobre si puede cambiar el tema de su proyecto a mitad de la práctica.",
      respuesta: "Se indicó que debe presentar una solicitud escrita para evaluar el cambio con el profesor guía.",
      acuerdos: "Enviar solicitud escrita de cambio de proyecto.",
    },
  ];

  for (const c of consultas) {
    const estudiante = porEmail[c.email];

    // Evita duplicar la consulta si se vuelve a ejecutar el seed
    const existe = await prisma.consulta.findFirst({
      where: { estudianteId: estudiante.id, descripcion: c.descripcion },
    });
    if (existe) continue;

    await prisma.consulta.create({
      data: {
        fecha: c.fecha,
        medio: c.medio,
        motivo: c.motivo,
        descripcion: c.descripcion,
        respuesta: c.respuesta,
        acuerdos: c.acuerdos,
        estudianteId: estudiante.id,
        atendidoPorId: c.atendidoPor.id,
      },
    });
  }

  console.log(`Datos cargados: ${ESTUDIANTES.length} estudiantes y ${consultas.length} consultas.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });