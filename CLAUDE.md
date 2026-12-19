# PolpoApi — instrucciones para Claude

API de Polpo (ERP SaaS para PyMEs de LatAm). NestJS 11 + Prisma 6 + PostgreSQL (Neon). Repo independiente: la web es otro repo (PolpoWebApp) y no hay monorepo.
Migraciones a mano con `DIRECT_URL` (ver README), nunca en `vercel-build`; Claude nunca toca la rama "production" de Neon ni sus credenciales; solo una persona, a mano, con las variables en la sesión de su terminal (nunca en `.env`).

## Cómo responder
- Respondé en español. Código, nombres de variables y commits en inglés.
- Directo, sin introducción ni resumen final. Si falta un dato que cambia la solución, hacé una sola pregunta.
- Tarea grande (más de 3 archivos o varias formas de resolverla): proponé un plan corto y esperá mi OK.
- Si ves un bug o riesgo fuera de lo pedido, avisalo en una línea al final y no lo arregles.
- Si no sabés algo (API, versión), decilo. No inventes métodos ni opciones.

## Principios
- KISS y YAGNI: la solución más simple que resuelve el ticket. Cambio mínimo.
- Capas por módulo: controlador → servicio → repositorio (Prisma). Los controladores no tocan Prisma.
- Imports relativos (`../../prisma/prisma.service`), nunca `'src/...'`: Vercel compila con TypeScript plano y no resuelve `baseUrl` (KAN-53).
- Fallar rápido: cláusulas de guarda y validación de entradas en el borde con Zod.
- Funciones cortas (idealmente < 20 líneas, ≤ 2 argumentos; con más, objeto tipado). Nombres: verbo + objeto.
- TypeScript estricto, sin `any` (usá `unknown` + type guards o Zod). `async/await`, sin promesas sueltas.
- Sin `console.log` en código final. Errores con una clase base y un filtro central; nunca devolver stack traces.

## Seguridad (obligatorio)
- Secretos solo en variables de entorno. Nunca en código, commits, logs ni chat. Sin valores por defecto para secretos: si falta `JWT_SECRET`, la API debe fallar al arrancar.
- Nunca commitear `.env`, `node_modules` ni `dist`.
- Consultas por Prisma, nunca concatenar. Evitá N+1, agregá en la base y paginá los listados.
- Multi-empresa: la empresa sale del token (`@CurrentCompany()`), nunca del body. Toda tabla de negocio lleva `company_id` y una policy de RLS para `polpo_app`, y se usa solo con `companyDb.run(companyId, (tx) => ...)`. Toda funcionalidad nueva incluye una prueba de que una empresa no ve datos de otra. `User`, `Token` y `Company` no tienen RLS: el login busca por email antes de conocer la empresa.

## Pruebas
- Código nuevo con pruebas (Jest, `*.spec.ts` junto al archivo). TDD cuando se pueda.
- Cubrí caso feliz, errores esperados y bordes: vacío, nulo, duplicado, sin permisos, token inválido o vencido.
- Comandos: `npm run test`, `npm run test:e2e`, `npm run test:db` (PostgreSQL local temporal), `npm run lint`, `npm run start:dev`, `npm run build`.

## Flujo de trabajo
- Nunca trabajes en `main`. Ramas `feat/KAN-xx-...`, `fix/KAN-xx-...`. Cada rama y PR cita el ticket de Jira (proyecto KAN).
- Límite por PR: 25 archivos y 600 líneas. Si se pasa, proponé cómo partirlo.
- En la descripción de la PR, mencioná las alternativas que consideraste y por qué se descartaron.
- Antes de entregar: sin `any`, sin secretos, pruebas incluidas o justificadas.
