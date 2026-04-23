export interface FrameworkCriterionTemplate {
  name: string;
  descriptor: string;
  weight: number;
}

export interface FrameworkTemplate {
  id: string;
  name: string;
  description: string;
  criteria: FrameworkCriterionTemplate[];
}

export const FRAMEWORKS: FrameworkTemplate[] = [
  {
    id: "coaching-competencies",
    name: "Coaching Competencies (On-Field)",
    description:
      "On-field observation of a coach across technical craft, people skills, and session management.",
    criteria: [
      {
        name: "Clarity",
        descriptor:
          "Clearly communicates objectives, utilises tools effectively, and uses language consistent with their established game model.",
        weight: 1,
      },
      {
        name: "Adaptability",
        descriptor:
          "Manages the environment effectively, modifies sessions based on player needs, adjusts difficulty to match objectives, and uses varied restarts to challenge players.",
        weight: 1,
      },
      {
        name: "Problem-Solving",
        descriptor:
          "Communicates solutions effectively, understands the impact of decisions on outcomes, and recreates game moments to enhance player problem-solving.",
        weight: 1,
      },
      {
        name: "Organisation",
        descriptor:
          "Understands session methodologies, designs cohesive sessions, and meticulously plans all essential components, including identifying key players for unit cohesion.",
        weight: 1,
      },
      {
        name: "Time Management",
        descriptor:
          "Communicates expectations clearly, encourages independent exploration before intervention, and provides appropriate playing time considering player needs and session objectives.",
        weight: 1,
      },
      {
        name: "Self-Regulation",
        descriptor:
          "Remains composed under pressure, exemplifies their values, and aligns with the club's philosophy.",
        weight: 1,
      },
      {
        name: "Empathy",
        descriptor:
          "Creates a safe learning environment, actively seeks feedback, and allows players opportunities for practice after interventions.",
        weight: 1,
      },
      {
        name: "Compassion",
        descriptor:
          "Values player input, fosters an inclusive environment, and uses a feedforward approach in feedback.",
        weight: 1,
      },
      {
        name: "Critical Reflection",
        descriptor:
          "Understands strategic positioning for effective coaching, observes key moments during sessions, and facilitates debriefing sessions for player reflection and self-evaluation.",
        weight: 1,
      },
      {
        name: "Authenticity",
        descriptor:
          "Displays confidence in their vision, prioritises personal connections with players, and shares personal anecdotes to build rapport.",
        weight: 1,
      },
      {
        name: "Engagement",
        descriptor:
          "Engages players in understanding objectives, employs diverse coaching approaches, and creates a fun, game-like environment.",
        weight: 1,
      },
      {
        name: "Risk Management",
        descriptor:
          "Prioritises safety by assessing requirements before the session, monitoring the environment throughout, and regularly checking on players' well-being.",
        weight: 1,
      },
      {
        name: "Communication",
        descriptor:
          "Adapts communication style to suit players, motivates effectively through words and tone, and speaks confidently using clear language.",
        weight: 1,
      },
      {
        name: "Relationship-Building",
        descriptor:
          "Fosters a collaborative environment for exploring solutions and encourages active sharing and integration of knowledge during briefings.",
        weight: 1,
      },
      {
        name: "Conflict Resolution",
        descriptor:
          "Addresses player disagreements and reinforces team objectives, while also demonstrating a thorough understanding of game rules.",
        weight: 1,
      },
    ],
  },
];

import { db, customFrameworksTable, customFrameworkCriteriaTable } from "@workspace/db";
import { eq, asc } from "drizzle-orm";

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
    criteria: criteria.map((c) => ({
      name: c.name,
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
    isCustom: true,
    criteria: [...fw.criteria]
      .sort((a, b) => a.order - b.order)
      .map((c) => ({ name: c.name, descriptor: c.descriptor, weight: c.weight })),
  }));
  return [
    ...FRAMEWORKS.map((f) => ({ ...f, isCustom: false })),
    ...customsMapped,
  ];
}
