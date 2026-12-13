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
import api from './services/api';

function App() {
  const [rol, setRol] = useState(() => sessionStorage.getItem('adminToken') ? undefined : null);

  useEffect(() => {
    localStorage.removeItem('usuarioSesion');
    let activo = true;
    const token = sessionStorage.getItem('adminToken');
    if (token) {
      api.get('/api/auth/sesion').then(({ data }) => {
        if (activo && token === sessionStorage.getItem('adminToken')) setRol(data.rol);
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
    sessionStorage.setItem('adminToken', usuario.token);
    setRol(usuario.rol);
  }

  function cerrarSesion() {
    const token = sessionStorage.getItem('adminToken');
    sessionStorage.removeItem('adminToken');
    setRol(null);
    api.post('/api/auth/logout', null, {
      headers: { Authorization: 'Bearer ' + token }
    }).catch(() => {});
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
