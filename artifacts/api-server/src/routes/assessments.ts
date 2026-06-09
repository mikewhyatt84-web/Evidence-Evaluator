import { Router, type IRouter, type Request } from "express";
import { db, assessmentsTable, criteriaTable, usersTable } from "@workspace/db";
import { and, asc, desc, eq, ilike, or } from "drizzle-orm";
import {
  CreateAssessmentBody,
  UpdateAssessmentBody,
  AddCriterionBody,
  UpdateCriterionBody,
  ListAssessmentsQueryParams,
  GetAssessmentParams,
  UpdateAssessmentParams,
  DeleteAssessmentParams,
  AddCriterionParams,
  UpdateCriterionParams,
  DeleteCriterionParams,
} from "@workspace/api-zod";
import { newId } from "../lib/ids";
import { findFramework } from "../lib/frameworks";
import { requireAuth } from "../middlewares/auth";
import { sendAssessmentCreatedNotification } from "../lib/email";

const router: IRouter = Router();

router.use(requireAuth);

const GRADE_SCORE: Record<string, number> = {
  outstanding: 4,
  good: 3,
  requires_improvement: 2,
  inadequate: 1,
};

function ownerScope(req: Request) {
  if (req.isAdmin) return undefined;
  if (req.isCoachDeveloper && req.userEmail) {
    return eq(assessmentsTable.subjectEmail, req.userEmail);
  }
  return eq(assessmentsTable.ownerId, req.userId!);
}

async function getAssessmentIfAllowed(req: Request, id: string) {
  const [a] = await db
    .select()
    .from(assessmentsTable)
    .where(eq(assessmentsTable.id, id));
  if (!a) return { assessment: null as typeof assessmentsTable.$inferSelect | null, allowed: false };
  if (req.isAdmin) return { assessment: a, allowed: true };
  // Coach developers can only view assessments where they are the subject
  if (req.isCoachDeveloper) {
    const allowed = !!req.userEmail && a.subjectEmail === req.userEmail;
    return { assessment: a, allowed, readOnly: true };
  }
  if (a.ownerId !== req.userId) {
    return { assessment: a, allowed: false };
  }
  return { assessment: a, allowed: true };
}

function parseGradingLevels(raw: string): string[] {
  try { return JSON.parse(raw) as string[]; } catch { return []; }
}

function serializeCriterion(c: typeof criteriaTable.$inferSelect) {
  return {
    id: c.id,
    assessmentId: c.assessmentId,
    name: c.name,
    skill: c.skill,
    descriptor: c.descriptor,
    evidence: c.evidence,
    grade: c.grade,
    feedback: c.feedback,
    weight: c.weight,
    order: c.order,
  };
}

function serializeAssessment(
  a: typeof assessmentsTable.$inferSelect,
  criteria: (typeof criteriaTable.$inferSelect)[],
) {
  return {
    id: a.id,
    ownerId: a.ownerId ?? null,
    subjectEmail: a.subjectEmail ?? null,
    subjectName: a.subjectName,
    subjectRole: a.subjectRole,
    evaluatorName: a.evaluatorName,
    frameworkId: a.frameworkId,
    frameworkName: a.frameworkName,
    status: a.status,
    date: a.date,
    context: a.context,
    course: a.course,
    province: a.province,
    overallGrade: a.overallGrade,
    gradingLevels: parseGradingLevels(a.gradingLevels),
    strengths: a.strengths,
    areasForImprovement: a.areasForImprovement,
    overallFeedback: a.overallFeedback,
    criteria: criteria
      .sort((x, y) => x.order - y.order)
      .map((c) => ({
        id: c.id,
        assessmentId: c.assessmentId,
        name: c.name,
        skill: c.skill,
        descriptor: c.descriptor,
        evidence: c.evidence,
        grade: c.grade,
        feedback: c.feedback,
        weight: c.weight,
        order: c.order,
      })),
    createdAt: a.createdAt.toISOString(),
    updatedAt: a.updatedAt.toISOString(),
  };
}

