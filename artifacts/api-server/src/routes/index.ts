import { Router, type IRouter } from "express";
import healthRouter from "./health";
import frameworksRouter from "./frameworks";
import assessmentsRouter from "./assessments";

const router: IRouter = Router();

router.use(healthRouter);
router.use(frameworksRouter);
router.use(assessmentsRouter);

export default router;
