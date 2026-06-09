import { useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "wouter";
import { useClerk, useUser } from "@clerk/react";
import { format } from "date-fns";
import {
  ArrowLeft,
  LogOut,
  ShieldCheck,
  ShieldOff,
  User as UserIcon,
  ArrowRightLeft,
  Loader2,
  AlertCircle,
  UserPlus,
  Trash2,
  Pencil,
  MapPin,
  BookOpen,
  Check,
  ChevronsUpDown,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useToast } from "@/hooks/use-toast";
import { useMe } from "@/hooks/use-me";
import {
  useAdminUsers,
  useUpdateAdminUser,
  useUserAssessments,
  useReassignAssessment,
  useBulkReassignAssessments,
  useCreateUser,
  useDeleteUser,
  useResendInvitation,
  type AdminUser,
  type UserRole,
} from "@/hooks/use-admin";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const ROLE_OPTIONS: { value: UserRole; label: string }[] = [
  { value: "admin", label: "Admin" },
  { value: "master_coach_developer", label: "Master Coach Developer" },
  { value: "coach_developer", label: "Coach Developer" },
  { value: "learning_facilitator", label: "Learning Facilitator" },
];

const CANADIAN_PROVINCES = [
  "Alberta",
  "British Columbia",
  "Manitoba",
  "New Brunswick",
  "Newfoundland and Labrador",
  "Northwest Territories",
  "Nova Scotia",
  "Nunavut",
  "Ontario",
  "Prince Edward Island",
  "Quebec",
  "Saskatchewan",
  "Yukon",
];

const COURSES = [
  "Active Start",
  "Fundamentals",
  "Learning to Train",
  "Soccer for Life",
  "Children's Diploma",
  "Goalkeeper Diploma",
  "C Diploma",
  "B Diploma",
  "A Diploma",
  "Pro Diploma",
];

function roleLabel(role: UserRole | null | undefined, isAdmin: boolean): string {
  if (role) return ROLE_OPTIONS.find((r) => r.value === role)?.label ?? role;
  return isAdmin ? "Admin" : "Evaluator";
}

function userLabel(u: AdminUser | null | undefined): string {
  if (!u) return "Unassigned";
  return u.name || u.email || u.id.slice(0, 10);
}

function StatusBadge({ status }: { status: string }) {
  if (status === "complete") {
    return (
      <Badge
        variant="secondary"
        className="bg-emerald-100 text-emerald-800 hover:bg-emerald-100"
      >
        Complete
      </Badge>
    );
  }
  return (
    <Badge
      variant="secondary"
      className="bg-amber-100 text-amber-800 hover:bg-amber-100"
    >
      Draft
    </Badge>
  );
}

// ---------------------------------------------------------------------------
// MultiSelect
// ---------------------------------------------------------------------------

function MultiSelect({
  options,
  value,
  onChange,
  placeholder,
  className,
}: {
  options: string[];
  value: string[];
  onChange: (value: string[]) => void;
  placeholder?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);

  const toggle = (option: string) => {
    onChange(
      value.includes(option)
        ? value.filter((v) => v !== option)
        : [...value, option],
    );
  };

  const label =
    value.length === 0
      ? (placeholder ?? "Select…")
      : value.length === 1
        ? value[0]
        : `${value.length} selected`;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className={cn("justify-between font-normal", className)}
        >
          <span className="truncate">{label}</span>
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        className="p-1 w-[var(--radix-popover-trigger-width)] max-h-72 overflow-y-auto"
        align="start"
      >
        {value.length > 0 && (
          <button
            onClick={() => onChange([])}
            className="w-full text-left px-2 py-1.5 text-xs text-muted-foreground hover:bg-muted/50 rounded mb-1"
          >
            Clear selection
          </button>
        )}
        {options.map((option) => {
          const selected = value.includes(option);
          return (
            <button
              key={option}
              onClick={() => toggle(option)}
              className="w-full flex items-center gap-2 px-2 py-1.5 text-sm hover:bg-muted/50 rounded text-left"
            >
              <div
                className={cn(
                  "w-4 h-4 rounded border flex items-center justify-center shrink-0",
                  selected ? "bg-primary border-primary" : "border-border",
                )}
              >
                {selected && <Check className="w-3 h-3 text-white" />}
              </div>
              {option}
            </button>
          );
        })}
      </PopoverContent>
    </Popover>
  );
}

// ---------------------------------------------------------------------------
// User Profile Sheet
// ---------------------------------------------------------------------------

