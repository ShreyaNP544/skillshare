"use client";

import { useCallback, useState } from "react";

/** Open/close state for modals and panels. */
export function useDisclosure(initial = false) {
  const [isOpen, setOpen] = useState(initial);
  return {
    isOpen,
    open: useCallback(() => setOpen(true), []),
    close: useCallback(() => setOpen(false), []),
    onOpenChange: setOpen,
  };
}
