import { Router, type IRouter } from "express";
import healthRouter from "./health";
import frameworksRouter from "./frameworks";
import assessmentsRouter from "./assessments";
import meRouter from "./me";

const router: IRouter = Router();

router.use(healthRouter);
router.use(meRouter);
router.use(frameworksRouter);
router.use(assessmentsRouter);

export default router;
