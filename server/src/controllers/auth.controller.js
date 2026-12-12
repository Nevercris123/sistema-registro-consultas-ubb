import { iniciarSesion, cerrarSesion } from '../services/auth.service.js';

export async function login(req, res) {
  try {
    const { correo, contrasena } = req.body;

    if (!correo || !contrasena) {
      return res.status(400).json({ mensaje: 'Debe ingresar correo y contraseña' });
    }

    const resultado = await iniciarSesion(correo, contrasena);
    return res.status(200).json(resultado);
  } catch (error) {
    return res.status(401).json({ mensaje: error.message });
  }
}

export async function logout(req, res) {
  try {
    const resultado = await cerrarSesion();
    return res.status(200).json(resultado);
  } catch (error) {
    return res.status(500).json({ mensaje: 'Error al cerrar sesión', detalle: error.message });
  }
}