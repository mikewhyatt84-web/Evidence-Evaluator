import { Router, type IRouter } from "express";
import { db, usersTable, assessmentsTable } from "@workspace/db";
import { eq, sql, desc } from "drizzle-orm";
import { requireAuth, requireAdmin } from "../middlewares/auth";

const router: IRouter = Router();

router.use("/admin", requireAuth, requireAdmin);

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

router.get("/admin/users", async (_req, res) => {
  const counts = await db
    .select({
      ownerId: assessmentsTable.ownerId,
      total: sql<number>`count(*)::int`,
      drafts: sql<number>`sum(case when ${assessmentsTable.status} = 'draft' then 1 else 0 end)::int`,
      complete: sql<number>`sum(case when ${assessmentsTable.status} = 'complete' then 1 else 0 end)::int`,
    })
    .from(assessmentsTable)
    .groupBy(assessmentsTable.ownerId);

  const countMap = new Map<string | null, { total: number; drafts: number; complete: number }>();
  for (const c of counts) {
    countMap.set(c.ownerId, { total: c.total, drafts: c.drafts, complete: c.complete });
  }

  const users = await db
    .select()
    .from(usersTable)
    .orderBy(desc(usersTable.isAdmin), usersTable.createdAt);

  const items = users.map((u) => {
    const c = countMap.get(u.id) ?? { total: 0, drafts: 0, complete: 0 };
    return {
      id: u.id,
      email: u.email,
      name: u.name,
      isAdmin: u.isAdmin,
      createdAt: u.createdAt.toISOString(),
      assessmentCount: c.total,
      draftCount: c.drafts,
      completeCount: c.complete,
    };
  });

  const orphan = countMap.get(null);
  res.json({
    users: items,
    orphanedAssessmentCount: orphan?.total ?? 0,
  });
});

router.patch("/admin/users/:id", async (req, res) => {
  const id = String(req.params.id);
  if (!isPlainObject(req.body) || typeof req.body.isAdmin !== "boolean") {
    res.status(400).json({ error: "isAdmin (boolean) is required" });
    return;
  }
  const nextIsAdmin = req.body.isAdmin;

  const [target] = await db.select().from(usersTable).where(eq(usersTable.id, id));
  if (!target) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  if (!nextIsAdmin && target.isAdmin) {
    const adminCount = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(usersTable)
      .where(eq(usersTable.isAdmin, true));
    if ((adminCount[0]?.count ?? 0) <= 1) {
      res.status(400).json({ error: "Cannot remove the last admin" });
      return;
    }
  }

  const [updated] = await db
    .update(usersTable)
    .set({ isAdmin: nextIsAdmin })
    .where(eq(usersTable.id, id))
    .returning();

  res.json({
    id: updated.id,
    email: updated.email,
    name: updated.name,
    isAdmin: updated.isAdmin,
    createdAt: updated.createdAt.toISOString(),
  });
});

router.patch("/admin/assessments/:id/reassign", async (req, res) => {
  const id = String(req.params.id);
  if (!isPlainObject(req.body)) {
    res.status(400).json({ error: "Body required" });
    return;
  }
  const raw = req.body.ownerId;
  if (raw !== null && (typeof raw !== "string" || raw.length === 0)) {
    res.status(400).json({ error: "ownerId must be a non-empty string or null" });
    return;
  }
  const ownerId = raw as string | null;

  if (ownerId) {
    const [owner] = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.id, ownerId));
    if (!owner) {
      res.status(400).json({ error: "Target user does not exist" });
      return;
    }
  }

  const [updated] = await db
    .update(assessmentsTable)
    .set({ ownerId, updatedAt: new Date() })
    .where(eq(assessmentsTable.id, id))
    .returning();

  if (!updated) {
    res.status(404).json({ error: "Assessment not found" });
    return;
  }

  res.json({
    id: updated.id,
    ownerId: updated.ownerId,
    subjectName: updated.subjectName,
  });
});

router.post("/admin/assessments/bulk-reassign", async (req, res) => {
  if (!isPlainObject(req.body)) {
    res.status(400).json({ error: "Body required" });
    return;
  }
  const fromRaw = req.body.fromOwnerId;
  const toRaw = req.body.toOwnerId;
  if (fromRaw !== null && typeof fromRaw !== "string") {
    res.status(400).json({ error: "fromOwnerId must be string or null" });
    return;
  }
  if (toRaw !== null && (typeof toRaw !== "string" || toRaw.length === 0)) {
    res.status(400).json({ error: "toOwnerId must be a non-empty string or null" });
    return;
  }
  const fromOwnerId = fromRaw as string | null;
  const toOwnerId = toRaw as string | null;

  if (toOwnerId) {
    const [owner] = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.id, toOwnerId));
    if (!owner) {
      res.status(400).json({ error: "Target user does not exist" });
      return;
    }
  }

  const where =
    fromOwnerId === null
      ? sql`${assessmentsTable.ownerId} is null`
      : eq(assessmentsTable.ownerId, fromOwnerId);

  const result = await db
    .update(assessmentsTable)
    .set({ ownerId: toOwnerId, updatedAt: new Date() })
    .where(where)
    .returning({ id: assessmentsTable.id });

  res.json({ reassigned: result.length });
});

router.get("/admin/users/:id/assessments", async (req, res) => {
  const id = String(req.params.id);
  const rows = await db
    .select()
    .from(assessmentsTable)
    .where(eq(assessmentsTable.ownerId, id))
    .orderBy(desc(assessmentsTable.updatedAt));
  res.json(
    rows.map((a) => ({
      id: a.id,
      subjectName: a.subjectName,
      frameworkName: a.frameworkName,
      status: a.status,
      date: a.date,
      updatedAt: a.updatedAt.toISOString(),
    })),
  );
});

export default router;