router.get("/assessments/stats", async (req, res) => {
  const scope = ownerScope(req);
  const all = scope
    ? await db.select().from(assessmentsTable).where(scope)
    : await db.select().from(assessmentsTable);
  const ids = all.map((a) => a.id);
  const allCriteria = ids.length
    ? (await db.select().from(criteriaTable)).filter((c) => ids.includes(c.assessmentId))
    : [];

  const draftCount = all.filter((a) => a.status === "draft").length;
  const completeCount = all.filter((a) => a.status === "complete").length;

  const completed = all.filter(
    (a) => a.status === "complete" && a.overallGrade && GRADE_SCORE[a.overallGrade],
  );
  const averageScore =
    completed.length === 0
      ? 0
      : completed.reduce((s, a) => s + (GRADE_SCORE[a.overallGrade!] ?? 0), 0) /
        completed.length;

  const grades: Array<"outstanding" | "good" | "requires_improvement" | "inadequate" | "not_assessed"> = [
    "outstanding",
    "good",
    "requires_improvement",
    "inadequate",
    "not_assessed",
  ];
  const gradeDistribution = grades.map((grade) => ({
    grade,
    count: allCriteria.filter((c) => (c.grade ?? "not_assessed") === grade).length,
  }));

  const frameworkMap = new Map<string, number>();
  for (const a of all) {
    frameworkMap.set(a.frameworkName, (frameworkMap.get(a.frameworkName) ?? 0) + 1);
  }
  const byFramework = [...frameworkMap.entries()].map(([frameworkName, count]) => ({
    frameworkName,
    count,
  }));

  res.json({
    totalAssessments: all.length,
    draftCount,
    completeCount,
    averageScore: Math.round(averageScore * 100) / 100,
    gradeDistribution,
    byFramework,
  });
});

router.get("/assessments/activity", async (req, res) => {
  const scope = ownerScope(req);
  const rows = scope
    ? await db
        .select()
        .from(assessmentsTable)
        .where(scope)
        .orderBy(desc(assessmentsTable.updatedAt))
        .limit(15)
    : await db
        .select()
        .from(assessmentsTable)
        .orderBy(desc(assessmentsTable.updatedAt))
        .limit(15);

  const items = rows.map((a) => {
    const action: "created" | "updated" | "completed" =
      a.status === "complete"
        ? "completed"
        : a.createdAt.getTime() === a.updatedAt.getTime()
          ? "created"
          : "updated";
    return {
      id: `${a.id}-${a.updatedAt.toISOString()}`,
      assessmentId: a.id,
      subjectName: a.subjectName,
      evaluatorName: a.evaluatorName,
      action,
      overallGrade: a.overallGrade,
      timestamp: a.updatedAt.toISOString(),
    };
  });
  res.json(items);
});

router.get("/assessments", async (req, res) => {
  const parsed = ListAssessmentsQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const { status, search, province, course, ownerId } = parsed.data;
  const filters = [] as ReturnType<typeof eq>[];
  const scope = ownerScope(req);
  if (scope) filters.push(scope);
  if (status) filters.push(eq(assessmentsTable.status, status));
  if (province) filters.push(eq(assessmentsTable.province, province));
  if (course) filters.push(eq(assessmentsTable.course, course));
  if (ownerId) filters.push(eq(assessmentsTable.ownerId, ownerId));
  if (search) {
    const like = `%${search}%`;
    const orFilter = or(
      ilike(assessmentsTable.subjectName, like),
      ilike(assessmentsTable.evaluatorName, like),
      ilike(assessmentsTable.frameworkName, like),
      ilike(assessmentsTable.course, like),
    );
    if (orFilter) filters.push(orFilter as unknown as ReturnType<typeof eq>);
  }
  const where = filters.length ? and(...filters) : undefined;

  const rows = where
    ? await db.select().from(assessmentsTable).where(where).orderBy(desc(assessmentsTable.updatedAt))
    : await db.select().from(assessmentsTable).orderBy(desc(assessmentsTable.updatedAt));

  const ids = rows.map((r) => r.id);
  const allCriteria = ids.length
    ? (await db.select().from(criteriaTable)).filter((c) => ids.includes(c.assessmentId))
    : [];
  const criteriaByAssessment = new Map<string, typeof allCriteria>();
  for (const c of allCriteria) {
    const arr = criteriaByAssessment.get(c.assessmentId) ?? [];
    arr.push(c);
    criteriaByAssessment.set(c.assessmentId, arr);
  }

  const summaries = rows.map((a) => {
    const cs = criteriaByAssessment.get(a.id) ?? [];
    // Skill-aware counting: rubric frameworks group multiple criteria rows under
    // one skill and only grade one row per skill. Count skill groups, not rows.
    const skillMap = new Map<string, boolean>();
    let noSkillTotal = 0;
    let noSkillCompleted = 0;
    for (const c of cs) {
      if (c.skill) {
        if (!skillMap.has(c.skill)) skillMap.set(c.skill, false);
        if (c.grade && c.grade !== "not_assessed") skillMap.set(c.skill, true);
      } else {
        noSkillTotal++;
        if (c.grade && c.grade !== "not_assessed") noSkillCompleted++;
      }
    }
    const criteriaCount = skillMap.size > 0 ? skillMap.size + noSkillTotal : noSkillTotal;
    const completedCount =
      [...skillMap.values()].filter(Boolean).length + noSkillCompleted;
    return {
      id: a.id,
      subjectName: a.subjectName,
      subjectRole: a.subjectRole,
      evaluatorName: a.evaluatorName,
      frameworkName: a.frameworkName,
      status: a.status,
      date: a.date,
      overallGrade: a.overallGrade,
      criteriaCount,
      completedCount,
      province: a.province ?? null,
      course: a.course ?? null,
      ownerId: a.ownerId ?? null,
    };
  });
  res.json(summaries);
});

