import type { Request, Response, NextFunction } from "express";
import { getAuth } from "@clerk/express";
import { createClerkClient } from "@clerk/express";
import { db, usersTable } from "@workspace/db";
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
      isAdmin?: boolean;
    }
  }
}

async function ensureUser(userId: string): Promise<{ isAdmin: boolean; email: string | null; name: string | null }> {
  const existing = await db.query.usersTable.findFirst({ where: eq(usersTable.id, userId) });
  if (existing) {
    return {
      isAdmin: existing.isAdmin,
      email: existing.email,
      name: existing.name,
    };
  }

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

  const totalRows = await db.select({ count: sql<number>`count(*)::int` }).from(usersTable);
  const isFirst = (totalRows[0]?.count ?? 0) === 0;
  const emailIsAdmin = email ? ADMIN_EMAILS.includes(email.toLowerCase()) : false;
  const isAdmin = isFirst || emailIsAdmin;

  await db
    .insert(usersTable)
    .values({ id: userId, email, name, isAdmin })
    .onConflictDoNothing();

  return { isAdmin, email, name };
}

export async function requireAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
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
    req.isAdmin = meta.isAdmin;
    next();
  } catch (err) {
    req.log?.error({ err }, "auth middleware failed");
    res.status(500).json({ error: "auth_failure" });
  }
}

export function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  if (!req.isAdmin) {
    res.status(403).json({ error: "admin_required" });
    return;
  }
  next();
}
