import { api } from "@/shared/api/client";
import type { NewNote } from "./schemas";

export const createNote = (input: NewNote) => api.post("/notes", input);

export const updateNote = ({ id, text }: { id: number; text: string }) => api.patch(`/notes/${id}`, { text });

export const deleteNote = (id: number) => api.delete(`/notes/${id}`);
