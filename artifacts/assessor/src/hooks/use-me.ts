import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@clerk/react";

export type Me = {
  id: string;
  email: string | null;
  name: string | null;
  isAdmin: boolean;
  isCoachDeveloper: boolean;
  role: string | null;
};

export class NotInvitedError extends Error {
  readonly code = "not_invited";
  constructor() {
    super("not_invited");
    this.name = "NotInvitedError";
  }
}

const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

export function useMe() {
  const { getToken } = useAuth();
  return useQuery<Me, Error>({
    queryKey: ["me"],
    queryFn: async () => {
      const token = await getToken();
      const res = await fetch(`${basePath}/api/me`, {
        credentials: "same-origin",
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
      if (res.status === 403) {
        const data = await res.json().catch(() => ({}));
        if (data?.error === "not_invited") throw new NotInvitedError();
      }
      if (!res.ok) throw new Error("Failed to load user");
      return (await res.json()) as Me;
    },
    retry: (failureCount, error) => {
      if (error instanceof NotInvitedError) return false;
      return failureCount < 3;
    },
    staleTime: 60_000,
  });
}
