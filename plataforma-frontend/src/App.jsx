import { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate, Outlet } from 'react-router-dom';
import Sidebar from './components/Sidebar';
import Login from './components/Login';
import Dashboard from './components/Dashboard';
import Planeacion from './components/Planeacion';
import Herramientas from './components/Herramientas';
import Autocuidado from './components/Autocuidado';
import GestionAcademica from './components/GestionAcademica';
import GestionUniversidades from './components/GestionUniversidades';
import GestionRecursos from './components/GestionRecursos';
import AdminPanel from './components/AdminPanel';
import './responsive.css';
import api, {tokenKey} from './services/api';

function App() {
  const [rol, setRol] = useState(() => sessionStorage.getItem(tokenKey) ? undefined : null);

  useEffect(() => {
    localStorage.removeItem('usuarioSesion');
    let activo = true;
    const token = sessionStorage.getItem(tokenKey);
    if (token) {
      api.session().then(({ data }) => {
        if (activo && token === sessionStorage.getItem(tokenKey)) setRol(data.rol);
      }).catch(() => { if (activo) setRol(actual => actual ?? null); });
    }
    const expirar = () => setRol(null);
    window.addEventListener('sesion-expirada', expirar);
    return () => {
      activo = false;
      window.removeEventListener('sesion-expirada', expirar);
    };
  }, []);

  function iniciarSesion(usuario) {
    sessionStorage.setItem(tokenKey, usuario.token);
    setRol(usuario.rol);
  }

  function cerrarSesion() {
    const token = sessionStorage.getItem(tokenKey);
    sessionStorage.removeItem(tokenKey);
    setRol(null);
    api.logout(token).catch(() => {});
  }

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={rol === undefined ? <p>Verificando sesión…</p> : rol
          ? <Navigate to="/inicio" replace />
          : <Login onLoginSuccess={iniciarSesion} />} />
        <Route element={
          <div className="contenedor-principal">
            <Sidebar rol={rol} onLogout={cerrarSesion} />
            <main className="main-content"><Outlet /></main>
          </div>
        }>
          <Route path="/inicio" element={<Dashboard />} />
          <Route path="/herramientas" element={<Herramientas />} />
          <Route path="/autocuidado" element={<Autocuidado />} />
          <Route path="/planeacion" element={<Planeacion />} />
          <Route element={rol === undefined ? <p>Verificando sesión…</p> : rol ? <Outlet /> : <Navigate to="/login" replace />}>
            <Route path="/usuarios" element={rol === "SUPER_ADMIN" ? <AdminPanel /> : <Navigate to="/inicio" replace />} />
            <Route path="/gestion-academica" element={<GestionAcademica />} />
            <Route path="/gestion-universidades" element={<GestionUniversidades />} />
            <Route path="/gestion-recursos" element={<GestionRecursos />} />
          </Route>
          <Route path="*" element={<Navigate to="/inicio" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;
