import { Router, type IRouter } from "express";
import { z } from "zod";
import { db, usersTable, assessmentsTable, coachingAssignmentsTable } from "@workspace/db";
import { eq, sql, desc, asc, or } from "drizzle-orm";
import { requireAuth, requireAdmin } from "../middlewares/auth";
import { newId } from "../lib/ids";
import { createClerkClient } from "@clerk/express";
import { sendInvitationEmail } from "../lib/email";

const clerkClient = createClerkClient({
  secretKey: process.env.CLERK_SECRET_KEY ?? "",
});

const router: IRouter = Router();

// ---------------------------------------------------------------------------
// GET /users/by-role?roles=role1,role2
// Returns users filtered by one or more roles. Accessible to all authenticated users.
// ---------------------------------------------------------------------------
const USER_ROLES = ["admin", "master_coach_developer", "coach_developer", "learning_facilitator"] as const;
type UserRole = (typeof USER_ROLES)[number];

router.get("/users/by-role", requireAuth, async (req, res) => {
  const rawRoles = typeof req.query.roles === "string" ? req.query.roles : "";
  const roles = rawRoles
    .split(",")
    .map((r) => r.trim())
    .filter((r): r is UserRole => USER_ROLES.includes(r as UserRole));

  if (roles.length === 0) {
    res.status(400).json({ error: "Provide at least one valid role in ?roles=" });
    return;
  }

  const conditions = roles.map((r) => eq(usersTable.role, r));
  const rows = await db
    .select({ id: usersTable.id, name: usersTable.name, email: usersTable.email, role: usersTable.role })
    .from(usersTable)
    .where(conditions.length === 1 ? conditions[0] : or(...conditions))
    .orderBy(asc(usersTable.name));

  res.json(rows);
});

// Apply auth + admin guard to every route in this router
router.use("/admin", requireAuth, requireAdmin);

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

