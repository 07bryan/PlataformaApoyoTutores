import pg from "pg";
import { expect, test, vi } from "vitest";
import { convexTest } from "convex-test";
import { PGlite } from "@electric-sql/pglite";
import schema from "../convex/schema";
import { api, internal } from "../convex/_generated/api";
import {
  readPg,
  restorePg,
  verify,
  validate,
  hashPassword,
} from "../migration/catalog.mjs";
const modules = import.meta.glob("../convex/**/*.ts");
const credentials = {
  correo: "admin@example.test",
  password: "Suficiente-123",
};
const user = {
  id: "A",
  nombre: "Admin",
  rol: "SUPER_ADMIN" as const,
  correo: credentials.correo,
  hash: hashPassword(credentials.password),
};
const seed = {
  universidades: [],
  materias: [],
  usuarios: [user],
  recursos: [],
};
test("sesión, permisos y catálogo", async () => {
  const t = convexTest(schema, modules);
  await t.mutation(internal.migration.seed, seed);
  await expect(t.mutation(internal.migration.seed, seed)).rejects.toThrow();
  await expect(
    t.mutation(api.catalog.university, { token: "fake", nombre: "U" }),
  ).rejects.toThrow();
  await expect(
    t.action(api.auth.login, { ...credentials, password: "no" }),
  ).rejects.toThrow();
  const { token } = await t.action(api.auth.login, credentials);
  expect((await t.query(api.sessions.current, { token })).rol).toBe(
    "SUPER_ADMIN",
  );
  await t.action(api.auth.create, {
    token,
    rol: "ADMIN",
    nombre: "Otro",
    ...credentials,
    correo: "otro@example.test",
  });
  const other = await t.action(api.auth.login, {
    ...credentials,
    correo: "otro@example.test",
  });
  await expect(
    t.query(api.sessions.list, { token: other.token }),
  ).rejects.toThrow();
  const users = await t.query(api.sessions.list, { token });
  expect(users[0]).not.toHaveProperty("hash");
  await t.mutation(api.sessions.remove, {
    token,
    id: users.find((u) => u.rol === "ADMIN")!.id,
  });
  await expect(
    t.query(api.sessions.current, { token: other.token }),
  ).rejects.toThrow();
  await t.mutation(api.catalog.university, { token, nombre: "U" });
  const idUniversidad = (await t.query(api.catalog.universidades, {}))[0].id;
  await t.mutation(api.catalog.materia, {
    token,
    idUniversidad,
    nombre: "M",
    creditos: 3,
    semestre: 1,
  });
  const idMateria = (await t.query(api.catalog.materias, {}))[0].id;
  vi.stubEnv("CLOUDINARY_CLOUD_NAME", "test");
  vi.stubEnv("CLOUDINARY_API_KEY", "key");
  vi.stubEnv("CLOUDINARY_API_SECRET", "private-test-value");
  await expect(
    t.action(api.auth.signUpload, { token: "invalid" }),
  ).rejects.toThrow();
  const signed = await t.action(api.auth.signUpload, { token });
  expect(signed.cloud).toBe("test");
  expect(signed.asset_folder).toBe("tutores");
  expect(signed.public_id).toMatch(/^tutores\//);
  expect(signed.signature).toMatch(/^[a-f0-9]{64}$/);
  expect(JSON.stringify(signed)).not.toContain("private-test-value");
  await t.mutation(api.catalog.upload, {
    token,
    idMateria,
    nombre: "R",
    categoria: "MATERIAL_PARA_TUTORIAS",
    urlArchivoPdf: "https://res.cloudinary.com/test/a.pdf",
    tipoRecurso: "PDF",
  });
  const [r] = await t.query(api.catalog.recursos, {});
  expect(r.materia?.universidad?.nombre).toBe("U");
  await t.mutation(api.catalog.rename, {
    token,
    id: r.id,
    nombre: "Actualizado",
  });
  await expect(
    t.mutation(api.catalog.remove, { table: "materias", id: idMateria, token }),
  ).rejects.toThrow();
  await t.mutation(api.catalog.remove, { table: "recursos", id: r.id, token });
  await t.mutation(api.catalog.remove, {
    table: "materias",
    id: idMateria,
    token,
  });
  await t.mutation(api.catalog.remove, {
    table: "universidades",
    id: idUniversidad,
    token,
  });
  await t.mutation(api.sessions.logout, { token });
  await expect(t.query(api.sessions.current, { token })).rejects.toThrow();
  vi.unstubAllEnvs();
}, 20000);
test("PostgreSQL → Convex → PostgreSQL y rollback", async () => {
  const db = new PGlite();
  try {
    await setup(db);
    const initial = await readPg(db);
    expect(initial.usuarios).toHaveLength(1);
    expect(initial.tutores[0].hash).toMatch(/^pbkdf2/);
    expect(initial.planeaciones[0].fechaTutoria).toBe("2026-02-01");
    expect(initial.usuarios[0].hash).toMatch(/^pbkdf2/);
    expect(() => validate({ ...initial, materias: [] })).toThrow();
    const t = convexTest(schema, modules);
    await t.mutation(internal.migration.seed, {
      ...initial,
      usuarios: [],
      tutores: [],
      planeaciones: [],
    });
    await t.mutation(internal.migration.seed, initial);
    verify(initial, await t.query(internal.migration.snapshot, {}));
    const { token } = await t.action(api.auth.login, credentials);
    await t.mutation(api.catalog.rename, {
      id: "R",
      nombre: "Taller II",
      token,
    });
    const result = await t.query(internal.migration.snapshot, {});
    await restorePg(db, result);
    expect((await readPg(db)).recursos[0].nombreRecurso).toBe("Taller");
    await restorePg(db, result, { apply: true });
    verify(result, await readPg(db));
    expect(
      (await db.query("SELECT * FROM usuarios WHERE rol='TUTOR'")).rows,
    ).toHaveLength(1);
    await expect(
      restorePg(db, { ...result, recursos: [] }, { apply: true }),
    ).rejects.toThrow();
  } finally {
    await db.close();
  }
}, 30000);

async function setup(db: PGlite) {
  await db.exec(`
 CREATE TABLE universidades(id_universidad text primary key,nombre text unique);
 CREATE TABLE materias(id_materia text primary key,nombre text,creditos int,semestre int,id_universidad text references universidades);
 CREATE TABLE recursos_pedagogicos(id_recurso text primary key,id_materia text references materias,nombre_recurso text,tipo_recurso text,tematicas text,periodo text,categoria text,url_archivo_pdf text,url_solucionario text);
 CREATE TABLE usuarios(id_usuario text primary key,nombre text,correo text unique,rol text,contrasena text);
 CREATE TABLE planeacion_tutorias(id_planeacion text primary key,id_usuario text references usuarios,id_materia text references materias,fecha_tutoria date,nombre_estudiante text,objetivo_aprendizaje text,actividades_planificadas text,recursos_utilizados text,observaciones_acuerdos text);
 INSERT INTO universidades VALUES ('U','Facultad');
 INSERT INTO materias VALUES ('M','Álgebra',3,1,'U');
 INSERT INTO recursos_pedagogicos VALUES ('R','M','Taller','PDF',null,null,'MATERIAL_PARA_TUTORIAS','https://res.cloudinary.com/test/a.pdf',null);
 INSERT INTO usuarios VALUES ('A','Admin','admin@example.test','SUPER_ADMIN','Suficiente-123'),('T','Tutor','tutor@example.test','TUTOR','sin-migrar');
 INSERT INTO planeacion_tutorias VALUES ('P','T','M','2026-02-01','Ejemplo','Objetivo','Actividad',null,null);
 `);
}
test("Neon usa los registros originales y respeta los roles", async () => {
  const db = new PGlite();
  const spy = vi
    .spyOn(pg.Pool.prototype, "query")
    .mockImplementation(((sql: string, args: unknown[]) =>
      db.query(sql, args)) as never);
  vi.stubEnv("NEON_DATABASE_URL", "postgresql://localhost/test");
  try {
    await setup(db);
    const t = convexTest(schema, modules);
    const n = api.neon;
    expect((await t.action(n.recursos, {}))[0].materia.universidad.nombre).toBe(
      "Facultad",
    );
    await expect(
      t.action(n.login, {
        correo: "tutor@example.test",
        password: "sin-migrar",
      }),
    ).rejects.toThrow();
    const { token } = await t.action(n.login, credentials);
    await t.action(n.university, { token, nombre: "Otra" });
    expect(await t.action(n.universidades, {})).toHaveLength(2);
    await t.action(n.rename, { token, id: "R", nombre: "Nuevo" });
    expect((await t.action(n.recursos, {}))[0].nombreRecurso).toBe("Nuevo");
    await t.action(n.create, {
      token,
      nombre: "Otra",
      correo: "otra@example.test",
      password: credentials.password,
      rol: "ADMIN",
    });
    const other = await t.action(n.login, {
      ...credentials,
      correo: "otra@example.test",
    });
    await expect(t.action(n.list, { token: other.token })).rejects.toThrow();
    await t.mutation(api.sessions.neonLogout, { token });
    await expect(t.action(n.current, { token })).rejects.toThrow();
  } finally {
    spy.mockRestore();
    vi.unstubAllEnvs();
    await db.close();
  }
}, 30000);
