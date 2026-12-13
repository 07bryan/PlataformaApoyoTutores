"use node";
import pg from "pg";
import {
  randomUUID,
  randomBytes,
  pbkdf2Sync,
  timingSafeEqual,
  createHash,
} from "node:crypto";
import { action, type ActionCtx } from "./_generated/server";
import { internal } from "./_generated/api";
import { v, ConvexError } from "convex/values";
import { role, subject } from "./schema";
import { signCloudinary } from "./auth";

let pool: pg.Pool | undefined;
async function sql(text: string, values: unknown[] = []) {
  const connectionString = process.env.NEON_DATABASE_URL;
  if (!connectionString) throw new ConvexError("Falta configurar Neon");
  try {
    if (!pool) {
      pool = new pg.Pool({
        connectionString,
        max: 3,
        connectionTimeoutMillis: 12000,
        idleTimeoutMillis: 10000,
        query_timeout: 15000,
        enableChannelBinding: true,
      });
      pool.on("error", () => {
        console.warn("Conexión PostgreSQL cerrada");
      });
    }
    return (await pool.query(text, values)).rows;
  } catch (e) {
    const code = (e as { code?: string }).code;
    if (code === "23503")
      throw new ConvexError("Revisa los registros vinculados");
    if (code === "23505") throw new ConvexError("Registro duplicado");
    throw new ConvexError("No se pudo completar la operación en Neon");
  }
}
const token = v.string(),
  id = v.string(),
  nombre = v.string();
function check(ok: unknown): asserts ok {
  if (!ok) throw new ConvexError("Datos inválidos");
}
function name(s: string, max = 150) {
  check(s.trim() && s.trim().length <= max);
  return s.trim();
}
const admins = "rol IN ('ADMIN','SUPER_ADMIN')";
async function admin(
  ctx: ActionCtx,
  token: string,
  superOnly = false,
): Promise<{ id: string; nombre: string; rol: string }> {
  const uid: string = await ctx.runQuery(internal.sessions.neonUser, { token });
  const [user] = await sql(
    "SELECT id_usuario AS id,nombre,rol FROM usuarios WHERE id_usuario=$1 AND " +
      admins,
    [uid],
  );
  if (!user) throw new ConvexError("SESION_INVALIDA");
  if (superOnly && user.rol !== "SUPER_ADMIN")
    throw new ConvexError("Sin permiso");
  return { id: user.id, nombre: user.nombre, rol: user.rol };
}
const credentials = { correo: v.string(), password: v.string() };
function matches(password: string, stored: string) {
  if (/^pbkdf2\$[a-f0-9]{32}\$[a-f0-9]{64}$/.test(stored)) {
    const [, salt, key] = stored.split("$");
    return timingSafeEqual(
      pbkdf2Sync(password, salt, 600000, 32, "sha256"),
      Buffer.from(key, "hex"),
    );
  }
  const digest = (s: string) => createHash("sha256").update(s).digest();
  return (
    !!stored &&
    !stored.startsWith("pbkdf2$") &&
    timingSafeEqual(digest(password), digest(stored))
  );
}
export const login = action({
  args: credentials,
  handler: async (
    ctx,
    { correo, password },
  ): Promise<{ token: string; rol: string; nombre: string }> => {
    correo = correo.trim().toLowerCase();
    check(
      correo &&
        correo.length <= 150 &&
        password.trim() &&
        password.length <= 1024,
    );
    await ctx.runMutation(internal.sessions.attempt, { correo });
    const users = await sql(
      "SELECT id_usuario,nombre,rol,contrasena FROM usuarios WHERE lower(correo)=$1 AND " +
        admins +
        " LIMIT 2",
      [correo],
    );
    const user = users[0];
    if (users.length !== 1 || !matches(password, user.contrasena))
      throw new ConvexError("Credenciales incorrectas");
    const token = randomBytes(32).toString("hex");
    await ctx.runMutation(internal.sessions.neonIssue, {
      usuario: user.id_usuario,
      correo,
      token,
    });
    return { nombre: user.nombre, rol: user.rol, token };
  },
});
export const current = action({
  args: { token },
  handler: (ctx, a) => admin(ctx, a.token),
});
export const signUpload = action({
  args: { token },
  handler: async (ctx, a) => {
    await admin(ctx, a.token);
    return signCloudinary();
  },
});
export const list = action({
  args: { token },
  handler: async (ctx, a) => {
    await admin(ctx, a.token, true);
    return sql(
      "SELECT id_usuario AS id,nombre,correo,rol FROM usuarios WHERE " + admins,
    );
  },
});
export const create = action({
  args: { token, nombre, rol: role, ...credentials },
  handler: async (ctx, a) => {
    await admin(ctx, a.token, true);
    const correo = a.correo.trim().toLowerCase();
    check(
      correo.includes("@") &&
        correo.length <= 150 &&
        a.password.trim().length >= 12 &&
        a.password.length <= 1024,
    );
    const salt = randomBytes(16).toString("hex");
    const hash = [
      "pbkdf2",
      salt,
      pbkdf2Sync(a.password, salt, 600000, 32, "sha256").toString("hex"),
    ].join("$");
    await sql(
      "INSERT INTO usuarios(id_usuario,nombre,correo,rol,contrasena) VALUES($1,$2,$3,$4,$5)",
      ["USR-" + randomUUID(), name(a.nombre, 100), correo, a.rol, hash],
    );
  },
});
const uni = "json_build_object('id',u.id_universidad,'nombre',u.nombre)";
const mat =
  "json_build_object('id',m.id_materia,'nombre',m.nombre,'creditos',m.creditos,'semestre',m.semestre,'universidad'," +
  uni +
  ")";