// ---------------------------------------------------------------------------
// GET /admin/users
// Returns all users ordered by role then createdAt, with assessment counts.
// ---------------------------------------------------------------------------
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

  const countMap = new Map<
    string | null,
    { total: number; drafts: number; complete: number }
  >();
  for (const c of counts) {
    countMap.set(c.ownerId, { total: c.total, drafts: c.drafts, complete: c.complete });
  }

  const users = await db
    .select()
    .from(usersTable)
    .orderBy(asc(usersTable.role), asc(usersTable.createdAt));

  const items = users.map((u) => {
    const c = countMap.get(u.id) ?? { total: 0, drafts: 0, complete: 0 };
    return {
      id: u.id,
      email: u.email,
      name: u.name,
      isAdmin: u.isAdmin,
      role: u.role ?? null,
      province: u.province ?? null,
      courses: u.courses ?? [],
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

// ---------------------------------------------------------------------------
// POST /admin/users
// Manually create a new user record (email, name, role).
// ---------------------------------------------------------------------------
const createUserSchema = z.object({
  email: z.string().email(),
  name: z.string().min(1),
  role: z.enum(["admin", "master_coach_developer", "coach_developer", "learning_facilitator"]),
  province: z.string().optional(),
  courses: z.array(z.string()).optional(),
});

router.post("/admin/users", async (req, res) => {
  const parsed = createUserSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid body", details: parsed.error.issues });
    return;
  }
  const { email, name, role, province, courses } = parsed.data;

  // Reject if a user with this email already exists in our DB.
  const [existing] = await db
    .select({ id: usersTable.id })
    .from(usersTable)
    .where(eq(usersTable.email, email))
    .limit(1);
  if (existing) {
    res.status(409).json({ error: `A user with the email ${email} already exists in the system.` });
    return;
  }

  const id = newId();
  const isAdmin = role === "admin";

  const [created] = await db
    .insert(usersTable)
    .values({ id, email, name, role, isAdmin, province: province ?? null, courses: courses ?? [] })
    .returning();

  // Create a Clerk invitation (notify:false = suppress Clerk's own email).
  // We send our own branded invitation via SMTP using the returned sign-up URL.
  // Fire-and-forget — a failed invitation doesn't fail the request.
  //
  // invitationStatus values:
  //   "sent"   — invitation email delivered
  //   "failed" — unexpected error
  let invitationStatus: "sent" | "failed" = "failed";
  try {
    const domains = (process.env.REPLIT_DOMAINS ?? "").split(",").map((d) => d.trim()).filter(Boolean);
    const redirectUrl = domains[0] ? `https://${domains[0]}/sign-up` : undefined;
    const clerkSecretKey = process.env.CLERK_SECRET_KEY ?? "";

    const ROLE_LABELS: Record<string, string> = {
      admin: "Admin",
      master_coach_developer: "Master Coach Developer",
      coach_developer: "Coach Developer",
      learning_facilitator: "Learning Facilitator",
    };

    /** Try to create a Clerk invitation and send our branded email. */
    async function tryInvite(): Promise<boolean> {
      const inviteRes = await fetch("https://api.clerk.com/v1/invitations", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${clerkSecretKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email_address: email,
          notify: false,
          ...(redirectUrl ? { redirect_url: redirectUrl } : {}),
        }),
      });
      if (!inviteRes.ok) return false;
      const invite = await inviteRes.json() as { url?: string };
      if (!invite.url) return false;
      await sendInvitationEmail({
        email,
        name: name ?? email,
        role: ROLE_LABELS[role] ?? role,
        signUpUrl: invite.url,
      });
      return true;
    }

    /** Look up a Clerk user by email and delete them. Returns true if deleted.
     *  Skips accounts that are still active in our DB to avoid deleting live users. */
    async function deleteOrphanedClerkUser(): Promise<boolean> {
      // Clerk requires array-style query param: email_address[]=foo@example.com
      const searchRes = await fetch(
        `https://api.clerk.com/v1/users?email_address[]=${encodeURIComponent(email)}&limit=5`,
        { headers: { Authorization: `Bearer ${clerkSecretKey}` } },
      );
      if (!searchRes.ok) {
        req.log?.warn({ status: searchRes.status, email }, "Clerk user search failed");
        return false;
      }
      const clerkUsers = await searchRes.json() as Array<{ id: string }>;
      if (!clerkUsers.length) return false;

      // Only delete Clerk accounts whose ID is NOT present in our users table
      // (i.e. genuinely orphaned — deleted from our DB but left in Clerk).
      const activeIds = new Set(
        (await db.select({ id: usersTable.id }).from(usersTable)).map((u) => u.id),
      );
      const orphans = clerkUsers.filter((u) => !activeIds.has(u.id));
      if (!orphans.length) {
        req.log?.info({ email }, "Clerk account exists and is still active in DB — not deleting");
        return false;
      }

      await Promise.all(
        orphans.map((u) =>
          fetch(`https://api.clerk.com/v1/users/${u.id}`, {
            method: "DELETE",
            headers: { Authorization: `Bearer ${clerkSecretKey}` },
          }),
        ),
      );
      req.log?.info({ email, count: orphans.length }, "Deleted orphaned Clerk account(s) before re-invite");
      return true;
    }

    // First attempt
    const firstTry = await tryInvite();
    if (firstTry) {
      invitationStatus = "sent";
    } else {
      // Invitation failed — most likely an orphaned Clerk account from a
      // previous delete. Clean it up and retry once.
      const cleaned = await deleteOrphanedClerkUser();
      if (cleaned) {
        const retried = await tryInvite();
        if (retried) {
          invitationStatus = "sent";
        } else {
          req.log?.warn({ email }, "Invitation still failed after cleaning up orphaned Clerk account");
        }
      } else {
        req.log?.warn({ email }, "Clerk invitation failed and no orphaned account found to clean up");
      }
    }
  } catch (err) {
    req.log?.warn({ err, email }, "Clerk invitation could not be sent");
  }

  res.status(201).json({
    id: created.id,
    email: created.email,
    name: created.name,
    role: created.role,
    isAdmin: created.isAdmin,
    province: created.province ?? null,
    courses: created.courses ?? [],
    createdAt: created.createdAt.toISOString(),
    invitationSent: invitationStatus === "sent",
    invitationStatus,
  });
});

// ---------------------------------------------------------------------------
// POST /admin/assignments
// Assign a student coach to a master coach developer.
// ---------------------------------------------------------------------------
const createAssignmentSchema = z.object({
  masterCoachId: z.string().min(1),
  studentCoachId: z.string().min(1),
});

router.post("/admin/assignments", async (req, res) => {
  const parsed = createAssignmentSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid body", details: parsed.error.issues });
    return;
  }
  const { masterCoachId, studentCoachId } = parsed.data;

  if (masterCoachId === studentCoachId) {
    res.status(400).json({ error: "masterCoachId and studentCoachId must be different" });
    return;
  }

  // Verify both users exist
  const [master, student] = await Promise.all([
    db.query.usersTable.findFirst({ where: eq(usersTable.id, masterCoachId) }),
    db.query.usersTable.findFirst({ where: eq(usersTable.id, studentCoachId) }),
  ]);

  if (!master) {
    res.status(400).json({ error: "masterCoachId does not reference a known user" });
    return;
  }
  if (!student) {
    res.status(400).json({ error: "studentCoachId does not reference a known user" });
    return;
  }

  const id = newId();
  const [created] = await db
    .insert(coachingAssignmentsTable)
    .values({ id, masterCoachId, studentCoachId })
    .returning();

  res.status(201).json({
    id: created.id,
    masterCoachId: created.masterCoachId,
    studentCoachId: created.studentCoachId,
    createdAt: created.createdAt.toISOString(),
  });
});

