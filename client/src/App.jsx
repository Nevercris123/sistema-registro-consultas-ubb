import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Login from "./pages/Login";
import RegistrarConsulta from "./pages/RegistrarConsulta";

function RutaProtegida({ children }) {
  const token = localStorage.getItem("token");
  return token ? children : <Navigate to="/" replace />;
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
      </Routes>
    </BrowserRouter>
  );
}