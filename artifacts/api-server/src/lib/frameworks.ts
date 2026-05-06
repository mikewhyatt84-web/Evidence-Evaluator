export interface FrameworkCriterionTemplate {
  name: string;
  skill: string;
  descriptor: string;
  weight: number;
}

export interface FrameworkTemplate {
  id: string;
  name: string;
  description: string;
  role: string;
  gradingLevels: string[];
  criteria: FrameworkCriterionTemplate[];
}

export const FRAMEWORKS: FrameworkTemplate[] = [];

import { db, customFrameworksTable, customFrameworkCriteriaTable } from "@workspace/db";
import { eq, asc } from "drizzle-orm";

function parseGradingLevels(raw: string): string[] {
  try { return JSON.parse(raw) as string[]; } catch { return []; }
}

export async function findFramework(id: string): Promise<FrameworkTemplate | undefined> {
  const builtin = FRAMEWORKS.find((f) => f.id === id);
  if (builtin) return builtin;
  const fw = await db.query.customFrameworksTable.findFirst({
    where: eq(customFrameworksTable.id, id),
  });
  if (!fw) return undefined;
  const criteria = await db
    .select()
    .from(customFrameworkCriteriaTable)
    .where(eq(customFrameworkCriteriaTable.frameworkId, id))
    .orderBy(asc(customFrameworkCriteriaTable.order));
  return {
    id: fw.id,
    name: fw.name,
    description: fw.description,
    role: fw.role,
    gradingLevels: parseGradingLevels(fw.gradingLevels),
    criteria: criteria.map((c) => ({
      name: c.name,
      skill: c.skill,
      descriptor: c.descriptor,
      weight: c.weight,
    })),
  };
}

export async function listAllFrameworks(): Promise<
  Array<FrameworkTemplate & { isCustom: boolean }>
> {
  const customs = await db.query.customFrameworksTable.findMany({
    with: { criteria: true },
  });
  const customsMapped = customs.map((fw) => ({
    id: fw.id,
    name: fw.name,
    description: fw.description,
    role: fw.role,
    gradingLevels: parseGradingLevels(fw.gradingLevels),
    isCustom: true,
    criteria: [...fw.criteria]
      .sort((a, b) => a.order - b.order)
      .map((c) => ({ name: c.name, skill: c.skill, descriptor: c.descriptor, weight: c.weight })),
  }));
  return [
    ...FRAMEWORKS.map((f) => ({ ...f, isCustom: false })),
    ...customsMapped,
  ];
}