function UserProfileSheet({
  user,
  meId,
  onClose,
}: {
  user: AdminUser | null;
  meId: string | undefined;
  onClose: () => void;
}) {
  const { toast } = useToast();
  const updateUser = useUpdateAdminUser();
  const deleteUserMutation = useDeleteUser();
  const resendInvitation = useResendInvitation();
  const { data: assignments, isLoading: loadingAssignments } =
    useUserAssessments(user?.id ?? null);

  const [editName, setEditName] = useState("");
  const [editRole, setEditRole] = useState<UserRole | "">("");
  const [editProvince, setEditProvince] = useState("");
  const [editCourses, setEditCourses] = useState<string[]>([]);
  const [profileDirty, setProfileDirty] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(false);

  useEffect(() => {
    if (user) {
      setEditName(user.name ?? "");
      setEditRole(user.role ?? "");
      setEditProvince(user.province ?? "");
      setEditCourses(user.courses ?? []);
      setProfileDirty(false);
    }
  }, [user?.id]);

  const isSelf = user?.id === meId;

  const handleProfileSave = () => {
    if (!user) return;
    updateUser.mutate(
      {
        id: user.id,
        name: editName.trim() || undefined,
        role: (editRole as UserRole) || undefined,
        province: editProvince || null,
        courses: editCourses,
      },
      {
        onSuccess: () => {
          toast({ title: "Profile saved" });
          setProfileDirty(false);
        },
        onError: (err: Error) => {
          toast({
            title: "Save failed",
            description: err.message,
            variant: "destructive",
          });
        },
      },
    );
  };

  const handleToggleAdmin = () => {
    if (!user) return;
    updateUser.mutate(
      { id: user.id, isAdmin: !user.isAdmin },
      {
        onSuccess: () => {
          toast({
            title: user.isAdmin ? "Admin role removed" : "Promoted to admin",
          });
        },
        onError: (err: Error) => {
          toast({
            title: "Update failed",
            description: err.message,
            variant: "destructive",
          });
        },
      },
    );
  };

  const handleDelete = () => {
    if (!user) return;
    deleteUserMutation.mutate(user.id, {
      onSuccess: () => {
        toast({
          title: "User removed",
          description: `${userLabel(user)} has been removed.${user.assessmentCount > 0 ? ` Their ${user.assessmentCount} assessment${user.assessmentCount === 1 ? " is" : "s are"} now unassigned.` : ""}`,
        });
        setDeleteConfirm(false);
        onClose();
      },
      onError: (err: Error) => {
        toast({
          title: "Could not remove user",
          description: err.message,
          variant: "destructive",
        });
        setDeleteConfirm(false);
      },
    });
  };

  return (
    <>
      <Sheet open={!!user} onOpenChange={(open) => !open && onClose()}>
        <SheetContent className="w-full sm:max-w-lg overflow-y-auto flex flex-col gap-0 p-0">
          {user && (
            <>
              <SheetHeader className="px-6 pt-6 pb-4 border-b border-border/50">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-full bg-primary/10 text-primary flex items-center justify-center text-lg font-semibold shrink-0">
                    {(user.name || user.email || "?").slice(0, 1).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <SheetTitle className="text-left truncate">
                      {user.name || (
                        <span className="text-muted-foreground italic font-normal">
                          No name
                        </span>
                      )}
                    </SheetTitle>
                    <SheetDescription className="text-left truncate">
                      {user.email || "No email"}
                    </SheetDescription>
                  </div>
                </div>
              </SheetHeader>

              <div className="flex-1 flex flex-col divide-y divide-border/50">
                {/* Profile fields */}
                <div className="px-6 py-5 flex flex-col gap-4">
                  <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                    <Pencil className="w-3.5 h-3.5" />
                    Profile
                  </h3>

                  <div className="flex flex-col gap-1.5">
                    <Label>Name</Label>
                    <Input
                      value={editName}
                      onChange={(e) => {
                        setEditName(e.target.value);
                        setProfileDirty(true);
                      }}
                      placeholder="Full name"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="flex flex-col gap-1.5">
                      <Label>Role</Label>
                      <Select
                        value={editRole}
                        onValueChange={(v) => {
                          setEditRole(v as UserRole);
                          setProfileDirty(true);
                        }}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select role…" />
                        </SelectTrigger>
                        <SelectContent>
                          {ROLE_OPTIONS.map((o) => (
                            <SelectItem key={o.value} value={o.value}>
                              {o.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <Label>Province</Label>
                      <Select
                        value={editProvince || "__none__"}
                        onValueChange={(v) => {
                          setEditProvince(v === "__none__" ? "" : v);
                          setProfileDirty(true);
                        }}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select province…" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="__none__">None</SelectItem>
                          {CANADIAN_PROVINCES.map((p) => (
                            <SelectItem key={p} value={p}>
                              {p}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <Label>Courses</Label>
                    <MultiSelect
                      options={COURSES}
                      value={editCourses}
                      onChange={(v) => {
                        setEditCourses(v);
                        setProfileDirty(true);
                      }}
                      placeholder="No courses selected"
                      className="w-full"
                    />
                    {editCourses.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-1">
                        {editCourses.map((c) => (
                          <Badge
                            key={c}
                            variant="secondary"
                            className="text-xs gap-1"
                          >
                            {c}
                          </Badge>
                        ))}
                      </div>
                    )}
                  </div>

                  {profileDirty && (
                    <div className="flex justify-end gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setEditName(user.name ?? "");
                          setEditRole(user.role ?? "");
                          setEditProvince(user.province ?? "");
                          setEditCourses(user.courses ?? []);
                          setProfileDirty(false);
                        }}
                        disabled={updateUser.isPending}
                      >
                        Cancel
                      </Button>
                      <Button
                        size="sm"
                        onClick={handleProfileSave}
                        disabled={updateUser.isPending}
                        className="gap-1.5"
                      >
                        {updateUser.isPending ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : null}
                        Save changes
                      </Button>
                    </div>
                  )}
                </div>

                {/* Admin access */}
                <div className="px-6 py-5 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold text-foreground">
                      Admin access
                    </p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Admins can see all assessments and manage frameworks.
                    </p>
                  </div>
                  <Button
                    variant={user.isAdmin ? "outline" : "default"}
                    size="sm"
                    className={
                      user.isAdmin
                        ? "gap-1.5 border-amber-300 text-amber-700 hover:bg-amber-50"
                        : "gap-1.5"
                    }
                    disabled={isSelf || updateUser.isPending}
                    onClick={handleToggleAdmin}
                  >
                    {user.isAdmin ? (
                      <>
                        <ShieldOff className="w-3.5 h-3.5" />
                        Remove
                      </>
                    ) : (
                      <>
                        <ShieldCheck className="w-3.5 h-3.5" />
                        Make admin
                      </>
                    )}
                  </Button>
                </div>

                {/* Resend invitation */}
                <div className="px-6 py-5 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold text-foreground">
                      Invitation email
                    </p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Resend the invitation if they haven't received it or need a new link.
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-1.5 shrink-0"
                    disabled={resendInvitation.isPending}
                    onClick={() => {
                      if (!user) return;
                      resendInvitation.mutate(user.id, {
                        onSuccess: (result) => {
                          toast({
                            title: "Email sent",
                            description:
                              result.type === "invitation"
                                ? `A new invitation link has been sent to ${user.email}.`
                                : `${user.email} already has an account — a sign-in link has been sent.`,
                          });
                        },
                        onError: (err: Error) => {
                          toast({
                            title: "Could not send email",
                            description: err.message,
                            variant: "destructive",
                          });
                        },
                      });
                    }}
                  >
                    {resendInvitation.isPending ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <UserPlus className="w-3.5 h-3.5" />
                    )}
                    Resend
                  </Button>
                </div>

                {/* Assessments */}
                <div className="px-6 py-5 flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-foreground">
                      Assessments
                    </h3>
                    <span className="text-xs text-muted-foreground">
                      {user.completeCount} complete · {user.draftCount} draft
                    </span>
                  </div>

                  {loadingAssignments ? (
                    <div className="flex flex-col gap-2">
                      <Skeleton className="h-10 w-full" />
                      <Skeleton className="h-10 w-full" />
                    </div>
                  ) : !assignments?.length ? (
                    <p className="text-sm text-muted-foreground text-center py-4">
                      No assessments yet.
                    </p>
                  ) : (
                    <ul className="border border-border/60 rounded-lg divide-y divide-border/50 max-h-64 overflow-y-auto">
                      {assignments.map((a) => (
                        <li
                          key={a.id}
                          className="px-3 py-2.5 flex items-center justify-between gap-3 text-sm"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="font-medium text-foreground truncate">
                              {a.subjectName}
                            </div>
                            <div className="text-xs text-muted-foreground truncate">
                              {a.frameworkName} ·{" "}
                              {format(new Date(a.date), "MMM d, yyyy")}
                            </div>
                          </div>
                          <StatusBadge status={a.status} />
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {/* Danger zone */}
                {!isSelf && (
                  <div className="px-6 py-5 flex items-center justify-between gap-4">
                    <div>
                      <p className="text-sm font-semibold text-destructive">
                        Remove user
                      </p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Permanently removes them from the system.
                        {user.assessmentCount > 0 &&
                          ` Their ${user.assessmentCount} assessment${user.assessmentCount === 1 ? "" : "s"} will become unassigned.`}
                      </p>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      className="gap-1.5 border-destructive/40 text-destructive hover:bg-destructive/10"
                      onClick={() => setDeleteConfirm(true)}
                      disabled={deleteUserMutation.isPending}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Remove
                    </Button>
                  </div>
                )}
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>

      <AlertDialog open={deleteConfirm} onOpenChange={setDeleteConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove {userLabel(user)}?</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-2">
                <p>
                  This will permanently remove{" "}
                  <strong>{userLabel(user)}</strong> from the system.
                </p>
                {(user?.assessmentCount ?? 0) > 0 && (
                  <p className="text-amber-700 font-medium">
                    Their {user!.assessmentCount} assessment
                    {user!.assessmentCount === 1 ? "" : "s"} will become
                    unassigned.
                  </p>
                )}
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteUserMutation.isPending}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                handleDelete();
              }}
              disabled={deleteUserMutation.isPending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteUserMutation.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                "Remove user"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

// ---------------------------------------------------------------------------
// Add User Form
// ---------------------------------------------------------------------------

const EMPTY_FORM = {
  email: "",
  name: "",
  role: "" as UserRole | "",
  province: "",
  courses: [] as string[],
};

function AddUserCard() {
  const { toast } = useToast();
  const createUser = useCreateUser();
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState<
    Partial<Record<"email" | "name" | "role", string>>
  >({});

  function validate() {
    const next: Partial<Record<"email" | "name" | "role", string>> = {};
    if (
      !form.email.trim() ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())
    ) {
      next.email = "A valid email is required";
    }
    if (!form.name.trim()) next.name = "Name is required";
    if (!form.role) next.role = "Select a role";
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!validate()) return;
    createUser.mutate(
      {
        email: form.email.trim(),
        name: form.name.trim(),
        role: form.role as UserRole,
        province: form.province || undefined,
        courses: form.courses.length > 0 ? form.courses : undefined,
      },
      {
        onSuccess: (created) => {
          const status = created.invitationStatus;
          const displayName = created.name ?? created.email ?? "User";
          const description =
            status === "sent"
              ? `Invitation email sent to ${created.email}.`
              : `${displayName} has been added. The invitation email could not be sent — check that SMTP is configured.`;
          toast({
            title: "User added",
            description,
          });
          setForm(EMPTY_FORM);
          setErrors({});
        },
        onError: (err: Error) => {
          toast({
            title: "Could not add user",
            description: err.message,
            variant: "destructive",
          });
        },
      },
    );
  }

  return (
    <Card className="bg-white shadow-sm border-border/50">
      <CardHeader>
        <CardTitle className="text-lg font-serif flex items-center gap-2">
          <UserPlus className="w-5 h-5 text-primary" />
          Add user
        </CardTitle>
        <CardDescription>
          Create a profile and assign a role. An invitation email will be sent
          so they can set up their login.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} noValidate>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-start">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="new-user-email">Email</Label>
              <Input
                id="new-user-email"
                type="email"
                placeholder="coach@example.com"
                value={form.email}
                onChange={(e) => {
                  setForm((f) => ({ ...f, email: e.target.value }));
                  if (errors.email)
                    setErrors((prev) => ({ ...prev, email: undefined }));
                }}
                disabled={createUser.isPending}
                aria-invalid={!!errors.email}
              />
              {errors.email && (
                <p className="text-xs text-destructive">{errors.email}</p>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="new-user-name">Name</Label>
              <Input
                id="new-user-name"
                type="text"
                placeholder="Jane Smith"
                value={form.name}
                onChange={(e) => {
                  setForm((f) => ({ ...f, name: e.target.value }));
                  if (errors.name)
                    setErrors((prev) => ({ ...prev, name: undefined }));
                }}
                disabled={createUser.isPending}
                aria-invalid={!!errors.name}
              />
              {errors.name && (
                <p className="text-xs text-destructive">{errors.name}</p>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="new-user-role">Role</Label>
              <Select
                value={form.role}
                onValueChange={(v) => {
                  setForm((f) => ({ ...f, role: v as UserRole }));
                  if (errors.role)
                    setErrors((prev) => ({ ...prev, role: undefined }));
                }}
                disabled={createUser.isPending}
              >
                <SelectTrigger id="new-user-role" aria-invalid={!!errors.role}>
                  <SelectValue placeholder="Select a role…" />
                </SelectTrigger>
                <SelectContent>
                  {ROLE_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.role && (
                <p className="text-xs text-destructive">{errors.role}</p>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="new-user-province">Province</Label>
              <Select
                value={form.province || "__none__"}
                onValueChange={(v) =>
                  setForm((f) => ({
                    ...f,
                    province: v === "__none__" ? "" : v,
                  }))
                }
                disabled={createUser.isPending}
              >
                <SelectTrigger id="new-user-province">
                  <SelectValue placeholder="Province (optional)" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">None</SelectItem>
                  {CANADIAN_PROVINCES.map((p) => (
                    <SelectItem key={p} value={p}>
                      {p}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="mt-4 flex flex-col gap-1.5">
            <Label>Courses</Label>
            <MultiSelect
              options={COURSES}
              value={form.courses}
              onChange={(v) => setForm((f) => ({ ...f, courses: v }))}
              placeholder="No courses (optional)"
              className="w-full"
            />
            {form.courses.length > 0 && (
              <div className="flex flex-wrap gap-1 mt-1">
                {form.courses.map((c) => (
                  <Badge key={c} variant="secondary" className="text-xs gap-1">
                    {c}
                  </Badge>
                ))}
              </div>
            )}
          </div>

          <div className="mt-4 flex justify-end">
            <Button
              type="submit"
              disabled={createUser.isPending}
              className="gap-2"
            >
              {createUser.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <UserPlus className="w-4 h-4" />
              )}
              Add user
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function AdminUsersPage() {
  const [, setLocation] = useLocation();
  const { user } = useUser();
  const { signOut } = useClerk();
  const { toast } = useToast();
  const { data: me, isLoading: isLoadingMe } = useMe();

  const { data, isLoading, error } = useAdminUsers();
  const users = data?.users ?? [];
  const orphanCount = data?.orphanedAssessmentCount ?? 0;

  const bulkReassign = useBulkReassignAssessments();

  const [selectedUser, setSelectedUser] = useState<AdminUser | null>(null);
  const [provinceFilter, setProvinceFilter] = useState<string>("__all__");
  const [coursesFilter, setCoursesFilter] = useState<string[]>([]);
  const [reassignTarget, setReassignTarget] = useState<AdminUser | null>(null);
  const [reassignTo, setReassignTo] = useState<string>("__unassigned__");
  const [orphanReassignOpen, setOrphanReassignOpen] = useState(false);
  const [orphanTo, setOrphanTo] = useState<string>("");

  const userMap = useMemo(() => {
    const m = new Map<string, AdminUser>();
    for (const u of users) m.set(u.id, u);
    return m;
  }, [users]);

  useEffect(() => {
    if (selectedUser) {
      const fresh = userMap.get(selectedUser.id);
      if (fresh) setSelectedUser(fresh);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userMap]);

  const availableProvinces = useMemo(
    () =>
      [
        ...new Set(
          users.map((u) => u.province).filter(Boolean) as string[],
        ),
      ].sort(),
    [users],
  );

  const filteredUsers = useMemo(() => {
    let result = users;
    if (provinceFilter !== "__all__") {
      result = result.filter((u) => u.province === provinceFilter);
    }
    if (coursesFilter.length > 0) {
      result = result.filter((u) =>
        u.courses?.some((c) => coursesFilter.includes(c)),
      );
    }
    return result;
  }, [users, provinceFilter, coursesFilter]);

  const activeFilters = (provinceFilter !== "__all__" ? 1 : 0) + (coursesFilter.length > 0 ? 1 : 0);

  if (!isLoadingMe && me && !me.isAdmin) {
    setLocation("/dashboard");
    return null;
  }

  const openReassign = (target: AdminUser) => {
    setReassignTarget(target);
    setReassignTo("__unassigned__");
  };

  const confirmBulkReassign = () => {
    if (!reassignTarget) return;
    const toOwnerId = reassignTo === "__unassigned__" ? null : reassignTo;
    bulkReassign.mutate(
      { fromOwnerId: reassignTarget.id, toOwnerId },
      {
        onSuccess: (result) => {
          toast({
            title: `Reassigned ${result.reassigned} assessment${result.reassigned === 1 ? "" : "s"}`,
            description: `From ${userLabel(reassignTarget)} to ${toOwnerId ? userLabel(userMap.get(toOwnerId)) : "Unassigned"}`,
          });
          setReassignTarget(null);
        },
        onError: (err: Error) => {
          toast({
            title: "Reassign failed",
            description: err.message,
            variant: "destructive",
          });
        },
      },
    );
  };

  const confirmOrphanReassign = () => {
    if (!orphanTo) return;
    bulkReassign.mutate(
      { fromOwnerId: null, toOwnerId: orphanTo },
      {
        onSuccess: (result) => {
          toast({
            title: `Reassigned ${result.reassigned} unassigned assessment${result.reassigned === 1 ? "" : "s"}`,
            description: `Now owned by ${userLabel(userMap.get(orphanTo))}`,
          });
          setOrphanReassignOpen(false);
          setOrphanTo("");
        },
        onError: (err: Error) => {
          toast({
            title: "Reassign failed",
            description: err.message,
            variant: "destructive",
          });
        },
      },
    );
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-10 bg-background/80 backdrop-blur-md border-b border-border/50">
        <div className="container mx-auto max-w-7xl px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Link href="/dashboard" className="flex items-center gap-2">
              <img
                src={`${import.meta.env.BASE_URL.replace(/\/$/, "")}/logo.png`}
                alt="Canada Soccer"
                className="h-9 w-9 object-contain"
              />
              <span className="font-bold text-sm text-foreground tracking-tight leading-tight">
                Canada Soccer
                <br />
                <span className="text-primary">Coach Developer Hub</span>
              </span>
            </Link>
            <Badge
              variant="outline"
              className="ml-2 gap-1 border-primary/40 bg-primary/10 text-primary"
            >
              <ShieldCheck className="w-3 h-3" />
              Admin
            </Badge>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/dashboard">
              <Button variant="ghost" className="font-medium gap-2">
                <ArrowLeft className="w-4 h-4" />
                Back to dashboard
              </Button>
            </Link>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="rounded-full ml-1"
                  data-testid="user-menu"
                >
                  {user?.imageUrl ? (
                    <img
                      src={user.imageUrl}
                      alt={
                        user.fullName ??
                        user.primaryEmailAddress?.emailAddress ??
                        "User"
                      }
                      className="w-8 h-8 rounded-full object-cover"
                    />
                  ) : (
                    <UserIcon className="w-5 h-5" />
                  )}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <div className="px-2 py-1.5 text-sm">
                  <div className="font-medium text-foreground truncate">
                    {user?.fullName ||
                      user?.primaryEmailAddress?.emailAddress ||
                      "Signed in"}
                  </div>
                  {user?.primaryEmailAddress?.emailAddress && (
                    <div className="text-xs text-muted-foreground truncate">
                      {user.primaryEmailAddress.emailAddress}
                    </div>
                  )}
                </div>
                <DropdownMenuItem
                  onClick={() =>
                    signOut({ redirectUrl: import.meta.env.BASE_URL })
                  }
                  className="gap-2 text-red-600 focus:text-red-700"
                >
                  <LogOut className="w-4 h-4" />
                  Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>

      <main className="flex-1 container mx-auto max-w-7xl px-4 py-8 flex flex-col gap-6">
        <div className="flex flex-col gap-1">
          <h1 className="text-3xl font-serif font-bold text-foreground tracking-tight">
            User management
          </h1>
          <p className="text-muted-foreground">
            Add users, manage roles, and reassign assessments between team
            members.
          </p>
        </div>

        {/* Orphaned assessments banner */}
        {orphanCount > 0 && (
          <Card className="border-amber-200 bg-amber-50/50">
            <CardContent className="p-4 flex items-start sm:items-center justify-between gap-4 flex-col sm:flex-row">
              <div className="flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-amber-600 mt-0.5 sm:mt-0 shrink-0" />
                <div>
                  <p className="font-medium text-amber-900">
                    {orphanCount} unassigned assessment
                    {orphanCount === 1 ? "" : "s"}
                  </p>
                  <p className="text-sm text-amber-800/80">
                    Created before sign-in was added. Assign them to an
                    evaluator so they appear in their dashboard.
                  </p>
                </div>
              </div>
              <Button
                variant="outline"
                className="border-amber-300 hover:bg-amber-100 gap-2 self-stretch sm:self-auto"
                onClick={() => {
                  setOrphanTo("");
                  setOrphanReassignOpen(true);
                }}
              >
                <ArrowRightLeft className="w-4 h-4" />
                Assign owner
              </Button>
            </CardContent>
          </Card>
        )}

        <AddUserCard />

        {/* Users table */}
        <Card className="bg-white shadow-sm border-border/50">
          <CardHeader>
            <div className="flex flex-col gap-3">
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
                <div>
                  <CardTitle className="text-lg font-serif">
                    Team members
                  </CardTitle>
                  <CardDescription>
                    {filteredUsers.length} of {users.length}{" "}
                    {users.length === 1 ? "person" : "people"} shown. Click a
                    row to view profile.
                  </CardDescription>
                </div>
                {activeFilters > 0 && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-muted-foreground self-start sm:self-auto"
                    onClick={() => {
                      setProvinceFilter("__all__");
                      setCoursesFilter([]);
                    }}
                  >
                    Clear filters ({activeFilters})
                  </Button>
                )}
              </div>
              {/* Filters row */}
              <div className="flex flex-col sm:flex-row gap-2">
                <div className="flex items-center gap-2 flex-1">
                  <MapPin className="w-4 h-4 text-muted-foreground shrink-0" />
                  <Select
                    value={provinceFilter}
                    onValueChange={setProvinceFilter}
                  >
                    <SelectTrigger className="flex-1">
                      <SelectValue placeholder="All provinces" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__all__">All provinces</SelectItem>
                      {availableProvinces.map((p) => (
                        <SelectItem key={p} value={p}>
                          {p}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex items-center gap-2 flex-1">
                  <BookOpen className="w-4 h-4 text-muted-foreground shrink-0" />
                  <MultiSelect
                    options={COURSES}
                    value={coursesFilter}
                    onChange={setCoursesFilter}
                    placeholder="All courses"
                    className="flex-1"
                  />
                </div>
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {isLoading ? (
              <div className="p-6 flex flex-col gap-3">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
              </div>
            ) : error ? (
              <div className="p-8 text-center text-sm text-destructive">
                Could not load users. {(error as Error).message}
              </div>
            ) : filteredUsers.length === 0 ? (
              <div className="p-8 text-center text-sm text-muted-foreground">
                {users.length === 0
                  ? "No users yet."
                  : "No users match these filters."}
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Province</TableHead>
                    <TableHead>Courses</TableHead>
                    <TableHead className="text-right">Assessments</TableHead>
                    <TableHead>Joined</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredUsers.map((u) => {
                    const isSelf = u.id === me?.id;
                    return (
                      <TableRow
                        key={u.id}
                        data-testid={`row-user-${u.id}`}
                        className="cursor-pointer hover:bg-muted/30"
                        onClick={() => setSelectedUser(u)}
                      >
                        <TableCell className="font-medium">
                          <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xs font-semibold shrink-0">
                              {(u.name || u.email || "?")
                                .slice(0, 1)
                                .toUpperCase()}
                            </div>
                            <div className="flex flex-col min-w-0">
                              <span className="text-foreground truncate max-w-[140px]">
                                {u.name || (
                                  <span className="text-muted-foreground italic">
                                    No name
                                  </span>
                                )}
                              </span>
                              <span className="text-xs text-muted-foreground truncate max-w-[140px]">
                                {u.email}
                                {isSelf && (
                                  <span className="ml-1 text-emerald-700">
                                    · You
                                  </span>
                                )}
                              </span>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          {u.isAdmin ? (
                            <Badge
                              variant="outline"
                              className="gap-1 border-primary/40 bg-primary/10 text-primary"
                            >
                              <ShieldCheck className="w-3 h-3" />
                              {roleLabel(u.role, true)}
                            </Badge>
                          ) : (
                            <Badge
                              variant="outline"
                              className="text-muted-foreground"
                            >
                              {roleLabel(u.role, false)}
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {u.province || (
                            <span className="italic text-muted-foreground/50">
                              —
                            </span>
                          )}
                        </TableCell>
                        <TableCell>
                          {u.courses && u.courses.length > 0 ? (
                            <div className="flex items-center gap-1">
                              <Badge
                                variant="secondary"
                                className="text-xs shrink-0"
                              >
                                {u.courses.length === 1
                                  ? u.courses[0]
                                  : `${u.courses.length} courses`}
                              </Badge>
                            </div>
                          ) : (
                            <span className="text-sm italic text-muted-foreground/50">
                              —
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex flex-col items-end leading-tight">
                            <span className="font-medium text-foreground">
                              {u.assessmentCount}
                            </span>
                            <span className="text-xs text-muted-foreground">
                              {u.completeCount} done · {u.draftCount} draft
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className="text-muted-foreground text-sm">
                          {format(new Date(u.createdAt), "MMM d, yyyy")}
                        </TableCell>
                        <TableCell
                          className="text-right"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="flex justify-end gap-1">
                            <Button
                              size="sm"
                              variant="ghost"
                              className="gap-1.5"
                              disabled={u.assessmentCount === 0}
                              onClick={() => openReassign(u)}
                              data-testid={`btn-reassign-${u.id}`}
                            >
                              <ArrowRightLeft className="w-3.5 h-3.5" />
                              Reassign
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </main>

      {/* User profile sheet */}
      <UserProfileSheet
        user={selectedUser}
        meId={me?.id}
        onClose={() => setSelectedUser(null)}
      />

      {/* Reassign dialog */}
      <Dialog
        open={!!reassignTarget}
        onOpenChange={(open) => !open && setReassignTarget(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reassign assessments</DialogTitle>
            <DialogDescription>
              Move all {reassignTarget?.assessmentCount} assessment
              {reassignTarget?.assessmentCount === 1 ? "" : "s"} owned by{" "}
              <strong>{userLabel(reassignTarget)}</strong> to another evaluator.
            </DialogDescription>
          </DialogHeader>
          <ReassignTargetList user={reassignTarget} />
          <div className="flex flex-col gap-2">
            <label className="text-sm font-medium text-foreground">
              New owner
            </label>
            <Select value={reassignTo} onValueChange={setReassignTo}>
              <SelectTrigger>
                <SelectValue placeholder="Choose a user…" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__unassigned__">
                  Unassigned (admin-only access)
                </SelectItem>
                {users
                  .filter((u) => u.id !== reassignTarget?.id)
                  .map((u) => (
                    <SelectItem key={u.id} value={u.id}>
                      {userLabel(u)} {u.isAdmin ? "· admin" : ""}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setReassignTarget(null)}
              disabled={bulkReassign.isPending}
            >
              Cancel
            </Button>
            <Button
              onClick={confirmBulkReassign}
              disabled={bulkReassign.isPending}
            >
              {bulkReassign.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                "Reassign all"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Orphan reassign dialog */}
      <Dialog open={orphanReassignOpen} onOpenChange={setOrphanReassignOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Assign unassigned assessments</DialogTitle>
            <DialogDescription>
              Move all {orphanCount} unassigned assessment
              {orphanCount === 1 ? "" : "s"} to an evaluator so they appear in
              that person's dashboard.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2">
            <label className="text-sm font-medium text-foreground">Owner</label>
            <Select value={orphanTo} onValueChange={setOrphanTo}>
              <SelectTrigger>
                <SelectValue placeholder="Choose a user…" />
              </SelectTrigger>
              <SelectContent>
                {users.map((u) => (
                  <SelectItem key={u.id} value={u.id}>
                    {userLabel(u)} {u.isAdmin ? "· admin" : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setOrphanReassignOpen(false)}
              disabled={bulkReassign.isPending}
            >
              Cancel
            </Button>
            <Button
              onClick={confirmOrphanReassign}
              disabled={!orphanTo || bulkReassign.isPending}
            >
              {bulkReassign.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                "Assign"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ---------------------------------------------------------------------------
// ReassignTargetList
// ---------------------------------------------------------------------------

function ReassignTargetList({ user }: { user: AdminUser | null }) {
  const { data, isLoading } = useUserAssessments(user?.id ?? null);
  const reassign = useReassignAssessment();
  const { data: adminUsers } = useAdminUsers();
  const { toast } = useToast();
  const others = (adminUsers?.users ?? []).filter((u) => u.id !== user?.id);

  if (!user) return null;

  return (
    <div className="border border-border/60 rounded-lg max-h-[260px] overflow-y-auto">
      {isLoading ? (
        <div className="p-4 flex flex-col gap-2">
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-8 w-full" />
        </div>
      ) : !data?.length ? (
        <div className="p-4 text-sm text-muted-foreground text-center">
          No assessments to move.
        </div>
      ) : (
        <ul className="divide-y divide-border/50">
          {data.map((a) => (
            <li
              key={a.id}
              className="p-3 flex items-center justify-between gap-3 text-sm"
            >
              <div className="min-w-0 flex-1">
                <div className="font-medium text-foreground truncate">
                  {a.subjectName}
                </div>
                <div className="text-xs text-muted-foreground truncate">
                  {a.frameworkName} · {format(new Date(a.date), "MMM d, yyyy")}
                </div>
              </div>
              <StatusBadge status={a.status} />
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button size="sm" variant="ghost" className="gap-1 shrink-0">
                    <ArrowRightLeft className="w-3.5 h-3.5" />
                    Move
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  {others.length === 0 ? (
                    <DropdownMenuItem disabled>No other users</DropdownMenuItem>
                  ) : (
                    others.map((o) => (
                      <DropdownMenuItem
                        key={o.id}
                        onClick={() =>
                          reassign.mutate(
                            { id: a.id, ownerId: o.id },
                            {
                              onSuccess: () =>
                                toast({
                                  title: "Assessment moved",
                                  description: `Moved to ${userLabel(o)}`,
                                }),
                              onError: (err: Error) =>
                                toast({
                                  title: "Move failed",
                                  description: err.message,
                                  variant: "destructive",
                                }),
                            },
                          )
                        }
                      >
                        {userLabel(o)}
                      </DropdownMenuItem>
                    ))
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
