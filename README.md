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

- `DATABASE_URL`: conexión con pooling de Neon (el host tiene `-pooler`). La usa la API.
- `DIRECT_URL`: conexión directa, sin pooling. La usa Prisma Migrate.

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

## Scripts

```bash
npm run start:dev   # desarrollo con recarga
npm run build       # prisma generate + nest build
npm run test        # pruebas unitarias (Jest)
npm run test:e2e    # pruebas e2e
npm run lint
```
