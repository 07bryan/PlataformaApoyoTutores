import { ConvexHttpClient } from "convex/browser";
import { api } from "../../../convex/_generated/api.js";
import { UploadError } from "../uploadError";

export function convexProvider(url) {
  if (!url) throw new Error("Falta VITE_CONVEX_URL");
  const client = new ConvexHttpClient(url, { logger: false });
  const key = tokenKey;
  const call =
    (method, fn) =>
    async (args = {}) => {
      const token = sessionStorage.getItem(key);
      try {
        const data = await client[method](fn, { token: token || "", ...args });
        return { data };
      } catch (error) {
        if (
          error.data === "SESION_INVALIDA" &&
          token &&
          token === sessionStorage.getItem(key)
        ) {
          sessionStorage.removeItem(key);
          window.dispatchEvent(new Event("sesion-expirada"));
        }
        throw error;
      }
    };
  const list = (fn) => async () => ({ data: await client.action(fn, {}) });

  const action = (fn) => call("action", fn);
  const { neon } = api;
  return {
    login: async ({ correo, password }) => ({
      data: await client.action(neon.login, { correo, password }),
    }),
    session: action(neon.current),
    logout: (token) => call("mutation", api.sessions.neonLogout)({ token }),
    universidades: list(neon.universidades),
    materias: list(neon.materias),
    recursos: list(neon.recursos),
    usuarios: action(neon.list),
    crearUsuario: action(neon.create),
    universidad: action(neon.university),
    materia: ({ id, nombre, creditos, semestre, idUniversidad }) =>
      action(neon.materia)({
        ...(id ? { id } : {}),
        nombre,
        creditos,
        semestre,
        idUniversidad,
      }),
    renombrarRecurso: (id, nombre) => action(neon.rename)({ id, nombre }),
    eliminar: (table, id) => action(neon.remove)({ table, id }),
    async subir(form) {
      const file = form.get("archivo");
      const {
        data: { cloud, ...signed },
      } = await action(neon.signUpload)();
      const payload = new FormData();
      for (const [k, v] of Object.entries(signed)) payload.set(k, v);
      payload.set("file", file);
      const response = await fetch(
        "https://api.cloudinary.com/v1_1/" +
          encodeURIComponent(cloud) +
          "/auto/upload",
        { method: "POST", body: payload },
      ).catch(() => {
        throw new UploadError("No se pudo conectar con Cloudinary. Comprueba tu conexión.");
      });
      const body = await response.json().catch(() => null);
      if ([401, 403].includes(response.status))
        throw new UploadError("Cloudinary no autorizó la carga. Revisa la clave y sus permisos de subida.");
      if (response.status === 413 || /file size too large|maximum allowed/i.test(body?.error?.message))
        throw new UploadError("El archivo supera el tamaño permitido por Cloudinary.");
      if (!response.ok || !body?.secure_url)
        throw new UploadError("Cloudinary no pudo procesar el archivo. Comprueba el formato o inténtalo más tarde.");
      return action(neon.upload)({
        nombre: form.get("nombre"),
        categoria: form.get("categoria"),
        idMateria: form.get("idMateria"),
        tipoRecurso: file.name.split(".").pop().toUpperCase() || "FILE",
        urlArchivoPdf: body.secure_url,
      }).catch(() => {
        throw new UploadError("El archivo llegó a Cloudinary, pero no se confirmó el registro. Actualiza la lista antes de volver a subirlo.");
      });
    },
  };
}

export const tokenKey = "adminToken:convex";
export const resourceUrl = (url) =>
  url?.startsWith("https://") ? url : undefined;
export default import.meta.env?.VITE_CONVEX_URL
  ? convexProvider(import.meta.env.VITE_CONVEX_URL)
  : undefined;
