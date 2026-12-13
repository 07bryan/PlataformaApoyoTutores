import { readFile, writeFile } from "node:fs/promises";
import { randomBytes } from "node:crypto";
import { ConvexHttpClient } from "convex/browser";
import { internal } from "../convex/_generated/api.js";
import { convexProvider } from "../src/services/providers/convexProvider.js";
import { hashPassword } from "./catalog.mjs";
import assert from "node:assert/strict";

const { adminKey, ports } = JSON.parse(
  await readFile(".convex/local/default/config.json", "utf8"),
);
const url = "http://127.0.0.1:" + Number(ports.cloud);
const client = new ConvexHttpClient(url, { logger: false });
client.setAdminAuth(adminKey);
const data = await client.query(internal.migration.snapshot, {});
const path = ".convex/demo.local";
const correo = "admin@example.test";
const nombre = "Universidad de prueba";
if (!Object.values(data).some((rows) => rows.length)) {
  const password = randomBytes(18).toString("base64url");
  await writeFile(path, JSON.stringify({ correo, password }), { mode: 0o600 });
  await client.mutation(internal.migration.seed, {
    usuarios: [
      {
        correo,
        hash: hashPassword(password),
        id: "demo-admin",
        nombre: "Demo",
        rol: "SUPER_ADMIN",
      },
    ],
    universidades: [{ id: "demo-u", nombre }],
    materias: [
      {
        id: "demo-m",
        nombre: "Matemáticas",
        idUniversidad: "demo-u",
        creditos: 3,
        semestre: 1,
      },
    ],
    recursos: [],
  });
}
const provider = convexProvider(url);
const credentials = JSON.parse(await readFile(path, "utf8"));
const {
  data: { token },
} = await provider.login(credentials);
globalThis.sessionStorage = { getItem: () => token };
assert.equal((await provider.session()).data.rol, "SUPER_ADMIN");
assert.equal(
  (await provider.materias()).data.find((m) => m.id === "demo-m").universidad
    .nombre,
  nombre,
);
await provider.logout(token);
console.log(
  "Acceso, relación y cierre verificados. Credenciales locales en .convex/demo.local",
);
