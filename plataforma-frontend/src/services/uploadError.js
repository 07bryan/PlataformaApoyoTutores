export class UploadError extends Error {}

export function uploadMessage(error) {
  if (error instanceof UploadError) return error.message;
  if (error?.data === "SESION_INVALIDA") return "Vuelve a iniciar sesión para subir archivos.";
  return "No se pudo iniciar la carga. Comprueba tu conexión e inténtalo de nuevo.";
}
