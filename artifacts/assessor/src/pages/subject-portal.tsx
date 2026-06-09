import { Link } from "wouter";
import { useClerk, useUser } from "@clerk/react";
import { format } from "date-fns";
import {
  LogOut,
  User as UserIcon,
  FileText,
  CheckCircle2,
  Clock,
  ChevronRight,
} from "lucide-react";
import { useListAssessments } from "@workspace/api-client-react";
import type { GradeLevel } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useMe } from "@/hooks/use-me";

const GRADE_CONFIG: Record<string, { label: string; color: string }> = {
  outstanding: { label: "Outstanding", color: "bg-green-100 text-green-800 border-green-200" },
  good: { label: "Good", color: "bg-blue-100 text-blue-800 border-blue-200" },
  requires_improvement: { label: "Requires Improvement", color: "bg-amber-100 text-amber-800 border-amber-200" },
  inadequate: { label: "Inadequate", color: "bg-red-100 text-red-800 border-red-200" },
  not_assessed: { label: "Not Assessed", color: "bg-gray-100 text-gray-800 border-gray-200" },
};

function GradeBadge({ grade }: { grade?: GradeLevel | null }) {
  if (!grade) return <Badge variant="outline" className="text-muted-foreground">Not Graded</Badge>;
  const { label, color } = GRADE_CONFIG[grade] ?? GRADE_CONFIG.not_assessed;
  return <Badge variant="outline" className={color}>{label}</Badge>;
}

export default function SubjectPortal() {
  const { user } = useUser();
  const { signOut } = useClerk();
  const { data: me } = useMe();
  const { data: assessments, isLoading } = useListAssessments();

  const logoSrc = `${import.meta.env.BASE_URL.replace(/\/$/, "")}/logo.png`;

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-10 bg-background/80 backdrop-blur-md border-b border-border/50">
        <div className="container mx-auto max-w-4xl px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <img src={logoSrc} alt="Canada Soccer" className="h-9 w-9 object-contain" />
            <span className="font-bold text-sm text-foreground tracking-tight leading-tight">
              Canada Soccer<br />
              <span className="text-primary">Coach Developer Hub</span>
            </span>
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="rounded-full">
                {user?.imageUrl ? (
                  <img
                    src={user.imageUrl}
                    alt={user.fullName ?? "User"}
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
                  {me?.name || user?.primaryEmailAddress?.emailAddress || "Signed in"}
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
      </header>

      <main className="flex-1 container mx-auto max-w-4xl px-4 py-10 flex flex-col gap-6">
        {/* Welcome */}
        <div>
          <h1 className="text-2xl font-serif font-bold text-foreground">
            Welcome{me?.name ? `, ${me.name.split(" ")[0]}` : ""}
          </h1>
          <p className="text-muted-foreground mt-1">
            Your evaluations from your Master Coach Developer are listed below.
          </p>
        </div>

        {/* Assessments list */}
        <div className="bg-white rounded-xl border border-border/50 shadow-sm overflow-hidden">
          {isLoading ? (
            <div className="p-8 flex flex-col gap-4">
              <Skeleton className="h-16 w-full rounded-lg" />
              <Skeleton className="h-16 w-full rounded-lg" />
              <Skeleton className="h-16 w-full rounded-lg" />
            </div>
          ) : !assessments?.length ? (
            <div className="p-16 text-center flex flex-col items-center justify-center gap-3">
              <div className="w-14 h-14 rounded-full bg-muted flex items-center justify-center">
                <FileText className="w-7 h-7 text-muted-foreground" />
              </div>
              <h3 className="text-base font-medium text-foreground">No evaluations yet</h3>
              <p className="text-sm text-muted-foreground max-w-sm">
                Your Master Coach Developer hasn't linked any assessments to your account yet.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-border/50">
              {assessments.map((a) => (
                <Link key={a.id} href={`/assessments/${a.id}/report`}>
                  <div className="p-5 flex items-center gap-4 hover:bg-muted/30 transition-colors cursor-pointer group">
                    {/* Status icon */}
                    <div className="shrink-0">
                      {a.status === "complete" ? (
                        <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                      ) : (
                        <Clock className="w-5 h-5 text-amber-500" />
                      )}
                    </div>

                    {/* Main info */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-medium text-foreground">{a.frameworkName}</span>
                        {a.status === "draft" ? (
                          <Badge variant="secondary" className="bg-amber-100 text-amber-800">In Progress</Badge>
                        ) : (
                          <Badge variant="secondary" className="bg-green-100 text-green-800">Complete</Badge>
                        )}
                      </div>
                      <div className="text-sm text-muted-foreground mt-0.5 flex flex-wrap gap-x-3">
                        <span>By {a.evaluatorName}</span>
                        {a.course && <span>· {a.course}</span>}
                        {a.province && <span>· {a.province}</span>}
                        <span>· {format(new Date(a.date), "MMM d, yyyy")}</span>
                      </div>
                    </div>

                    {/* Grade */}
                    <div className="hidden sm:flex items-center gap-3">
                      <GradeBadge grade={a.overallGrade} />
                      <ChevronRight className="w-4 h-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </main>

      <footer className="border-t border-border/40 py-4">
        <div className="container mx-auto max-w-4xl px-4 text-center text-xs text-muted-foreground">
          © {new Date().getFullYear()} Canada Soccer — Coach Developer Hub
        </div>
      </footer>
    </div>
  );
}
