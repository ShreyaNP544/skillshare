import { create } from "zustand";

export type Toast = {
  id: number;
  tone: "success" | "error" | "info";
  title: string;
};

type ToastState = {
  toasts: Toast[];
  push: (tone: Toast["tone"], title: string) => void;
  dismiss: (id: number) => void;
};

let nextId = 1;

/** App-wide toast queue. Any client component can call `toast.success(...)` without a provider. */
export const useToastStore = create<ToastState>((set) => ({
  toasts: [],
  push: (tone, title) => {
    const id = nextId++;
    set((s) => ({ toasts: [...s.toasts.slice(-3), { id, tone, title }] }));
    setTimeout(
      () => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
      tone === "error" ? 6000 : 4000,
    );
  },
  dismiss: (id) =>
    set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));

export const toast = {
  success: (title: string) => useToastStore.getState().push("success", title),
  error: (title: string) => useToastStore.getState().push("error", title),
  info: (title: string) => useToastStore.getState().push("info", title),
};
