import { useEffect, useMemo, useState } from "react";
import { Link } from "wouter";
import { useClerk, useUser } from "@clerk/react";
import { useMe } from "@/hooks/use-me";
import { useAdminUsers } from "@/hooks/use-admin";
import { format } from "date-fns";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell
} from "recharts";
import {
  Plus,
  Search,
  Filter,
  MoreVertical,
  Trash2,
  FileText,
  Clock,
  CheckCircle2,
  AlertCircle,
  Activity,
  FileEdit,
  ClipboardList,
  LogOut,
  ShieldCheck,
  Users as UsersIcon,
  User as UserIcon,
  X,
  FileDown,
} from "lucide-react";

import { useQueryClient } from "@tanstack/react-query";
import {
  useGetAssessmentStats,
  useGetRecentActivity,
  useListAssessments,
  useDeleteAssessment,
  getListAssessmentsQueryKey,
  getGetAssessmentStatsQueryKey,
  getGetRecentActivityQueryKey,
} from "@workspace/api-client-react";
import { AssessmentStatus, GradeLevel } from "@workspace/api-client-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";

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

function GradeBadge({ grade }: { grade?: GradeLevel | null }) {
  if (!grade) return <Badge variant="outline" className="text-muted-foreground border-muted-foreground">Not Graded</Badge>;
  
  const config = {
    outstanding: { label: "Outstanding", color: "bg-green-100 text-green-800 border-green-200" },
    good: { label: "Good", color: "bg-blue-100 text-blue-800 border-blue-200" },
    requires_improvement: { label: "Requires Improvement", color: "bg-amber-100 text-amber-800 border-amber-200" },
    inadequate: { label: "Inadequate", color: "bg-red-100 text-red-800 border-red-200" },
    not_assessed: { label: "Not Assessed", color: "bg-gray-100 text-gray-800 border-gray-200" },
  };

  const { label, color } = config[grade] || config.not_assessed;
  return <Badge variant="outline" className={`${color}`}>{label}</Badge>;
}

