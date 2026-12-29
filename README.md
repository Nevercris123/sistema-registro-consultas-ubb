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

## Gestión de períodos académicos (backend)
Los endpoints `/api/periodos` requieren autenticación Bearer y están disponibles solo para el rol `COORDINADOR`.
En el frontend, el coordinador puede administrar los períodos desde **Períodos** en la navegación principal.
El listado permite buscar por código o año, combinar filtros de estado y semestre, y mostrar 5, 10, 25 o 50 períodos por página. El filtrado y la paginación se realizan en el navegador sobre los períodos obtenidos. La eliminación requiere dos confirmaciones y conserva las restricciones del servidor.

- `GET /api/periodos`: listar períodos.
- `GET /api/periodos/:id`: obtener un período.
- `POST /api/periodos`: crear un período.
- `PUT /api/periodos/:id`: actualizar sus datos.
- `PATCH /api/periodos/:id/activo`: marcarlo como período activo.
- `DELETE /api/periodos/:id`: eliminarlo si no está activo ni tiene secciones asociadas.

Para crear o actualizar se envían `anio`, `semestre` (1 o 2), `fecha_inicio` y `fecha_fin` con formato `YYYY-MM-DD`. Ambas fechas son obligatorias según el esquema de datos. El código se genera como `AAAA-S`; el año y el semestre no se pueden cambiar luego de crear el período. Las fechas sí se pueden corregir, siempre que no se superpongan con las de otro período. Al crear, `es_activo` es opcional y por defecto es `false`, salvo que sea el primer período, que se activa automáticamente.

Al crear el primer período, este queda activo automáticamente. Desde entonces, siempre se conserva un período activo: al activar otro, el anterior se desactiva en la misma operación, y no se puede desactivar ni eliminar el período activo sin activar primero otro.

## Inscripción y carga semestral de practicantes

Las operaciones de inscripción están separadas de consultas bajo `/api/inscripciones`:

- `GET /api/inscripciones`: listar inscripciones; el profesor solo ve aquellas donde es guía.
- `GET /api/inscripciones/paginadas`: listado filtrado y paginado, con la misma restricción para profesores.
- `POST /api/inscripciones/buscar-estudiante`: busca una ficha por RUT completo para completar la inscripción (coordinador o profesor).
- `POST /api/inscripciones/sugerir-estudiantes`: sugiere hasta ocho estudiantes a partir de los primeros dígitos de su RUT.
- `POST /api/inscripciones/verificar-correo-estudiante`: indica si un correo institucional pertenece a una ficha.
- `POST /api/inscripciones`: inscribir un estudiante individualmente (coordinador o profesor).
- `PUT /api/inscripciones/:id`: editar la inscripción (solo coordinador).
- `POST /api/inscripciones/importar`: carga CSV/XLSX (coordinador o profesor).

Se mantienen `GET /api/consultas/inscripciones` y `POST /api/consultas/estudiantes` como rutas antiguas para compatibilidad con el cliente actual; las nuevas integraciones deben usar `/api/inscripciones`.
