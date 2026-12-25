import { queryOptions } from "@tanstack/react-query";
import { api } from "@/shared/api/client";
import type { ContactsResponse } from "./types";

export const contactsQuery = (manager: string) =>
  queryOptions({
    queryKey: ["contacts", manager],
    queryFn: async ({ signal }) => (await api.get<ContactsResponse>("/contacts", { params: { manager }, signal })).data,
    staleTime: 0,
  });