router.post("/assessments", async (req, res) => {
  const parsed = CreateAssessmentBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const body = parsed.data;

  // Optional: evaluatorUserId passed from the frontend to enable email notification.
  // It is not part of the Zod schema so we read it directly from req.body.
  const evaluatorUserId =
    typeof (req.body as Record<string, unknown>).evaluatorUserId === "string"
      ? ((req.body as Record<string, unknown>).evaluatorUserId as string)
      : null;

  const fw = await findFramework(body.frameworkId);
  if (!fw) {
    res.status(400).json({ error: "Unknown framework" });
    return;
  }

  const id = newId();
  const date =
    body.date instanceof Date
      ? body.date.toISOString().slice(0, 10)
      : String(body.date);

  // subjectEmail may be passed from the frontend (not in Zod schema, read directly)
  const subjectEmail =
    typeof (req.body as Record<string, unknown>).subjectEmail === "string"
      ? ((req.body as Record<string, unknown>).subjectEmail as string)
      : null;

  const [created] = await db
    .insert(assessmentsTable)
    .values({
      id,
      ownerId: req.userId!,
      subjectEmail: subjectEmail || null,
      subjectName: body.subjectName,
      subjectRole: body.subjectRole ?? "",
      evaluatorName: body.evaluatorName,
      frameworkId: fw.id,
      frameworkName: fw.name,
      status: "draft",
      date,
      course: body.course ?? "",
      province: body.province ?? "",
      gradingLevels: JSON.stringify(fw.gradingLevels ?? []),
    })
    .returning();

  const criteriaRows = fw.criteria.map((c, i) => ({
    id: newId(),
    assessmentId: id,
    name: c.name,
    skill: c.skill ?? "",
    descriptor: c.descriptor,
    evidence: "",
    grade: null as string | null,
    feedback: "",
    weight: c.weight,
    order: i,
  }));
  if (criteriaRows.length) {
    await db.insert(criteriaTable).values(criteriaRows);
  }

  const cs = await db
    .select()
    .from(criteriaTable)
    .where(eq(criteriaTable.assessmentId, id))
    .orderBy(asc(criteriaTable.order));

  // Send email notification to the Master Coach Developer (fire-and-forget).
  if (evaluatorUserId) {
    db.select()
      .from(usersTable)
      .where(eq(usersTable.id, evaluatorUserId))
      .then(([evaluator]) => {
        if (evaluator?.email) {
          sendAssessmentCreatedNotification({
            evaluatorEmail: evaluator.email,
            evaluatorName: evaluator.name ?? body.evaluatorName,
            subjectName: body.subjectName,
            frameworkName: fw.name,
            course: body.course ?? "",
            province: body.province ?? "",
            date,
            assessmentId: id,
          }).catch(() => {/* errors already logged inside */});
        }
      })
      .catch(() => {/* non-critical */});
  }

  res.status(201).json(serializeAssessment(created, cs));
});

router.get("/assessments/:id", async (req, res) => {
  const parsed = GetAssessmentParams.safeParse(req.params);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const { assessment, allowed } = await getAssessmentIfAllowed(req, parsed.data.id);
  if (!assessment) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  if (!allowed) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }
  const cs = await db
    .select()
    .from(criteriaTable)
    .where(eq(criteriaTable.assessmentId, assessment.id))
    .orderBy(asc(criteriaTable.order));
  res.json(serializeAssessment(assessment, cs));
});

