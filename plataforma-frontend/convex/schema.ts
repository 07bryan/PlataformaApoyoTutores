import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

const text = v.string();
const nullable = v.union(text, v.null());
export const role = v.union(v.literal("ADMIN"), v.literal("SUPER_ADMIN"));
export const university = { id: text, nombre: text };
export const subject = {
  ...university,
  creditos: v.number(),
  semestre: v.number(),
  idUniversidad: text,
};
export const resource = {
  id: text,
  idMateria: nullable,
  nombreRecurso: text,
  tipoRecurso: text,
  tematicas: nullable,
  periodo: nullable,
  urlArchivoPdf: text,
  urlSolucionario: nullable,
  categoria: nullable,
};
export const account = { ...university, correo: text, rol: role, hash: text };
export const tutor = { ...account, rol: v.string() };
export const plan = {
  id: text,
  idUsuario: text,
  idMateria: text,
  fechaTutoria: text,
  nombreEstudiante: text,
  objetivoAprendizaje: text,
  actividadesPlanificadas: text,
  recursosUtilizados: nullable,
  observacionesAcuerdos: nullable,
};
export default defineSchema({
  neonSessions: defineTable({ digest: text, usuario: text, vence: v.number() })
    .index("by_digest", ["digest"])
    .index("by_vence", ["vence"]),
  tutores: defineTable(tutor).index("by_external_id", ["id"]),
  planeaciones: defineTable(plan)
    .index("by_materia", ["idMateria"])
    .index("by_usuario", ["idUsuario"]),
  universidades: defineTable(university)
    .index("by_external_id", ["id"])
    .index("by_nombre", ["nombre"]),
  materias: defineTable(subject)
    .index("by_external_id", ["id"])
    .index("by_universidad", ["idUniversidad"]),
  recursos: defineTable(resource)
    .index("by_external_id", ["id"])
    .index("by_materia", ["idMateria"]),
  usuarios: defineTable(account)
    .index("by_external_id", ["id"])
    .index("by_correo", ["correo"]),
  sesiones: defineTable({
    digest: text,
    usuario: v.id("usuarios"),
    vence: v.number(),
  })
    .index("by_digest", ["digest"])
    .index("by_usuario", ["usuario"])
    .index("by_vence", ["vence"]),
  intentos: defineTable({ correo: text, count: v.number(), hasta: v.number() })
    .index("by_correo", ["correo"])
    .index("by_hasta", ["hasta"]),
});
