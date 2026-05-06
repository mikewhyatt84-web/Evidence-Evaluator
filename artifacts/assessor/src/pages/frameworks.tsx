import { useState, type ChangeEvent } from "react";
import { Link } from "wouter";
import { ArrowLeft, Plus, Trash2, Sparkles, Lock, Copy, Pencil } from "lucide-react";
import {
  useListFrameworks,
  useCreateFramework,
  useUpdateFramework,
  useDeleteFramework,
  getListFrameworksQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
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
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

const ROLE_OPTIONS = [
  "Leader",
  "Manager",
  "Technician",
  "Teacher - Field",
  "Teacher - Classroom",
  "Mentor",
  "Assessor",
];

const DEFAULT_GRADING_LEVELS = [
  "Highly Proficient",
  "Competent",
  "Developing",
  "Needs Improvement",
];

interface DraftSkill {
  name: string;
  rubric: Record<string, string>; // grade level label → description
}

function emptySkill(levels: string[]): DraftSkill {
  return { name: "", rubric: Object.fromEntries(levels.map((l) => [l, ""])) };
}

export default function FrameworksPage() {
  const qc = useQueryClient();
  const { data: frameworks, isLoading } = useListFrameworks();
  const createFramework = useCreateFramework();
  const updateFramework = useUpdateFramework();
  const deleteFramework = useDeleteFramework();

  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [role, setRole] = useState("");
  const [gradingScale, setGradingScale] = useState<string[]>(DEFAULT_GRADING_LEVELS);
  const [skills, setSkills] = useState<DraftSkill[]>([emptySkill(DEFAULT_GRADING_LEVELS)]);

  const reset = () => {
    setEditingId(null);
    setName("");
    setDescription("");
    setRole("");
    setGradingScale(DEFAULT_GRADING_LEVELS);
    setSkills([emptySkill(DEFAULT_GRADING_LEVELS)]);
  };

  /* ---- grading scale helpers (sync rubric keys on each change) ---- */
  const addLevel = () => {
    const newLabel = "";
    setGradingScale((p) => [...p, newLabel]);
    setSkills((p) => p.map((s) => ({ ...s, rubric: { ...s.rubric, [newLabel]: "" } })));
  };

  const removeLevel = (i: number) => {
    const label = gradingScale[i];
    setGradingScale((p) => p.filter((_, j) => j !== i));
    setSkills((p) =>
      p.map((s) => {
        const r = { ...s.rubric };
        delete r[label];
        return { ...s, rubric: r };
      }),
    );
  };

  const updateLevel = (i: number, val: string) => {
    const oldLabel = gradingScale[i];
    setGradingScale((p) => p.map((l, j) => (j === i ? val : l)));
    setSkills((p) =>
      p.map((s) => {
        const r: Record<string, string> = {};
        for (const [k, v] of Object.entries(s.rubric)) {
          r[k === oldLabel ? val : k] = v;
        }
        return { ...s, rubric: r };
      }),
    );
  };

  /* ---- skill helpers ---- */
  const addSkill = () => setSkills((p) => [...p, emptySkill(gradingScale)]);
  const removeSkill = (si: number) => setSkills((p) => p.filter((_, i) => i !== si));
  const updateSkillName = (si: number, val: string) =>
    setSkills((p) => p.map((s, i) => (i === si ? { ...s, name: val } : s)));
  const moveSkillUp = (si: number) => {
    if (si === 0) return;
    setSkills((p) => { const n = [...p]; [n[si - 1], n[si]] = [n[si], n[si - 1]]; return n; });
  };
  const moveSkillDown = (si: number) => {
    setSkills((p) => {
      if (si >= p.length - 1) return p;
      const n = [...p]; [n[si], n[si + 1]] = [n[si + 1], n[si]]; return n;
    });
  };
  const updateRubric = (si: number, level: string, val: string) =>
    setSkills((p) =>
      p.map((s, i) =>
        i === si ? { ...s, rubric: { ...s.rubric, [level]: val } } : s,
      ),
    );

  /* ---- populate modal for duplicate / edit ---- */
  const openFromFramework = (
    id: string | null,
    fw: {
      name: string;
      description: string;
      role?: string;
      gradingLevels?: string[];
      criteria: Array<{ name: string; skill?: string; descriptor: string }>;
    },
  ) => {
    const fwLevels =
      fw.gradingLevels && fw.gradingLevels.length > 0
        ? fw.gradingLevels
        : DEFAULT_GRADING_LEVELS;

    const grouped: Record<string, Record<string, string>> = {};
    for (const c of fw.criteria) {
      const sn = c.skill ?? "";
      if (!grouped[sn]) grouped[sn] = {};
      grouped[sn][c.name] = c.descriptor;
    }

    const draftSkills: DraftSkill[] =
      Object.keys(grouped).length > 0
        ? Object.entries(grouped).map(([sn, rubricFromCriteria]) => ({
            name: sn,
            rubric: Object.fromEntries(fwLevels.map((l) => [l, rubricFromCriteria[l] ?? ""])),
          }))
        : [emptySkill(fwLevels)];

    setEditingId(id);
    setName(id ? fw.name : `${fw.name} (copy)`);
    setDescription(fw.description);
    setRole(fw.role ?? "");
    setGradingScale(fwLevels);
    setSkills(draftSkills);
    setOpen(true);
  };

  /* ---- save ---- */
  const handleSave = async () => {
    const trimmedName = name.trim();
    if (!trimmedName) { toast.error("Please enter a framework name"); return; }
    const levels = gradingScale.map((l) => l.trim()).filter(Boolean);
    if (levels.length < 2) { toast.error("Add at least 2 grading scale levels"); return; }

    const skillsWithoutDescriptions = skills.filter(
      (s) => !Object.values(s.rubric).some((v) => v.trim()),
    );
    if (skillsWithoutDescriptions.length > 0) {
      toast.error("Each skill needs at least one rubric description");
      return;
    }

    const flatCriteria = skills.flatMap((s) =>
      levels
        .filter((level) => s.rubric[level]?.trim())
        .map((level) => ({
          name: level,
          skill: s.name.trim(),
          descriptor: s.rubric[level].trim(),
          weight: levels.length - levels.indexOf(level),
        })),
    );
    if (flatCriteria.length === 0) { toast.error("Add at least one rubric description"); return; }

    const payload = {
      name: trimmedName,
      description: description.trim(),
      role,
      gradingLevels: levels,
      criteria: flatCriteria,
    };
    try {
      if (editingId) {
        await updateFramework.mutateAsync({ id: editingId, data: payload });
        toast.success("Framework updated");
      } else {
        await createFramework.mutateAsync({ data: payload });
        toast.success("Framework created");
      }
      qc.invalidateQueries({ queryKey: getListFrameworksQueryKey() });
      setOpen(false);
      reset();
    } catch {
      toast.error(editingId ? "Failed to update framework" : "Failed to create framework");
    }
  };

  const handleDelete = async (id: string, fname: string) => {
    if (!confirm(`Delete "${fname}"? This cannot be undone.`)) return;
    try {
      await deleteFramework.mutateAsync({ id });
      toast.success("Framework deleted");
      qc.invalidateQueries({ queryKey: getListFrameworksQueryKey() });
    } catch {
      toast.error("Failed to delete framework");
    }
  };

  const isSaving = createFramework.isPending || updateFramework.isPending;

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-10 bg-background/80 backdrop-blur-md border-b border-border/50">
        <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link href="/">
              <Button variant="ghost" size="sm">
                <ArrowLeft className="h-4 w-4 mr-2" /> Dashboard
              </Button>
            </Link>
            <h1 className="text-xl font-semibold">Frameworks</h1>
          </div>

          <Dialog open={open} onOpenChange={(o: boolean) => { setOpen(o); if (!o) reset(); }}>
            <DialogTrigger asChild>
              <Button><Plus className="h-4 w-4 mr-2" /> New framework</Button>
            </DialogTrigger>

            <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>{editingId ? "Edit framework" : "Create custom framework"}</DialogTitle>
                <DialogDescription>
                  {editingId
                    ? "Changes apply to future assessments only."
                    : "Define a grading scale, then add skills with rubric descriptions for each level."}
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-6 py-2">
                {/* Name */}
                <div className="space-y-2">
                  <Label htmlFor="fw-name">Name</Label>
                  <Input
                    id="fw-name"
                    placeholder="e.g. Coach Developer C Diploma Assessment"
                    value={name}
                    onChange={(e: ChangeEvent<HTMLInputElement>) => setName(e.target.value)}
                  />
                </div>

                {/* Role */}
                <div className="space-y-2">
                  <Label htmlFor="fw-role">Role</Label>
                  <Select value={role} onValueChange={setRole}>
                    <SelectTrigger id="fw-role" className="w-full">
                      <SelectValue placeholder="Select a role" />
                    </SelectTrigger>
                    <SelectContent>
                      {ROLE_OPTIONS.map((r) => (
                        <SelectItem key={r} value={r}>{r}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Description */}
                <div className="space-y-2">
                  <Label htmlFor="fw-desc">Description</Label>
                  <Textarea
                    id="fw-desc"
                    placeholder="Short summary of the framework"
                    value={description}
                    onChange={(e: ChangeEvent<HTMLTextAreaElement>) => setDescription(e.target.value)}
                    rows={2}
                  />
                </div>

                {/* Grading Scale */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <Label>Grading Scale</Label>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Levels used to grade each skill (highest → lowest). Define these first.
                      </p>
                    </div>
                    <Button type="button" variant="outline" size="sm" onClick={addLevel}>
                      <Plus className="h-3 w-3 mr-1" /> Add level
                    </Button>
                  </div>
                  <div className="border border-border rounded-lg divide-y divide-border/60">
                    {gradingScale.map((level, i) => (
                      <div key={i} className="flex items-center gap-2 px-3 py-2">
                        <span className="text-xs text-muted-foreground w-5 shrink-0 text-right">{i + 1}</span>
                        <Input
                          placeholder={`Level ${i + 1} (e.g. Highly Proficient)`}
                          value={level}
                          onChange={(e: ChangeEvent<HTMLInputElement>) => updateLevel(i, e.target.value)}
                          className="flex-1 h-8 text-sm border-0 shadow-none focus-visible:ring-0 bg-transparent px-1"
                        />
                        {gradingScale.length > 2 && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 shrink-0"
                            onClick={() => removeLevel(i)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Skills + Rubric */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <Label>Skills</Label>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        For each skill, write a description per grading level
                      </p>
                    </div>
                    <Button type="button" variant="outline" size="sm" onClick={addSkill}>
                      <Plus className="h-3 w-3 mr-1" /> Add skill
                    </Button>
                  </div>

                  {skills.map((skill, si) => (
                    <div key={si} className="border border-border rounded-lg overflow-hidden">
                      {/* Skill header */}
                      <div className="flex items-center gap-2 bg-muted/40 px-3 py-2 border-b border-border">
                        <div className="flex flex-col gap-0.5 text-muted-foreground shrink-0">
                          <button type="button" onClick={() => moveSkillUp(si)} disabled={si === 0}
                            className="disabled:opacity-30 hover:text-foreground leading-none text-xs">▲</button>
                          <button type="button" onClick={() => moveSkillDown(si)} disabled={si === skills.length - 1}
                            className="disabled:opacity-30 hover:text-foreground leading-none text-xs">▼</button>
                        </div>
                        <Input
                          placeholder="Skill name (e.g. Communication: Non-Verbal)"
                          value={skill.name}
                          onChange={(e: ChangeEvent<HTMLInputElement>) => updateSkillName(si, e.target.value)}
                          className="flex-1 h-8 text-sm font-medium bg-transparent border-0 shadow-none focus-visible:ring-0 px-0"
                        />
                        {skills.length > 1 && (
                          <Button type="button" variant="ghost" size="icon" className="h-7 w-7 shrink-0"
                            onClick={() => removeSkill(si)}>
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>

                      {/* Rubric rows — one per grading level */}
                      {gradingScale.length === 0 ? (
                        <div className="px-4 py-3 text-xs text-muted-foreground italic">
                          Add grading scale levels above first.
                        </div>
                      ) : (
                        <div className="divide-y divide-border/40">
                          {gradingScale.map((level, li) => (
                            <div key={li} className="flex items-stretch">
                              {/* Level label */}
                              <div className="w-40 shrink-0 px-3 py-2.5 bg-muted/20 border-r border-border/40 flex items-start">
                                <span className="text-xs font-semibold text-foreground/70 leading-snug pt-0.5">
                                  {level || `Level ${li + 1}`}
                                </span>
                              </div>
                              {/* Description textarea */}
                              <Textarea
                                placeholder={`What ${level || `Level ${li + 1}`} looks like for this skill…`}
                                value={skill.rubric[level] ?? ""}
                                onChange={(e: ChangeEvent<HTMLTextAreaElement>) =>
                                  updateRubric(si, level, e.target.value)
                                }
                                rows={2}
                                className="flex-1 text-sm resize-none border-0 shadow-none focus-visible:ring-0 bg-transparent rounded-none px-3 py-2.5 min-h-[4rem]"
                              />
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <DialogFooter>
                <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
                <Button onClick={handleSave} disabled={isSaving}>
                  {editingId
                    ? isSaving ? "Saving…" : "Save changes"
                    : isSaving ? "Creating…" : "Create framework"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-6 py-8 space-y-4">
        {isLoading ? (
          <div className="space-y-3">
            <Skeleton className="h-32 w-full" />
            <Skeleton className="h-32 w-full" />
          </div>
        ) : (
          frameworks?.map((fw) => {
            const levels = fw.gradingLevels ?? [];
            const isRubric = levels.length > 0 && fw.criteria.every((c) => levels.includes(c.name));

            // Group by skill
            const bySkill: Record<string, string[]> = {};
            for (const c of fw.criteria) {
              const key = c.skill ?? "";
              if (!bySkill[key]) bySkill[key] = [];
              bySkill[key].push(c.name);
            }
            const skillNames = Object.keys(bySkill).filter(Boolean);

            return (
              <Card key={fw.id}>
                <CardHeader>
                  <div className="flex items-start justify-between gap-4">
                    <div className="space-y-1 flex-1">
                      <CardTitle className="flex items-center gap-2 flex-wrap">
                        {fw.name}
                        {fw.isCustom ? (
                          <Badge variant="secondary" className="gap-1">
                            <Sparkles className="h-3 w-3" /> Custom
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="gap-1">
                            <Lock className="h-3 w-3" /> Built-in
                          </Badge>
                        )}
                        {fw.role && (
                          <Badge variant="outline" className="gap-1 border-primary/40 bg-primary/5 text-primary">
                            {fw.role}
                          </Badge>
                        )}
                      </CardTitle>
                      <CardDescription>{fw.description}</CardDescription>
                      {levels.length > 0 && (
                        <div className="flex items-center gap-1.5 flex-wrap pt-1">
                          <span className="text-xs text-muted-foreground">Scale:</span>
                          {levels.map((l, i) => (
                            <Badge key={i} variant="outline" className="text-xs px-2 py-0">{l}</Badge>
                          ))}
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <Button variant="ghost" size="sm" onClick={() => openFromFramework(null, fw)}>
                        <Copy className="h-4 w-4 mr-1" /> Duplicate
                      </Button>
                      {fw.isCustom && (
                        <>
                          <Button variant="ghost" size="sm" onClick={() => openFromFramework(fw.id, fw)}>
                            <Pencil className="h-4 w-4 mr-1" /> Edit
                          </Button>
                          <Button variant="ghost" size="icon" onClick={() => handleDelete(fw.id, fw.name)}>
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  {isRubric ? (
                    <div className="space-y-1">
                      <p className="text-xs text-muted-foreground mb-2">
                        {skillNames.length} skill{skillNames.length !== 1 ? "s" : ""} · rubric grading
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {skillNames.map((sn) => (
                          <span
                            key={sn}
                            className="text-sm px-2.5 py-0.5 rounded-full bg-muted border border-border text-foreground/80"
                          >
                            {sn}
                          </span>
                        ))}
                      </div>
                    </div>
                  ) : skillNames.length > 0 ? (
                    <div className="space-y-3">
                      {Object.entries(bySkill).map(([skillName, names]) => (
                        <div key={skillName}>
                          {skillName && (
                            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-1">
                              {skillName}
                            </p>
                          )}
                          <ul className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-0.5 text-sm ml-2">
                            {names.map((n, idx) => (
                              <li key={idx} className="text-foreground/80 truncate">• {n}</li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <>
                      <div className="text-sm text-muted-foreground mb-2">
                        {fw.criteria.length} criteria
                      </div>
                      <ul className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-1 text-sm">
                        {fw.criteria.map((c, idx) => (
                          <li key={idx} className="text-foreground/80">• {c.name}</li>
                        ))}
                      </ul>
                    </>
                  )}
                </CardContent>
              </Card>
            );
          })
        )}
      </main>
    </div>
  );
}
