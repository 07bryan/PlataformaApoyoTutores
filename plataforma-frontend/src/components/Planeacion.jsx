import Paginacion from './Paginacion';
import { usePagina } from '../hooks/usePagina';
import { useInitialLoad } from '../hooks/useInitialLoad';
import { useState } from 'react';
import api, { resourceUrl } from '../services/api';
// Importa tus estilos para mantener consistencia
import './Planeacion.css'; 

export default function Planeacion() {
  const [recursos, setRecursos] = useState([]);
  const [cargando, setCargando] = useState(true);

  const cargarRecursos = async () => {
    try {
      const res = await api.recursos();
      const filtrados = res.data.filter(r => r.categoria === 'HERRAMIENTAS_PEDAGOGICAS');
      setRecursos(filtrados);
    } catch (error) {
      console.error("Error al cargar recursos", error);
    } finally {
      setCargando(false);
    }
  };

  useInitialLoad(cargarRecursos);

  const lista = usePagina(recursos);
  return (
    <div className="view-container">
      <h2>Herramientas Pedagógicas</h2>
      
      {cargando ? (
        <p>Cargando recursos...</p>
      ) : recursos.length === 0 ? (
        <div className="content-card">
          <p>No hay herramientas pedagógicas disponibles en este momento.</p>
        </div>
      ) : (
        <div className="tabla-wrapper">
          <table data-cards="Planeacion" className="user-table">
            <thead>
              <tr>
                <th>Nombre del Recurso</th>
                <th>Acción</th>
              </tr>
            </thead>
            <tbody>
              {lista.filas.map(r => (
                <tr key={r.id}>
                  <td>{r.nombreRecurso}</td>
                  <td>
                    <a 
                      href={resourceUrl(r.urlArchivoPdf)}
                      target="_blank" 
                      rel="noopener noreferrer" 
                      className="btn-descargar"
                    >
                      Descargar
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <Paginacion lista={lista} nombre="herramientas pedagógicas" />
        </div>
      )}
    </div>
  );
}
