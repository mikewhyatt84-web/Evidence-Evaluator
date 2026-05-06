import { useState, type ChangeEvent } from "react";
import { Link } from "wouter";
import { ArrowLeft, Plus, Trash2, Sparkles, Lock, Copy, GripVertical, Pencil } from "lucide-react";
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

interface DraftDescriptor {
  text: string;
}

interface DraftSkill {
  name: string;
  evidenceDescription: string;
  descriptors: DraftDescriptor[];
}

function emptySkill(): DraftSkill {
  return { name: "", evidenceDescription: "", descriptors: [{ text: "" }] };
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
  const [skills, setSkills] = useState<DraftSkill[]>([emptySkill()]);

  const reset = () => {
    setEditingId(null);
    setName("");
    setDescription("");
    setRole("");
    setGradingScale(DEFAULT_GRADING_LEVELS);
    setSkills([emptySkill()]);
  };

  /* ---- grading scale helpers ---- */
  const addLevel = () => setGradingScale((p) => [...p, ""]);
  const removeLevel = (i: number) => setGradingScale((p) => p.filter((_, j) => j !== i));
  const updateLevel = (i: number, val: string) =>
    setGradingScale((p) => p.map((l, j) => (j === i ? val : l)));

  /* ---- skill-level helpers ---- */
  const addSkill = () => setSkills((p) => [...p, emptySkill()]);
  const removeSkill = (si: number) => setSkills((p) => p.filter((_, i) => i !== si));
  const updateSkillName = (si: number, val: string) =>
    setSkills((p) => p.map((s, i) => (i === si ? { ...s, name: val } : s)));
  const updateSkillEvidenceDescription = (si: number, val: string) =>
    setSkills((p) => p.map((s, i) => (i === si ? { ...s, evidenceDescription: val } : s)));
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

  /* ---- descriptor-level helpers ---- */
  const addDescriptor = (si: number) =>
    setSkills((p) =>
      p.map((s, i) => i === si ? { ...s, descriptors: [...s.descriptors, { text: "" }] } : s),
    );
  const removeDescriptor = (si: number, di: number) =>
    setSkills((p) =>
      p.map((s, i) =>
        i === si ? { ...s, descriptors: s.descriptors.filter((_, j) => j !== di) } : s,
      ),
    );
  const updateDescriptor = (si: number, di: number, val: string) =>
    setSkills((p) =>
      p.map((s, i) =>
        i === si
          ? { ...s, descriptors: s.descriptors.map((d, j) => (j === di ? { text: val } : d)) }
          : s,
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
    const grouped: Record<string, { descs: DraftDescriptor[]; evidenceDescription: string }> = {};
    for (const c of fw.criteria) {
      const sn = c.skill ?? "";
      if (!grouped[sn]) grouped[sn] = { descs: [], evidenceDescription: c.descriptor !== c.name ? c.descriptor : "" };
      grouped[sn].descs.push({ text: c.name });
    }
    const draftSkills: DraftSkill[] =
      Object.keys(grouped).length > 0
        ? Object.entries(grouped).map(([sn, { descs, evidenceDescription }]) => ({
            name: sn,
            evidenceDescription,
            descriptors: descs,
          }))
        : [emptySkill()];

    setEditingId(id);
    setName(id ? fw.name : `${fw.name} (copy)`);
    setDescription(fw.description);
    setRole(fw.role ?? "");
    setGradingScale(
      fw.gradingLevels && fw.gradingLevels.length > 0
        ? fw.gradingLevels
        : DEFAULT_GRADING_LEVELS,
    );
    setSkills(draftSkills);
    setOpen(true);
  };

  /* ---- save ---- */
  const handleSave = async () => {
    const trimmedName = name.trim();
    if (!trimmedName) { toast.error("Please enter a framework name"); return; }
    const levels = gradingScale.map((l) => l.trim()).filter(Boolean);
    if (levels.length < 2) { toast.error("Add at least 2 grading scale levels"); return; }

    const flatCriteria = skills.flatMap((s) =>
      s.descriptors
        .map((d) => ({
          name: d.text.trim(),
          skill: s.name.trim(),
          descriptor: s.evidenceDescription.trim() || d.text.trim(),
          weight: 1,
        }))
        .filter((c) => c.name),
    );
    if (flatCriteria.length === 0) { toast.error("Add at least one evidence descriptor"); return; }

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
                    : "Define a grading scale, then add skills and their evidence descriptors."}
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
                        Levels evaluators will choose from for each descriptor (highest → lowest)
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
                          placeholder={`Level ${i + 1}`}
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

                {/* Skills + Descriptors */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <Label>Skills</Label>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Add skills, then write evidence descriptors under each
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
                          placeholder={`Skill name (e.g. Communication: Non-Verbal)`}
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

                      {/* Evidence Description for this skill */}
                      <div className="px-3 py-2.5 border-b border-border/40 bg-blue-50/40">
                        <label className="text-xs font-medium text-blue-700 mb-1 block">
                          Evidence Description
                        </label>
                        <Textarea
                          placeholder="Describe what observable evidence looks like for this skill (guides the evaluator during observation)…"
                          value={skill.evidenceDescription}
                          onChange={(e: ChangeEvent<HTMLTextAreaElement>) =>
                            updateSkillEvidenceDescription(si, e.target.value)
                          }
                          rows={2}
                          className="text-sm resize-none border-blue-200 bg-white focus-visible:ring-blue-300"
                        />
                      </div>

                      {/* Evidence Descriptors */}
                      <div className="divide-y divide-border/40">
                        {skill.descriptors.map((d, di) => (
                          <div key={di} className="flex items-center gap-2 px-3 py-2">
                            <GripVertical className="h-4 w-4 text-muted-foreground shrink-0" />
                            <Input
                              placeholder={`Evidence descriptor ${di + 1} (what strong evidence looks like)`}
                              value={d.text}
                              onChange={(e: ChangeEvent<HTMLInputElement>) => updateDescriptor(si, di, e.target.value)}
                              className="flex-1 text-sm"
                            />
                            {skill.descriptors.length > 1 && (
                              <Button type="button" variant="ghost" size="icon" className="h-7 w-7 shrink-0"
                                onClick={() => removeDescriptor(si, di)}>
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            )}
                          </div>
                        ))}
                      </div>

                      {/* Add descriptor */}
                      <div className="px-3 py-1.5 border-t border-border/40">
                        <Button type="button" variant="ghost" size="sm"
                          className="w-full text-muted-foreground text-xs h-7"
                          onClick={() => addDescriptor(si)}>
                          <Plus className="h-3 w-3 mr-1" /> Add descriptor
                        </Button>
                      </div>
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
            const bySkill: Record<string, string[]> = {};
            for (const c of fw.criteria) {
              const key = c.skill ?? "";
              if (!bySkill[key]) bySkill[key] = [];
              bySkill[key].push(c.name);
            }
            const skillGroups = Object.entries(bySkill);
            const hasSkills = skillGroups.some(([sk]) => sk);
            const levels = fw.gradingLevels ?? [];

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
                  {hasSkills ? (
                    <div className="space-y-3">
                      {skillGroups.map(([skillName, names]) => (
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