// ---------------------------------------------------------------------------
// DELETE /admin/users/:id
// Removes the user record. Their assessments are orphaned (ownerId → null).
// Blocked if: deleting yourself, or deleting the last admin.
// ---------------------------------------------------------------------------
router.delete("/admin/users/:id", async (req, res) => {
  const id = String(req.params.id);

  if (id === req.userId) {
    res.status(400).json({ error: "You cannot delete your own account" });
    return;
  }

  const [target] = await db.select().from(usersTable).where(eq(usersTable.id, id));
  if (!target) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  if (target.isAdmin) {
    const adminCount = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(usersTable)
      .where(eq(usersTable.isAdmin, true));
    if ((adminCount[0]?.count ?? 0) <= 1) {
      res.status(400).json({ error: "Cannot delete the last admin" });
      return;
    }
  }

  // Orphan their assessments so data isn't lost
  await db
    .update(assessmentsTable)
    .set({ ownerId: null, updatedAt: new Date() })
    .where(eq(assessmentsTable.ownerId, id));

  await db.delete(usersTable).where(eq(usersTable.id, id));

  // Also remove the Clerk account so the email can be re-invited later.
  // Fire-and-forget — a Clerk failure doesn't un-delete the DB record.
  const clerkSecretKey = process.env.CLERK_SECRET_KEY ?? "";
  fetch(`https://api.clerk.com/v1/users/${id}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${clerkSecretKey}` },
  })
    .then(async (r) => {
      if (!r.ok) {
        const body = await r.json().catch(() => null);
        req.log?.warn({ status: r.status, clerkError: body, userId: id }, "Clerk user delete returned non-ok status");
      }
    })
    .catch((err) => {
      req.log?.warn({ err, userId: id }, "Clerk user delete request failed");
    });

  res.status(204).end();
});

// ---------------------------------------------------------------------------
// PATCH /admin/users/:id  — update user profile (isAdmin, name, role, province)
// ---------------------------------------------------------------------------
const updateUserSchema = z.object({
  isAdmin: z.boolean().optional(),
  name: z.string().min(1).optional(),
  role: z.enum(["admin", "master_coach_developer", "coach_developer", "learning_facilitator"]).optional(),
  province: z.string().nullable().optional(),
  courses: z.array(z.string()).nullable().optional(),
});

router.patch("/admin/users/:id", async (req, res) => {
  const id = String(req.params.id);
  const parsed = updateUserSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid body", details: parsed.error.issues });
    return;
  }
  const { isAdmin: nextIsAdmin, name, role, province, courses } = parsed.data;

  if (nextIsAdmin === undefined && name === undefined && role === undefined && province === undefined && courses === undefined) {
    res.status(400).json({ error: "At least one field is required" });
    return;
  }

  const [target] = await db.select().from(usersTable).where(eq(usersTable.id, id));
  if (!target) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  if (nextIsAdmin === false && target.isAdmin) {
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
    .set({
      ...(nextIsAdmin !== undefined && { isAdmin: nextIsAdmin }),
      ...(name !== undefined && { name }),
      ...(role !== undefined && { role }),
      ...(province !== undefined && { province }),
      ...(courses !== undefined && { courses }),
    })
    .where(eq(usersTable.id, id))
    .returning();

  res.json({
    id: updated.id,
    email: updated.email,
    name: updated.name,
    isAdmin: updated.isAdmin,
    role: updated.role ?? null,
    province: updated.province ?? null,
    courses: updated.courses ?? [],
    createdAt: updated.createdAt.toISOString(),
  });
});

// ---------------------------------------------------------------------------
// PATCH /admin/assessments/:id/reassign
// ---------------------------------------------------------------------------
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
    const [owner] = await db.select().from(usersTable).where(eq(usersTable.id, ownerId));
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

  res.json({ id: updated.id, ownerId: updated.ownerId, subjectName: updated.subjectName });
});

// ---------------------------------------------------------------------------
// POST /admin/assessments/bulk-reassign
// ---------------------------------------------------------------------------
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
    const [owner] = await db.select().from(usersTable).where(eq(usersTable.id, toOwnerId));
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

// ---------------------------------------------------------------------------
// GET /admin/users/:id/assessments
// ---------------------------------------------------------------------------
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
