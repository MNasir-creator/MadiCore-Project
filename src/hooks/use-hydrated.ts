"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/**
 * False during server render and before hydration, true once React has attached handlers.
 * Used to keep submit buttons disabled until client-side handling is ready, so a form can never
 * fall back to a native submission (which, for GET, would put field values in the URL).
 */
export function useHydrated() {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}
