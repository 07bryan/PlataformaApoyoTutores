import { internalMutation, internalQuery } from "./_generated/server";
import { v } from "convex/values";
import { university, subject, resource, account, tutor, plan } from "./schema";

function clean<T extends { _id: string; _creationTime: number }>({
  _id,
  _creationTime,
  ...row
}: T) {
  return row;
}
export const snapshot = internalQuery({
  args: {},
  handler: async (ctx) => ({
    universidades: (await ctx.db.query("universidades").collect()).map(clean),
    materias: (await ctx.db.query("materias").collect()).map(clean),
    recursos: (await ctx.db.query("recursos").collect()).map(clean),
    tutores: (await ctx.db.query("tutores").collect()).map(clean),
    planeaciones: (await ctx.db.query("planeaciones").collect()).map(clean),
    usuarios: (await ctx.db.query("usuarios").collect()).map(clean),
  }),
});
export const seed = internalMutation({
  args: {
    universidades: v.array(v.object(university)),
    materias: v.array(v.object(subject)),
    recursos: v.array(v.object(resource)),
    tutores: v.optional(v.array(v.object(tutor))),
    planeaciones: v.optional(v.array(v.object(plan))),
    usuarios: v.array(v.object(account)),
  },
  handler: async (ctx, data) => {
    for (const table of ["usuarios", "tutores", "planeaciones"] as const) {
      if (await ctx.db.query(table).first())
        throw new Error("Ya existen datos privados en Convex");
    }
    for (const table of ["universidades", "materias", "recursos"] as const) {
      const rows = await ctx.db.query(table).collect();
      const source = new Map<string, Record<string, unknown>>(
        data[table].map((row) => [row.id, row]),
      );
      if (source.size !== data[table].length) throw new Error("ID duplicado");
      for (const row of rows) {
        const incoming = source.get(row.id);
        if (
          !incoming ||
          Object.entries(clean(row)).some(([key, val]) => incoming[key] !== val)
        )
          throw new Error("El catálogo ha cambiado. Revisa " + table);
        source.delete(row.id);
      }
      for (const row of data[table])
        if (source.has(row.id)) await ctx.db.insert(table, row);
    }
    for (const row of data.tutores ?? []) await ctx.db.insert("tutores", row);
    for (const row of data.planeaciones ?? [])
      await ctx.db.insert("planeaciones", row);
    for (const row of data.usuarios) await ctx.db.insert("usuarios", row);
  },
});
