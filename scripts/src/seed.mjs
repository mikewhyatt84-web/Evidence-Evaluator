const BASE = "http://localhost:80/api";

async function post(path, body) {
  const r = await fetch(BASE + path, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error(`POST ${path} ${r.status}: ${await r.text()}`);
  return r.json();
}
async function patch(path, body) {
  const r = await fetch(BASE + path, {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error(`PATCH ${path} ${r.status}: ${await r.text()}`);
  return r.json();
}

async function seedFull(meta, fills, overall) {
  const a = await post("/assessments", meta);
  for (let i = 0; i < a.criteria.length && i < fills.length; i++) {
    const f = fills[i];
    if (Object.keys(f).length === 0) continue;
    await patch(`/criteria/${a.criteria[i].id}`, f);
  }
  if (overall) await patch(`/assessments/${a.id}`, overall);
  return a.id;
}

await seedFull(
  {
    subjectName: "Maya Chen",
    subjectRole: "Year 9 Science Teacher",
    evaluatorName: "David Okafor",
    frameworkId: "teaching-quality",
    date: "2026-04-15",
    context: "Year 9 Biology — cell division lesson, period 3",
  },
  [
    {
      evidence:
        "Lesson plan clearly sequenced from prior knowledge recap to new content. Resources prepared and differentiated for SEND learners.",
      grade: "good",
      feedback: "Strong sequencing — consider an even tighter recap.",
    },
    {
      evidence:
        "Confident use of mitosis terminology; corrected a student misconception about chromatid separation with a clear analogy.",
      grade: "outstanding",
      feedback: "Excellent depth. Could push high-attainers further.",
    },
    {
      evidence:
        "Quiet, focused start. Clear routines for handing out worksheets. Minor disruption at the back addressed proportionately.",
      grade: "good",
      feedback: "Calm and consistent. Keep up the proximity work.",
    },
    {
      evidence:
        "Mix of closed and open questions. Used think-pair-share well; gave 8-10 seconds wait time on harder questions.",
      grade: "good",
      feedback: "Great wait time. Try cold-calling next.",
    },
    {
      evidence:
        "Mini-whiteboards used at midpoint but no clear adaptation made when ~30% answered incorrectly. Marking feedback in books was generic.",
      grade: "requires_improvement",
      feedback:
        "When mini-whiteboards reveal misconceptions, pause and reteach before pressing on.",
    },
    {
      evidence:
        "Exit ticket showed strong recall of the four phases; weaker on linking to growth and repair.",
      grade: "good",
      feedback: "Outcomes solid; build the application step into the next lesson.",
    },
  ],
  {
    status: "complete",
    overallGrade: "good",
    strengths:
      "Strong subject knowledge, calm climate, well-sequenced lesson with clear objectives. Use of think-pair-share built reasoning.",
    areasForImprovement:
      "Act more decisively on assessment-for-learning data within the lesson. Strengthen written feedback in books.",
    overallFeedback:
      "A confident, well-prepared lesson with secure subject knowledge and a calm climate. To move from good to outstanding, respond to mid-lesson assessment data in real time and tighten the quality of written feedback so students know precisely what to improve.",
  },
);

await seedFull(
  {
    subjectName: "Jordan Reyes",
    subjectRole: "Senior Engineer",
    evaluatorName: "Priya Shah",
    frameworkId: "performance-review",
    date: "2026-04-20",
    context: "Q1 2026 performance cycle",
  },
  [
    {
      evidence:
        "Shipped the migrations service refactor on time despite scope creep. Caught two regressions before release.",
      grade: "good",
      feedback: "On track. Watch for late-stage scope expansion next quarter.",
    },
    {
      evidence:
        "Deep familiarity with the queue subsystem; has become a go-to reviewer for that area.",
      grade: "outstanding",
      feedback: "Recognised across the team.",
    },
    {},
    {},
    {},
    {},
  ],
  null,
);

await seedFull(
  {
    subjectName: "Dr. Alex Whitfield",
    subjectRole: "ST3 Internal Medicine",
    evaluatorName: "Dr. Helen Marcos",
    frameworkId: "clinical-supervision",
    date: "2026-04-10",
    context:
      "Acute medical take, observed assessment of 68y patient with chest pain",
  },
  [
    {
      evidence:
        "Discussed differential including ACS, PE, aortic dissection, and musculoskeletal causes. Aware of HEART score limitations.",
      grade: "good",
      feedback: "Solid breadth.",
    },
    {
      evidence:
        "Thorough cardiac and respiratory exam; specifically asked about radiation, exertion, and family history.",
      grade: "good",
      feedback: "Comprehensive.",
    },
    {
      evidence:
        "Appropriately ordered ECG, troponin, CXR, D-dimer with stratification rationale. Initiated aspirin per protocol while awaiting results.",
      grade: "outstanding",
      feedback: "Excellent stratification — articulate this reasoning routinely.",
    },
    {
      evidence:
        "Calm explanation of likely diagnosis pathways; checked patient understanding before consenting for further tests.",
      grade: "good",
      feedback: "Continue checking back in.",
    },
    {
      evidence:
        "Punctual, clean uniform, introduced self and colleagues, maintained patient dignity throughout.",
      grade: "outstanding",
      feedback: "Exemplary.",
    },
  ],
  {
    status: "complete",
    overallGrade: "good",
    strengths:
      "Strong clinical reasoning, thorough examination, exemplary professionalism.",
    areasForImprovement:
      "Routinely vocalise differential reasoning so the team can follow your thinking.",
    overallFeedback:
      "A safe and thoughtful encounter with appropriate stratification and excellent patient communication. Continue to verbalise reasoning during multidisciplinary moments.",
  },
);

console.log("Seeded.");
