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
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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
  type AdminUser,
} from "@/hooks/use-admin";

function userLabel(u: AdminUser | null | undefined): string {
  if (!u) return "Unassigned";
  return u.name || u.email || u.id.slice(0, 10);
}

function StatusBadge({ status }: { status: string }) {
  if (status === "complete") {
    return <Badge variant="secondary" className="bg-emerald-100 text-emerald-800 hover:bg-emerald-100">Complete</Badge>;
  }
  return <Badge variant="secondary" className="bg-amber-100 text-amber-800 hover:bg-amber-100">Draft</Badge>;
}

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

  const [roleConfirm, setRoleConfirm] = useState<{ user: AdminUser; nextIsAdmin: boolean } | null>(null);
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
          toast({ title: "Could not update role", description: err.message, variant: "destructive" });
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
          toast({ title: "Reassign failed", description: err.message, variant: "destructive" });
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
          toast({ title: "Reassign failed", description: err.message, variant: "destructive" });
        },
      },
    );
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <header className="sticky top-0 z-10 bg-background/80 backdrop-blur-md border-b border-border/50">
        <div className="container mx-auto max-w-7xl px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Link href="/dashboard" className="flex items-center gap-2">
              <img src={`${import.meta.env.BASE_URL.replace(/\/$/, "")}/logo.png`} alt="Canada Soccer" className="h-9 w-9 object-contain" />
              <span className="font-bold text-sm text-foreground tracking-tight leading-tight">Canada Soccer<br /><span className="text-primary">Coach Developer Hub</span></span>
            </Link>
            <Badge variant="outline" className="ml-2 gap-1 border-primary/40 bg-primary/10 text-primary">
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
                <Button variant="ghost" size="icon" className="rounded-full ml-1" data-testid="user-menu">
                  {user?.imageUrl ? (
                    <img
                      src={user.imageUrl}
                      alt={user.fullName ?? user.primaryEmailAddress?.emailAddress ?? "User"}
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
                    {user?.fullName || user?.primaryEmailAddress?.emailAddress || "Signed in"}
                  </div>
                  {user?.primaryEmailAddress?.emailAddress && (
                    <div className="text-xs text-muted-foreground truncate">
                      {user.primaryEmailAddress.emailAddress}
                    </div>
                  )}
                </div>
                <DropdownMenuItem
                  onClick={() => signOut({ redirectUrl: import.meta.env.BASE_URL })}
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
          <h1 className="text-3xl font-serif font-bold text-foreground tracking-tight">Users</h1>
          <p className="text-muted-foreground">
            Manage evaluator access and reassign assessments between team members.
          </p>
        </div>

        {orphanCount > 0 && (
          <Card className="border-amber-200 bg-amber-50/50">
            <CardContent className="p-4 flex items-start sm:items-center justify-between gap-4 flex-col sm:flex-row">
              <div className="flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-amber-600 mt-0.5 sm:mt-0 shrink-0" />
                <div>
                  <p className="font-medium text-amber-900">
                    {orphanCount} unassigned assessment{orphanCount === 1 ? "" : "s"}
                  </p>
                  <p className="text-sm text-amber-800/80">
                    Created before sign-in was added. Assign them to an evaluator so they appear in their dashboard.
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

        <Card className="bg-white shadow-sm border-border/50">
          <CardHeader>
            <CardTitle className="text-lg font-serif">Team members</CardTitle>
            <CardDescription>
              {users.length} {users.length === 1 ? "person has" : "people have"} signed in.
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
                              {(u.name || u.email || "?").slice(0, 1).toUpperCase()}
                            </div>
                            <div className="flex flex-col">
                              <span className="text-foreground">
                                {u.name || <span className="text-muted-foreground italic">No name</span>}
                              </span>
                              {isSelf && (
                                <span className="text-xs text-emerald-700">You</span>
                              )}
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {u.email || <span className="italic">No email</span>}
                        </TableCell>
                        <TableCell>
                          {u.isAdmin ? (
                            <Badge variant="outline" className="gap-1 border-primary/40 bg-primary/10 text-primary">
                              <ShieldCheck className="w-3 h-3" />
                              Admin
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="text-muted-foreground">
                              Evaluator
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex flex-col items-end leading-tight">
                            <span className="font-medium text-foreground">{u.assessmentCount}</span>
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
      <AlertDialog open={!!roleConfirm} onOpenChange={(open) => !open && setRoleConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {roleConfirm?.nextIsAdmin ? "Promote to admin?" : "Remove admin role?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {roleConfirm?.nextIsAdmin ? (
                <>
                  <strong>{userLabel(roleConfirm?.user)}</strong> will be able to see every evaluator's assessments and manage shared frameworks.
                </>
              ) : (
                <>
                  <strong>{userLabel(roleConfirm?.user)}</strong> will only see their own assessments and won't be able to manage frameworks anymore.
                </>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={updateUser.isPending}>Cancel</AlertDialogCancel>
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

      {/* Reassign dialog */}
      <Dialog open={!!reassignTarget} onOpenChange={(open) => !open && setReassignTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reassign assessments</DialogTitle>
            <DialogDescription>
              Move all {reassignTarget?.assessmentCount} assessment{reassignTarget?.assessmentCount === 1 ? "" : "s"} owned by{" "}
              <strong>{userLabel(reassignTarget)}</strong> to another evaluator.
            </DialogDescription>
          </DialogHeader>
          <ReassignTargetList user={reassignTarget} />
          <div className="flex flex-col gap-2">
            <label className="text-sm font-medium text-foreground">New owner</label>
            <Select value={reassignTo} onValueChange={setReassignTo}>
              <SelectTrigger>
                <SelectValue placeholder="Choose a user…" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__unassigned__">Unassigned (admin-only access)</SelectItem>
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
            <Button variant="outline" onClick={() => setReassignTarget(null)} disabled={bulkReassign.isPending}>
              Cancel
            </Button>
            <Button onClick={confirmBulkReassign} disabled={bulkReassign.isPending}>
              {bulkReassign.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Reassign all"}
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
              Move all {orphanCount} unassigned assessment{orphanCount === 1 ? "" : "s"} to an evaluator so they appear in that person's dashboard.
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
            <Button variant="outline" onClick={() => setOrphanReassignOpen(false)} disabled={bulkReassign.isPending}>
              Cancel
            </Button>
            <Button onClick={confirmOrphanReassign} disabled={!orphanTo || bulkReassign.isPending}>
              {bulkReassign.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Assign"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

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
        <div className="p-4 text-sm text-muted-foreground text-center">No assessments to move.</div>
      ) : (
        <ul className="divide-y divide-border/50">
          {data.map((a) => (
            <li key={a.id} className="p-3 flex items-center justify-between gap-3 text-sm">
              <div className="min-w-0 flex-1">
                <div className="font-medium text-foreground truncate">{a.subjectName}</div>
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
                                  title: "Reassigned",
                                  description: `${a.subjectName} → ${o.name || o.email || o.id}`,
                                }),
                              onError: (err: Error) =>
                                toast({
                                  title: "Failed",
                                  description: err.message,
                                  variant: "destructive",
                                }),
                            },
                          )
                        }
                      >
                        Move to {o.name || o.email || o.id.slice(0, 8)}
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
