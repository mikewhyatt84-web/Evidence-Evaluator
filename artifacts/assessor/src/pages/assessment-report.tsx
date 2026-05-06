import { useParams, Link } from "wouter";
import { format } from "date-fns";
import { ArrowLeft, Printer, CheckCircle2 } from "lucide-react";
import { useGetAssessment } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

const BUILT_IN_GRADE_MAP: Record<string, { label: string; color: string }> = {
  outstanding: { label: "Highly Proficient", color: "text-emerald-700 bg-emerald-50 border border-emerald-200" },
  good: { label: "Competent", color: "text-blue-700 bg-blue-50 border border-blue-200" },
  requires_improvement: { label: "Developing", color: "text-amber-700 bg-amber-50 border border-amber-200" },
  inadequate: { label: "No Evidence", color: "text-red-700 bg-red-50 border border-red-200" },
  not_assessed: { label: "Not Assessed", color: "text-gray-700 bg-gray-50 border border-gray-200" },
};

function GradeBadge({ grade, large = false }: { grade?: string | null; large?: boolean }) {
  if (!grade) return <span className="text-gray-500 italic">Not Assigned</span>;
  const entry = BUILT_IN_GRADE_MAP[grade];
  const label = entry?.label ?? grade;
  const color = entry?.color ?? "text-gray-700 bg-gray-50 border border-gray-200";
  return (
    <span className={`inline-flex items-center font-medium rounded-full ${color} ${large ? "px-4 py-1.5 text-base" : "px-3 py-1 text-sm"}`}>
      {label}
    </span>
  );
}

