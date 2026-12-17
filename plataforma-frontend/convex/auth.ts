"use node";
import { action } from "./_generated/server";
import { internal, api } from "./_generated/api";
import { ConvexError, v } from "convex/values";
import {
  pbkdf2Sync,
  randomBytes,
  randomUUID,
  timingSafeEqual,
  createHash,
} from "node:crypto";
import { role } from "./schema";

const credentials = { correo: v.string(), password: v.string() };
export const login = action({
  args: credentials,
  handler: async (
    ctx,
    { correo, password },
  ): Promise<{ rol: string; nombre: string; token: string }> => {
    correo = correo.trim().toLowerCase();
    if (!correo || correo.length > 150 || !password || password.length > 1024)
      throw new ConvexError("Credenciales incorrectas");
    const user = await ctx.runMutation(internal.sessions.attempt, { correo });
    const [, salt, expected] = (user?.hash ?? "").split("$");
    const key = pbkdf2Sync(password, salt || "invalid", 600000, 32, "sha256");
    if (
      !user ||
      !expected ||
      !timingSafeEqual(key, Buffer.from(expected, "hex"))
    )
      throw new ConvexError("Credenciales incorrectas");
    return await ctx.runMutation(internal.sessions.issue, {
      usuario: user._id,
      token: randomBytes(32).toString("hex"),
    });
  },
});
export const create = action({
  args: { token: v.string(), nombre: v.string(), rol: role, ...credentials },
  handler: async (
    ctx,
    { token, nombre, rol, correo, password },
  ): Promise<void> => {
    const actor = await ctx.runQuery(api.sessions.current, { token });
    if (actor.rol !== "SUPER_ADMIN") throw new ConvexError("Sin permiso");
    correo = correo.trim().toLowerCase();
    if (
      !nombre.trim() ||
      nombre.length > 100 ||
      !correo.includes("@") ||
      correo.length > 150 ||
      password.length < 12 ||
      password.length > 1024
    )
      throw new ConvexError(
        "Revisa nombre, correo y contraseña (mínimo 12 caracteres)",
      );
    const salt = randomBytes(16).toString("hex");
    const hash = [
      "pbkdf2",
      salt,
      pbkdf2Sync(password, salt, 600000, 32, "sha256").toString("hex"),
    ].join("$");
    await ctx.runMutation(internal.sessions.add, {
      token,
      nombre,
      rol,
      correo,
      hash,
      id: "USR-" + randomUUID(),
    });
  },
});
export const signUpload = action({
  args: { token: v.string() },
  handler: async (ctx, { token }): Promise<Record<string, string>> => {
    await ctx.runQuery(api.sessions.current, { token });
    return signCloudinary();
  },
});
export function signCloudinary() {
  const {
    CLOUDINARY_CLOUD_NAME: cloud,
    CLOUDINARY_API_KEY: api_key,
    CLOUDINARY_API_SECRET: secret,
  } = process.env;
  if (!cloud || !api_key || !secret)
    throw new ConvexError("Cloudinary no configurado");
  const timestamp = String(Math.floor(Date.now() / 1000));
  const asset_folder = "tutores";
  const public_id = asset_folder + "/" + randomUUID();
  const signature = createHash("sha256")
    .update(
      "asset_folder=" +
        asset_folder +
        "&overwrite=false&public_id=" +
        public_id +
        "&timestamp=" +
        timestamp +
        secret,
    )
    .digest("hex");
  return {
    cloud,
    api_key,
    asset_folder,
    public_id,
    timestamp,
    overwrite: "false",
    signature,
  };
}
