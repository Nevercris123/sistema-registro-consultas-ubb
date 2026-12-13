import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const passwordHash = await bcrypt.hash("123456", 10);

  await prisma.usuario.upsert({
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

  await prisma.usuario.upsert({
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

  await prisma.estudiante.upsert({
    where: { rut: "21.738.432-K" },
    update: {},
    create: {
      rut: "21.738.432-K",
      nombres: "Sebastián Ignacio",
      apellidos: "Bustos Montecinos",
      email: "sebastian.bustos2301@alumnos.ubiobio.cl",
      telefono: "+56 9 45538926",
      carrera: "ICInf",
      practica: "PRACTICA_2",
      semestre: "2026-2",
    },
  });

   await prisma.estudiante.upsert({
    where: { email: "camila.rojas2201@alumnos.ubiobio.cl" },
    update: { rut: "20.456.789-1" },
    create: {
      rut: "20.456.789-1",
      nombres: "Camila Fernanda",
      apellidos: "Rojas Silva",
      email: "camila.rojas2201@alumnos.ubiobio.cl",
      telefono: "+56 9 87654321",
      carrera: "IECI",
      practica: "PRACTICA_1",
      semestre: "2026-2",
    },
  });

  console.log("Datos iniciales cargados correctamente.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });