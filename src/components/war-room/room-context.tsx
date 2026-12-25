"use client";

import { createContext, useContext } from "react";
import type { Target } from "@/lib/war-room/search";

/**
 * What the War Room offers the panels inside it: a way to open a unit, class
 * or faction in the inspector, and which one is open. Outside the War Room
 * (the standalone Counters page) there is no inspector and `inspect` is null.
 */
export type RoomContextValue = {
  inspect: ((target: Target) => void) | null;
  selected: Target | null;
};

const RoomContext = createContext<RoomContextValue>({
  inspect: null,
  selected: null,
});

export const RoomProvider = RoomContext.Provider;

export function useRoom(): RoomContextValue {
  return useContext(RoomContext);
}

export function isSelected(selected: Target | null, target: Target): boolean {
  return selected?.kind === target.kind && selected.id === target.id;
}
