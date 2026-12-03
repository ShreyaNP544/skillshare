import { create } from "zustand";
import { persist } from "zustand/middleware";

type ExploreState = {
  view: "grid" | "list";
  filtersOpen: boolean;
  setView: (view: "grid" | "list") => void;
  toggleFilters: () => void;
};

/**
 * UI preferences for the explore page. The filters themselves live in the URL
 * (shareable, back-button friendly); only presentation state lives here.
 */
export const useExploreStore = create<ExploreState>()(
  persist(
    (set) => ({
      view: "grid",
      filtersOpen: false,
      setView: (view) => set({ view }),
      toggleFilters: () => set((s) => ({ filtersOpen: !s.filtersOpen })),
    }),
    { name: "cb-explore" },
  ),
);
