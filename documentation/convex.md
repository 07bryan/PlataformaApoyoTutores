# Convex con PostgreSQL en Neon

El frontend de React usa el proveedor seleccionado al compilar. El proveedor Convex ejecuta las acciones de convex/neon.ts y consulta directamente las tablas de Neon. La autenticación administrativa usa las cuentas existentes de PostgreSQL. Convex guarda sesiones temporales e intentos de acceso. Los tutores acceden al contenido sin cuenta. Cloudinary conserva los documentos.

## Producción

- En Convex configura NEON_DATABASE_URL como secreto del servidor con la conexión agrupada de Neon y TLS. Utiliza preferentemente un rol de aplicación con permisos limitados. Nunca antepongas VITE_ a este secreto.
- Para nuevas subidas configura CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY y CLOUDINARY_API_SECRET en el servidor Convex. Rota las credenciales antiguas antes de usarlas. Los enlaces existentes se abren directamente desde Cloudinary.
- En Vercel usa la carpeta plataforma-frontend, VITE_BACKEND_PROVIDER=convex y VITE_CONVEX_URL=https://decisive-otter-440.convex.cloud. Compila con npm run build y publica dist. Verifica el catálogo, el inicio de sesión y las subidas antes de retirar Render.
- No ejecutes los scripts de migration ni el comando demo para activar Neon. El catálogo histórico de Convex queda separado y no se sincroniza. No lo restaures sobre PostgreSQL.

## Desarrollo y pruebas

Ejecuta npm ci y npx convex dev desde plataforma-frontend. Configura NEON_DATABASE_URL en el entorno de desarrollo con una rama de pruebas de Neon. El entorno de desarrollo no hereda los secretos de producción. Ejecuta npm run dev en otra terminal. Para las pruebas sin conexión usa npm test, npm run typecheck y npm run lint.

## Volver a Spring Boot

Usa la misma base de Neon con las variables SPRING_DATASOURCE_URL en formato JDBC, SPRING_DATASOURCE_USERNAME y SPRING_DATASOURCE_PASSWORD. Despliega la versión de Java compatible con PBKDF2. Cambia VITE_BACKEND_PROVIDER a spring y VITE_APP_API_URL a la URL del servidor sin /api y recompila. Los administradores tendrán que iniciar sesión de nuevo. No es necesario importar datos.
