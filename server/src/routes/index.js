import { Router } from "express";
import authRoutes from "./auth.routes.js";
import consultaRoutes from "./consulta.routes.js";

const router = Router();

router.use("/auth", authRoutes);
router.use("/consultas", consultaRoutes);

export default router;