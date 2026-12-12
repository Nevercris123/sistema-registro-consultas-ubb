import jwt from 'jsonwebtoken';
import { JWT_SECRET } from '../config/jwt.js';

// Verifica el token Bearer
export const autenticar = (req, res, next) => {
  const [tipo, token] = String(req.headers.authorization ?? '').split(' ');
  if (tipo !== 'Bearer' || !token) {
    return res.status(401).json({ mensaje: 'Debes iniciar sesión' });
  }

  try {
    const datos = jwt.verify(token, JWT_SECRET);
    req.user = datos; // { id, rut, nombre, email, rol }
    req.usuario = datos;
    next();
  } catch (error) {
    const mensaje = error.name === 'TokenExpiredError'
      ? 'Tu sesión expiró. Vuelve a iniciar sesión'
      : 'Sesión no válida. Vuelve a iniciar sesión';
    return res.status(401).json({ mensaje });
  }
};

// Restringe el acceso según los roles permitidos
export const permitirRoles = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user?.rol)) {
    return res.status(403).json({ mensaje: 'Permiso insuficiente para realizar esta acción' });
  }
  next();
};