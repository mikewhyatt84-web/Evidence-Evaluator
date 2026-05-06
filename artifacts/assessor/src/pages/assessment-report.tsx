import { useParams, Link } from "wouter";
import { format } from "date-fns";
import { ArrowLeft, Printer, CheckCircle2 } from "lucide-react";
import { useGetAssessment } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { GradeLevel } from "@workspace/api-client-react";

function ReportGradeBadge({ grade, large = false }: { grade?: GradeLevel | null, large?: boolean }) {
  if (!grade) return <span className="text-gray-500 italic">Not Assigned</span>;
  
  const config = {
    outstanding: { label: "Highly Proficient", color: "text-emerald-700 bg-emerald-50 border border-emerald-200" },
    good: { label: "Competent", color: "text-blue-700 bg-blue-50 border border-blue-200" },
    requires_improvement: { label: "Developing", color: "text-amber-700 bg-amber-50 border border-amber-200" },
    inadequate: { label: "No Evidence", color: "text-red-700 bg-red-50 border border-red-200" },
    not_assessed: { label: "Not Assessed", color: "text-gray-700 bg-gray-50 border border-gray-200" },
  };

  const { label, color } = config[grade] || config.not_assessed;
  return (
    <span className={`inline-flex items-center font-medium rounded-full ${color} ${large ? 'px-4 py-1.5 text-base' : 'px-3 py-1 text-sm'}`}>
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

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="min-h-screen bg-gray-100/50 print:bg-white">
      {/* Non-print header */}
      <div className="print:hidden sticky top-0 z-10 bg-white border-b border-gray-200 shadow-sm">
        <div className="container mx-auto max-w-4xl px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link href={`/assessments/${id}`}>
              <Button variant="ghost" size="icon" className="text-gray-500 hover:text-gray-900">
                <ArrowLeft className="w-5 h-5" />
              </Button>
            </Link>
            <span className="font-serif font-medium text-gray-900">Back to Editor</span>
          </div>
          <div className="flex items-center gap-4">
            {assessment.status === 'complete' && (
              <span className="flex items-center text-sm font-medium text-green-600 bg-green-50 px-3 py-1 rounded-full border border-green-200">
                <CheckCircle2 className="w-4 h-4 mr-1.5" />
                Finalized
              </span>
            )}
            <Button onClick={handlePrint} className="gap-2 shadow-sm">
              <Printer className="w-4 h-4" />
              Print Report
            </Button>
          </div>
        </div>
      </div>

      {/* Report Document */}
      <main className="container mx-auto max-w-4xl px-4 py-12 print:p-0 print:py-0">
        <div className="bg-white p-12 md:p-16 rounded-xl shadow-sm border border-gray-200 print:shadow-none print:border-none print:p-0 text-gray-900">
          
          {/* Document Header */}
          <div className="border-b-2 border-gray-900 pb-8 mb-10">
            <div className="flex justify-between items-start mb-6">
              <div>
                <h1 className="text-4xl font-serif font-bold text-gray-900 tracking-tight mb-2">Evaluation Report</h1>
                <p className="text-xl text-gray-600 font-serif">{assessment.frameworkName}</p>
              </div>
              <div className="text-right">
                <div className="text-sm font-medium uppercase tracking-wider text-gray-500 mb-1">Date of Assessment</div>
                <div className="text-lg">{format(new Date(assessment.date), "MMMM d, yyyy")}</div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-8 mt-8 p-6 bg-gray-50 rounded-lg">
              <div>
                <div className="text-sm font-medium uppercase tracking-wider text-gray-500 mb-1">Learning Facilitator / Coach Developer</div>
                <div className="text-lg font-medium">{assessment.subjectName}</div>
              </div>
              <div>
                <div className="text-sm font-medium uppercase tracking-wider text-gray-500 mb-1">Master Coach Developer</div>
                <div className="text-lg font-medium">{assessment.evaluatorName}</div>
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
          </div>

          {/* Overall Section */}
          <div className="mb-12">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-2xl font-serif font-bold text-gray-900">Overall Assessment</h2>
              <ReportGradeBadge grade={assessment.overallGrade} large />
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

          {/* Detailed Criteria */}
          <div>
            <h2 className="text-2xl font-serif font-bold text-gray-900 mb-6 border-b border-gray-200 pb-2">Detailed Observations</h2>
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
                    <div className="shrink-0">
                      <ReportGradeBadge grade={criterion.grade} />
                    </div>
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
