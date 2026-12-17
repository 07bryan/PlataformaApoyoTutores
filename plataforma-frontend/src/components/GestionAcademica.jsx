import Paginacion from './Paginacion';
import { usePagina } from '../hooks/usePagina';
import { useInitialLoad } from '../hooks/useInitialLoad';
import { useState, useRef } from 'react';
import api from '../services/api';
import styles from './GestionAcademica.module.css';

export default function GestionAcademica() {
    const [universidades, setUniversidades] = useState([]);
    const [materias, setMaterias] = useState([]);
    const [nuevaMateria, setNuevaMateria] = useState({
        nombre: '', creditos: 0, semestre: 1, idUniversidad: ''
    });

    const inputRef = useRef(null);

    const cargarDatos = async () => {
        try {
            const [resUniv, resMat] = await Promise.all([
                api.universidades(),
                api.materias()
            ]);
            setUniversidades(Array.isArray(resUniv.data) ? resUniv.data : []);
            setMaterias(Array.isArray(resMat.data) ? resMat.data : []);
        } catch (error) {
            console.error("Error al conectar con el backend:", error);
        }
    };

    useInitialLoad(cargarDatos);

    const manejarSubmit = async (e) => {
        e.preventDefault();
        if (!nuevaMateria.idUniversidad) {
            alert("Por favor, selecciona una universidad.");
            return;
        }
        try {
            await api.materia(nuevaMateria);
            setNuevaMateria({ nombre: '', creditos: 0, semestre: 1, idUniversidad: '' });
            cargarDatos();
        } catch {
            alert("Error al guardar la materia.");
        }
    };
    const [materiaAEditar, setMateriaAEditar] = useState(null);

    // Función para abrir el modal de edición
    const iniciarEdicion = (materia) => {
        setMateriaAEditar({ ...materia, idUniversidad: materia.universidad?.id });
    };

    // Función para guardar cambios
    const guardarEdicion = async () => {
        try {
            await api.materia(materiaAEditar);
            setMateriaAEditar(null);
            cargarDatos();
            alert("Materia actualizada");
        } catch {
            alert("Error al actualizar la materia.");
        }
    };

    const eliminarMateria = async (id) => {
        if (window.confirm("¿Seguro que deseas eliminar esta materia?")) {
            await api.eliminar("materias",id);
            cargarDatos();
        }
    };

    const lista = usePagina(materias);
    return (
        <div className={styles.adminContainer} data-admin="">
            <h2>Gestión Académica</h2>

            <section className={styles.adminCard} data-panel="">
                <h3>Agregar Nueva Materia</h3>
                <form className={styles.adminForm} data-form="" onSubmit={manejarSubmit}>
                    <label>
                        Nombre:
                        <input ref={inputRef} placeholder="Nombre Materia" value={nuevaMateria.nombre} onChange={e => setNuevaMateria({ ...nuevaMateria, nombre: e.target.value })} required />
                    </label>
                    <label>
                        Créditos:
                        <input type="number" placeholder="Créditos" value={nuevaMateria.creditos} onChange={e => setNuevaMateria({ ...nuevaMateria, creditos: parseInt(e.target.value) || 0 })} required />
                    </label>
                    <label>
                        Semestre:
                        <input type="number" placeholder="Semestre" value={nuevaMateria.semestre} onChange={e => setNuevaMateria({ ...nuevaMateria, semestre: parseInt(e.target.value) || 1 })} required />
                    </label>
                    <label>
                        Universidad:
                        <select value={nuevaMateria.idUniversidad} onChange={e => setNuevaMateria({ ...nuevaMateria, idUniversidad: e.target.value })} required>
                            <option value="">Seleccione Universidad</option>
                            {Array.isArray(universidades) && universidades.map(u => (
                                <option key={u.id} value={u.id}>{u.nombre}</option>
                            ))}
                        </select>
                    </label>
                    <button type="submit">Guardar Materia</button>
                </form>
            </section>

            <section className={styles.adminCard} data-panel="">
                <h3>Materias Registradas</h3>
                {Array.isArray(materias) && materias.length > 0 ? (
                    <table data-cards="GestionAcademica" className={styles.userTable}>
                        <thead>
                            <tr>
                                <th>Nombre</th>
                                <th>Semestre</th>
                                <th>Créditos</th>
                                <th>Universidad</th> {/* Nueva columna */}
                                <th>Acciones</th>
                            </tr>
                        </thead>
                        <tbody>
                            {lista.filas.map(m => (
                                <tr key={m.id}>
                                    <td>{m.nombre}</td>
                                    <td data-label="Semestre">{m.semestre}</td>
                                    <td data-label="Créditos">{m.creditos}</td>
                                    {/* Acceso a la propiedad de la universidad vinculada */}
                                    <td data-label="Universidad">{m.universidad ? m.universidad.nombre : 'Sin asignar'}</td>
                                    <td>
                                        <button onClick={() => iniciarEdicion(m)} className={styles.btnEdit}>Editar</button>
                                        <button className={styles.btnDelete} onClick={() => eliminarMateria(m.id)}>Eliminar</button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                ) : (
                    <div className={styles.emptyState}>
                        <p>No se encontraron materias registradas.</p>
                        <button className={styles.btnAdd} onClick={() => inputRef.current?.focus()}>¡Agrega tu primera materia arriba!</button>
                    </div>
                )}
                <Paginacion lista={lista} nombre="materias" />
            </section>
            {materiaAEditar && (
                <div className={styles.modalOverlay} data-overlay="">
                    <div className={styles.modalContent}>
                        <h3>Editar Materia</h3>
                        <input value={materiaAEditar.nombre} onChange={e => setMateriaAEditar({ ...materiaAEditar, nombre: e.target.value })} />
                        <input type="number" value={materiaAEditar.creditos} onChange={e => setMateriaAEditar({ ...materiaAEditar, creditos: parseInt(e.target.value) })} />
                        <input type="number" value={materiaAEditar.semestre} onChange={e => setMateriaAEditar({ ...materiaAEditar, semestre: parseInt(e.target.value) })} />
                        <select value={materiaAEditar.idUniversidad} onChange={e => setMateriaAEditar({ ...materiaAEditar, idUniversidad: e.target.value })}>
                            {universidades.map(u => <option key={u.id} value={u.id}>{u.nombre}</option>)}
                        </select>
                        <div className={styles.modalActions} data-actions="">
                            <button className={styles.btnCancelar} onClick={() => setMateriaAEditar(null)}>Cancelar</button>
                            <button className={styles.btnGuardar} onClick={guardarEdicion}>Guardar</button>
                        </div>
                    </div>
                </div>
            )}
        </div >
    );
}
