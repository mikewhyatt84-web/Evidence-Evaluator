import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@clerk/react";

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
  province: string | null;
  courses: string[];
  createdAt: string;
  assessmentCount: number;
  draftCount: number;
  completeCount: number;
  invitationSent?: boolean;
  invitationStatus?: "sent" | "failed";
};

export type CreateUserInput = {
  email: string;
  name: string;
  role: UserRole;
  province?: string;
  courses?: string[];
};

export type UpdateUserInput = {
  id: string;
  isAdmin?: boolean;
  name?: string;
  role?: UserRole;
  province?: string | null;
  courses?: string[] | null;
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

async function api<T>(
  path: string,
  token: string | null,
  init?: RequestInit,
): Promise<T> {
  const res = await fetch(`${basePath}/api${path}`, {
    credentials: "same-origin",
    headers: {
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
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
  const { getToken } = useAuth();
  return useQuery<AdminUsersResponse>({
    queryKey: ["admin", "users"],
    queryFn: async () => {
      const token = await getToken();
      return api<AdminUsersResponse>("/admin/users", token);
    },
  });
}

export function useUpdateAdminUser() {
  const { getToken } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...fields }: UpdateUserInput) => {
      const token = await getToken();
      return api<AdminUser>(`/admin/users/${id}`, token, {
        method: "PATCH",
        body: JSON.stringify(fields),
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "users"] });
      qc.invalidateQueries({ queryKey: ["me"] });
    },
  });
}

export function useUserAssessments(userId: string | null) {
  const { getToken } = useAuth();
  return useQuery<AdminUserAssessment[]>({
    queryKey: ["admin", "user-assessments", userId],
    queryFn: async () => {
      const token = await getToken();
      return api<AdminUserAssessment[]>(`/admin/users/${userId}/assessments`, token);
    },
    enabled: !!userId,
  });
}

export function useReassignAssessment() {
  const { getToken } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ownerId }: { id: string; ownerId: string | null }) => {
      const token = await getToken();
      return api<{ id: string; ownerId: string | null; subjectName: string }>(
        `/admin/assessments/${id}/reassign`,
        token,
        { method: "PATCH", body: JSON.stringify({ ownerId }) },
      );
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "users"] });
      qc.invalidateQueries({ queryKey: ["admin", "user-assessments"] });
    },
  });
}

export function useBulkReassignAssessments() {
  const { getToken } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      fromOwnerId,
      toOwnerId,
    }: {
      fromOwnerId: string | null;
      toOwnerId: string | null;
    }) => {
      const token = await getToken();
      return api<{ reassigned: number }>("/admin/assessments/bulk-reassign", token, {
        method: "POST",
        body: JSON.stringify({ fromOwnerId, toOwnerId }),
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "users"] });
      qc.invalidateQueries({ queryKey: ["admin", "user-assessments"] });
    },
  });
}

export type RoleUser = {
  id: string;
  name: string | null;
  email: string | null;
  role: UserRole | null;
};

export function useUsersByRole(roles: UserRole[]) {
  const { getToken } = useAuth();
  const rolesKey = roles.slice().sort().join(",");
  return useQuery<RoleUser[]>({
    queryKey: ["users-by-role", rolesKey],
    queryFn: async () => {
      const token = await getToken();
      return api<RoleUser[]>(`/users/by-role?roles=${encodeURIComponent(rolesKey)}`, token);
    },
    enabled: roles.length > 0,
  });
}

export function useDeleteUser() {
  const { getToken } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const token = await getToken();
      return api<void>(`/admin/users/${id}`, token, { method: "DELETE" });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "users"] });
    },
  });
}

export function useResendInvitation() {
  const { getToken } = useAuth();
  return useMutation({
    mutationFn: async (id: string) => {
      const token = await getToken();
      return api<{ sent: boolean; type: "invitation" | "signin_link" }>(
        `/admin/users/${id}/resend-invitation`,
        token,
        { method: "POST" },
      );
    },
  });
}

export function useCreateUser() {
  const { getToken } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: CreateUserInput) => {
      const token = await getToken();
      return api<AdminUser>("/admin/users", token, {
        method: "POST",
        body: JSON.stringify(input),
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "users"] });
    },
  });
}
