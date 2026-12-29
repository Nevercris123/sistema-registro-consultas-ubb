import { Router } from "express";
import authRoutes from "./auth.routes.js";
import consultaRoutes from "./consulta.routes.js";
import periodoRoutes from "./periodo.routes.js";
import inscripcionRoutes from "./inscripcion.routes.js";

const router = Router();

router.use("/auth", authRoutes);
router.use("/consultas", consultaRoutes);
router.use("/periodos", periodoRoutes);
router.use("/inscripciones", inscripcionRoutes);

export default router;