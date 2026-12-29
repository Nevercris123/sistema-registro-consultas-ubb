import { NavLink, useNavigate } from 'react-router-dom';
import { getUsuarioActual, logout } from '../services/auth.service.js';

export default function AppHeader() {
  const navigate = useNavigate();
  const usuario = getUsuarioActual();

  const handleCerrarSesion = async () => {
    await logout();
    navigate('/', { replace: true });
  };

  return (
    <header className="topbar-ubb">
      <div className="marca-ubb">
        <strong>INTRANET PRÁCTICAS UBB</strong>
        <span>Gestión de prácticas profesionales</span>
      </div>

      <nav className="navegacion-ubb" aria-label="Navegación principal">
        <NavLink to="/consultas">Consultas</NavLink>
        <NavLink to="/inscripciones">Inscripciones</NavLink>
        {usuario?.rol === 'COORDINADOR' && <NavLink to="/periodos">Períodos</NavLink>}
      </nav>

      <div className="usuario-info">
        <span>
          {usuario?.nombre} <span className="badge-rol">{usuario?.rol}</span>
        </span>
        <button type="button" onClick={handleCerrarSesion} className="btn-salir">
          Cerrar sesión
        </button>
      </div>
    </header>
  );
}
