import { pbkdf2Sync, randomBytes } from "node:crypto";
import { isDeepStrictEqual } from "node:util";

const tables = {
  universidades: ["universidades", { id: "id_universidad", nombre: "nombre" }],
  materias: [
    "materias",
    {
      id: "id_materia",
      nombre: "nombre",
      creditos: "creditos",
      semestre: "semestre",
      idUniversidad: "id_universidad",
    },
  ],
  recursos: [
    "recursos_pedagogicos",
    {
      id: "id_recurso",
      idMateria: "id_materia",
      nombreRecurso: "nombre_recurso",
      tipoRecurso: "tipo_recurso",
      tematicas: "tematicas",
      periodo: "periodo",
      categoria: "categoria",
      urlArchivoPdf: "url_archivo_pdf",
      urlSolucionario: "url_solucionario",
    },
  ],
  usuarios: [
    "usuarios",
    {
      id: "id_usuario",
      nombre: "nombre",
      correo: "correo",
      rol: "rol",
      hash: "contrasena",
    },
  ],
};
tables.tutores = tables.usuarios;
tables.planeaciones = [
  "planeacion_tutorias",
  {
    id: "id_planeacion",
    idUsuario: "id_usuario",
    idMateria: "id_materia",
    fechaTutoria: "fecha_tutoria",
    nombreEstudiante: "nombre_estudiante",
    objetivoAprendizaje: "objetivo_aprendizaje",
    actividadesPlanificadas: "actividades_planificadas",
    recursosUtilizados: "recursos_utilizados",
    observacionesAcuerdos: "observaciones_acuerdos",
  },
];
const admins = "rol IN ('ADMIN','SUPER_ADMIN')";
function where(key) {
  return key === "usuarios"
    ? " WHERE " + admins
    : key === "tutores"
      ? " WHERE NOT (" + admins + ")"
      : "";
}
const hashFormat = /^pbkdf2\$[0-9a-f]{32}\$[0-9a-f]{64}$/;
export function hashPassword(password) {
  if (hashFormat.test(password)) return password;
  if (
    !password?.trim() ||
    password.length > 1024 ||
    password.startsWith("pbkdf2$")
  )
    throw Error("Revisa credenciales de origen");
  const salt = randomBytes(16).toString("hex");
  return [
    "pbkdf2",
    salt,
    pbkdf2Sync(password, salt, 600000, 32, "sha256").toString("hex"),
  ].join("$");
}
export function validate(data) {
  const unique = (rows, key) =>
    new Set(rows.map((row) => row[key])).size === rows.length;
  for (const key of Object.keys(tables)) {
    const rows = data[key];
    if (
      !unique(rows, "id") ||
      rows.some((row) => !row.id || row.id.length > 50)
    )
      throw Error("Identificadores inválidos: " + key);
  }
  if (
    !data.usuarios.length ||
    !unique(data.usuarios, "correo") ||
    data.usuarios.some(
      (u) =>
        !hashFormat.test(u.hash) ||
        !["ADMIN", "SUPER_ADMIN"].includes(u.rol) ||
        !u.correo,
    )
  )
    throw Error("Revisa los administradores");
  const people = [...data.usuarios, ...data.tutores];
  if (
    !unique(people, "id") ||
    !unique(people, "correo") ||
    data.tutores.some(
      (u) =>
        !hashFormat.test(u.hash) || ["ADMIN", "SUPER_ADMIN"].includes(u.rol),
    )
  )
    throw Error("Cuentas incompatibles");
  const ids = new Set(people.map((u) => u.id));
  if (!unique(data.universidades, "nombre"))
    throw Error("Universidades duplicadas");
  const us = new Set(data.universidades.map((u) => u.id));
  const ms = new Set(data.materias.map((m) => m.id));
  if (
    data.planeaciones.some(
      (p) => !ms.has(p.idMateria) || !ids.has(p.idUsuario),
    ) ||
    data.materias.some((m) => !us.has(m.idUniversidad)) ||
    data.recursos.some((r) => r.idMateria !== null && !ms.has(r.idMateria))
  )
    throw Error("Referencias incompletas");
  if (
    data.recursos.some(
      (r) =>
        ![r.urlArchivoPdf, r.urlSolucionario].every(
          (url) => url === null || url === "" || url.startsWith("https://"),
        ),
    )
  )
    throw Error(
      "Migra los archivos locales a HTTPS antes de cambiar de servidor",
    );
  if (
    Buffer.byteLength(JSON.stringify(data)) > 800000 ||
    Object.values(data).flat().length > 4000
  )
    throw Error(
      "Catálogo demasiado grande para la importación atómica. Se requiere migración por lotes.",
    );
}
export async function readPg(db) {
  const data = {};
  for (const [key, [table, cols]] of Object.entries(tables)) {
    const fields = Object.entries(cols)
      .map(
        ([name, col]) =>
          (name === "fechaTutoria"
            ? "to_char(fecha_tutoria, 'YYYY-MM-DD')"
            : col) +
          ' AS "' +
          name +
          '"',
      )
      .join(",");
    data[key] = (
      await db.query("SELECT " + fields + " FROM " + table + where(key))
    ).rows;
  }
  for (const u of data.tutores) u.hash = hashPassword(u.hash);
  for (const u of data.usuarios) {
    u.correo = u.correo.trim().toLowerCase();
    u.hash = hashPassword(u.hash);
  }
  validate(data);
  return data;
}
export function verify(a, b) {
  const sorted = (rows) => [...rows].sort((x, y) => x.id.localeCompare(y.id));
  for (const key of Object.keys(tables)) {
    if (!isDeepStrictEqual(sorted(a[key]), sorted(b[key])))
      throw Error("Diferencias en " + key);
  }
}
export async function restorePg(
  db,
  data,
  { apply = false, prune = false } = {},
) {
  validate(data);
  await db.query("BEGIN ISOLATION LEVEL SERIALIZABLE");
  try {
    for (const [k, [table, cols]] of Object.entries(tables).reverse()) {
      const rows = (
        await db.query("SELECT " + cols.id + " AS id FROM " + table + where(k))
      ).rows;
      const keep = new Set(data[k].map((row) => row.id));
      const missing = rows.filter((r) => !keep.has(r.id));
      if (missing.length && !prune)
        throw Error(
          k +
            ": " +
            missing.length +
            " filas solo en PostgreSQL. Revisa el respaldo antes de usar --prune.",
        );
      if (missing.length && (k === "tutores" || k === "planeaciones"))
        throw Error("No se eliminan tutores o planeaciones automáticamente");
      for (const row of missing)
        await db.query("DELETE FROM " + table + " WHERE " + cols.id + "=$1", [
          row.id,
        ]);
    }
    for (const [key, [table, cols]] of Object.entries(tables)) {
      const columns = Object.values(cols);
      const update = columns
        .slice(1)
        .map((col) => col + "=EXCLUDED." + col)
        .join(",");
      const sql =
        "INSERT INTO " +
        table +
        " (" +
        columns.join(",") +
        ") VALUES (" +
        columns.map((_, i) => "$" + (i + 1)).join(",") +
        ") ON CONFLICT (" +
        cols.id +
        ") DO UPDATE SET " +
        update +
        (key === "usuarios"
          ? " WHERE usuarios.rol IN ('ADMIN','SUPER_ADMIN')"
          : key === "tutores"
            ? " WHERE usuarios.rol NOT IN ('ADMIN','SUPER_ADMIN')"
            : "");
      for (const row of data[key])
        await db.query(
          sql,
          Object.keys(cols).map((k) => row[k]),
        );
    }
    verify(data, await readPg(db));
    await db.query(apply ? "COMMIT" : "ROLLBACK");
  } catch (error) {
    await db.query("ROLLBACK");
    throw error;
  }
}
