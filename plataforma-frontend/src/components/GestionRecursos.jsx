import Paginacion from './Paginacion';
import { usePagina } from '../hooks/usePagina';
import { uploadMessage } from '../services/uploadError';
import { useInitialLoad } from '../hooks/useInitialLoad';
import { useState, useRef } from 'react';
import api, { resourceUrl } from '../services/api';
import styles from './GestionRecursos.module.css';
import './Modal.css';

export default function GestionRecursos() {
    const [recursos, setRecursos] = useState([]);
    const [materias, setMaterias] = useState([]);
    const [modalMateriasAbierta, setModalMateriasAbierta] = useState(false);

    const [universidades, setUniversidades] = useState([]);
    const [paso, setPaso] = useState('universidad'); // 'universidad' o 'materia'
    const [materiasFiltradas, setMateriasFiltradas] = useState([]);

    // Estados del formulario
    const [nombre, setNombre] = useState('');
    const [archivo, setArchivo] = useState(null);
    const [idMateria, setIdMateria] = useState('');
    const [materiaSeleccionada, setMateriaSeleccionada] = useState(null);
    const [cargando, setCargando] = useState(false);
    const [categoria, setCategoria] = useState('MATERIAL_PARA_TUTORIAS'); // Valor por defecto

    // Referencia para limpiar el input de archivo
    const fileInputRef = useRef(null);

    const cargarDatos = async () => {
        try {
            const [resRec, resUni, resMat] = await Promise.all([
                api.recursos(),
                api.universidades(),
                api.materias()
            ]);
            setRecursos(resRec.data);
            setUniversidades(resUni.data);
            setMaterias(resMat.data);
        } catch (error) {
            console.error("Error al cargar datos", error);
        }
    };

    useInitialLoad(cargarDatos);

    const seleccionarUniversidad = (uni) => {
        const filtradas = materias.filter(m => m.universidad.id === uni.id);
        setMateriasFiltradas(filtradas);
        setPaso('materia');
    };

    const seleccionarMateria = (materia) => {
        setMateriaSeleccionada(materia);
        setIdMateria(materia.id);
        setModalMateriasAbierta(false);
        setPaso("universidad");
    };

    const subirArchivo = async () => {
        const esAcademico = categoria === 'MATERIAL_PARA_TUTORIAS';
        if (!archivo || !nombre.trim() || (esAcademico && !idMateria)) {
            alert("Por favor completa todos los campos y selecciona un archivo.");
            return;
        }

        if (!archivo.size) return alert("El archivo está vacío.");
        if (nombre.trim().length > 200) return alert("El nombre admite hasta 200 caracteres.");
        setCargando(true);
        const formData = new FormData();
        formData.append('archivo', archivo);
        formData.append('nombre', nombre.trim());
        formData.append('categoria', categoria);
        if (esAcademico) {
            formData.append('idMateria', idMateria);
        }

        try {
            await api.subir(formData);

            // Limpiar formulario
            setNombre('');
            setArchivo(null);
            setIdMateria('');
            setMateriaSeleccionada(null);
            setPaso('universidad');
            if (fileInputRef.current) fileInputRef.current.value = "";

            cargarDatos();
            alert("Recurso subido exitosamente");
        } catch (error) {
            alert(uploadMessage(error));
        } finally {
            setCargando(false);
        }
    };

    const editarNombre = async (recurso) => {
        const nuevoNombre = prompt("Introduce el nuevo nombre:", recurso.nombreRecurso);
        if (!nuevoNombre || nuevoNombre === recurso.nombreRecurso) return;

        try {
            await api.renombrarRecurso(recurso.id,nuevoNombre);
            cargarDatos();
            alert("Nombre actualizado correctamente");
        } catch (error) {
            console.error("Error al editar", error);
            alert("No se pudo actualizar el nombre");
        }
    };

    const eliminarRecurso = async (id) => {
        if (!window.confirm("¿Estás seguro de eliminar este recurso?")) return;

        try {
            await api.eliminar("recursos",id);
            cargarDatos(); // Recargar la tabla tras eliminar
            alert("Recurso eliminado correctamente");
        } catch (error) {
            console.error("Error al eliminar", error);
            alert("No se pudo eliminar el recurso");
        }
    };


    const [filtroUniversidad, setFiltroUniversidad] = useState('');
    const filtrados = recursos.filter(recurso => {
        const id = recurso.materia?.universidad?.id;
        if (!filtroUniversidad) return true;
        return filtroUniversidad === 'sin' ? id == null : String(id) === filtroUniversidad;
    });
    const lista = usePagina(filtrados, filtroUniversidad);
    const opciones = usePagina(paso === 'universidad' ? universidades : materiasFiltradas, paso, 6);

    return (
        <div className={styles.adminContainer} data-admin="">
            <h2>Gestión de Recursos</h2>

            <section className={styles.adminCard} data-panel="">
                <input
                    placeholder="Nombre del recurso"
                    value={nombre}
                    onChange={e => setNombre(e.target.value)}
                />

                <div className={styles.inputGroup}>
                    <label className={styles.label}>Categoría</label>
                    <select
                        value={categoria}
                        onChange={(e) => setCategoria(e.target.value)}
                        className={styles.selectCategoria}
                    >
                        <option value="MATERIAL_PARA_TUTORIAS">Material para tutorías</option>
                        <option value="AUTOCUIDADO">Autocuidado</option>
                        <option value="HERRAMIENTAS_PEDAGOGICAS">Herramientas Pedagógicas</option>
                    </select>
                </div>

                <div className={styles.fileWrapper} data-file="">
                    <label htmlFor="file-upload" className={styles.customFileUpload}>
                        {archivo ? archivo.name : "Seleccionar archivo..."}
                    </label>
                    <input
                        id="file-upload"
                        type="file"
                        ref={fileInputRef}
                        onChange={e => setArchivo(e.target.files[0])}
                        className={styles.hiddenInput}
                    />
                </div>
                {/* Solo mostramos la selección de materia si es Académico */}
                {categoria === 'MATERIAL_PARA_TUTORIAS' && (
                    <button type="button" onClick={() => setModalMateriasAbierta(true)}>
                        {materiaSeleccionada ? materiaSeleccionada.nombre : "Seleccione Materia..."}
                    </button>
                )}

                <button onClick={subirArchivo} disabled={cargando}>
                    {cargando ? "Subiendo..." : "Subir Recurso"}
                </button>
            </section>

            <div className={styles.filtros}>
                <label>
                    Filtrar por universidad
                    <select value={filtroUniversidad} onChange={e => setFiltroUniversidad(e.target.value)}>
                        <option value="">Todas las universidades</option>
                        <option value="sin">Sin universidad</option>
                        {universidades.map(u => <option key={u.id} value={u.id}>{u.nombre}</option>)}
                    </select>
                </label>
                <span role="status">{lista.total} {lista.total === 1 ? 'recurso' : 'recursos'}</span>
            </div>
            {filtroUniversidad && !lista.total && <p>No hay recursos para esta selección.</p>}
            <table data-cards="GestionRecursos" className={styles.userTable}>
                <thead>
                    <tr><th>Nombre</th><th>Categoría</th><th>Archivo</th><th>Materia</th><th>Universidad</th><th>Acciones</th></tr>
                </thead>
                <tbody>
                    {lista.filas.map(r => (
                        <tr key={r.id}>
                            <td>{r.nombreRecurso}</td>
                            <td><span className={r.categoria === 'MATERIAL_PARA_TUTORIAS' ? styles.badgeBlue : styles.badgeGreen}><span className="desktop-note">{r.categoria}</span><span className="compact-only">{{MATERIAL_PARA_TUTORIAS:"Material para tutorías",AUTOCUIDADO:"Autocuidado",HERRAMIENTAS_PEDAGOGICAS:"Herramientas pedagógicas"}[r.categoria] || r.categoria}</span></span></td>
                            <td>
                                <a
                                    href={resourceUrl(r.urlArchivoPdf)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                >
                                    Descargar
                                </a>
                            </td>
                            <td data-label="Materia">{r.materia?.nombre || 'N/A'}</td>
                            <td data-label="Universidad">{r.materia?.universidad?.nombre || 'N/A'}</td>
                            <td>
                                <button onClick={() => editarNombre(r)} className={styles.btnEditar}>Editar</button>
                                <button onClick={() => eliminarRecurso(r.id)} className={styles.btnEliminar}>Eliminar</button>
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
            <Paginacion lista={lista} nombre="recursos" />
            {modalMateriasAbierta && (
                <div className="modal-overlay">
                    <div className="modal-content">
                        <div className="modal-header">
                            <h3>{paso === 'universidad' ? 'Seleccionar Universidad' : 'Seleccionar Materia'}</h3>
                            <button onClick={() => { setModalMateriasAbierta(false); setPaso('universidad'); }} className={styles.btnCerrarModal} >×</button>
                        </div>

                        {paso === 'universidad' ? (
                            <table className={styles.userTable}>
                                <thead><tr><th>Universidad</th></tr></thead>
                                <tbody>
                                    {opciones.filas.map(u => (
                                        <tr key={u.id} onClick={() => seleccionarUniversidad(u)} style={{ cursor: 'pointer' }}>
                                            <td>{u.nombre}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        ) : (
                            <>
                                <button onClick={() => setPaso('universidad')} className={styles.btnVolver}>← Volver a Universidades</button>
                                <table className={styles.userTable}>
                                    <thead><tr><th>Materia</th></tr></thead>
                                    <tbody>
                                        {opciones.filas.map(m => (
                                            <tr key={m.id} onClick={() => seleccionarMateria(m)} style={{ cursor: 'pointer' }}>
                                                <td>{m.nombre}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </>
                        )}
                        <Paginacion lista={opciones} nombre={paso === "universidad" ? "universidades" : "materias"} />
                    </div>
                </div>
            )}
        </div>
    );
}
