import type { Request, Response, NextFunction } from "express";
import { getAuth } from "@clerk/express";
import { createClerkClient } from "@clerk/express";
import { db, usersTable, assessmentsTable } from "@workspace/db";
import { eq, sql } from "drizzle-orm";

const clerkClient = createClerkClient({
  secretKey: process.env.CLERK_SECRET_KEY ?? "",
});

const ADMIN_EMAILS = (process.env.ADMIN_EMAILS ?? "")
  .split(",")
  .map((s) => s.trim().toLowerCase())
  .filter(Boolean);

declare global {
  namespace Express {
    interface Request {
      userId?: string;
      userEmail?: string | null;
      userName?: string | null;
      userRole?: string | null;
      isAdmin?: boolean;
      isCoachDeveloper?: boolean;
    }
  }
}

async function ensureUser(userId: string): Promise<{
  isAdmin: boolean;
  email: string | null;
  name: string | null;
  role: string | null;
}> {
  const existing = await db.query.usersTable.findFirst({
    where: eq(usersTable.id, userId),
  });
  if (existing) {
    // If this user's email is in ADMIN_EMAILS but they aren't marked admin yet, promote them.
    const shouldBeAdmin =
      !existing.isAdmin &&
      !!existing.email &&
      ADMIN_EMAILS.includes(existing.email.toLowerCase());
    if (shouldBeAdmin) {
      await db
        .update(usersTable)
        .set({ isAdmin: true })
        .where(eq(usersTable.id, userId));
    }
    return {
      isAdmin: existing.isAdmin || shouldBeAdmin,
      email: existing.email,
      name: existing.name,
      role: existing.role ?? null,
    };
  }

  // Fetch Clerk user details so we can match against pre-created profiles.
  let email: string | null = null;
  let name: string | null = null;
  try {
    const u = await clerkClient.users.getUser(userId);
    email = u.primaryEmailAddress?.emailAddress ?? u.emailAddresses[0]?.emailAddress ?? null;
    const joined = [u.firstName, u.lastName].filter(Boolean).join(" ");
    name = joined || u.username || null;
  } catch {
    // best-effort
  }

  // Check for a pre-created profile with the same email (created by an admin
  // before this user had a Clerk account).  If found, re-key that record to
  // the real Clerk userId so all role/assignment data is preserved.
  if (email) {
    const preCreated = await db.query.usersTable.findFirst({
      where: eq(usersTable.email, email),
    });
    if (preCreated && preCreated.id !== userId) {
      const oldId = preCreated.id;
      // Update the primary key to the Clerk user ID.
      await db.update(usersTable).set({ id: userId }).where(eq(usersTable.id, oldId));
      // Reassign any assessments that were owned by the old placeholder ID.
      await db
        .update(assessmentsTable)
        .set({ ownerId: userId })
        .where(eq(assessmentsTable.ownerId, oldId));
      return {
        isAdmin: preCreated.isAdmin,
        email: preCreated.email,
        name: preCreated.name,
        role: preCreated.role ?? null,
      };
    }
  }

  // No pre-created profile found.
  // Check if this should be the bootstrap admin (first ever user) or a
  // known admin email — if so, create the record and allow access.
  const totalRows = await db.select({ count: sql<number>`count(*)::int` }).from(usersTable);
  const isFirst = (totalRows[0]?.count ?? 0) === 0;
  const emailIsAdmin = email ? ADMIN_EMAILS.includes(email.toLowerCase()) : false;
  const isAdmin = isFirst || emailIsAdmin;

  if (!isAdmin) {
    // Closed registration: only pre-created users and admin-email users may sign in.
    const err = new Error("not_invited") as Error & { code: string };
    err.code = "not_invited";
    throw err;
  }

  await db
    .insert(usersTable)
    .values({ id: userId, email, name, isAdmin })
    .onConflictDoNothing();

  return { isAdmin, email, name, role: null };
}

export async function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const auth = getAuth(req);
  const sessionUserId = (auth?.sessionClaims as { userId?: string } | undefined)?.userId;
  const userId = sessionUserId || auth?.userId;
  if (!userId) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  try {
    const meta = await ensureUser(userId);
    req.userId = userId;
    req.userEmail = meta.email;
    req.userName = meta.name;
    req.userRole = meta.role;
    req.isAdmin = meta.isAdmin;
    req.isCoachDeveloper = meta.role === "coach_developer";
    next();
  } catch (err) {
    if ((err as { code?: string }).code === "not_invited") {
      res.status(403).json({
        error: "not_invited",
        message: "Your email address has not been added to this system. Contact your administrator to request access.",
      });
      return;
    }
    req.log?.error({ err }, "auth middleware failed");
    res.status(500).json({ error: "auth_failure" });
  }
}

/**
 * Requires the authenticated user to have role='admin' OR the legacy is_admin flag.
 * Must be used after requireAuth.
 */
export function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const hasRoleAdmin = req.userRole === "admin";
  const hasLegacyAdmin = req.isAdmin === true;
  if (!hasRoleAdmin && !hasLegacyAdmin) {
    res.status(403).json({ error: "admin_required" });
    return;
  }
  next();
}
