import { useState, type ChangeEvent, type DragEvent } from "react";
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

interface DraftCriterion {
  name: string;
  skill: string;
  descriptor: string;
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
  const [criteria, setCriteria] = useState<DraftCriterion[]>([
    { name: "", skill: "", descriptor: "" },
  ]);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  const handleDragStart = (i: number) => (e: DragEvent<HTMLDivElement>) => {
    setDragIndex(i);
    e.dataTransfer.effectAllowed = "move";
  };
  const handleDragOver = (i: number) => (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    if (dragOverIndex !== i) setDragOverIndex(i);
  };
  const handleDrop = (i: number) => (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (dragIndex === null || dragIndex === i) {
      setDragIndex(null);
      setDragOverIndex(null);
      return;
    }
    setCriteria((prev) => {
      const next = [...prev];
      const [moved] = next.splice(dragIndex, 1);
      next.splice(i, 0, moved);
      return next;
    });
    setDragIndex(null);
    setDragOverIndex(null);
  };
  const handleDragEnd = () => {
    setDragIndex(null);
    setDragOverIndex(null);
  };

  const reset = () => {
    setEditingId(null);
    setName("");
    setDescription("");
    setRole("");
    setCriteria([{ name: "", skill: "", descriptor: "" }]);
  };

  const duplicateFrom = (fw: {
    name: string;
    description: string;
    role?: string;
    criteria: Array<{ name: string; skill?: string; descriptor: string }>;
  }) => {
    setEditingId(null);
    setName(`${fw.name} (copy)`);
    setDescription(fw.description);
    setRole(fw.role ?? "");
    setCriteria(
      fw.criteria.length > 0
        ? fw.criteria.map((c) => ({ name: c.name, skill: c.skill ?? "", descriptor: c.descriptor }))
        : [{ name: "", skill: "", descriptor: "" }],
    );
    setOpen(true);
  };

  const editCustom = (fw: {
    id: string;
    name: string;
    description: string;
    role?: string;
    criteria: Array<{ name: string; skill?: string; descriptor: string }>;
  }) => {
    setEditingId(fw.id);
    setName(fw.name);
    setDescription(fw.description);
    setRole(fw.role ?? "");
    setCriteria(
      fw.criteria.length > 0
        ? fw.criteria.map((c) => ({ name: c.name, skill: c.skill ?? "", descriptor: c.descriptor }))
        : [{ name: "", skill: "", descriptor: "" }],
    );
    setOpen(true);
  };

  const addCriterion = () =>
    setCriteria((prev) => [...prev, { name: "", skill: "", descriptor: "" }]);

  const removeCriterion = (i: number) =>
    setCriteria((prev) => prev.filter((_, idx) => idx !== i));

  const updateCriterion = (i: number, key: keyof DraftCriterion, value: string) =>
    setCriteria((prev) =>
      prev.map((c, idx) => (idx === i ? { ...c, [key]: value } : c)),
    );

  const handleCreate = async () => {
    const trimmedName = name.trim();
    if (!trimmedName) {
      toast.error("Please enter a framework name");
      return;
    }
    const cleaned = criteria
      .map((c) => ({
        name: c.name.trim(),
        skill: c.skill.trim(),
        descriptor: c.descriptor.trim(),
        weight: 1,
      }))
      .filter((c) => c.name);
    if (cleaned.length === 0) {
      toast.error("Add at least one criterion");
      return;
    }
    try {
      const payload = {
        name: trimmedName,
        description: description.trim(),
        role: role,
        criteria: cleaned,
      };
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
              <Button>
                <Plus className="h-4 w-4 mr-2" /> New framework
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>{editingId ? "Edit framework" : "Create custom framework"}</DialogTitle>
                <DialogDescription>
                  {editingId
                    ? "Changes apply to future assessments. Existing assessments using this framework keep their original criteria."
                    : "Define a reusable set of criteria that evaluators can pick when starting an assessment."}
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-2">
                <div className="space-y-2">
                  <Label htmlFor="fw-name">Name</Label>
                  <Input
                    id="fw-name"
                    placeholder="e.g. B Diploma On-Field"
                    value={name}
                    onChange={(e: ChangeEvent<HTMLInputElement>) => setName(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="fw-desc">Description</Label>
                  <Textarea
                    id="fw-desc"
                    placeholder="Short summary of the role"
                    value={description}
                    onChange={(e: ChangeEvent<HTMLTextAreaElement>) => setDescription(e.target.value)}
                    rows={2}
                  />
                </div>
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
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <Label>Criteria</Label>
                    <Button type="button" variant="outline" size="sm" onClick={addCriterion}>
                      <Plus className="h-3 w-3 mr-1" /> Add criterion
                    </Button>
                  </div>
                  {criteria.map((c, i) => (
                    <div
                      key={i}
                      draggable
                      onDragStart={handleDragStart(i)}
                      onDragOver={handleDragOver(i)}
                      onDrop={handleDrop(i)}
                      onDragEnd={handleDragEnd}
                      className={`border rounded-md p-3 space-y-2 bg-muted/20 transition-colors ${
                        dragOverIndex === i && dragIndex !== i
                          ? "border-primary border-dashed"
                          : "border-border"
                      } ${dragIndex === i ? "opacity-50" : ""}`}
                    >
                      <div className="flex gap-2 items-start">
                        <div className="flex items-center self-stretch text-muted-foreground cursor-grab active:cursor-grabbing pr-1">
                          <GripVertical className="h-4 w-4" />
                        </div>
                        <Input
                          placeholder={`Criterion ${i + 1} name`}
                          value={c.name}
                          onChange={(e: ChangeEvent<HTMLInputElement>) => updateCriterion(i, "name", e.target.value)}
                          className="flex-1"
                        />
                        {criteria.length > 1 && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => removeCriterion(i)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                      <Input
                        placeholder="e.g. Communication: Listening"
                        value={c.skill}
                        onChange={(e: ChangeEvent<HTMLInputElement>) => updateCriterion(i, "skill", e.target.value)}
                        className="ml-7"
                      />
                      <Textarea
                        placeholder="What strong evidence looks like (descriptor)"
                        value={c.descriptor}
                        onChange={(e: ChangeEvent<HTMLTextAreaElement>) => updateCriterion(i, "descriptor", e.target.value)}
                        rows={2}
                        className="ml-7"
                      />
                    </div>
                  ))}
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setOpen(false)}>
                  Cancel
                </Button>
                <Button
                  onClick={handleCreate}
                  disabled={createFramework.isPending || updateFramework.isPending}
                >
                  {editingId
                    ? updateFramework.isPending
                      ? "Saving…"
                      : "Save changes"
                    : createFramework.isPending
                      ? "Creating…"
                      : "Create framework"}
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
          frameworks?.map((fw) => (
            <Card key={fw.id}>
              <CardHeader>
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <CardTitle className="flex items-center gap-2">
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
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => duplicateFrom(fw)}
                    >
                      <Copy className="h-4 w-4 mr-1" /> Duplicate
                    </Button>
                    {fw.isCustom && (
                      <>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => editCustom(fw)}
                        >
                          <Pencil className="h-4 w-4 mr-1" /> Edit
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDelete(fw.id, fw.name)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="text-sm text-muted-foreground mb-2">
                  {fw.criteria.length} criteria
                </div>
                <ul className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-1 text-sm">
                  {fw.criteria.map((c, idx) => (
                    <li key={idx} className="text-foreground/80">
                      • {c.name}{c.skill ? <span className="text-muted-foreground ml-1">— {c.skill}</span> : null}
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          ))
        )}
      </main>
    </div>
  );
}
