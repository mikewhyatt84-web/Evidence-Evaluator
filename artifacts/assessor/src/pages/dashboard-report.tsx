import { useEffect } from "react";
import { format } from "date-fns";
import { Printer } from "lucide-react";
import { useListAssessments } from "@workspace/api-client-react";
import { useAdminUsers } from "@/hooks/use-admin";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { AssessmentStatus } from "@workspace/api-client-react";

const GRADE_LABELS: Record<string, string> = {
  outstanding: "Outstanding",
  good: "Good",
  requires_improvement: "Requires Improvement",
  inadequate: "Inadequate",
  not_assessed: "Not Assessed",
};

const GRADE_COLORS: Record<string, string> = {
  outstanding: "#065f46",
  good: "#1e40af",
  requires_improvement: "#92400e",
  inadequate: "#991b1b",
  not_assessed: "#374151",
};

function parseFilters() {
  const params = new URLSearchParams(window.location.search);
  return {
    status: (params.get("status") ?? undefined) as AssessmentStatus | undefined,
    province: params.get("province") ?? undefined,
    course: params.get("course") ?? undefined,
    ownerId: params.get("ownerId") ?? undefined,
  };
}

export default function DashboardReport() {
  const filters = parseFilters();

  const { data: assessments, isLoading } = useListAssessments({
    status: filters.status,
    province: filters.province,
    course: filters.course,
    ownerId: filters.ownerId,
  });

  const { data: adminUsersData } = useAdminUsers();
  const userMap = new Map<string, string>(
    (adminUsersData?.users ?? []).map((u) => [u.id, u.name || u.email || u.id])
  );

  useEffect(() => {
    if (!isLoading && assessments) {
      const timer = setTimeout(() => window.print(), 600);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [isLoading, assessments]);

  const total = assessments?.length ?? 0;
  const completed = assessments?.filter((a) => a.status === "complete").length ?? 0;
  const inProgress = assessments?.filter((a) => a.status === "draft").length ?? 0;

  const activeFilters: string[] = [];
  if (filters.status === "complete") activeFilters.push("Completed only");
  else if (filters.status === "draft") activeFilters.push("In Progress only");
  if (filters.province) activeFilters.push(`Province: ${filters.province}`);
  if (filters.course) activeFilters.push(`Course: ${filters.course}`);
  if (filters.ownerId) {
    const name = userMap.get(filters.ownerId);
    activeFilters.push(`Evaluator: ${name ?? filters.ownerId}`);
  }

  const logoSrc = `${import.meta.env.BASE_URL.replace(/\/$/, "")}/logo.png`;

  return (
    <>
      <style>{`
        @media print {
          .no-print { display: none !important; }
          body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          @page { margin: 18mm 14mm; }
        }
      `}</style>

      <div className="min-h-screen bg-white">
        <div className="max-w-5xl mx-auto px-8 py-8">

          {/* Print button */}
          <div className="no-print mb-6 flex justify-end">
            <Button onClick={() => window.print()} className="gap-2">
              <Printer className="w-4 h-4" />
              Print / Save as PDF
            </Button>
          </div>

          {isLoading ? (
            <div className="flex flex-col gap-4 pt-16">
              <Skeleton className="h-10 w-64" />
              <Skeleton className="h-6 w-40" />
              <Skeleton className="h-64 w-full" />
            </div>
          ) : (
            <>
              {/* Header */}
              <div className="flex items-start justify-between mb-6 pb-5 border-b-2 border-[#CA1515]">
                <div className="flex items-center gap-3">
                  <img src={logoSrc} alt="Canada Soccer" className="h-14 w-14 object-contain" />
                  <div>
                    <div className="text-xs font-semibold uppercase tracking-widest text-[#CA1515]">Canada Soccer</div>
                    <div className="text-2xl font-bold text-gray-900 leading-tight">Coach Developer Hub</div>
                    <div className="text-base text-gray-600 font-medium">Assessment Report</div>
                  </div>
                </div>
                <div className="text-right text-sm text-gray-500 mt-1">
                  <div>Generated</div>
                  <div className="font-medium text-gray-700">{format(new Date(), "MMMM d, yyyy")}</div>
                </div>
              </div>

              {/* Filter summary */}
              {activeFilters.length > 0 && (
                <div className="mb-5 flex flex-wrap gap-2 items-center">
                  <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide mr-1">Filters:</span>
                  {activeFilters.map((f) => (
                    <span
                      key={f}
                      className="text-xs font-medium px-2.5 py-1 rounded-full border border-[#CA1515]/30 bg-[#CA1515]/5 text-[#CA1515]"
                    >
                      {f}
                    </span>
                  ))}
                </div>
              )}

              {/* Stats row */}
              <div className="grid grid-cols-3 gap-4 mb-7">
                {[
                  { label: "Total Assessments", value: total, color: "#1f2937" },
                  { label: "Completed", value: completed, color: "#065f46" },
                  { label: "In Progress", value: inProgress, color: "#92400e" },
                ].map(({ label, value, color }) => (
                  <div
                    key={label}
                    className="rounded-lg border border-gray-200 px-5 py-4"
                    style={{ borderLeftWidth: 4, borderLeftColor: color }}
                  >
                    <div className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">{label}</div>
                    <div className="text-3xl font-bold" style={{ color }}>{value}</div>
                  </div>
                ))}
              </div>

              {/* Table */}
              {total === 0 ? (
                <div className="py-16 text-center text-gray-400 text-sm border border-dashed rounded-lg">
                  No assessments match the selected filters.
                </div>
              ) : (
                <table className="w-full text-sm border-collapse">
                  <thead>
                    <tr className="border-b-2 border-gray-900">
                      <th className="text-left py-2.5 pr-4 text-xs font-bold uppercase tracking-wide text-gray-600 w-[22%]">Subject</th>
                      <th className="text-left py-2.5 pr-4 text-xs font-bold uppercase tracking-wide text-gray-600 w-[18%]">Evaluator</th>
                      <th className="text-left py-2.5 pr-4 text-xs font-bold uppercase tracking-wide text-gray-600 w-[15%]">Course</th>
                      <th className="text-left py-2.5 pr-4 text-xs font-bold uppercase tracking-wide text-gray-600 w-[14%]">Province</th>
                      <th className="text-left py-2.5 pr-4 text-xs font-bold uppercase tracking-wide text-gray-600 w-[10%]">Status</th>
                      <th className="text-left py-2.5 pr-4 text-xs font-bold uppercase tracking-wide text-gray-600 w-[13%]">Grade</th>
                      <th className="text-left py-2.5 text-xs font-bold uppercase tracking-wide text-gray-600 w-[8%]">Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {assessments!.map((a, i) => {
                      const gradeLabel = a.overallGrade ? (GRADE_LABELS[a.overallGrade] ?? a.overallGrade) : "—";
                      const gradeColor = a.overallGrade ? (GRADE_COLORS[a.overallGrade] ?? "#374151") : "#9ca3af";
                      const ownerName = a.ownerId ? (userMap.get(a.ownerId) ?? a.evaluatorName) : a.evaluatorName;
                      return (
                        <tr
                          key={a.id}
                          className="border-b border-gray-100"
                          style={{ backgroundColor: i % 2 === 0 ? "#fff" : "#f9fafb" }}
                        >
                          <td className="py-2.5 pr-4 font-medium text-gray-900 align-top">{a.subjectName}</td>
                          <td className="py-2.5 pr-4 text-gray-700 align-top">{ownerName}</td>
                          <td className="py-2.5 pr-4 text-gray-600 align-top">{a.course || "—"}</td>
                          <td className="py-2.5 pr-4 text-gray-600 align-top">{a.province || "—"}</td>
                          <td className="py-2.5 pr-4 align-top">
                            <span
                              className="inline-block text-xs font-semibold px-2 py-0.5 rounded-full"
                              style={
                                a.status === "complete"
                                  ? { background: "#d1fae5", color: "#065f46" }
                                  : { background: "#fef3c7", color: "#92400e" }
                              }
                            >
                              {a.status === "complete" ? "Complete" : "In Progress"}
                            </span>
                          </td>
                          <td className="py-2.5 pr-4 align-top">
                            <span className="text-xs font-medium" style={{ color: gradeColor }}>{gradeLabel}</span>
                          </td>
                          <td className="py-2.5 text-gray-500 align-top whitespace-nowrap">
                            {format(new Date(a.date), "MMM d, yyyy")}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}

              {/* Footer */}
              <div className="mt-10 pt-4 border-t border-gray-200 flex justify-between text-xs text-gray-400">
                <span>Canada Soccer — Coach Developer Hub</span>
                <span>Confidential</span>
              </div>
            </>
          )}
        </div>
      </div>
    </>
  );
}
