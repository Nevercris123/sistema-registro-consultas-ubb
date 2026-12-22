import prisma from '../config/prisma.js';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { JWT_SECRET } from '../config/jwt.js';

const MENSAJE_ERROR_LOGIN = 'No se pudo iniciar sesión. Verifica tus datos o intenta más tarde';

function errorLogin() {
  const error = new Error(MENSAJE_ERROR_LOGIN);
  error.statusCode = 401;
  return error;
}

// "Patricio", "Profesor", "Práctica" -> "Patricio Profesor Práctica"
export function nombreCompleto({ nombres, apellido_paterno, apellido_materno }) {
  return [nombres, apellido_paterno, apellido_materno].filter(Boolean).join(' ');
}

// Iniciar sesión
export async function iniciarSesion(correo, contrasena) {
  const correoNormalizado = correo.trim().toLowerCase();

  const usuario = await prisma.usuario.findUnique({
    where: { correo_institucional: correoNormalizado },
    include: { rol: true },
  });

  if (!usuario || !usuario.activo) {
    throw errorLogin();
  }

  const contrasenaValida = await bcrypt.compare(contrasena, usuario.password_hash);
  if (!contrasenaValida) {
    throw errorLogin();
  }

  // El frontend y los middlewares usan id, nombre y rol (nombre del rol)
  const payloadToken = {
    id: usuario.id_usuario,
    rut: usuario.rut,
    nombre: nombreCompleto(usuario),
    correo: usuario.correo_institucional,
    rol: usuario.rol.nombre,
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
