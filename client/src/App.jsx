import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Login from "./pages/Login";
import RegistrarConsulta from "./pages/RegistrarConsulta";
import Periodos from "./pages/Periodos";
import Inscripciones from "./pages/Inscripciones";
import { getUsuarioActual } from "./services/auth.service.js";

function RutaProtegida({ children, roles }) {
  const token = localStorage.getItem("token");
  if (!token) return <Navigate to="/" replace />;

  if (roles) {
    const usuario = getUsuarioActual();
    if (!roles.includes(usuario?.rol)) return <Navigate to="/consultas" replace />;
  }

  return children;
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Login />} />
        <Route
          path="/consultas"
          element={
            <RutaProtegida>
              <RegistrarConsulta />
            </RutaProtegida>
          }
        />
        <Route
          path="/periodos"
          element={
            <RutaProtegida roles={["COORDINADOR"]}>
              <Periodos />
            </RutaProtegida>
          }
        />
        <Route
          path="/inscripciones"
          element={
            <RutaProtegida roles={["COORDINADOR", "PROFESOR"]}>
              <Inscripciones />
            </RutaProtegida>
          }
        />
      </Routes>
    </BrowserRouter>
  );
}