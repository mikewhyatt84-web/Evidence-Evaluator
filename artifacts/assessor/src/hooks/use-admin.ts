import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

export type UserRole =
  | "admin"
  | "master_coach_developer"
  | "coach_developer"
  | "learning_facilitator";

export type AdminUser = {
  id: string;
  email: string | null;
  name: string | null;
  isAdmin: boolean;
  role: UserRole | null;
  createdAt: string;
  assessmentCount: number;
  draftCount: number;
  completeCount: number;
};

export type CreateUserInput = {
  email: string;
  name: string;
  role: UserRole;
};

export type AdminUsersResponse = {
  users: AdminUser[];
  orphanedAssessmentCount: number;
};

export type AdminUserAssessment = {
  id: string;
  subjectName: string;
  frameworkName: string;
  status: string;
  date: string;
  updatedAt: string;
};

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${basePath}/api${path}`, {
    credentials: "same-origin",
    headers: init?.body ? { "Content-Type": "application/json" } : undefined,
    ...init,
  });
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (typeof data?.error === "string") message = data.error;
    } catch {
      // ignore
    }
    throw new Error(message);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export function useAdminUsers() {
  return useQuery<AdminUsersResponse>({
    queryKey: ["admin", "users"],
    queryFn: () => api<AdminUsersResponse>("/admin/users"),
  });
}

export function useUpdateAdminUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, isAdmin }: { id: string; isAdmin: boolean }) =>
      api<AdminUser>(`/admin/users/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ isAdmin }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "users"] });
      qc.invalidateQueries({ queryKey: ["me"] });
    },
  });
}

export function useUserAssessments(userId: string | null) {
  return useQuery<AdminUserAssessment[]>({
    queryKey: ["admin", "user-assessments", userId],
    queryFn: () => api<AdminUserAssessment[]>(`/admin/users/${userId}/assessments`),
    enabled: !!userId,
  });
}

export function useReassignAssessment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ownerId }: { id: string; ownerId: string | null }) =>
      api<{ id: string; ownerId: string | null; subjectName: string }>(
        `/admin/assessments/${id}/reassign`,
        { method: "PATCH", body: JSON.stringify({ ownerId }) },
      ),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "users"] });
      qc.invalidateQueries({ queryKey: ["admin", "user-assessments"] });
    },
  });
}

export function useBulkReassignAssessments() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      fromOwnerId,
      toOwnerId,
    }: {
      fromOwnerId: string | null;
      toOwnerId: string | null;
    }) =>
      api<{ reassigned: number }>("/admin/assessments/bulk-reassign", {
        method: "POST",
        body: JSON.stringify({ fromOwnerId, toOwnerId }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "users"] });
      qc.invalidateQueries({ queryKey: ["admin", "user-assessments"] });
    },
  });
}

export function useCreateUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateUserInput) =>
      api<AdminUser>("/admin/users", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "users"] });
    },
  });
}
