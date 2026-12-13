import {
  internalMutation,
  internalQuery,
  mutation,
  query,
  type QueryCtx,
} from "./_generated/server";
import { v, ConvexError } from "convex/values";
import { account } from "./schema";

async function digest(token: string) {
  const bytes = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(token),
  );
  return Array.from(new Uint8Array(bytes), (x) =>
    x.toString(16).padStart(2, "0"),
  ).join("");
}
export async function admin(ctx: QueryCtx, token: string, superOnly = false) {
  const key = await digest(token);
  const session = await ctx.db
    .query("sesiones")
    .withIndex("by_digest", (q) => q.eq("digest", key))
    .unique();
  const user =
    session &&
    session.vence > Date.now() &&
    (await ctx.db.get(session.usuario));
  if (!user) throw new ConvexError("SESION_INVALIDA");
  if (superOnly && user.rol !== "SUPER_ADMIN")
    throw new ConvexError("Sin permiso");
  return { user, session };
}
export const current = query({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    const { user } = await admin(ctx, token);
    return { rol: user.rol, nombre: user.nombre };
  },
});
export const logout = mutation({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    const { session } = await admin(ctx, token);
    await ctx.db.delete(session._id);
  },
});
export const attempt = internalMutation({
  args: { correo: v.string() },
  handler: async (ctx, { correo }) => {
    const now = Date.now();
    for (const row of await ctx.db
      .query("intentos")
      .withIndex("by_hasta", (q) => q.lte("hasta", now))
      .take(20))
      await ctx.db.delete(row._id);
    const prior = await ctx.db
      .query("intentos")
      .withIndex("by_correo", (q) => q.eq("correo", correo))
      .unique();
    if (prior && prior.hasta > now && prior.count >= 6)
      throw new ConvexError("Demasiados intentos. Espera 15 minutos.");
    const fields = {
      correo,
      count: prior && prior.hasta > now ? prior.count + 1 : 1,
      hasta: prior && prior.hasta > now ? prior.hasta : now + 900000,
    };
    if (prior) await ctx.db.replace(prior._id, fields);
    else await ctx.db.insert("intentos", fields);
    return await ctx.db
      .query("usuarios")
      .withIndex("by_correo", (q) => q.eq("correo", correo))
      .unique();
  },
});
export const issue = internalMutation({
  args: { usuario: v.id("usuarios"), token: v.string() },
  handler: async (ctx, { usuario, token }) => {
    const user = await ctx.db.get(usuario);
    if (!user) throw new ConvexError("SESION_INVALIDA");
    const prior = await ctx.db
      .query("intentos")
      .withIndex("by_correo", (q) => q.eq("correo", user.correo))
      .unique();
    if (prior) await ctx.db.delete(prior._id);
    for (const row of await ctx.db
      .query("sesiones")
      .withIndex("by_vence", (q) => q.lte("vence", Date.now()))
      .take(30))
      await ctx.db.delete(row._id);
    await ctx.db.insert("sesiones", {
      usuario,
      digest: await digest(token),
      vence: Date.now() + 8 * 3600000,
    });
    return { nombre: user.nombre, rol: user.rol, token };
  },
});
export const list = query({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    await admin(ctx, token, true);
    return (await ctx.db.query("usuarios").collect()).map(
      ({ id, correo, nombre, rol }) => ({ id, correo, nombre, rol }),
    );
  },
});
export const add = internalMutation({
  args: { token: v.string(), ...account },
  handler: async (ctx, { token, ...data }) => {
    await admin(ctx, token, true);
    if (
      await ctx.db
        .query("usuarios")
        .withIndex("by_correo", (q) => q.eq("correo", data.correo))
        .first()
    )
      throw new ConvexError("Correo ya registrado");
    await ctx.db.insert("usuarios", data);
  },
});
export const remove = mutation({
  args: { token: v.string(), id: v.string() },
  handler: async (ctx, { token, id }) => {
    const { user } = await admin(ctx, token, true);
    const target = await ctx.db
      .query("usuarios")
      .withIndex("by_external_id", (q) => q.eq("id", id))
      .unique();
    if (
      await ctx.db
        .query("planeaciones")
        .withIndex("by_usuario", (q) => q.eq("idUsuario", id))
        .first()
    )
      throw new ConvexError("Hay planeaciones asociadas");
    if (!target || target.id === user.id)
      throw new ConvexError("No se puede eliminar esta cuenta");
    for (const row of await ctx.db
      .query("sesiones")
      .withIndex("by_usuario", (q) => q.eq("usuario", target._id))
      .collect())
      await ctx.db.delete(row._id);
    await ctx.db.delete(target._id);
  },
});
export const neonIssue = internalMutation({
  args: { usuario: v.string(), correo: v.string(), token: v.string() },
  handler: async (ctx, { usuario, correo, token }) => {
    const now = Date.now();
    const prior = await ctx.db
      .query("intentos")
      .withIndex("by_correo", (q) => q.eq("correo", correo))
      .unique();
    if (prior) await ctx.db.delete(prior._id);
    for (const row of await ctx.db
      .query("neonSessions")
      .withIndex("by_vence", (q) => q.lte("vence", now))
      .take(30))
      await ctx.db.delete(row._id);
    await ctx.db.insert("neonSessions", {
      usuario,
      digest: await digest(token),
      vence: now + 28800000,
    });
  },
});
export const neonUser = internalQuery({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    const key = await digest(token);
    const session = await ctx.db
      .query("neonSessions")
      .withIndex("by_digest", (q) => q.eq("digest", key))
      .unique();
    if (!session || session.vence <= Date.now())
      throw new ConvexError("SESION_INVALIDA");
    return session.usuario;
  },
});
export const neonLogout = mutation({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    const key = await digest(token);
    const row = await ctx.db
      .query("neonSessions")
      .withIndex("by_digest", (q) => q.eq("digest", key))
      .unique();
    if (row) await ctx.db.delete(row._id);
  },
});
