import { uploadMessage } from "../src/services/uploadError";
import { afterEach, expect, test, vi } from "vitest";
import { ConvexHttpClient } from "convex/browser";
import { convexProvider } from "../src/services/providers/convexProvider";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

test("registra la URL recibida de Cloudinary", async () => {
  vi.stubGlobal("sessionStorage", { getItem: () => "token" });
  const action = vi.spyOn(ConvexHttpClient.prototype, "action")
    .mockResolvedValueOnce({ cloud: "test", signature: "test" })
    .mockResolvedValueOnce("ok");
  const secure_url = "https://res.cloudinary.com/test/image/upload/file.pdf";
  vi.stubGlobal("fetch", async () => Response.json({ secure_url }));
  const form = new FormData();
  form.set("archivo", new File(["test"], "file.pdf"));
  form.set("nombre", "Guía");
  form.set("categoria", "AUTOCUIDADO");
  const provider = convexProvider("https://test-123.convex.cloud");
  expect(await provider.subir(form)).toEqual({ data: "ok" });
  expect(action.mock.calls[1][1]).toMatchObject({
    urlArchivoPdf: secure_url, tipoRecurso: "PDF", idMateria: null, nombre: "Guía",
  });
});

test.each([
  [403, "permisos", 1],
  [413, "tamaño", 1],
  [0, "conectar", 1],
  [200, "registro", 2],
])("carga con respuesta %i", async (status, message, calls) => {
  vi.stubGlobal("sessionStorage", { getItem: () => "token" });
  const action = vi.spyOn(ConvexHttpClient.prototype, "action")
    .mockResolvedValueOnce({ cloud: "test", signature: "test" })
    .mockRejectedValueOnce(new Error("private"));
  vi.stubGlobal("fetch", async () => {
    if (!status) throw new Error("offline");
    return Response.json({ secure_url: "https://example.org/file.pdf" }, { status });
  });
  const form = new FormData();
  form.set("archivo", new File(["test"], "file.pdf"));
  const provider = convexProvider("https://test-123.convex.cloud");
  expect(await provider.subir(form).catch(uploadMessage)).toContain(message);
  expect(action).toHaveBeenCalledTimes(calls);
});
