import { useMemo, useState } from "react";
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
} from "lucide-react";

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

function roleLabel(role: UserRole | null | undefined, isAdmin: boolean): string {
  if (role) {
    return ROLE_OPTIONS.find((r) => r.value === role)?.label ?? role;
  }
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
// Add User Form
// ---------------------------------------------------------------------------

const EMPTY_FORM = { email: "", name: "", role: "" as UserRole | "" };

function AddUserCard() {
  const { toast } = useToast();
  const createUser = useCreateUser();
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState<Partial<typeof EMPTY_FORM>>({});

  function validate() {
    const next: Partial<typeof EMPTY_FORM> = {};
    if (!form.email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      next.email = "A valid email is required";
    }
    if (!form.name.trim()) {
      next.name = "Name is required";
    }
    if (!form.role) {
      next.role = "Select a role" as UserRole;
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!validate()) return;
    createUser.mutate(
      { email: form.email.trim(), name: form.name.trim(), role: form.role as UserRole },
      {
        onSuccess: (created) => {
          toast({
            title: "User added",
            description: created.invitationSent
              ? `Invitation email sent to ${created.email}. They can follow the link to set up their account.`
              : `${created.name ?? created.email} has been added as ${roleLabel(created.role, created.isAdmin)}. No invitation could be sent — they can sign up at the app using this email address.`,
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
          Create a profile and assign a role. An invitation email will be sent so they can set up their login.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} noValidate>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
            {/* Email */}
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="new-user-email">Email</Label>
              <Input
                id="new-user-email"
                type="email"
                placeholder="coach@example.com"
                value={form.email}
                onChange={(e) => {
                  setForm((f) => ({ ...f, email: e.target.value }));
                  if (errors.email) setErrors((e2) => ({ ...e2, email: undefined }));
                }}
                disabled={createUser.isPending}
                aria-invalid={!!errors.email}
              />
              {errors.email && (
                <p className="text-xs text-destructive">{errors.email}</p>
              )}
            </div>

            {/* Name */}
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="new-user-name">Name</Label>
              <Input
                id="new-user-name"
                type="text"
                placeholder="Jane Smith"
                value={form.name}
                onChange={(e) => {
                  setForm((f) => ({ ...f, name: e.target.value }));
                  if (errors.name) setErrors((e2) => ({ ...e2, name: undefined }));
                }}
                disabled={createUser.isPending}
                aria-invalid={!!errors.name}
              />
              {errors.name && (
                <p className="text-xs text-destructive">{errors.name}</p>
              )}
            </div>

            {/* Role */}
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="new-user-role">Role</Label>
              <Select
                value={form.role}
                onValueChange={(v) => {
                  setForm((f) => ({ ...f, role: v as UserRole }));
                  if (errors.role) setErrors((e2) => ({ ...e2, role: undefined }));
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
                <p className="text-xs text-destructive">{errors.role as string}</p>
              )}
            </div>
          </div>

          <div className="mt-4 flex justify-end">
            <Button type="submit" disabled={createUser.isPending} className="gap-2">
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

  const updateUser = useUpdateAdminUser();
  const reassign = useReassignAssessment();
  const bulkReassign = useBulkReassignAssessments();
  const deleteUser = useDeleteUser();

  const [roleConfirm, setRoleConfirm] = useState<{
    user: AdminUser;
    nextIsAdmin: boolean;
  } | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<AdminUser | null>(null);
  const [reassignTarget, setReassignTarget] = useState<AdminUser | null>(null);
  const [reassignTo, setReassignTo] = useState<string>("__unassigned__");
  const [orphanReassignOpen, setOrphanReassignOpen] = useState(false);
  const [orphanTo, setOrphanTo] = useState<string>("");

  const userMap = useMemo(() => {
    const m = new Map<string, AdminUser>();
    for (const u of users) m.set(u.id, u);
    return m;
  }, [users]);

  if (!isLoadingMe && me && !me.isAdmin) {
    setLocation("/dashboard");
    return null;
  }

  const confirmDelete = () => {
    if (!deleteConfirm) return;
    deleteUser.mutate(deleteConfirm.id, {
      onSuccess: () => {
        toast({
          title: "User removed",
          description: `${userLabel(deleteConfirm)} has been removed.${deleteConfirm.assessmentCount > 0 ? ` Their ${deleteConfirm.assessmentCount} assessment${deleteConfirm.assessmentCount === 1 ? " is" : "s are"} now unassigned.` : ""}`,
        });
        setDeleteConfirm(null);
      },
      onError: (err: Error) => {
        toast({ title: "Could not remove user", description: err.message, variant: "destructive" });
        setDeleteConfirm(null);
      },
    });
  };

  const handleToggleRole = (target: AdminUser) => {
    setRoleConfirm({ user: target, nextIsAdmin: !target.isAdmin });
  };

  const confirmRoleChange = () => {
    if (!roleConfirm) return;
    const { user: target, nextIsAdmin } = roleConfirm;
    updateUser.mutate(
      { id: target.id, isAdmin: nextIsAdmin },
      {
        onSuccess: () => {
          toast({
            title: nextIsAdmin ? "Promoted to admin" : "Removed admin role",
            description: userLabel(target),
          });
          setRoleConfirm(null);
        },
        onError: (err: Error) => {
          toast({
            title: "Could not update role",
            description: err.message,
            variant: "destructive",
          });
          setRoleConfirm(null);
        },
      },
    );
  };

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
            description: `From ${userLabel(reassignTarget)} to ${
              toOwnerId ? userLabel(userMap.get(toOwnerId)) : "Unassigned"
            }`,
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
        {/* Page heading */}
        <div className="flex flex-col gap-1">
          <h1 className="text-3xl font-serif font-bold text-foreground tracking-tight">
            User management
          </h1>
          <p className="text-muted-foreground">
            Add users, manage roles, and reassign assessments between team members.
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

        {/* Add user form */}
        <AddUserCard />

        {/* Users table */}
        <Card className="bg-white shadow-sm border-border/50">
          <CardHeader>
            <CardTitle className="text-lg font-serif">Team members</CardTitle>
            <CardDescription>
              {users.length}{" "}
              {users.length === 1 ? "person has" : "people have"} signed in.
            </CardDescription>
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
            ) : users.length === 0 ? (
              <div className="p-8 text-center text-sm text-muted-foreground">
                No users yet.
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead className="text-right">Assessments</TableHead>
                    <TableHead>Joined</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {users.map((u) => {
                    const isSelf = u.id === me?.id;
                    return (
                      <TableRow key={u.id} data-testid={`row-user-${u.id}`}>
                        <TableCell className="font-medium">
                          <div className="flex items-center gap-2">
                            <div className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xs font-semibold">
                              {(u.name || u.email || "?")
                                .slice(0, 1)
                                .toUpperCase()}
                            </div>
                            <div className="flex flex-col">
                              <span className="text-foreground">
                                {u.name || (
                                  <span className="text-muted-foreground italic">
                                    No name
                                  </span>
                                )}
                              </span>
                              {isSelf && (
                                <span className="text-xs text-emerald-700">
                                  You
                                </span>
                              )}
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {u.email || (
                            <span className="italic">No email</span>
                          )}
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
                        <TableCell className="text-right">
                          <div className="flex flex-col items-end leading-tight">
                            <span className="font-medium text-foreground">
                              {u.assessmentCount}
                            </span>
                            <span className="text-xs text-muted-foreground">
                              {u.completeCount} complete · {u.draftCount} draft
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className="text-muted-foreground text-sm">
                          {format(new Date(u.createdAt), "MMM d, yyyy")}
                        </TableCell>
                        <TableCell className="text-right">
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
                            <Button
                              size="sm"
                              variant="ghost"
                              className={
                                u.isAdmin
                                  ? "gap-1.5 text-amber-700 hover:text-amber-800 hover:bg-amber-50"
                                  : "gap-1.5 text-primary hover:text-primary/90 hover:bg-primary/10"
                              }
                              disabled={isSelf}
                              onClick={() => handleToggleRole(u)}
                              data-testid={`btn-toggle-role-${u.id}`}
                            >
                              {u.isAdmin ? (
                                <>
                                  <ShieldOff className="w-3.5 h-3.5" />
                                  Demote
                                </>
                              ) : (
                                <>
                                  <ShieldCheck className="w-3.5 h-3.5" />
                                  Make admin
                                </>
                              )}
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="gap-1.5 text-destructive hover:text-destructive hover:bg-destructive/10"
                              disabled={isSelf}
                              onClick={() => setDeleteConfirm(u)}
                              data-testid={`btn-delete-${u.id}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Delete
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

      {/* Role change confirmation */}
      <AlertDialog
        open={!!roleConfirm}
        onOpenChange={(open) => !open && setRoleConfirm(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {roleConfirm?.nextIsAdmin
                ? "Promote to admin?"
                : "Remove admin role?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {roleConfirm?.nextIsAdmin ? (
                <>
                  <strong>{userLabel(roleConfirm?.user)}</strong> will be able
                  to see every evaluator's assessments and manage shared
                  frameworks.
                </>
              ) : (
                <>
                  <strong>{userLabel(roleConfirm?.user)}</strong> will only see
                  their own assessments and won't be able to manage frameworks
                  anymore.
                </>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={updateUser.isPending}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                confirmRoleChange();
              }}
              disabled={updateUser.isPending}
            >
              {updateUser.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : roleConfirm?.nextIsAdmin ? (
                "Promote"
              ) : (
                "Remove role"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delete confirmation */}
      <AlertDialog
        open={!!deleteConfirm}
        onOpenChange={(open) => !open && setDeleteConfirm(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove {userLabel(deleteConfirm)}?</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-2">
                <p>
                  This will permanently remove <strong>{userLabel(deleteConfirm)}</strong> from the system.
                  They will no longer be able to sign in.
                </p>
                {(deleteConfirm?.assessmentCount ?? 0) > 0 && (
                  <p className="text-amber-700 font-medium">
                    Their {deleteConfirm!.assessmentCount} assessment{deleteConfirm!.assessmentCount === 1 ? "" : "s"} will
                    become unassigned and can be reassigned from this page.
                  </p>
                )}
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteUser.isPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => { e.preventDefault(); confirmDelete(); }}
              disabled={deleteUser.isPending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteUser.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                "Remove user"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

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
// ReassignTargetList (unchanged)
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
