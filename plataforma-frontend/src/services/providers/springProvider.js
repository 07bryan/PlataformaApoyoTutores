import axios from "axios";

export const tokenKey = "adminToken:spring";
export const resourceUrl = (url) => url?.startsWith("/") && !url.startsWith("//")
  ? new URL(url, import.meta.env.VITE_APP_API_URL).href
  : /^https?:\/\//.test(url) ? url : undefined;
const api = axios.create({ baseURL: import.meta.env.VITE_APP_API_URL });

api.interceptors.request.use((config) => {
  const token = sessionStorage.getItem(tokenKey);
  if (token && config.url !== "/api/auth/login") {
    config.headers.Authorization = "Bearer " + token;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const token = sessionStorage.getItem(tokenKey);
    if (
      token &&
      error.response?.status === 401 &&
      error.config?.headers?.Authorization === "Bearer " + token
    ) {
      sessionStorage.removeItem(tokenKey);
      window.dispatchEvent(new Event("sesion-expirada"));
    }
    return Promise.reject(error);
  },
);

export default {
  login: (datos) => api.post("/api/auth/login", datos, { timeout: 70000 }),
  session: () => api.get("/api/auth/sesion"),
  logout: (token) =>
    api.post("/api/auth/logout", null, {
      headers: { Authorization: "Bearer " + token },
    }),
  universidades: () => api.get("/api/universidades/listar"),
  materias: () => api.get("/api/materias/listar"),
  recursos: () => api.get("/api/recursos/listar"),
  usuarios: () => api.get("/api/usuarios/listar"),
  crearUsuario: (datos) => api.post("/api/usuarios/admin/crear", datos),
  universidad: ({ id, nombre }) =>
    id
      ? api.put("/api/universidades/editar/" + id, null, {
          params: { nuevoNombre: nombre },
        })
      : api.post("/api/universidades/crear", { nombre }),
  materia: (datos) =>
    datos.id
      ? api.put("/api/materias/editar/" + datos.id, datos)
      : api.post("/api/materias/crear", datos),
  renombrarRecurso: (id, nuevoNombre) =>
    api.put("/api/recursos/editar/" + id, null, { params: { nuevoNombre } }),
  eliminar: (table, id) => api.delete("/api/" + table + "/eliminar/" + id),
  subir: (form) => api.post("/api/recursos/subir", form),
};
