import { Router, type IRouter } from "express";
import { db, customFrameworksTable, customFrameworkCriteriaTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { CreateFrameworkBody } from "@workspace/api-zod";
import { listAllFrameworks, FRAMEWORKS } from "../lib/frameworks";
import { newId } from "../lib/ids";

const router: IRouter = Router();

router.get("/frameworks", async (_req, res) => {
  const all = await listAllFrameworks();
  res.json(all);
});

router.post("/frameworks", async (req, res) => {
  const parsed = CreateFrameworkBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "invalid_body", details: parsed.error.flatten() });
    return;
  }
  const { name, description, criteria } = parsed.data;
  const id = newId();
  await db.transaction(async (tx) => {
    await tx.insert(customFrameworksTable).values({ id, name, description: description ?? "" });
    await tx.insert(customFrameworkCriteriaTable).values(
      criteria.map((c, i) => ({
        id: newId(),
        frameworkId: id,
        name: c.name,
        descriptor: c.descriptor ?? "",
        weight: c.weight ?? 1,
        order: i,
      })),
    );
  });
  res.status(201).json({
    id,
    name,
    description: description ?? "",
    isCustom: true,
    criteria: criteria.map((c) => ({
      name: c.name,
      descriptor: c.descriptor ?? "",
      weight: c.weight ?? 1,
    })),
  });
});

router.delete("/frameworks/:id", async (req, res) => {
  const { id } = req.params;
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