router.patch("/assessments/:id", async (req, res) => {
  const params = UpdateAssessmentParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const body = UpdateAssessmentBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }
  const id = params.data.id;
  const data = body.data;

  const { assessment, allowed } = await getAssessmentIfAllowed(req, id);
  if (!assessment) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  if (!allowed) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  // Coach developers are read-only; block all writes
  if (req.isCoachDeveloper) {
    res.status(403).json({ error: "read_only" });
    return;
  }

  const update: Record<string, unknown> = { updatedAt: new Date() };
  if (data.subjectName !== undefined) update.subjectName = data.subjectName;
  if (data.subjectEmail !== undefined) update.subjectEmail = data.subjectEmail ?? null;
  if (data.subjectRole !== undefined) update.subjectRole = data.subjectRole;
  if (data.evaluatorName !== undefined) update.evaluatorName = data.evaluatorName;
  if (data.date !== undefined) {
    update.date =
      data.date instanceof Date ? data.date.toISOString().slice(0, 10) : String(data.date);
  }
  if (data.course !== undefined) update.course = data.course;
  if (data.province !== undefined) update.province = data.province;
  if (data.status !== undefined) update.status = data.status;
  if (data.overallGrade !== undefined) update.overallGrade = data.overallGrade;
  if (data.strengths !== undefined) update.strengths = data.strengths;
  if (data.areasForImprovement !== undefined) update.areasForImprovement = data.areasForImprovement;
  if (data.overallFeedback !== undefined) update.overallFeedback = data.overallFeedback;

  const [updated] = await db
    .update(assessmentsTable)
    .set(update)
    .where(eq(assessmentsTable.id, id))
    .returning();
  if (!updated) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  const cs = await db
    .select()
    .from(criteriaTable)
    .where(eq(criteriaTable.assessmentId, id))
    .orderBy(asc(criteriaTable.order));
  res.json(serializeAssessment(updated, cs));
});

router.delete("/assessments/:id", async (req, res) => {
  if (req.isCoachDeveloper) {
    res.status(403).json({ error: "read_only" });
    return;
  }
  const params = DeleteAssessmentParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const { assessment, allowed } = await getAssessmentIfAllowed(req, params.data.id);
  if (!assessment) {
    res.status(204).end();
    return;
  }
  if (!allowed) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }
  await db.delete(assessmentsTable).where(eq(assessmentsTable.id, params.data.id));
  res.status(204).end();
});

router.post("/assessments/:id/criteria", async (req, res) => {
  const params = AddCriterionParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const body = AddCriterionBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }
  const assessmentId = params.data.id;
  const { assessment, allowed } = await getAssessmentIfAllowed(req, assessmentId);
  if (!assessment) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  if (!allowed) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }
  const existing = await db
    .select()
    .from(criteriaTable)
    .where(eq(criteriaTable.assessmentId, assessmentId));
  const nextOrder = existing.reduce((max, c) => Math.max(max, c.order), -1) + 1;

  const [created] = await db
    .insert(criteriaTable)
    .values({
      id: newId(),
      assessmentId,
      name: body.data.name,
      skill: body.data.skill ?? "",
      descriptor: body.data.descriptor ?? "",
      evidence: "",
      grade: null,
      feedback: "",
      weight: body.data.weight,
      order: nextOrder,
    })
    .returning();

  await db
    .update(assessmentsTable)
    .set({ updatedAt: new Date() })
    .where(eq(assessmentsTable.id, assessmentId));

  res.status(201).json(serializeCriterion(created));
});

router.patch("/criteria/:criterionId", async (req, res) => {
  const params = UpdateCriterionParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const body = UpdateCriterionBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }
  const [existingCrit] = await db
    .select()
    .from(criteriaTable)
    .where(eq(criteriaTable.id, params.data.criterionId));
  if (!existingCrit) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  const { allowed } = await getAssessmentIfAllowed(req, existingCrit.assessmentId);
  if (!allowed) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  const update: Record<string, unknown> = {};
  if (body.data.name !== undefined) update.name = body.data.name;
  if (body.data.descriptor !== undefined) update.descriptor = body.data.descriptor;
  if (body.data.evidence !== undefined) update.evidence = body.data.evidence;
  if (body.data.grade !== undefined) update.grade = body.data.grade;
  if (body.data.feedback !== undefined) update.feedback = body.data.feedback;
  if (body.data.weight !== undefined) update.weight = body.data.weight;

  const [updated] = await db
    .update(criteriaTable)
    .set(update)
    .where(eq(criteriaTable.id, params.data.criterionId))
    .returning();
  if (!updated) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  await db
    .update(assessmentsTable)
    .set({ updatedAt: new Date() })
    .where(eq(assessmentsTable.id, updated.assessmentId));

  res.json(serializeCriterion(updated));
});

router.delete("/criteria/:criterionId", async (req, res) => {
  const params = DeleteCriterionParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [existing] = await db
    .select()
    .from(criteriaTable)
    .where(eq(criteriaTable.id, params.data.criterionId));
  if (existing) {
    const { allowed } = await getAssessmentIfAllowed(req, existing.assessmentId);
    if (!allowed) {
      res.status(403).json({ error: "Forbidden" });
      return;
    }
    await db.delete(criteriaTable).where(eq(criteriaTable.id, params.data.criterionId));
    await db
      .update(assessmentsTable)
      .set({ updatedAt: new Date() })
      .where(eq(assessmentsTable.id, existing.assessmentId));
  }
  res.status(204).end();
});

export default router;
