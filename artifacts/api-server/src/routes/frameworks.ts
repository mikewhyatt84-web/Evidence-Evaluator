import { Router, type IRouter } from "express";
import { FRAMEWORKS } from "../lib/frameworks";

const router: IRouter = Router();

router.get("/frameworks", (_req, res) => {
  res.json(FRAMEWORKS);
});

export default router;
