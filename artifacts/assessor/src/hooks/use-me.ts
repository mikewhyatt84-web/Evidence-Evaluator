import { useQuery } from "@tanstack/react-query";

export type Me = {
  id: string;
  email: string | null;
  name: string | null;
  isAdmin: boolean;
};

const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

export function useMe() {
  return useQuery<Me>({
    queryKey: ["me"],
    queryFn: async () => {
      const res = await fetch(`${basePath}/api/me`, {
        credentials: "same-origin",
      });
      if (!res.ok) throw new Error("Failed to load user");
      return (await res.json()) as Me;
    },
    staleTime: 60_000,
  });
}