export const universidades = action({
  args: {},
  handler: async () =>
    sql(
      "SELECT id_universidad AS id,nombre FROM universidades ORDER BY nombre",
    ),
});
export const materias = action({
  args: {},
  handler: async () =>
    sql(
      "SELECT m.id_materia AS id,m.nombre,m.creditos,m.semestre," +
        uni +
        " AS universidad FROM materias m JOIN universidades u USING(id_universidad) ORDER BY m.nombre",
    ),
});
export const recursos = action({
  args: {},
  handler: async () =>
    sql(
      `SELECT r.id_recurso AS id,r.nombre_recurso AS "nombreRecurso",r.tipo_recurso AS "tipoRecurso",r.url_archivo_pdf AS "urlArchivoPdf",r.url_solucionario AS "urlSolucionario",r.categoria,r.tematicas,r.periodo, CASE WHEN m.id_materia IS NOT NULL THEN ${mat} END AS materia FROM recursos_pedagogicos r LEFT JOIN materias m USING(id_materia) LEFT JOIN universidades u USING(id_universidad) ORDER BY m.nombre,r.nombre_recurso`,
    ),
});
export const university = action({
  args: { token, id: v.optional(id), nombre },
  handler: async (ctx, a) => {
    await admin(ctx, a.token);
    if (a.id)
      await sql("UPDATE universidades SET nombre=$1 WHERE id_universidad=$2", [
        name(a.nombre),
        a.id,
      ]);
    else
      await sql(
        "INSERT INTO universidades(nombre,id_universidad) VALUES($1,$2)",
        [name(a.nombre), "U-" + randomUUID()],
      );
  },
});
export const materia = action({
  args: { ...subject, token, id: v.optional(id) },
  handler: async (ctx, a) => {
    await admin(ctx, a.token);
    check(
      Number.isInteger(a.creditos) &&
        a.creditos >= 0 &&
        Number.isInteger(a.semestre) &&
        a.semestre > 0,
    );
    await sql(
      a.id
        ? "UPDATE materias SET nombre=$1,creditos=$2,semestre=$3,id_universidad=$4 WHERE id_materia=$5"
        : "INSERT INTO materias(nombre,creditos,semestre,id_universidad,id_materia) VALUES($1,$2,$3,$4,$5)",
      [
        name(a.nombre),
        a.creditos,
        a.semestre,
        a.idUniversidad,
        a.id ?? "MAT-" + randomUUID(),
      ],
    );
  },
});
export const rename = action({
  args: { token, id, nombre },
  handler: async (ctx, a) => {
    await admin(ctx, a.token);
    await sql(
      "UPDATE recursos_pedagogicos SET nombre_recurso=$1 WHERE id_recurso=$2",
      [name(a.nombre, 200), a.id],
    );
  },
});
export const upload = action({
  args: {
    token,
    nombre,
    categoria: v.string(),
    idMateria: v.union(id, v.null()),
    tipoRecurso: v.string(),
    urlArchivoPdf: v.string(),
  },
  handler: async (ctx, a) => {
    await admin(ctx, a.token);
    const cloud = process.env.CLOUDINARY_CLOUD_NAME;
    check(
      cloud &&
        a.urlArchivoPdf.startsWith(
          "https://res.cloudinary.com/" + cloud + "/",
        ) &&
        a.urlArchivoPdf.length <= 500,
    );
    const academic = a.categoria === "MATERIAL_PARA_TUTORIAS";
    check(
      academic
        ? a.idMateria
        : ["AUTOCUIDADO", "HERRAMIENTAS_PEDAGOGICAS"].includes(a.categoria),
    );
    const now = new Date();
    await sql(
      "INSERT INTO recursos_pedagogicos(id_recurso,nombre_recurso,tipo_recurso,categoria,id_materia,url_archivo_pdf,tematicas,periodo) VALUES($1,$2,$3,$4,$5,$6,'General',$7)",
      [
        "REC-" + randomUUID(),
        name(a.nombre, 200),
        name(a.tipoRecurso, 50),
        a.categoria,
        academic ? a.idMateria : null,
        a.urlArchivoPdf,
        now.getUTCFullYear() + "-" + (now.getUTCMonth() < 6 ? 1 : 2),
      ],
    );
  },
});
const deletes = {
  universidades: "DELETE FROM universidades WHERE id_universidad=$1",
  materias: "DELETE FROM materias WHERE id_materia=$1",
  recursos: "DELETE FROM recursos_pedagogicos WHERE id_recurso=$1",
  usuarios: "DELETE FROM usuarios WHERE id_usuario=$1 AND " + admins,
};
export const remove = action({
  args: {
    token,
    id,
    table: v.union(
      v.literal("universidades"),
      v.literal("materias"),
      v.literal("recursos"),
      v.literal("usuarios"),
    ),
  },
  handler: async (ctx, a) => {
    const user = await admin(ctx, a.token, a.table === "usuarios");
    check(a.table !== "usuarios" || user.id !== a.id);
    await sql(deletes[a.table], [a.id]);
  },
});
