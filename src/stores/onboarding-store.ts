import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { SkillLevel } from "@/generated/prisma/enums";

export type Goal = "learn" | "teach" | "build";
export type StepId = "goals" | "about" | "learn" | "teach" | "time" | "done";

/** Steps adapt to goals: no "what do you teach" for someone who only wants to learn. */
export function stepsFor(goals: Goal[]): StepId[] {
  const steps: StepId[] = ["goals", "about"];
  if (goals.includes("learn") || goals.includes("build")) steps.push("learn");
  if (goals.includes("teach")) steps.push("teach", "time");
  steps.push("done");
  return steps;
}

type Picks = Record<string, SkillLevel>;

type OnboardingState = {
  ownerId: string | null;
  step: StepId;
  goals: Goal[];
  learn: Picks;
  teach: Picks;
  times: string[];
  claim: (userId: string) => void;
  setStep: (step: StepId) => void;
  toggleGoal: (goal: Goal) => void;
  togglePick: (kind: "learn" | "teach", skillId: string, level: SkillLevel) => void;
  setLevel: (kind: "learn" | "teach", skillId: string, level: SkillLevel) => void;
  toggleTime: (id: string) => void;
};

const safeSession = createJSONStorage(() => ({
  getItem: (k: string) => {
    try {
      return sessionStorage.getItem(k);
    } catch {
      return null;
    }
  },
  setItem: (k: string, v: string) => {
    try {
      sessionStorage.setItem(k, v);
    } catch {}
  },
  removeItem: (k: string) => {
    try {
      sessionStorage.removeItem(k);
    } catch {}
  },
}));

const initial = { step: "goals" as StepId, goals: ["learn"] as Goal[], learn: {}, teach: {}, times: [] as string[] };

/** Wizard answers survive a refresh (sessionStorage) and are scoped to the signed-in user. */
export const useOnboardingStore = create<OnboardingState>()(
  persist(
    (set, get) => ({
      ownerId: null,
      ...initial,
      claim: (userId) => {
        if (get().ownerId !== userId) set({ ownerId: userId, ...initial });
      },
      setStep: (step) => set({ step }),
      toggleGoal: (goal) => set((s) => ({ goals: s.goals.includes(goal) ? s.goals.filter((g) => g !== goal) : [...s.goals, goal] })),
      togglePick: (kind, skillId, level) =>
        set((s) => {
          const next = { ...s[kind] };
          if (next[skillId]) delete next[skillId];
          else next[skillId] = level;
          return { [kind]: next } as Partial<OnboardingState>;
        }),
      setLevel: (kind, skillId, level) => set((s) => ({ [kind]: { ...s[kind], [skillId]: level } }) as Partial<OnboardingState>),
      toggleTime: (id) => set((s) => ({ times: s.times.includes(id) ? s.times.filter((t) => t !== id) : [...s.times, id] })),
    }),
    { name: "cb-onboarding", storage: safeSession },
  ),
);
