import pg from "pg";
import { ConvexHttpClient } from "convex/browser";
import { internal } from "../convex/_generated/api.js";
import { readPg, restorePg, verify, validate } from "./catalog.mjs";
const [direction, ...options] = process.argv.slice(2);
const apply = options.includes("--apply");
const { DATABASE_URL, CONVEX_MIGRATION_URL, CONVEX_ADMIN_KEY } = process.env;
if (
  !["to-convex", "to-postgres"].includes(direction) ||
  options.some((x) => !["--apply", "--prune"].includes(x))
)
  throw Error("Usa to-convex o to-postgres [--apply] [--prune]");
if (!DATABASE_URL || !CONVEX_MIGRATION_URL || !CONVEX_ADMIN_KEY)
  throw Error("Faltan DATABASE_URL, CONVEX_MIGRATION_URL o CONVEX_ADMIN_KEY");
const client = new ConvexHttpClient(CONVEX_MIGRATION_URL, { logger: false });
client.setAdminAuth(CONVEX_ADMIN_KEY);
const db = new pg.Client({ connectionString: DATABASE_URL });
const snapshot = () => client.query(internal.migration.snapshot, {});
try {
  await db.connect();
  const current = await snapshot();
  let data = current;
  if (direction === "to-convex") {
    if (
      [current.usuarios, current.tutores, current.planeaciones].some(
        (rows) => rows.length,
      )
    )
      throw Error("El destino ya contiene datos privados");
    await db.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
    data = await readPg(db);
    await db.query("COMMIT");
    for (const k of ["universidades", "materias", "recursos"]) {
      const imported = new Set(current[k].map((row) => row.id));
      verify(
        { ...data, [k]: current[k] },
        { ...data, [k]: data[k].filter((row) => imported.has(row.id)) },
      );
    }
    if (apply) {
      await client.mutation(internal.migration.seed, data);
      verify(data, await snapshot());
    }
  } else {
    validate(data);
    await restorePg(db, data, { apply, prune: options.includes("--prune") });
  }
  console.log(
    apply ? "Migración verificada" : "Simulación sin persistir cambios",
    Object.fromEntries(
      Object.entries(data).map(([k, rows]) => [k, rows.length]),
    ),
  );
} catch (e) {
  console.error(
    "Migración detenida.",
    e.code || String(e.message).split("\n")[0].slice(0, 160),
  );
  process.exitCode = 1;
} finally {
  await db.end();
}
