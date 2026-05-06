import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@clerk/react";

export type Me = {
  id: string;
  email: string | null;
  name: string | null;
  isAdmin: boolean;
};

const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

export function useMe() {
  const { getToken } = useAuth();
  return useQuery<Me>({
    queryKey: ["me"],
    queryFn: async () => {
      const token = await getToken();
      const res = await fetch(`${basePath}/api/me`, {
        credentials: "same-origin",
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
      if (!res.ok) throw new Error("Failed to load user");
      return (await res.json()) as Me;
    },
    staleTime: 60_000,
  });
}
