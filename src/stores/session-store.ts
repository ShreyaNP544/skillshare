import { create } from "zustand";

export type ClientUser = {
  id: string;
  name: string;
  username: string;
  email: string;
  role: "STUDENT" | "ADMIN";
  avatarUrl: string | null;
};

export type NotificationPreview = {
  id: string;
  type: string;
  title: string;
  body: string | null;
  link: string | null;
  readAt: string | null;
  createdAt: string;
};

type SessionData = { user: ClientUser | null; unread: number; incoming: number; preview: NotificationPreview[] };

type SessionState = SessionData & {
  setSession: (data: SessionData) => void;
  /** Optimistic update when notifications are opened; the next server render corrects it. */
  markRead: (id?: string) => void;
};

/**
 * Non-sensitive identity and badge counts for client components (sidebar, bell menu).
 * Hydrated from the server on every render by <SessionHydrator>. Never a source of truth
 * for authorization: the server checks every action itself.
 */
export const useSessionStore = create<SessionState>((set) => ({
  user: null,
  unread: 0,
  incoming: 0,
  preview: [],
  setSession: (data) => set(data),
  markRead: (id) =>
    set((s) => {
      const now = new Date().toISOString();
      if (!id) return { unread: 0, preview: s.preview.map((n) => ({ ...n, readAt: n.readAt ?? now })) };
      const wasUnread = s.preview.some((n) => n.id === id && !n.readAt);
      return {
        unread: wasUnread ? Math.max(0, s.unread - 1) : s.unread,
        preview: s.preview.map((n) => (n.id === id ? { ...n, readAt: n.readAt ?? now } : n)),
      };
    }),
}));
