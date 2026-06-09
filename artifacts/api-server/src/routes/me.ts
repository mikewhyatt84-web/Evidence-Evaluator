import { Router, type IRouter } from "express";
import { requireAuth } from "../middlewares/auth";

const router: IRouter = Router();

router.get("/me", requireAuth, (req, res) => {
  res.json({
    id: req.userId!,
    email: req.userEmail ?? null,
    name: req.userName ?? null,
    isAdmin: !!req.isAdmin,
    isCoachDeveloper: !!req.isCoachDeveloper,
    role: req.userRole ?? null,
  });
});

export default router;
