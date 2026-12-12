import prisma from '../config/prisma.js';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { JWT_SECRET } from '../config/jwt.js';

const MENSAJE_ERROR_LOGIN = 'No se pudo iniciar sesión. Verifica tus datos o intenta más tarde';

// Iniciar sesión
export async function iniciarSesion(correo, contrasena) {
  const correoNormalizado = correo.trim().toLowerCase();

  const usuario = await prisma.usuario.findUnique({
    where: { email: correoNormalizado },
  });

  if (!usuario || !usuario.activo) {
    throw new Error(MENSAJE_ERROR_LOGIN);
  }

  const contrasenaValida = await bcrypt.compare(contrasena, usuario.password);
  if (!contrasenaValida) {
    throw new Error(MENSAJE_ERROR_LOGIN);
  }

  const payloadToken = {
    id: usuario.id,
    rut: usuario.rut,
    nombre: usuario.nombre,
    correo: usuario.email,
    rol: usuario.rol,
  };

  const token = jwt.sign(payloadToken, JWT_SECRET, { expiresIn: '8h' });

  return {
    mensaje: 'Inicio de sesión exitoso',
    token,
    usuario: payloadToken,
  };
}

// Cerrar sesión
export async function cerrarSesion() {
  return { mensaje: 'Sesión cerrada correctamente' };
}