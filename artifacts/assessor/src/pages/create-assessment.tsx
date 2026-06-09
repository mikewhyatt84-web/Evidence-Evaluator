import { useLocation, Link } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { format } from "date-fns";
import { Calendar as CalendarIcon, ArrowLeft, ClipboardList } from "lucide-react";
import { useListFrameworks, useCreateAssessment, getListAssessmentsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { useUsersByRole } from "@/hooks/use-admin";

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

const formSchema = z.object({
  subjectUserId: z.string().min(1, "Please select a Learning Facilitator / Coach Developer"),
  subjectName: z.string(),
  subjectEmail: z.string(),
  subjectRole: z.string(),
  evaluatorUserId: z.string().min(1, "Please select a Master Coach Developer"),
  evaluatorName: z.string().min(1, "Please select a Master Coach Developer"),
  frameworkId: z.string().min(1, "Please select a framework"),
  date: z.date({ required_error: "Date is required" }),
  course: z.string().min(1, "Course is required"),
  province: z.string().min(1, "Province is required"),
});

type FormValues = z.infer<typeof formSchema>;

export default function CreateAssessment() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: frameworks, isLoading: isLoadingFrameworks } = useListFrameworks();

  const { data: subjectUsers, isLoading: isLoadingSubjects } = useUsersByRole([
    "learning_facilitator",
    "coach_developer",
  ]);

  const { data: evaluatorUsers, isLoading: isLoadingEvaluators } = useUsersByRole([
    "master_coach_developer",
  ]);

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      subjectUserId: "",
      subjectName: "",
      subjectEmail: "",
      subjectRole: "",
      evaluatorUserId: "",
      evaluatorName: "",
      frameworkId: "",
      date: new Date(),
      course: "",
      province: "",
    },
  });

  const createAssessment = useCreateAssessment({
    mutation: {
      onSuccess: (assessment) => {
        toast({ title: "Assessment created successfully" });
        queryClient.invalidateQueries({ queryKey: getListAssessmentsQueryKey() });
        setLocation(`/assessments/${assessment.id}`);
      },
      onError: () => {
        toast({ title: "Failed to create assessment", variant: "destructive" });
      }
    }
  });

  const onSubmit = (values: FormValues) => {
    createAssessment.mutate({
      data: {
        subjectName: values.subjectName || values.subjectUserId,
        subjectEmail: values.subjectEmail || undefined,
        subjectRole: values.subjectRole,
        evaluatorName: values.evaluatorName,
        frameworkId: values.frameworkId,
        date: values.date.toISOString(),
        course: values.course,
        province: values.province,
        evaluatorUserId: values.evaluatorUserId,
      } as Parameters<typeof createAssessment.mutate>[0]["data"]
    });
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <header className="sticky top-0 z-10 bg-background/80 backdrop-blur-md border-b border-border/50">
        <div className="container mx-auto max-w-3xl px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link href="/">
              <Button variant="ghost" size="icon" className="text-muted-foreground hover:text-foreground">
                <ArrowLeft className="w-5 h-5" />
              </Button>
            </Link>
            <div className="flex items-center gap-2 border-l border-border/50 pl-4">
              <ClipboardList className="w-5 h-5 text-primary" />
              <span className="font-serif font-bold text-lg text-primary tracking-tight">New Assessment</span>
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1 container mx-auto max-w-3xl px-4 py-12">
        <Card className="bg-white shadow-sm border-border/50">
          <CardHeader className="border-b border-border/50 pb-6 mb-6">
            <CardTitle className="text-2xl font-serif">Assessment Details</CardTitle>
            <CardDescription>
              Start a new evaluation by selecting a framework and filling out the details below.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">

                <FormField
                  control={form.control}
                  name="frameworkId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Framework Template</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value} disabled={isLoadingFrameworks}>
                        <FormControl>
                          <SelectTrigger className="w-full bg-muted/30">
                            <SelectValue placeholder={isLoadingFrameworks ? "Loading frameworks..." : "Select a framework"} />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {frameworks?.map((fw) => (
                            <SelectItem key={fw.id} value={fw.id}>
                              <div className="py-1">
                                <p className="font-medium">{fw.name}</p>
                                <p className="text-xs text-muted-foreground mt-1">{fw.description}</p>
                              </div>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormDescription>
                        The criteria and descriptors will be populated from this template.
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="subjectUserId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Learning Facilitator / Coach Developer</FormLabel>
                      <Select
                        onValueChange={(id) => {
                          field.onChange(id);
                          const u = subjectUsers?.find((u) => u.id === id);
                          form.setValue("subjectName", u?.name ?? "");
                          form.setValue("subjectEmail", u?.email ?? "");
                          form.setValue("subjectRole", u?.role ?? "");
                        }}
                        value={field.value}
                        disabled={isLoadingSubjects}
                      >
                        <FormControl>
                          <SelectTrigger className="w-full bg-muted/30">
                            <SelectValue
                              placeholder={
                                isLoadingSubjects
                                  ? "Loading..."
                                  : subjectUsers?.length === 0
                                    ? "No users with this role yet"
                                    : "Select a person"
                              }
                            />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {subjectUsers?.map((u) => (
                            <SelectItem key={u.id} value={u.id}>
                              <div className="py-0.5">
                                <p className="font-medium">{u.name ?? u.email ?? u.id}</p>
                                {u.role && (
                                  <p className="text-xs text-muted-foreground capitalize">
                                    {u.role.replace(/_/g, " ")}
                                  </p>
                                )}
                              </div>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      {!isLoadingSubjects && subjectUsers?.length === 0 && (
                        <FormDescription className="text-amber-600">
                          No users with the Learning Facilitator or Coach Developer role have been added yet. Add them from the Users admin page.
                        </FormDescription>
                      )}
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="evaluatorUserId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Master Coach Developer</FormLabel>
                      <Select
                        onValueChange={(id) => {
                          field.onChange(id);
                          const u = evaluatorUsers?.find((u) => u.id === id);
                          form.setValue("evaluatorName", u?.name ?? u?.email ?? id, { shouldValidate: true });
                        }}
                        value={field.value}
                        disabled={isLoadingEvaluators}
                      >
                        <FormControl>
                          <SelectTrigger className="w-full bg-muted/30">
                            <SelectValue
                              placeholder={
                                isLoadingEvaluators
                                  ? "Loading..."
                                  : evaluatorUsers?.length === 0
                                    ? "No users with this role yet"
                                    : "Select a person"
                              }
                            />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {evaluatorUsers?.map((u) => (
                            <SelectItem key={u.id} value={u.id}>
                              <span>{u.name ?? u.email ?? u.id}</span>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      {!isLoadingEvaluators && evaluatorUsers?.length === 0 && (
                        <FormDescription className="text-amber-600">
                          No users with the Master Coach Developer role have been added yet. Add them from the Users admin page.
                        </FormDescription>
                      )}
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <FormField
                    control={form.control}
                    name="course"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Course</FormLabel>
                        <FormControl>
                          <input
                            className="flex h-10 w-full rounded-md border border-input bg-muted/30 px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                            placeholder="e.g. C Diploma"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="province"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Province</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <FormControl>
                            <SelectTrigger className="w-full bg-muted/30">
                              <SelectValue placeholder="Select a province" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {CANADIAN_PROVINCES.map((p) => (
                              <SelectItem key={p} value={p}>{p}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={form.control}
                  name="date"
                  render={({ field }) => (
                    <FormItem className="flex flex-col pt-1.5">
                      <FormLabel>Observation Date</FormLabel>
                      <Popover>
                        <PopoverTrigger asChild>
                          <FormControl>
                            <Button
                              variant={"outline"}
                              className={cn(
                                "w-full pl-3 text-left font-normal bg-muted/30 border-input",
                                !field.value && "text-muted-foreground"
                              )}
                            >
                              {field.value ? (
                                format(field.value, "PPP")
                              ) : (
                                <span>Pick a date</span>
                              )}
                              <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                            </Button>
                          </FormControl>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0" align="start">
                          <Calendar
                            mode="single"
                            selected={field.value}
                            onSelect={field.onChange}
                            disabled={(date) =>
                              date > new Date() || date < new Date("1900-01-01")
                            }
                            initialFocus
                          />
                        </PopoverContent>
                      </Popover>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="pt-4 border-t border-border/50 flex justify-end gap-4">
                  <Link href="/">
                    <Button type="button" variant="outline">Cancel</Button>
                  </Link>
                  <Button type="submit" disabled={createAssessment.isPending} className="px-8 font-medium shadow-sm">
                    {createAssessment.isPending ? "Creating..." : "Create Assessment"}
                  </Button>
                </div>
              </form>
            </Form>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
