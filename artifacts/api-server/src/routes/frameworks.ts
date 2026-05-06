import { Router, type IRouter } from "express";
import { db, customFrameworksTable, customFrameworkCriteriaTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { CreateFrameworkBody } from "@workspace/api-zod";
import { listAllFrameworks, FRAMEWORKS } from "../lib/frameworks";
import { newId } from "../lib/ids";
import { requireAuth, requireAdmin } from "../middlewares/auth";

const router: IRouter = Router();

router.use(requireAuth);

router.get("/frameworks", async (_req, res) => {
  const all = await listAllFrameworks();
  res.json(all);
});

router.post("/frameworks", requireAdmin, async (req, res) => {
  const parsed = CreateFrameworkBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "invalid_body", details: parsed.error.flatten() });
    return;
  }
  const { name, description, role, gradingLevels, criteria } = parsed.data;
  const id = newId();
  await db.transaction(async (tx) => {
    await tx.insert(customFrameworksTable).values({
      id,
      name,
      description: description ?? "",
      role: role ?? "",
      gradingLevels: JSON.stringify(gradingLevels ?? []),
    });
    await tx.insert(customFrameworkCriteriaTable).values(
      criteria.map((c, i) => ({
        id: newId(),
        frameworkId: id,
        name: c.name,
        skill: c.skill ?? "",
        descriptor: c.descriptor ?? "",
        weight: c.weight ?? 1,
        order: i,
      })),
    );
  });
  const levels = gradingLevels ?? [];
  res.status(201).json({
    id,
    name,
    description: description ?? "",
    role: role ?? "",
    gradingLevels: levels,
    isCustom: true,
    criteria: criteria.map((c) => ({
      name: c.name,
      skill: c.skill ?? "",
      descriptor: c.descriptor ?? "",
      weight: c.weight ?? 1,
    })),
  });
});

router.put("/frameworks/:id", requireAdmin, async (req, res) => {
  const id = String(req.params.id);
  if (FRAMEWORKS.some((f) => f.id === id)) {
    res.status(400).json({ error: "cannot_edit_builtin" });
    return;
  }
  const parsed = CreateFrameworkBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "invalid_body", details: parsed.error.flatten() });
    return;
  }
  const existing = await db.query.customFrameworksTable.findFirst({
    where: eq(customFrameworksTable.id, id),
  });
  if (!existing) {
    res.status(404).json({ error: "not_found" });
    return;
  }
  const { name, description, role, gradingLevels, criteria } = parsed.data;
  const levels = gradingLevels ?? [];
  await db.transaction(async (tx) => {
    await tx
      .update(customFrameworksTable)
      .set({ name, description: description ?? "", role: role ?? "", gradingLevels: JSON.stringify(levels) })
      .where(eq(customFrameworksTable.id, id));
    await tx
      .delete(customFrameworkCriteriaTable)
      .where(eq(customFrameworkCriteriaTable.frameworkId, id));
    await tx.insert(customFrameworkCriteriaTable).values(
      criteria.map((c, i) => ({
        id: newId(),
        frameworkId: id,
        name: c.name,
        skill: c.skill ?? "",
        descriptor: c.descriptor ?? "",
        weight: c.weight ?? 1,
        order: i,
      })),
    );
  });
  res.json({
    id,
    name,
    description: description ?? "",
    role: role ?? "",
    gradingLevels: levels,
    isCustom: true,
    criteria: criteria.map((c) => ({
      name: c.name,
      skill: c.skill ?? "",
      descriptor: c.descriptor ?? "",
      weight: c.weight ?? 1,
    })),
  });
});

router.delete("/frameworks/:id", requireAdmin, async (req, res) => {
  const id = String(req.params.id);
  if (FRAMEWORKS.some((f) => f.id === id)) {
    res.status(400).json({ error: "cannot_delete_builtin" });
    return;
  }
  const result = await db
    .delete(customFrameworksTable)
    .where(eq(customFrameworksTable.id, id))
    .returning({ id: customFrameworksTable.id });
  if (result.length === 0) {
    res.status(404).json({ error: "not_found" });
    return;
  }
  res.status(204).end();
});

export default router;