export default function AssessmentReport() {
  const params = useParams();
  const id = params.id as string;
  const { data: assessment, isLoading } = useGetAssessment(id);

  if (isLoading) {
    return <div className="p-12"><Skeleton className="h-96 w-full max-w-4xl mx-auto" /></div>;
  }
  if (!assessment) {
    return <div className="p-12 text-center">Assessment not found.</div>;
  }

  const gradingLevels: string[] = (assessment.gradingLevels as string[] | undefined) ?? [];

  // Group criteria by skill
  const skillGroups: { skill: string; criteria: typeof assessment.criteria }[] = [];
  const seenSkills = new Map<string, number>();
  for (const c of assessment.criteria) {
    const skill = (c as typeof c & { skill?: string }).skill ?? "";
    if (!seenSkills.has(skill)) {
      seenSkills.set(skill, skillGroups.length);
      skillGroups.push({ skill, criteria: [] });
    }
    skillGroups[seenSkills.get(skill)!].criteria.push(c);
  }
  const hasSkillGrouping = skillGroups.some((g) => g.skill !== "");

  // Detect rubric mode: all skill groups share the same criterion name set
  const isRubricFramework = (() => {
    if (!hasSkillGrouping || skillGroups.length === 0) return false;
    if (gradingLevels.length > 0) {
      return skillGroups.every(
        (g) => g.criteria.length > 0 && g.criteria.every((c) => gradingLevels.includes(c.name)),
      );
    }
    const firstKey = skillGroups[0].criteria.map((c) => c.name).sort().join("|");
    return (
      skillGroups[0].criteria.length >= 2 &&
      skillGroups.every((g) => g.criteria.map((c) => c.name).sort().join("|") === firstKey)
    );
  })();

  const rubricLevels: string[] = isRubricFramework
    ? gradingLevels.length > 0
      ? gradingLevels
      : (skillGroups[0]?.criteria.map((c) => c.name) ?? [])
    : [];

  const useCustomScale = gradingLevels.length > 0;

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Screen-only toolbar */}
      <div className="print:hidden sticky top-0 z-10 bg-white border-b border-gray-200 shadow-sm">
        <div className="max-w-4xl mx-auto px-6 h-14 flex items-center justify-between">
          <Link href={`/assessments/${assessment.id}`}>
            <Button variant="ghost" size="sm" className="gap-2">
              <ArrowLeft className="w-4 h-4" /> Back to Assessment
            </Button>
          </Link>
          <div className="flex items-center gap-3">
            {assessment.status === "complete" && (
              <span className="flex items-center gap-1 text-sm text-green-600 font-medium">
                <CheckCircle2 className="w-4 h-4" /> Complete
              </span>
            )}
            <Button onClick={() => window.print()} className="gap-2">
              <Printer className="w-4 h-4" /> Print / Save PDF
            </Button>
          </div>
        </div>
      </div>

      <main className="max-w-4xl mx-auto px-6 py-12 print:py-0 print:px-0 print:max-w-none">
        <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-12 print:shadow-none print:border-0 print:rounded-none print:p-8">

          {/* Report Header */}
          <div className="border-b-2 border-primary pb-8 mb-10">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm font-medium uppercase tracking-widest text-primary mb-2">
                  Canada Soccer Coach Developer Hub
                </p>
                <h1 className="text-4xl font-serif font-bold text-gray-900 mb-1">
                  {assessment.subjectName}
                </h1>
                <p className="text-lg text-gray-600">{assessment.frameworkName}</p>
              </div>
              <img src="/logo.png" alt="Canada Soccer" className="h-16 w-auto print:h-14" />
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6 mt-8">
              <div>
                <div className="text-sm font-medium uppercase tracking-wider text-gray-500 mb-1">Master Coach Developer</div>
                <div className="text-gray-800">{assessment.evaluatorName}</div>
              </div>
              <div>
                <div className="text-sm font-medium uppercase tracking-wider text-gray-500 mb-1">Date</div>
                <div className="text-gray-800">{format(new Date(assessment.date), "MMMM d, yyyy")}</div>
              </div>
              <div>
                <div className="text-sm font-medium uppercase tracking-wider text-gray-500 mb-1">Course</div>
                <div className="text-gray-800">{assessment.course || "—"}</div>
              </div>
              <div>
                <div className="text-sm font-medium uppercase tracking-wider text-gray-500 mb-1">Province</div>
                <div className="text-gray-800">{assessment.province || "—"}</div>
              </div>
            </div>
            {useCustomScale && (
              <div className="mt-6 flex items-center gap-2 flex-wrap">
                <span className="text-sm font-medium text-gray-500">Grading Scale:</span>
                {gradingLevels.map((l, i) => (
                  <span key={i} className="text-sm px-2.5 py-0.5 rounded-full border border-gray-200 bg-gray-50 text-gray-700">{l}</span>
                ))}
              </div>
            )}
          </div>

          {/* Overall Assessment */}
          <div className="mb-12">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-2xl font-serif font-bold text-gray-900">Overall Assessment</h2>
              <GradeBadge grade={assessment.overallGrade} large />
            </div>

            <div className="grid grid-cols-2 gap-8 mb-8">
              {assessment.strengths && (
                <div>
                  <h3 className="text-lg font-serif font-bold text-gray-900 mb-3">Key Strengths</h3>
                  <div className="prose prose-sm max-w-none text-gray-700 whitespace-pre-wrap leading-relaxed">
                    {assessment.strengths}
                  </div>
                </div>
              )}
              {assessment.areasForImprovement && (
                <div>
                  <h3 className="text-lg font-serif font-bold text-gray-900 mb-3">Areas for Development</h3>
                  <div className="prose prose-sm max-w-none text-gray-700 whitespace-pre-wrap leading-relaxed">
                    {assessment.areasForImprovement}
                  </div>
                </div>
              )}
            </div>

            {assessment.overallFeedback && (
              <div className="bg-gray-50 p-6 rounded-lg border border-gray-200">
                <h3 className="text-lg font-serif font-bold text-gray-900 mb-3">Summary</h3>
                <div className="prose prose-sm max-w-none text-gray-800 whitespace-pre-wrap leading-relaxed">
                  {assessment.overallFeedback}
                </div>
              </div>
            )}
          </div>

          {/* Detailed Observations */}
          <div>
            <h2 className="text-2xl font-serif font-bold text-gray-900 mb-6 border-b border-gray-200 pb-2">
              Detailed Observations
            </h2>

            {hasSkillGrouping ? (
              <div className="space-y-10">
                {skillGroups.map((group) => {
                  // For rubric skills: use the first criterion (by rubricLevels order) as primary
                  const primaryCriterion = isRubricFramework
                    ? (rubricLevels
                        .map((l) => group.criteria.find((c) => c.name === l))
                        .find(Boolean) ?? group.criteria[0])
                    : null;

                  return (
                    <div key={group.skill} className="break-inside-avoid">
                      {group.skill && (
                        <h3 className="text-lg font-semibold text-gray-800 mb-4 pb-2 border-b border-gray-100 flex items-center gap-2">
                          <span className="w-1.5 h-5 bg-primary rounded-full inline-block shrink-0" />
                          {group.skill}
                        </h3>
                      )}

                      {isRubricFramework && primaryCriterion ? (
                        /* Rubric-mode: show selected grade + rubric row + evidence */
                        <div className="ml-4 space-y-4">
                          {/* Rubric reference rows */}
                          <div className="border border-gray-200 rounded-lg overflow-hidden divide-y divide-gray-100">
                            {rubricLevels.map((level) => {
                              const c = group.criteria.find((cr) => cr.name === level);
                              const isSelected = primaryCriterion.grade === level;
                              return (
                                <div
                                  key={level}
                                  className={`flex text-sm ${isSelected ? "bg-primary/5" : ""}`}
                                >
                                  <div
                                    className={`w-40 shrink-0 px-3 py-2.5 flex items-center gap-1.5 border-r border-gray-100 ${
                                      isSelected ? "text-primary font-semibold" : "text-gray-500"
                                    }`}
                                  >
                                    {isSelected && (
                                      <span className="w-1.5 h-1.5 rounded-full bg-primary shrink-0" />
                                    )}
                                    {level}
                                  </div>
                                  <div className="flex-1 px-3 py-2.5 text-gray-700 leading-relaxed">
                                    {c?.descriptor || "—"}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                          {(primaryCriterion.evidence || primaryCriterion.feedback) && (
                            <div className="space-y-3">
                              {primaryCriterion.evidence && (
                                <div>
                                  <h4 className="text-xs font-medium uppercase tracking-wider text-gray-500 mb-1">Evidence</h4>
                                  <div className="text-sm text-gray-800 whitespace-pre-wrap leading-relaxed border-l-2 border-gray-200 pl-3 py-0.5">
                                    {primaryCriterion.evidence}
                                  </div>
                                </div>
                              )}
                              {primaryCriterion.feedback && (
                                <div>
                                  <h4 className="text-xs font-medium uppercase tracking-wider text-gray-500 mb-1">Feedback</h4>
                                  <div className="text-sm text-gray-800 whitespace-pre-wrap leading-relaxed border-l-2 border-blue-200 pl-3 py-0.5">
                                    {primaryCriterion.feedback}
                                  </div>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      ) : (
                        /* Standard criteria list */
                        <div className="space-y-6">
                          {group.criteria.map((criterion, idx) => (
                            <div key={criterion.id} className="ml-4 break-inside-avoid">
                              <div className="flex items-start justify-between mb-3">
                                <p className="text-gray-800 font-medium flex-1 pr-4">
                                  <span className="text-gray-400 mr-2">{idx + 1}.</span>
                                  {criterion.name}
                                </p>
                                <div className="shrink-0">
                                  <GradeBadge grade={criterion.grade} />
                                </div>
                              </div>
                              {(criterion.evidence || criterion.feedback) && (
                                <div className="ml-5 space-y-3">
                                  {criterion.evidence && (
                                    <div>
                                      <h4 className="text-xs font-medium uppercase tracking-wider text-gray-500 mb-1">Evidence</h4>
                                      <div className="text-sm text-gray-800 whitespace-pre-wrap leading-relaxed border-l-2 border-gray-200 pl-3 py-0.5">
                                        {criterion.evidence}
                                      </div>
                                    </div>
                                  )}
                                  {criterion.feedback && (
                                    <div>
                                      <h4 className="text-xs font-medium uppercase tracking-wider text-gray-500 mb-1">Feedback</h4>
                                      <div className="text-sm text-gray-800 whitespace-pre-wrap leading-relaxed border-l-2 border-blue-200 pl-3 py-0.5">
                                        {criterion.feedback}
                                      </div>
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="space-y-10">
                {assessment.criteria.map((criterion, index) => (
                  <div key={criterion.id} className="break-inside-avoid">
                    <div className="flex items-start justify-between mb-4">
                      <div className="pr-8">
                        <h3 className="text-xl font-serif font-bold text-gray-900 flex items-center gap-3">
                          <span className="text-gray-400 text-lg font-sans w-6">{index + 1}.</span>
                          {criterion.name}
                        </h3>
                        <p className="text-sm text-gray-500 mt-1 ml-9">{criterion.descriptor}</p>
                      </div>
                      <div className="shrink-0"><GradeBadge grade={criterion.grade} /></div>
                    </div>
                    <div className="ml-9 space-y-6">
                      {criterion.evidence && (
                        <div>
                          <h4 className="text-sm font-medium uppercase tracking-wider text-gray-500 mb-2">Evidence</h4>
                          <div className="prose prose-sm max-w-none text-gray-800 whitespace-pre-wrap leading-relaxed border-l-2 border-gray-200 pl-4 py-1">
                            {criterion.evidence}
                          </div>
                        </div>
                      )}
                      {criterion.feedback && (
                        <div>
                          <h4 className="text-sm font-medium uppercase tracking-wider text-gray-500 mb-2">Feedback</h4>
                          <div className="prose prose-sm max-w-none text-gray-800 whitespace-pre-wrap leading-relaxed border-l-2 border-blue-200 pl-4 py-1">
                            {criterion.feedback}
                          </div>
                        </div>
                      )}
                      {!criterion.evidence && !criterion.feedback && (
                        <p className="text-gray-400 italic">No notes recorded for this criterion.</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="mt-16 pt-8 border-t border-gray-200 text-center text-sm text-gray-500 flex justify-between items-center print:block print:text-center">
            <p>Generated by Canada Soccer Coach Developer Hub • {format(new Date(), "MMMM d, yyyy")}</p>
            <div className="print:mt-8 print:w-64 print:mx-auto print:border-t print:border-gray-400 print:pt-2">
              <p className="hidden print:block text-gray-600">Evaluator Signature</p>
            </div>
          </div>

        </div>
      </main>
    </div>
  );
}
