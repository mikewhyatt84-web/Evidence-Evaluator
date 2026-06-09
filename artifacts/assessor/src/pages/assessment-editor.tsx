import { useState, useEffect, useRef, useCallback } from "react";
import { useParams, Link } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Printer,
  ChevronDown,
  Info,
  Plus,
  Trash2,
  Save,
  Check,
  UserRound,
} from "lucide-react";
import { format } from "date-fns";

import {
  useGetAssessment,
  useUpdateAssessment,
  useUpdateCriterion,
  useAddCriterion,
  useDeleteCriterion,
  getGetAssessmentQueryKey,
  getListAssessmentsQueryKey,
} from "@workspace/api-client-react";
import { GradeLevel, Criterion } from "@workspace/api-client-react";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { useMe } from "@/hooks/use-me";
import { useAdminUsers, useReassignAssessment } from "@/hooks/use-admin";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

/* ---- Grade configs for built-in framework ---- */

const CRITERION_GRADE_CONFIG: Record<GradeLevel, { label: string; active: string; hover: string }> = {
  outstanding: { label: "Outstanding", active: "bg-emerald-100 text-emerald-800 border-emerald-500", hover: "hover:bg-emerald-50 hover:border-emerald-200" },
  good: { label: "Good", active: "bg-blue-100 text-blue-800 border-blue-500", hover: "hover:bg-blue-50 hover:border-blue-200" },
  requires_improvement: { label: "Requires Improvement", active: "bg-amber-100 text-amber-800 border-amber-500", hover: "hover:bg-amber-50 hover:border-amber-200" },
  inadequate: { label: "Inadequate", active: "bg-red-100 text-red-800 border-red-500", hover: "hover:bg-red-50 hover:border-red-200" },
  not_assessed: { label: "N/A", active: "bg-gray-100 text-gray-800 border-gray-500", hover: "hover:bg-gray-50 hover:border-gray-200" },
};

const OVERALL_GRADE_CONFIG: Partial<Record<GradeLevel, { label: string; active: string; hover: string }>> = {
  outstanding: { label: "Highly Proficient", active: "bg-emerald-100 text-emerald-800 border-emerald-500", hover: "hover:bg-emerald-50 hover:border-emerald-200" },
  good: { label: "Competent", active: "bg-blue-100 text-blue-800 border-blue-500", hover: "hover:bg-blue-50 hover:border-blue-200" },
  requires_improvement: { label: "Developing", active: "bg-amber-100 text-amber-800 border-amber-500", hover: "hover:bg-amber-50 hover:border-amber-200" },
  inadequate: { label: "No Evidence", active: "bg-red-100 text-red-800 border-red-500", hover: "hover:bg-red-50 hover:border-red-200" },
};

const OVERALL_GRADE_ORDER: GradeLevel[] = ["outstanding", "good", "requires_improvement", "inadequate"] as GradeLevel[];

function GradePill({
  value,
  current,
  onClick,
  config = CRITERION_GRADE_CONFIG,
}: {
  value: GradeLevel;
  current?: string | null;
  onClick: (val: GradeLevel) => void;
  config?: Partial<Record<GradeLevel, { label: string; active: string; hover: string }>>;
}) {
  const entry = config[value];
  if (!entry) return null;
  const { label, active, hover } = entry;
  const isActive = current === value;

  return (
    <button
      type="button"
      onClick={() => onClick(value)}
      className={`px-4 py-2 text-sm font-medium rounded-full border transition-all duration-200
        ${isActive ? `${active} border-2` : `bg-background border-border text-foreground ${hover}`}`}
    >
      {label}
    </button>
  );
}