export default function Dashboard() {
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<AssessmentStatus | "all">("all");
  const [provinceFilter, setProvinceFilter] = useState<string>("all");
  const [courseFilter, setCourseFilter] = useState<string>("all");
  const [ownerFilter, setOwnerFilter] = useState<string>("all");
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { user } = useUser();
  const { signOut } = useClerk();
  const { data: me } = useMe();
  const isAdmin = !!me?.isAdmin;

  const { data: adminUsersData } = useAdminUsers();

  const { data: stats, isLoading: isLoadingStats } = useGetAssessmentStats();
  const { data: activity, isLoading: isLoadingActivity } = useGetRecentActivity();

  const activeFilterCount = useMemo(() =>
    (statusFilter !== "all" ? 1 : 0) +
    (provinceFilter !== "all" ? 1 : 0) +
    (courseFilter !== "all" ? 1 : 0) +
    (ownerFilter !== "all" ? 1 : 0),
    [statusFilter, provinceFilter, courseFilter, ownerFilter]
  );

  const { data: assessments, isLoading: isLoadingAssessments } = useListAssessments({
    search: debouncedSearch || undefined,
    status: statusFilter === "all" ? undefined : statusFilter,
    province: provinceFilter === "all" ? undefined : provinceFilter,
    course: courseFilter === "all" ? undefined : courseFilter,
    ownerId: ownerFilter === "all" ? undefined : ownerFilter,
  });

  const deleteAssessment = useDeleteAssessment({
    mutation: {
      onSuccess: () => {
        toast({ title: "Assessment deleted" });
        queryClient.invalidateQueries({ queryKey: getListAssessmentsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetAssessmentStatsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetRecentActivityQueryKey() });
      },
      onError: () => {
        toast({ title: "Failed to delete assessment", variant: "destructive" });
      }
    }
  });

  const handleDelete = (id: string) => {
    if (confirm("Are you sure you want to delete this assessment?")) {
      deleteAssessment.mutate({ id });
    }
  };

  const handleExportPDF = () => {
    const base = import.meta.env.BASE_URL.replace(/\/$/, "");
    const params = new URLSearchParams();
    if (statusFilter !== "all") params.set("status", statusFilter);
    if (provinceFilter !== "all") params.set("province", provinceFilter);
    if (courseFilter !== "all") params.set("course", courseFilter);
    if (ownerFilter !== "all") params.set("ownerId", ownerFilter);
    const qs = params.toString();
    window.open(`${base}/dashboard/report${qs ? `?${qs}` : ""}`, "_blank");
  };

  // Debounce search
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(timer);
  }, [search]);

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <header className="sticky top-0 z-10 bg-background/80 backdrop-blur-md border-b border-border/50">
        <div className="container mx-auto max-w-7xl px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <img src={`${import.meta.env.BASE_URL.replace(/\/$/, "")}/logo.png`} alt="Canada Soccer" className="h-9 w-9 object-contain" />
            <span className="font-bold text-sm text-foreground tracking-tight leading-tight">Canada Soccer<br /><span className="text-primary">Coach Developer Hub</span></span>
            {isAdmin && (
              <Badge variant="outline" className="ml-2 gap-1 border-primary/40 bg-primary/10 text-primary">
                <ShieldCheck className="w-3 h-3" />
                Admin
              </Badge>
            )}
          </div>
          <div className="flex items-center gap-2">
            {isAdmin && (
              <Link href="/admin/users">
                <Button variant="ghost" className="font-medium gap-2">
                  <UsersIcon className="w-4 h-4" />
                  Users
                </Button>
              </Link>
            )}
            <Link href="/frameworks">
              <Button variant="ghost" className="font-medium">
                Frameworks
              </Button>
            </Link>
            <Link href="/assessments/new">
              <Button className="gap-2 shadow-sm font-medium">
                <Plus className="w-4 h-4" />
                New Assessment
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

      <main className="flex-1 container mx-auto max-w-7xl px-4 py-8 flex flex-col gap-8">
        
        {/* Stats Row */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="bg-white/50 backdrop-blur-sm border-border/50 shadow-sm">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-muted-foreground">Total Assessments</p>
                <FileText className="w-4 h-4 text-muted-foreground" />
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                {isLoadingStats ? (
                  <Skeleton className="h-8 w-16" />
                ) : (
                  <span className="text-3xl font-serif font-bold text-foreground">{stats?.totalAssessments || 0}</span>
                )}
              </div>
            </CardContent>
          </Card>

          <Card className="bg-white/50 backdrop-blur-sm border-border/50 shadow-sm">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-muted-foreground">Completed</p>
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                {isLoadingStats ? (
                  <Skeleton className="h-8 w-16" />
                ) : (
                  <span className="text-3xl font-serif font-bold text-foreground">{stats?.completeCount || 0}</span>
                )}
              </div>
            </CardContent>
          </Card>

          <Card className="bg-white/50 backdrop-blur-sm border-border/50 shadow-sm">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-muted-foreground">In Progress</p>
                <Clock className="w-4 h-4 text-amber-600" />
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                {isLoadingStats ? (
                  <Skeleton className="h-8 w-16" />
                ) : (
                  <span className="text-3xl font-serif font-bold text-foreground">{stats?.draftCount || 0}</span>
                )}
              </div>
            </CardContent>
          </Card>

          <Card className="bg-white/50 backdrop-blur-sm border-border/50 shadow-sm">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-muted-foreground">Avg Score</p>
                <Activity className="w-4 h-4 text-blue-600" />
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                {isLoadingStats ? (
                  <Skeleton className="h-8 w-16" />
                ) : (
                  <span className="text-3xl font-serif font-bold text-foreground">{(stats?.averageScore || 0).toFixed(1)}</span>
                )}
                <span className="text-sm text-muted-foreground">/ 4.0</span>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          {/* Main List */}
          <div className="lg:col-span-2 flex flex-col gap-4">
            <div className="flex flex-col gap-3">
              <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="flex items-center gap-2">
                  <h2 className="text-xl font-serif font-bold text-foreground tracking-tight">Assessments</h2>
                  {activeFilterCount > 0 && (
                    <Badge className="bg-primary/10 text-primary border-primary/30 border">{activeFilterCount} filter{activeFilterCount > 1 ? "s" : ""}</Badge>
                  )}
                </div>
                <div className="flex items-center gap-2 w-full sm:w-auto">
                  <div className="relative flex-1 sm:w-64">
                    <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Search subjects or evaluators..."
                      className="pl-9 bg-white/50"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                    />
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-1.5 shrink-0 bg-white/50"
                    onClick={handleExportPDF}
                    title="Export filtered assessments as PDF"
                  >
                    <FileDown className="w-4 h-4" />
                    <span className="hidden sm:inline">Export PDF</span>
                  </Button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as AssessmentStatus | "all")}>
                  <SelectTrigger className="w-[140px] bg-white/50 h-8 text-sm">
                    <SelectValue placeholder="Status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All statuses</SelectItem>
                    <SelectItem value="draft">In Progress</SelectItem>
                    <SelectItem value="complete">Completed</SelectItem>
                  </SelectContent>
                </Select>

                <Select value={provinceFilter} onValueChange={setProvinceFilter}>
                  <SelectTrigger className="w-[160px] bg-white/50 h-8 text-sm">
                    <SelectValue placeholder="Province" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All provinces</SelectItem>
                    {CANADIAN_PROVINCES.map((p) => (
                      <SelectItem key={p} value={p}>{p}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select value={courseFilter} onValueChange={setCourseFilter}>
                  <SelectTrigger className="w-[180px] bg-white/50 h-8 text-sm">
                    <SelectValue placeholder="Course" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All courses</SelectItem>
                    {COURSES.map((c) => (
                      <SelectItem key={c} value={c}>{c}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                {isAdmin && (
                  <Select value={ownerFilter} onValueChange={setOwnerFilter}>
                    <SelectTrigger className="w-[180px] bg-white/50 h-8 text-sm">
                      <SelectValue placeholder="Evaluator" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All evaluators</SelectItem>
                      {(adminUsersData?.users ?? []).map((u) => (
                        <SelectItem key={u.id} value={u.id}>
                          {u.name || u.email || u.id}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}

                {activeFilterCount > 0 && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-8 px-2 text-muted-foreground hover:text-foreground"
                    onClick={() => {
                      setStatusFilter("all");
                      setProvinceFilter("all");
                      setCourseFilter("all");
                      setOwnerFilter("all");
                    }}
                  >
                    <X className="w-3.5 h-3.5 mr-1" />
                    Clear
                  </Button>
                )}
              </div>
            </div>

            <div className="bg-white rounded-xl border border-border/50 shadow-sm overflow-hidden">
              {isLoadingAssessments ? (
                <div className="p-8 flex flex-col gap-4">
                  <Skeleton className="h-16 w-full rounded-lg" />
                  <Skeleton className="h-16 w-full rounded-lg" />
                  <Skeleton className="h-16 w-full rounded-lg" />
                </div>
              ) : !assessments?.length ? (
                <div className="p-12 text-center flex flex-col items-center justify-center">
                  <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mb-4">
                    <FileEdit className="w-8 h-8 text-muted-foreground" />
                  </div>
                  <h3 className="text-lg font-medium text-foreground mb-2">No assessments found</h3>
                  <p className="text-muted-foreground max-w-md mb-6">
                    {debouncedSearch || activeFilterCount > 0
                      ? "Try adjusting your search or filters."
                      : "Start capturing evidence by creating your first assessment."}
                  </p>
                  <Link href="/assessments/new">
                    <Button>Create Assessment</Button>
                  </Link>
                </div>
              ) : (
                <div className="divide-y divide-border/50">
                  {assessments.map((assessment) => (
                    <div key={assessment.id} className="p-4 sm:p-6 hover:bg-muted/30 transition-colors flex items-start sm:items-center justify-between gap-4 group">
                      <div className="flex-1 min-w-0 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-6">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <Link href={`/assessments/${assessment.id}`} className="font-medium text-foreground hover:text-primary transition-colors truncate">
                              {assessment.subjectName}
                            </Link>
                            {assessment.status === 'draft' ? (
                              <Badge variant="secondary" className="bg-amber-100 text-amber-800 hover:bg-amber-100">Draft</Badge>
                            ) : (
                              <Badge variant="secondary" className="bg-green-100 text-green-800 hover:bg-green-100">Complete</Badge>
                            )}
                          </div>
                          <div className="text-sm text-muted-foreground flex items-center gap-2 truncate">
                            <span>{assessment.subjectRole}</span>
                            <span>•</span>
                            <span>{assessment.frameworkName}</span>
                            <span>•</span>
                            <span>{format(new Date(assessment.date), "MMM d, yyyy")}</span>
                          </div>
                        </div>
                        
                        <div className="flex items-center gap-6 sm:w-64 sm:flex-shrink-0">
                          <div className="flex flex-col gap-1 w-full max-w-[120px]">
                            <div className="flex items-center justify-between text-xs text-muted-foreground">
                              <span>Progress</span>
                              <span>{assessment.completedCount}/{assessment.criteriaCount}</span>
                            </div>
                            <div className="w-full bg-muted rounded-full h-1.5 overflow-hidden">
                              <div 
                                className="bg-primary h-full transition-all" 
                                style={{ width: `${Math.max(0, Math.min(100, (assessment.completedCount / Math.max(1, assessment.criteriaCount)) * 100))}%` }}
                              />
                            </div>
                          </div>
                          
                          <div className="hidden sm:block">
                            <GradeBadge grade={assessment.overallGrade} />
                          </div>
                        </div>
                      </div>

                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                            <MoreVertical className="w-4 h-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem asChild>
                            <Link href={`/assessments/${assessment.id}`} className="w-full cursor-pointer flex items-center">
                              <FileEdit className="w-4 h-4 mr-2" />
                              Edit
                            </Link>
                          </DropdownMenuItem>
                          <DropdownMenuItem asChild>
                            <Link href={`/assessments/${assessment.id}/report`} className="w-full cursor-pointer flex items-center">
                              <FileText className="w-4 h-4 mr-2" />
                              View Report
                            </Link>
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleDelete(assessment.id)} className="text-destructive focus:text-destructive flex items-center">
                            <Trash2 className="w-4 h-4 mr-2" />
                            Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Sidebar */}
          <div className="flex flex-col gap-8">
            
            {/* Grade Distribution */}
            <Card className="bg-white shadow-sm border-border/50">
              <CardHeader>
                <CardTitle className="text-base font-serif">Grade Distribution</CardTitle>
                <CardDescription>Across all completed assessments</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-[200px] w-full">
                  {isLoadingStats ? (
                    <Skeleton className="w-full h-full rounded" />
                  ) : stats?.gradeDistribution && stats.gradeDistribution.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={stats.gradeDistribution} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                        <XAxis 
                          dataKey="grade" 
                          tickFormatter={(val) => {
                            const map: Record<string, string> = {
                              outstanding: 'Out',
                              good: 'Good',
                              requires_improvement: 'RI',
                              inadequate: 'Inad'
                            };
                            return map[val] || val;
                          }}
                          axisLine={false}
                          tickLine={false}
                          tick={{ fontSize: 12, fill: 'hsl(var(--muted-foreground))' }}
                          dy={10}
                        />
                        <YAxis 
                          axisLine={false}
                          tickLine={false}
                          tick={{ fontSize: 12, fill: 'hsl(var(--muted-foreground))' }}
                        />
                        <Tooltip 
                          cursor={{ fill: 'hsl(var(--muted)/0.5)' }}
                          contentStyle={{ borderRadius: '8px', border: '1px solid hsl(var(--border))', boxShadow: 'var(--shadow-sm)' }}
                          formatter={(value, name, props) => {
                            const config: Record<string, string> = {
                              outstanding: "Outstanding",
                              good: "Good",
                              requires_improvement: "Requires Improvement",
                              inadequate: "Inadequate",
                              not_assessed: "Not Assessed",
                            };
                            return [value, config[props.payload.grade] || props.payload.grade];
                          }}
                        />
                        <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                          {stats.gradeDistribution.map((entry, index) => {
                            const colors: Record<string, string> = {
                              outstanding: '#10b981', // emerald-500
                              good: '#3b82f6', // blue-500
                              requires_improvement: '#f59e0b', // amber-500
                              inadequate: '#ef4444', // red-500
                              not_assessed: '#9ca3af', // gray-400
                            };
                            return <Cell key={`cell-${index}`} fill={colors[entry.grade] || '#cbd5e1'} />;
                          })}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="h-full flex items-center justify-center text-sm text-muted-foreground">
                      Not enough data yet
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Recent Activity */}
            <Card className="bg-white shadow-sm border-border/50">
              <CardHeader>
                <CardTitle className="text-base font-serif">Recent Activity</CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                {isLoadingActivity ? (
                  <div className="p-6 flex flex-col gap-4">
                    <Skeleton className="h-10 w-full" />
                    <Skeleton className="h-10 w-full" />
                    <Skeleton className="h-10 w-full" />
                  </div>
                ) : !activity?.length ? (
                  <div className="p-6 text-center text-sm text-muted-foreground">
                    No recent activity
                  </div>
                ) : (
                  <div className="divide-y divide-border/50 max-h-[300px] overflow-y-auto">
                    {activity.map((item) => (
                      <div key={item.id} className="p-4 flex gap-3 text-sm">
                        <div className="mt-0.5">
                          {item.action === 'created' && <Plus className="w-4 h-4 text-blue-500" />}
                          {item.action === 'updated' && <FileEdit className="w-4 h-4 text-amber-500" />}
                          {item.action === 'completed' && <CheckCircle2 className="w-4 h-4 text-emerald-500" />}
                        </div>
                        <div className="flex-1">
                          <p className="text-foreground">
                            <span className="font-medium">{item.evaluatorName}</span>
                            {' '}
                            {item.action === 'created' ? 'started an assessment for' : item.action === 'completed' ? 'completed an assessment for' : 'updated the assessment for'}
                            {' '}
                            <Link href={`/assessments/${item.assessmentId}`} className="font-medium hover:underline text-primary">
                              {item.subjectName}
                            </Link>
                          </p>
                          <p className="text-xs text-muted-foreground mt-1">
                            {format(new Date(item.timestamp), "MMM d, h:mm a")}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

          </div>
        </div>
      </main>
    </div>
  );
}
