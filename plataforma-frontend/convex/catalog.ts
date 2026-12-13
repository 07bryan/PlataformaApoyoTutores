import { query, mutation, type QueryCtx } from "./_generated/server";
import { ConvexError, v } from "convex/values";
import { admin } from "./sessions";
import { subject } from "./schema";

const token = v.string(),
  id = v.string(),
  nombre = v.string();
function check(ok: unknown, message = "Datos inválidos"): asserts ok {
  if (!ok) throw new ConvexError(message);
}
function name(value: string, max = 150) {
  const result = value.trim();
  check(result && result.length <= max, "Nombre inválido");
  return result;
}
async function universities(ctx: QueryCtx) {
  return (await ctx.db.query("universidades").collect()).map(
    ({ id, nombre }) => ({ id, nombre }),
  );
}
async function subjects(ctx: QueryCtx) {
  const map = new Map((await universities(ctx)).map((u) => [u.id, u]));
  return (await ctx.db.query("materias").collect()).map(
    ({ id, nombre, creditos, semestre, idUniversidad }) => ({
      id,
      nombre,
      creditos,
      semestre,
      universidad: map.get(idUniversidad) ?? null,
    }),
  );
}
export const universidades = query({ args: {}, handler: universities });
export const materias = query({ args: {}, handler: subjects });
export const recursos = query({
  args: {},
  handler: async (ctx) => {
    const map = new Map((await subjects(ctx)).map((m) => [m.id, m]));
    return (await ctx.db.query("recursos").collect())
      .map(({ _id, _creationTime, idMateria, ...data }) => ({
        ...data,
        materia: idMateria ? (map.get(idMateria) ?? null) : null,
      }))
      .sort((a, b) =>
        (a.materia?.nombre ?? "").localeCompare(b.materia?.nombre ?? ""),
      );
  },
});
export const university = mutation({
  args: { token, id: v.optional(id), nombre },
  handler: async (ctx, args) => {
    await admin(ctx, args.token);
    const nombre = name(args.nombre);
    const duplicate = await ctx.db
      .query("universidades")
      .withIndex("by_nombre", (q) => q.eq("nombre", nombre))
      .first();
    check(!duplicate || duplicate.id === args.id, "Esta universidad ya existe");
    if (args.id !== undefined) {
      const old = await ctx.db
        .query("universidades")
        .withIndex("by_external_id", (q) => q.eq("id", args.id!))
        .unique();
      check(old);
      await ctx.db.patch(old._id, { nombre });
    } else
      await ctx.db.insert("universidades", {
        id: "UNI-" + crypto.randomUUID(),
        nombre,
      });
  },
});
export const materia = mutation({
  args: { ...subject, token, id: v.optional(id) },
  handler: async (ctx, { token, id, ...data }) => {
    await admin(ctx, token);
    data.nombre = name(data.nombre);
    check(
      Number.isInteger(data.creditos) &&
        Number.isInteger(data.semestre) &&
        data.creditos >= 0 &&
        data.semestre > 0 &&
        data.creditos <= 2147483647 &&
        data.semestre <= 2147483647,
    );
    check(
      await ctx.db
        .query("universidades")
        .withIndex("by_external_id", (q) => q.eq("id", data.idUniversidad))
        .unique(),
      "Universidad inexistente",
    );
    if (id !== undefined) {
      const old = await ctx.db
        .query("materias")
        .withIndex("by_external_id", (q) => q.eq("id", id))
        .unique();
      check(old);
      await ctx.db.patch(old._id, data);
    } else
      await ctx.db.insert("materias", {
        ...data,
        id: "MAT-" + crypto.randomUUID(),
      });
  },
});
export const upload = mutation({
  args: {
    token,
    nombre,
    idMateria: v.union(id, v.null()),
    categoria: v.string(),
    tipoRecurso: v.string(),
    urlArchivoPdf: v.string(),
  },
  handler: async (
    ctx,
    { token, nombre, idMateria, categoria, tipoRecurso, urlArchivoPdf },
  ) => {
    await admin(ctx, token);
    const cloud = process.env.CLOUDINARY_CLOUD_NAME;
    check(
      cloud &&
        urlArchivoPdf.startsWith("https://res.cloudinary.com/" + cloud + "/") &&
        urlArchivoPdf.length <= 500 &&
        tipoRecurso.length <= 50,
    );
    if (categoria === "MATERIAL_PARA_TUTORIAS") {
      check(
        idMateria &&
          (await ctx.db
            .query("materias")
            .withIndex("by_external_id", (q) => q.eq("id", idMateria!))
            .unique()),
        "Selecciona una materia",
      );
    } else {
      check(["AUTOCUIDADO", "HERRAMIENTAS_PEDAGOGICAS"].includes(categoria));
      idMateria = null;
    }
    const now = new Date();
    await ctx.db.insert("recursos", {
      id: "REC-" + crypto.randomUUID(),
      nombreRecurso: name(nombre, 200),
      idMateria,
      categoria,
      tipoRecurso,
      urlArchivoPdf,
      urlSolucionario: null,
      tematicas: "General",
      periodo: now.getUTCFullYear() + "-" + (now.getUTCMonth() < 6 ? 1 : 2),
    });
  },
});
export const rename = mutation({
  args: { token, id, nombre },
  handler: async (ctx, { token, id, nombre }) => {
    await admin(ctx, token);
    const item = await ctx.db
      .query("recursos")
      .withIndex("by_external_id", (q) => q.eq("id", id))
      .unique();
    check(item);
    await ctx.db.patch(item._id, { nombreRecurso: name(nombre, 200) });
  },
});
export const remove = mutation({
  args: {
    token,
    id,
    table: v.union(
      v.literal("universidades"),
      v.literal("materias"),
      v.literal("recursos"),
    ),
  },
  handler: async (ctx, { token, id, table }) => {
    await admin(ctx, token);
    if (table === "universidades")
      check(
        !(await ctx.db
          .query("materias")
          .withIndex("by_universidad", (q) => q.eq("idUniversidad", id))
          .first()),
        "Hay materias asociadas",
      );
    if (table === "materias")
      check(
        !(await ctx.db
          .query("planeaciones")
          .withIndex("by_materia", (q) => q.eq("idMateria", id))
          .first()),
        "Hay planeaciones asociadas",
      );
    if (table === "materias")
      check(
        !(await ctx.db
          .query("recursos")
          .withIndex("by_materia", (q) => q.eq("idMateria", id))
          .first()),
        "Hay recursos asociados",
      );
    const item = await ctx.db
      .query(table)
      .withIndex("by_external_id", (q) => q.eq("id", id))
      .unique();
    check(item);
    await ctx.db.delete(item._id);
  },
});
