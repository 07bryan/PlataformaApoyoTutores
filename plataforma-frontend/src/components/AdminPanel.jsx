import Paginacion from './Paginacion';
import { usePagina } from '../hooks/usePagina';
import { useInitialLoad } from '../hooks/useInitialLoad';
import { useState } from 'react';
import api from '../services/api';
import './AdminPanel.css';

function AdminPanel() {
  const [usuarios, setUsuarios] = useState([]);
  const [nuevoUsuario, setNuevoUsuario] = useState({ 
    nombre: '', 
    correo: '', 
    password: '', 
    rol: 'ADMIN'
});

  const cargarUsuarios = async () => {
    const res = await api.usuarios();
    setUsuarios(res.data);
  };

  useInitialLoad(cargarUsuarios);

  const crearUsuario = async (e) => {
    e.preventDefault();
    try {
      await api.crearUsuario(nuevoUsuario);
      alert("Usuario creado con éxito");
      setNuevoUsuario({ nombre: '', correo: '', password: '', rol: 'ADMIN'});
      cargarUsuarios();
    } catch (error) {
      alert("Error al crear: " + error.message);
    }
  };

  const eliminarUsuario = async (id) => {
  if (window.confirm("¿Estás seguro de que deseas eliminar este usuario?")) {
    try {
      await api.eliminar("usuarios",id);
      cargarUsuarios(); // Recargamos la lista
    } catch (error) {
      alert("Error al eliminar: " + error.message);
    }
  }
};

  const lista = usePagina(usuarios);
  return (
    <div className="admin-container">
      <h1>Panel de Administración</h1>

      <section className="admin-card">
        <h3>Crear nuevo usuario</h3>
        <form onSubmit={crearUsuario} className="admin-form">
          <input required placeholder="Nombre" value={nuevoUsuario.nombre} onChange={e => setNuevoUsuario({...nuevoUsuario, nombre: e.target.value})} />
          <input placeholder="Correo" value={nuevoUsuario.correo} onChange={e => setNuevoUsuario({...nuevoUsuario, correo: e.target.value})} />
          <input type="password" required minLength={12} placeholder="Contraseña (mín. 12 caracteres)" value={nuevoUsuario.password} onChange={e => setNuevoUsuario({...nuevoUsuario, password: e.target.value})} />
          <select value={nuevoUsuario.rol} onChange={e => setNuevoUsuario({...nuevoUsuario, rol: e.target.value})}>

            <option value="ADMIN">ADMIN</option>
            <option value="SUPER_ADMIN">SUPER_ADMIN</option>
          </select>
          <button type="submit">Guardar Usuario</button>
        </form>
      </section>

      <section className="admin-card">
        <h3>Usuarios registrados</h3>
        <table data-cards="AdminPanel" className="user-table">
          <thead>
            <tr><th>Nombre</th><th>Correo</th><th>Rol</th><th>Acciones</th></tr>
          </thead>
          <tbody>
          {lista.filas.map(u => (
            <tr key={u.id}>
              <td>{u.nombre}</td>
              <td data-label="Correo">{u.correo}</td>
              <td><span className={`badge ${u.rol.toLowerCase()}`}>{u.rol}</span></td>
              <td>
                <button className="btn-delete" onClick={() => eliminarUsuario(u.id)}>
                  Eliminar
                </button>
              </td>
            </tr>
          ))}
        </tbody>
        </table>
        <Paginacion lista={lista} nombre="usuarios" />
      </section>
    </div>
  );
}

export default AdminPanel;