/* ---- Custom grade dropdown (for custom grading scale) ---- */
function GradeDropdown({
  gradingLevels,
  value,
  onChange,
}: {
  gradingLevels: string[];
  value: string | null;
  onChange: (val: string | null) => void;
}) {
  return (
    <Select
      value={value ?? "__none__"}
      onValueChange={(v) => onChange(v === "__none__" ? null : v)}
    >
      <SelectTrigger className="w-56">
        <SelectValue placeholder="Select level…" />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="__none__">— Not rated —</SelectItem>
        {gradingLevels.map((l) => (
          <SelectItem key={l} value={l}>{l}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/* ---- Criterion editor card ---- */
function CriterionEditor({
  criterion,
  assessmentId,
  gradingLevels,
  onDelete,
}: {
  criterion: Criterion;
  assessmentId: string;
  gradingLevels: string[];
  onDelete: (id: string) => void;
}) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isOpen, setIsOpen] = useState(true);

  const [evidence, setEvidence] = useState(criterion.evidence || "");
  const [feedback, setFeedback] = useState(criterion.feedback || "");
  const [grade, setGrade] = useState<string | null>(criterion.grade || null);
  const [isSaving, setIsSaving] = useState(false);

  const useCustomScale = gradingLevels.length > 0;

  const updateCriterion = useUpdateCriterion({
    mutation: {
      onSuccess: () => {
        setIsSaving(false);
        queryClient.invalidateQueries({ queryKey: getListAssessmentsQueryKey() });
      },
      onError: () => {
        setIsSaving(false);
        toast({ title: "Failed to save", variant: "destructive" });
      }
    }
  });

  const saveRef = useRef(updateCriterion.mutate);
  saveRef.current = updateCriterion.mutate;

  const handleSave = useCallback((data: Partial<Criterion>) => {
    setIsSaving(true);
    saveRef.current({ criterionId: criterion.id, data });
  }, [criterion.id]);

  useEffect(() => {
    setEvidence(criterion.evidence || "");
    setFeedback(criterion.feedback || "");
    setGrade(criterion.grade || null);
  }, [criterion.evidence, criterion.feedback, criterion.grade]);

  const handleGradeChange = (newGrade: GradeLevel) => {
    const val = grade === newGrade ? null : newGrade;
    setGrade(val);
    handleSave({ grade: val });
  };

  const handleCustomGradeChange = (val: string | null) => {
    setGrade(val);
    handleSave({ grade: val });
  };

  const handleBlur = () => {
    if (evidence !== criterion.evidence || feedback !== criterion.feedback) {
      handleSave({ evidence, feedback });
    }
  };

  const displayGrade = grade
    ? useCustomScale
      ? grade
      : grade.replace(/_/g, " ")
    : null;

  return (
    <Collapsible
      open={isOpen}
      onOpenChange={setIsOpen}
      className="bg-white rounded-xl border border-border shadow-sm overflow-hidden mb-4"
    >
      <div className="flex items-center justify-between p-4 bg-muted/20 border-b border-border">
        <CollapsibleTrigger className="flex flex-1 items-center gap-4 hover:opacity-80 transition-opacity text-left">
          <div className="flex-1">
            <h3 className="font-serif font-bold text-foreground text-lg">{criterion.name}</h3>
            {criterion.descriptor && criterion.descriptor !== criterion.name && (
              <p className="text-sm text-muted-foreground mt-1 line-clamp-1">{criterion.descriptor}</p>
            )}
          </div>
          <div className="flex items-center gap-4">
            {displayGrade && (
              <Badge variant="outline" className="shrink-0">{displayGrade}</Badge>
            )}
            {isSaving && <Save className="w-4 h-4 text-muted-foreground animate-pulse" />}
            <ChevronDown className={`w-5 h-5 text-muted-foreground transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`} />
          </div>
        </CollapsibleTrigger>
        <div className="ml-4 pl-4 border-l border-border">
          <Button variant="ghost" size="icon" onClick={() => onDelete(criterion.id)}
            className="text-muted-foreground hover:text-destructive">
            <Trash2 className="w-4 h-4" />
          </Button>
        </div>
      </div>

      <CollapsibleContent className="p-6 pt-4 space-y-6">
        {/* Descriptor info box (only when there's a separate descriptor) */}
        {criterion.descriptor && criterion.descriptor !== criterion.name && (
          <div className="bg-blue-50/50 text-blue-900 p-4 rounded-lg border border-blue-100 flex gap-3 text-sm">
            <Info className="w-5 h-5 shrink-0 text-blue-500 mt-0.5" />
            <div>
              <p className="font-medium mb-1">Descriptor</p>
              <p>{criterion.descriptor}</p>
            </div>
          </div>
        )}

        {/* Grade */}
        <div className="space-y-3">
          <Label className="text-base font-serif">Grade</Label>
          {useCustomScale ? (
            <GradeDropdown
              gradingLevels={gradingLevels}
              value={grade}
              onChange={handleCustomGradeChange}
            />
          ) : (
            <div className="flex flex-wrap gap-2">
              {(Object.values(GradeLevel) as GradeLevel[]).map((val) => (
                <GradePill
                  key={val}
                  value={val}
                  current={grade}
                  onClick={handleGradeChange}
                />
              ))}
            </div>
          )}
        </div>

        {/* Evidence */}
        <div className="space-y-3">
          <Label className="text-base font-serif">Evidence Captured</Label>
          <Textarea
            placeholder="Record specific observations, quotes, and facts..."
            className="min-h-[120px] resize-y bg-muted/10 font-sans text-base leading-relaxed p-4"
            value={evidence}
            onChange={(e) => setEvidence(e.target.value)}
            onBlur={handleBlur}
          />
        </div>

        {/* Feedback */}
        <div className="space-y-3">
          <Label className="text-base font-serif">Feedback / Next Steps</Label>
          <Textarea
            placeholder="Actionable feedback for the subject..."
            className="min-h-[100px] resize-y bg-muted/10 font-sans text-base leading-relaxed p-4"
            value={feedback}
            onChange={(e) => setFeedback(e.target.value)}
            onBlur={handleBlur}
          />
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}

/* ---- Rubric skill card — grade picker + description preview + evidence ---- */
function RubricSkillCard({
  criteria,
  gradingLevels,
}: {
  criteria: Criterion[];
  gradingLevels: string[];
}) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const byLevel = new Map<string, Criterion>(criteria.map((c) => [c.name, c]));
  const primaryCriterion =
    gradingLevels.map((l) => byLevel.get(l)).find(Boolean) ?? criteria[0];

  const [grade, setGrade] = useState<string | null>(primaryCriterion?.grade ?? null);
  const [evidence, setEvidence] = useState(primaryCriterion?.evidence ?? "");
  const [feedback, setFeedback] = useState(primaryCriterion?.feedback ?? "");
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    setGrade(primaryCriterion?.grade ?? null);
    setEvidence(primaryCriterion?.evidence ?? "");
    setFeedback(primaryCriterion?.feedback ?? "");
  }, [primaryCriterion?.grade, primaryCriterion?.evidence, primaryCriterion?.feedback]);

  const updateCriterion = useUpdateCriterion({
    mutation: {
      onSuccess: () => {
        setIsSaving(false);
        queryClient.invalidateQueries({ queryKey: getListAssessmentsQueryKey() });
      },
      onError: () => {
        setIsSaving(false);
        toast({ title: "Failed to save", variant: "destructive" });
      },
    },
  });

  const handleGradeSelect = (level: string) => {
    if (!primaryCriterion) return;
    const newGrade = grade === level ? null : level;
    setGrade(newGrade);
    setIsSaving(true);
    updateCriterion.mutate({ criterionId: primaryCriterion.id, data: { grade: newGrade } });
  };

  const handleBlur = () => {
    if (!primaryCriterion) return;
    if (
      evidence !== (primaryCriterion.evidence ?? "") ||
      feedback !== (primaryCriterion.feedback ?? "")
    ) {
      setIsSaving(true);
      updateCriterion.mutate({ criterionId: primaryCriterion.id, data: { evidence, feedback } });
    }
  };

  const selectedDescriptor = grade ? (byLevel.get(grade)?.descriptor ?? "") : "";

  return (
    <div className="bg-white rounded-xl border border-border shadow-sm overflow-hidden mb-4 p-5 space-y-4">
      {/* Grade picker — one pill per level */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <Label className="text-sm font-medium">Grade</Label>
          {isSaving && <Save className="h-4 w-4 text-muted-foreground animate-pulse" />}
        </div>
        <div className="flex flex-wrap gap-2">
          {gradingLevels.map((level) => {
            const isSelected = grade === level;
            return (
              <button
                key={level}
                type="button"
                onClick={() => handleGradeSelect(level)}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium border transition-all ${
                  isSelected
                    ? "bg-primary text-primary-foreground border-primary shadow-sm"
                    : "bg-background text-foreground/70 border-border hover:border-primary/50 hover:text-primary"
                }`}
              >
                {isSelected && <Check className="h-3.5 w-3.5 shrink-0" />}
                {level}
              </button>
            );
          })}
        </div>
      </div>

      {/* Description for the selected grade */}
      {selectedDescriptor && (
        <div className="rounded-lg bg-primary/5 border border-primary/20 px-4 py-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-primary mb-1">{grade}</p>
          <p className="text-sm text-foreground/80 leading-relaxed">{selectedDescriptor}</p>
        </div>
      )}

      {/* Evidence */}
      <div className="space-y-2">
        <Label className="text-sm font-medium">Evidence Captured</Label>
        <Textarea
          placeholder="Record specific observations, quotes, and facts..."
          className="min-h-[100px] resize-y bg-muted/10 font-sans text-base leading-relaxed p-4"
          value={evidence}
          onChange={(e) => setEvidence(e.target.value)}
          onBlur={handleBlur}
        />
      </div>

      {/* Feedback */}
      <div className="space-y-2">
        <Label className="text-sm font-medium">Feedback / Next Steps</Label>
        <Textarea
          placeholder="Actionable feedback for the subject..."
          className="min-h-[80px] resize-y bg-muted/10 font-sans text-base leading-relaxed p-4"
          value={feedback}
          onChange={(e) => setFeedback(e.target.value)}
          onBlur={handleBlur}
        />
      </div>
    </div>
  );
}

/* ---- Main page ---- */
export default function AssessmentEditor() {
  const params = useParams();
  const id = params.id as string;
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: assessment, isLoading } = useGetAssessment(id);
  const { data: me } = useMe();
  const { data: adminUsersData } = useAdminUsers();
  const reassignAssessment = useReassignAssessment();

  const updateAssessment = useUpdateAssessment();
  const deleteCriterion = useDeleteCriterion({
    mutation: {
      onSuccess: () => {
        toast({ title: "Criterion removed" });
        queryClient.invalidateQueries({ queryKey: getGetAssessmentQueryKey(id) });
      }
    }
  });

  const addCriterion = useAddCriterion({
    mutation: {
      onSuccess: () => {
        toast({ title: "Criterion added" });
        setIsAddDialogOpen(false);
        setNewCritName("");
        setNewCritDesc("");
        queryClient.invalidateQueries({ queryKey: getGetAssessmentQueryKey(id) });
      }
    }
  });

  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [newCritName, setNewCritName] = useState("");
  const [newCritDesc, setNewCritDesc] = useState("");

  const [overallGrade, setOverallGrade] = useState<GradeLevel | null>(null);
  const [strengths, setStrengths] = useState("");
  const [areasForImprovement, setAreasForImprovement] = useState("");
  const [overallFeedback, setOverallFeedback] = useState("");

  const initRef = useRef<string | null>(null);

  useEffect(() => {
    if (assessment && initRef.current !== assessment.id) {
      initRef.current = assessment.id;
      setOverallGrade((assessment.overallGrade as GradeLevel) || null);
      setStrengths(assessment.strengths || "");
      setAreasForImprovement(assessment.areasForImprovement || "");
      setOverallFeedback(assessment.overallFeedback || "");
    }
  }, [assessment]);

  const saveOverallRef = useRef(updateAssessment.mutate);
  saveOverallRef.current = updateAssessment.mutate;

  const handleOverallBlur = () => {
    if (!assessment) return;
    if (
      strengths !== assessment.strengths ||
      areasForImprovement !== assessment.areasForImprovement ||
      overallFeedback !== assessment.overallFeedback
    ) {
      saveOverallRef.current({ id, data: { strengths, areasForImprovement, overallFeedback } });
    }
  };

  const handleOverallGradeChange = (grade: GradeLevel) => {
    const val = overallGrade === grade ? null : grade;
    setOverallGrade(val);
    saveOverallRef.current({ id, data: { overallGrade: val } });
  };

  const toggleStatus = () => {
    if (!assessment) return;
    const newStatus = assessment.status === "draft" ? "complete" : "draft";
    updateAssessment.mutate({ id, data: { status: newStatus } }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetAssessmentQueryKey(id) });
        toast({ title: `Assessment marked as ${newStatus}` });
      }
    });
  };

  const handleAddCriterion = () => {
    if (!newCritName || !newCritDesc) return;
    addCriterion.mutate({ id, data: { name: newCritName, descriptor: newCritDesc, weight: 1 } });
  };

  const handleDeleteCriterion = (critId: string) => {
    if (confirm("Remove this criterion? Data will be lost.")) {
      deleteCriterion.mutate({ criterionId: critId });
    }
  };

  if (isLoading) {
    return <div className="p-12"><Skeleton className="h-96 w-full max-w-4xl mx-auto" /></div>;
  }
  if (!assessment) {
    return <div className="p-12 text-center text-muted-foreground">Assessment not found.</div>;
  }

  const gradingLevels: string[] = (assessment.gradingLevels as string[] | undefined) ?? [];
  const useCustomScale = gradingLevels.length > 0;

  // Group criteria by skill for display
  const skillGroups: { skill: string; criteria: Criterion[] }[] = [];
  const seenSkills = new Map<string, number>();
  for (const c of assessment.criteria) {
    const skill = (c as Criterion & { skill?: string }).skill ?? "";
    if (!seenSkills.has(skill)) {
      seenSkills.set(skill, skillGroups.length);
      skillGroups.push({ skill, criteria: [] });
    }
    skillGroups[seenSkills.get(skill)!].criteria.push(c);
  }
  // Skill grouping is active whenever criteria carry a skill label
  const hasSkillGrouping = skillGroups.some((g) => g.skill !== "");

  // Detect rubric mode: all skill groups share the same set of criterion names
  // (works for both custom-scale frameworks and built-in rubric frameworks)
  const isRubricFramework = (() => {
    if (!hasSkillGrouping || skillGroups.length === 0) return false;
    if (gradingLevels.length > 0) {
      return skillGroups.every(
        (g) => g.criteria.length > 0 && g.criteria.every((c) => gradingLevels.includes(c.name)),
      );
    }
    // Infer from structure: all groups have the identical criterion name set
    const firstKey = skillGroups[0].criteria
      .map((c) => c.name)
      .sort()
      .join("|");
    return (
      skillGroups[0].criteria.length >= 2 &&
      skillGroups.every((g) => g.criteria.map((c) => c.name).sort().join("|") === firstKey)
    );
  })();

  // The ordered list of levels to display in rubric cards
  const rubricLevels: string[] =
    isRubricFramework
      ? gradingLevels.length > 0
        ? gradingLevels
        : (skillGroups[0]?.criteria.map((c) => c.name) ?? [])
      : [];

  return (
    <div className="min-h-screen bg-background flex flex-col pb-24">
      {/* Header */}
      <header className="sticky top-0 z-10 bg-white/90 backdrop-blur-md border-b border-border/50 shadow-sm">
        <div className="container mx-auto max-w-4xl px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link href="/">
              <Button variant="ghost" size="icon" className="text-muted-foreground hover:text-foreground">
                <ArrowLeft className="w-5 h-5" />
              </Button>
            </Link>
            <div className="flex flex-col border-l border-border/50 pl-4">
              <h1 className="font-serif font-bold text-lg text-foreground leading-tight">{assessment.subjectName}</h1>
              <span className="text-xs text-muted-foreground">{assessment.frameworkName}</span>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 mr-4">
              <Switch checked={assessment.status === "complete"} onCheckedChange={toggleStatus} />
              <Label className="text-sm font-medium cursor-pointer" onClick={toggleStatus}>
                {assessment.status === "complete" ? (
                  <span className="flex items-center text-green-600"><CheckCircle2 className="w-4 h-4 mr-1" /> Complete</span>
                ) : (
                  <span className="flex items-center text-amber-600"><Clock className="w-4 h-4 mr-1" /> Draft</span>
                )}
              </Label>
            </div>
            <Link href={`/assessments/${assessment.id}/report`}>
              <Button variant="outline" className="gap-2">
                <Printer className="w-4 h-4" /> Report
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 container mx-auto max-w-4xl px-4 py-8 space-y-8">
        {/* Metadata Banner */}
        <div className="bg-muted/20 rounded-xl p-6 border border-border/50 flex flex-wrap gap-x-12 gap-y-4 text-sm">
          <div>
            <p className="text-muted-foreground mb-1">Master Coach Developer</p>
            <p className="font-medium text-foreground">{assessment.evaluatorName}</p>
          </div>
          <div>
            <p className="text-muted-foreground mb-1">Course</p>
            <p className="font-medium text-foreground">{assessment.course || <span className="text-muted-foreground italic">—</span>}</p>
          </div>
          <div>
            <p className="text-muted-foreground mb-1">Province</p>
            <p className="font-medium text-foreground">{assessment.province || <span className="text-muted-foreground italic">—</span>}</p>
          </div>
          <div>
            <p className="text-muted-foreground mb-1">Date</p>
            <p className="font-medium text-foreground">{format(new Date(assessment.date), "MMMM d, yyyy")}</p>
          </div>
          {useCustomScale && (
            <div>
              <p className="text-muted-foreground mb-1">Grading Scale</p>
              <p className="font-medium text-foreground">{gradingLevels.join(" › ")}</p>
            </div>
          )}
          {me?.isAdmin && (
            <div>
              <p className="text-muted-foreground mb-1 flex items-center gap-1">
                <UserRound className="w-3.5 h-3.5" />
                Assigned to
              </p>
              <Select
                value={assessment.ownerId ?? "__unassigned__"}
                onValueChange={(val) => {
                  const newOwnerId = val === "__unassigned__" ? null : val;
                  reassignAssessment.mutate(
                    { id: assessment.id, ownerId: newOwnerId },
                    {
                      onSuccess: () => {
                        queryClient.invalidateQueries({ queryKey: getGetAssessmentQueryKey(id) });
                        toast({ title: "Assessment reassigned" });
                      },
                      onError: (err: Error) => {
                        toast({ title: "Reassign failed", description: err.message, variant: "destructive" });
                      },
                    },
                  );
                }}
                disabled={reassignAssessment.isPending}
              >
                <SelectTrigger className="h-8 text-sm font-medium min-w-[160px]">
                  <SelectValue placeholder="Unassigned" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__unassigned__">
                    <span className="italic text-muted-foreground">Unassigned</span>
                  </SelectItem>
                  {(adminUsersData?.users ?? []).map((u) => (
                    <SelectItem key={u.id} value={u.id}>
                      {u.name || u.email || u.id.slice(0, 8)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
        </div>

        {/* Criteria */}
        <div className="space-y-4">
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-2xl font-serif font-bold text-foreground">
              {useCustomScale ? "Skills & Descriptors" : "Criteria"}
            </h2>
            {!useCustomScale && (
              <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
                <DialogTrigger asChild>
                  <Button variant="ghost" size="sm" className="gap-2 text-primary hover:text-primary hover:bg-primary/10">
                    <Plus className="w-4 h-4" /> Add Custom
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Add Custom Criterion</DialogTitle>
                    <DialogDescription>Add a specific focus area for this assessment.</DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4 py-4">
                    <div className="space-y-2">
                      <Label>Name</Label>
                      <Input value={newCritName} onChange={e => setNewCritName(e.target.value)} placeholder="e.g. Student Engagement" />
                    </div>
                    <div className="space-y-2">
                      <Label>Descriptor</Label>
                      <Textarea value={newCritDesc} onChange={e => setNewCritDesc(e.target.value)} placeholder="What does good look like?" />
                    </div>
                  </div>
                  <DialogFooter>
                    <Button variant="outline" onClick={() => setIsAddDialogOpen(false)}>Cancel</Button>
                    <Button onClick={handleAddCriterion} disabled={!newCritName || !newCritDesc || addCriterion.isPending}>Add</Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            )}
          </div>

          {hasSkillGrouping ? (
            skillGroups.map((group) => (
              <div key={group.skill} className="space-y-3">
                {group.skill && (
                  <div className="flex items-center gap-3">
                    <h3 className="text-base font-semibold text-foreground">{group.skill}</h3>
                    <div className="flex-1 h-px bg-border" />
                  </div>
                )}
                {isRubricFramework ? (
                  <RubricSkillCard
                    criteria={group.criteria}
                    gradingLevels={rubricLevels}
                  />
                ) : (
                  group.criteria.map((criterion) => (
                    <CriterionEditor
                      key={criterion.id}
                      criterion={criterion}
                      assessmentId={assessment.id}
                      gradingLevels={gradingLevels}
                      onDelete={handleDeleteCriterion}
                    />
                  ))
                )}
              </div>
            ))
          ) : (
            assessment.criteria.map((criterion) => (
              <CriterionEditor
                key={criterion.id}
                criterion={criterion}
                assessmentId={assessment.id}
                gradingLevels={gradingLevels}
                onDelete={handleDeleteCriterion}
              />
            ))
          )}
        </div>

        {/* Overall Section */}
        <div className="bg-white rounded-xl border border-border shadow-sm overflow-hidden mt-12">
          <div className="p-6 bg-primary border-b border-primary/80">
            <h2 className="text-2xl font-serif font-bold text-white">Overall Evaluation</h2>
          </div>
          <div className="p-6 space-y-8">
            <div className="space-y-3">
              <Label className="text-base font-serif">Overall Grade</Label>
              <div className="flex flex-wrap gap-2">
                {OVERALL_GRADE_ORDER.map((val) => (
                  <GradePill
                    key={val}
                    value={val}
                    current={overallGrade}
                    onClick={handleOverallGradeChange}
                    config={OVERALL_GRADE_CONFIG}
                  />
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-3">
                <Label className="text-base font-semibold text-green-700">Key Strengths</Label>
                <Textarea
                  placeholder="Summarize the main positive observations..."
                  className="min-h-[150px] resize-y bg-green-50/30 border-green-100 p-4"
                  value={strengths}
                  onChange={(e) => setStrengths(e.target.value)}
                  onBlur={handleOverallBlur}
                />
              </div>
              <div className="space-y-3">
                <Label className="text-base font-serif text-amber-700">Areas for Improvement</Label>
                <Textarea
                  placeholder="Identify clear, actionable areas to develop..."
                  className="min-h-[150px] resize-y bg-amber-50/30 border-amber-100 p-4"
                  value={areasForImprovement}
                  onChange={(e) => setAreasForImprovement(e.target.value)}
                  onBlur={handleOverallBlur}
                />
              </div>
            </div>

            <div className="space-y-3 border-t border-border pt-6">
              <Label className="text-base font-serif">Overall Feedback Summary</Label>
              <Textarea
                placeholder="Final concluding remarks..."
                className="min-h-[150px] resize-y bg-muted/10 p-4"
                value={overallFeedback}
                onChange={(e) => setOverallFeedback(e.target.value)}
                onBlur={handleOverallBlur}
              />
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
