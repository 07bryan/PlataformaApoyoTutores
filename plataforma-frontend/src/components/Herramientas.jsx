import Paginacion from './Paginacion';
import { usePagina } from '../hooks/usePagina';
import { useInitialLoad } from "../hooks/useInitialLoad";
import { useSearchParams } from "react-router-dom";
import { useState } from "react";
import api, { resourceUrl } from "../services/api";
import "./Herramientas.css";

export default function Herramientas() {
  const [recursos, setRecursos] = useState([]);
  const [params, setParams] = useSearchParams();
  const universidadSeleccionada = params.get("universidad");
  const [status, setStatus] = useState("loading");
  const [busquedaMateria, setBusquedaMateria] = useState("");

  const cargarRecursos = async () => {
    setStatus("loading");
    try {
      const res = await api.recursos();
      const academicos = res.data.filter(
        (r) => r.categoria === "MATERIAL_PARA_TUTORIAS",
      );
      setRecursos(academicos);
      setStatus("ready");
    } catch (error) {
      console.error("Error al cargar recursos", error);
      setStatus("error");
    }
  };

  useInitialLoad(cargarRecursos);

  const universidades = new Map();
  for (const recurso of recursos) {
    const nombre = recurso.materia?.universidad?.nombre;
    if (nombre) universidades.set(nombre, (universidades.get(nombre) ?? 0) + 1);
  }
  const normalizar = (valor) =>
    valor
      .trim()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
  const filtro = normalizar(busquedaMateria);
  const filtered = recursos.filter(
    (r) =>
      r.materia?.universidad?.nombre === universidadSeleccionada &&
      normalizar(r.materia.nombre).includes(filtro),
  );
  const tarjetas = usePagina([...universidades], "", 6);
  const lista = usePagina(filtered, JSON.stringify([universidadSeleccionada, filtro]));
  return (
    <div className="view-container">
      <h2>Material para tutorías</h2>

      {status === "loading" && <p role="status">Cargando materiales…</p>}
      {status === "error" && (
        <button className="btn-secondary" onClick={cargarRecursos}>
          Reintentar carga
        </button>
      )}
      <div
        className="grid-widgets"
        data-selected={Boolean(universidadSeleccionada)}
      >
        {tarjetas.filas.map(([univ, total]) => (
          <div key={univ} className="widget">
            <h3>{univ}</h3>
            <p className="desktop-note">Material disponible</p>
            <p className="compact-only">
              {total} {total === 1 ? "recurso" : "recursos"}
            </p>
            <button
              className="btn-secondary"
              onClick={() => {
                setBusquedaMateria("");
                setParams({ universidad: univ });
              }}
            >
              Ver Recursos
            </button>
          </div>
        ))}
      </div>

      <Paginacion lista={tarjetas} nombre="universidades" />
      {universidadSeleccionada && (
        <div className="seccion-recursos-container">
          <div className="header-tabla">
            <h3>Recursos de {universidadSeleccionada}</h3>
            <div className="controles-tabla">
              <input
                aria-label="Filtrar por materia"
                className="input-filtro"
                placeholder="🔍 Filtrar por materia..."
                value={busquedaMateria}
                onChange={(e) => setBusquedaMateria(e.target.value)}
              />
              <button
                className="btn-cerrar"
                onClick={() => {
                  setParams({}, { replace: true });
                  setBusquedaMateria("");
                }}
              >
                <span className="desktop-note">Cerrar</span>
                <span className="compact-only">Cambiar universidad</span>
              </button>
            </div>
          </div>

          {status === "ready" && !filtered.length && (
            <p role="status">No hay recursos para esta búsqueda.</p>
          )}
          <div className="tabla-wrapper">
            <table data-cards="Herramientas" className="user-table">
              <thead>
                <tr>
                  <th>Materia</th>
                  <th>Nombre Recurso</th>
                  <th>Acción</th>
                </tr>
              </thead>
              <tbody>
                {lista.filas.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <span className="badge-materia">
                        {r.materia?.nombre || "N/A"}
                      </span>
                    </td>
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
            <Paginacion lista={lista} nombre="materiales" />
          </div>
        </div>
      )}
    </div>
  );
}
