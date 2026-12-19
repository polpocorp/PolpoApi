# PolpoApi

API de Polpo (ERP SaaS para PyMEs de LatAm). NestJS 11 + Prisma 6 + PostgreSQL en [Neon](https://neon.tech).

Cada usuario pertenece a una sola empresa (`Company`). El registro crea la empresa y el usuario juntos, y el JWT lleva el `companyId`.

## Puesta en marcha

```bash
npm install
cp .env.example .env   # completá los valores (ver comentarios del archivo)
npx prisma migrate deploy
npm run start:dev
```

Variables de base de datos (en `.env`, nunca en el código):

- `DATABASE_URL`: conexión con pooling de Neon (el host tiene `-pooler`). La usa la API, con el rol `polpo_app`.
- `DIRECT_URL`: conexión directa, sin pooling. La usa Prisma Migrate, con el rol dueño de las tablas.

Localmente usá siempre la rama **dev** de Neon, nunca `production`.

## Migraciones

Las migraciones viven en `prisma/migrations/` y se corren **a mano**: `vercel-build` no las aplica.

```bash
# Crear una migración nueva y aplicarla (solo contra la rama dev)
npx prisma migrate dev --name <nombre>

# Aplicar las migraciones pendientes a una base (dev o, con cuidado, production)
npx prisma migrate deploy

# Ver qué migraciones están aplicadas
npx prisma migrate status
```

Prisma toma `DIRECT_URL` del `.env` para migrar. Para apuntar a otra rama sin tocar el `.env`, pasá las dos variables en la línea de comandos:

```bash
DATABASE_URL="<pooled>" DIRECT_URL="<direct>" npx prisma migrate deploy
```

Prisma no genera migraciones de reversión. Cuando una migración tiene `down.sql` en su carpeta, se corre a mano contra `DIRECT_URL` (ver las instrucciones dentro del archivo).

## Rol de la API y separación entre empresas

La API se conecta con `polpo_app`, un rol que no es dueño de las tablas ni puede saltearse Row Level Security (RLS). El dueño sí se la saltea: si `DATABASE_URL` usa al dueño, la RLS no protege nada.

Las tablas con datos de una empresa se leen y escriben solo con `companyDb.run(companyId, (tx) => ...)` (`src/prisma/company-db.service.ts`).

La migración `app_role` crea el rol sin `LOGIN` ni contraseña. En cada rama de Neon, **una persona** completa estos pasos a mano:

Probá estos pasos primero en la rama **dev** de Neon, nunca directo en `production`.

1. Aplicar las migraciones con `npx prisma migrate deploy`. No crees el rol desde la consola de Neon: le da privilegios de más.
2. Con `psql`, como dueño y por la conexión directa, poner una contraseña descartable (Neon rechaza las débiles). No uses `\password`, que Neon no acepta, ni el SQL Editor, que guarda la consulta:
   ```sql
   ALTER ROLE polpo_app WITH PASSWORD '<descartable>';
   ```
3. En la consola de Neon, en la rama correcta: Roles → `polpo_app` → Reset password. Esa es la contraseña real y nunca pasa por SQL ([guía de Neon](https://neon.com/docs/manage/roles#set-a-first-password-on-a-role-created-with-sql)).
4. Habilitar el acceso con `ALTER ROLE polpo_app LOGIN;`.
5. Cambiar usuario y contraseña en `DATABASE_URL` (mismo host, con `-pooler`): en el `.env` para dev y en Vercel para production. Después, volver a desplegar. `DIRECT_URL` sigue con el dueño.
6. Verificar con la nueva `DATABASE_URL` que el rol sea `polpo_app` y las otras dos columnas den `f`:
   ```sql
   SELECT rolname, rolsuper, rolbypassrls FROM pg_roles WHERE rolname = current_user;
   ```

Para volver atrás, restaurá la `DATABASE_URL` anterior.

## Scripts

```bash
npm run start:dev   # desarrollo con recarga
npm run build       # prisma generate + nest build
npm run test        # pruebas unitarias (Jest)
npm run test:e2e    # pruebas e2e
npm run test:db     # pruebas con un PostgreSQL local temporal (RLS); no usa Neon
npm run lint
```
