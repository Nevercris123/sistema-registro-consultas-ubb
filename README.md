# Sistema de Registro de Consultas UBB

## Cómo correrlo
**Backend** (`/server`)
1. Copiar `.env.example` a `.env` y completar `DATABASE_URL` y `JWT_SECRET`.
2. `npm install`
3. `npx prisma migrate dev` (si la base ya tenía la estructura anterior, la migración `modelo_relacional` elimina esas tablas; para partir de cero usar `npx prisma migrate reset`)
4. `npm run seed`
5. `npm run dev`

**Frontend** (`/client`)
1. `npm install`
2. `npm run dev`

## Usuarios de prueba (clave `123456`)
- Coordinador: coordinador@ubiobio.cl
- Profesor: profesor@ubiobio.cl