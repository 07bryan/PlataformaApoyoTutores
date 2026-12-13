import { ConvexHttpClient } from "convex/browser";
import { api } from "../convex/_generated/api.js";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";

const deployment = "decisive-otter-440";
const client = new ConvexHttpClient("https://" + deployment + ".convex.cloud", {
  logger: false,
});
const tables = ["universidades", "materias", "recursos"];
async function read(source) {
  const [us, ms, rs] = await Promise.all(tables.map(source));
  const universidades = us.map(({ id, nombre }) => ({ id, nombre }));
  const materias = ms.map(
    ({ id, nombre, creditos, semestre, universidad }) => ({
      id,
      nombre,
      creditos,
      semestre,
      idUniversidad: universidad.id,
    }),
  );
  const recursos = rs.map(({ materia, ...row }) => ({
    ...row,
    idMateria: materia?.id ?? null,
  }));
  for (const rows of [universidades, materias, recursos]) {
    assert.equal(new Set(rows.map((row) => row.id)).size, rows.length);
    rows.sort((a, b) => a.id.localeCompare(b.id));
  }
  for (const m of materias)
    assert(universidades.some((u) => u.id === m.idUniversidad));
  for (const r of recursos) {
    assert(!r.idMateria || materias.some((m) => m.id === r.idMateria));
    assert(r.urlArchivoPdf.startsWith("https://res.cloudinary.com/"));
  }
  return { universidades, materias, recursos };
}
const data = await read(async (table) => {
  const response = await fetch(
    "https://plataformaapoyotutores.onrender.com/api/" + table + "/listar",
    { signal: AbortSignal.timeout(150000) },
  );
  assert(response.ok);
  return response.json();
});
const current = () => read((table) => client.query(api.catalog[table], {}));
const before = await current();
for (const k of tables) {
  console.log(k, "Render", data[k].length, "Convex", before[k].length);
  const existing = new Set(before[k].map((row) => row.id));
  assert.deepEqual(
    before[k],
    data[k].filter((row) => existing.has(row.id)),
  );
}
if (process.argv.includes("--apply")) {
  const result = spawnSync(
    process.execPath,
    [
      "--input-type=module",
      "-e",
      "import {readFileSync} from 'node:fs';process.argv=[process.execPath,'convex','run','migration:seed',readFileSync(0,'utf8'),'--deployment','decisive-otter-440'];await import('./node_modules/convex/bin/main.js')",
    ],
    { input: JSON.stringify({ ...data, usuarios: [] }), encoding: "utf8" },
  );
  if (result.status !== 0) throw Error(result.stderr.slice(-450));
  assert.deepEqual(await current(), data);
  console.log("Catálogo verificado por ID, relaciones y campos");
}
