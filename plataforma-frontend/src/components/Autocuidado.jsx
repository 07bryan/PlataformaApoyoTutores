import Paginacion from './Paginacion';
import { usePagina } from '../hooks/usePagina';
import { useInitialLoad } from '../hooks/useInitialLoad';
import { useState } from 'react';
import api, { resourceUrl } from '../services/api';
import './Autocuidado.css'; // Puedes reutilizar los mismos estilos

export default function Autocuidado() {
  const [recursos, setRecursos] = useState([]);
  const [cargando, setCargando] = useState(true);

  const cargarRecursosAutocuidado = async () => {
    try {
      const res = await api.recursos();
      // Filtramos únicamente los recursos que tengan la categoría 'AUTOCUIDADO'
      const filtrados = res.data.filter(r => r.categoria === 'AUTOCUIDADO');
      setRecursos(filtrados);
    } catch (error) {
      console.error("Error al cargar recursos de autocuidado", error);
    } finally {
      setCargando(false);
    }
  };

  useInitialLoad(cargarRecursosAutocuidado);

  const lista = usePagina(recursos);
  return (
    <div className="view-container">
      <h2>Hábitos de Autocuidado</h2>
      
      {cargando ? (
        <p>Cargando recursos...</p>
      ) : recursos.length === 0 ? (
        <div className="content-card">
          <p>No hay recursos de autocuidado disponibles en este momento.</p>
        </div>
      ) : (
        <div className="tabla-wrapper">
          <table data-cards="Autocuidado" className="user-table">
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
                      Descargar / Ver
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <Paginacion lista={lista} nombre="autocuidado" />
        </div>
      )}
    </div>
  );
}
