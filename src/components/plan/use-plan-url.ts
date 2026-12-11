"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { getCurrentPatch, getPatch } from "@/lib/game-data";
import type { Patch } from "@/lib/game-data/schema";
import { emptyPlan, type PlanState } from "@/lib/game-data/share-state";
import { decodePlan, encodePlan, PLAN_PARAM } from "@/lib/planner/share-url";
import {
  channelName,
  isRoomId,
  newRoomId,
  parseSyncMessage,
  ROOM_STORAGE_KEY,
  roomFromHash,
  type SyncMessage,
} from "@/lib/war-room/plan-sync";

export type PlanView = {
  plan: PlanState;
  /** The patch the plan is pinned to, which may be older than the current one. */
  patch: Patch;
  /** True when the link in the URL could not be read and an empty plan was started. */
  unreadable: boolean;
};

function isEmptyPlan(plan: PlanState): boolean {
  const { factionId, army, enemy, stronghold, upgrades } = plan;
  return factionId === null && army.length + enemy.length + stronghold.length + upgrades.length === 0;
}

/** An empty plan has no `p` at all, so the plain page URL stays clean. */
export async function planToParam(plan: PlanState): Promise<string | null> {
  return isEmptyPlan(plan) ? null : encodePlan(plan);
}

async function loadPlan(param: string | null): Promise<PlanView> {
  const current = getCurrentPatch();
  const empty = { plan: emptyPlan(current.patch.id), patch: current };
  if (param === null) return { ...empty, unreadable: false };
  const result = await decodePlan(param, getPatch);
  return result.ok
    ? { plan: result.plan, patch: result.patch, unreadable: false }
    : { ...empty, unreadable: true };
}

/**
 * This window's room: the one in `#room=` if a War Room popped it out,
 * else the one this tab already had, else a new one. Kept in session
 * storage so a reload stays in the same room.
 */
function resolveRoomId(): string | null {
  const fromHash = roomFromHash(window.location.hash);
  try {
    const stored = window.sessionStorage.getItem(ROOM_STORAGE_KEY);
    const id = fromHash ?? (isRoomId(stored) ? stored : newRoomId());
    window.sessionStorage.setItem(ROOM_STORAGE_KEY, id);
    return id;
  } catch {
    // Storage blocked: a pop-out still syncs until it reloads.
    try {
      return fromHash ?? newRoomId();
    } catch {
      return null;
    }
  }
}

/**
 * Keeps a plan in the `p` query parameter. Opening a link restores its plan;
 * every change rewrites `p` in place without adding history or scrolling.
 * `view` is null until the URL has been read.
 *
 * Windows in the same room (a War Room and the panels it popped out) share
 * every change, so the plan is the same in all of them. `roomId` is null
 * until it is known, or where the browser can't sync windows.
 */
export function usePlanUrl(): {
  view: PlanView | null;
  update: (plan: PlanState) => void;
  roomId: string | null;
} {
  const router = useRouter();
  const pathname = usePathname();
  const param = useSearchParams().get(PLAN_PARAM);
  const [view, setView] = useState<PlanView | null>(null);
  /**
   * Values this hook wrote to the URL that it has not seen come back yet,
   * oldest first. Two quick edits each write the URL, and the first can land
   * after the second was made: it must not be read back over the newer plan.
   */
  const written = useRef<(string | null)[]>([]);
  const latestEdit = useRef(0);
  /** The `p` the URL holds now, as of the last render that changed it. */
  const current = useRef(param);
  const channel = useRef<BroadcastChannel | null>(null);
  // Never shown, so reading it on the first browser render can't mismatch.
  const [roomId] = useState(() => (typeof window === "undefined" ? null : resolveRoomId()));

  const replaceUrl = useCallback(
    (next: string | null) =>
      router.replace(next ? `${pathname}?${PLAN_PARAM}=${next}` : pathname, { scroll: false }),
    [pathname, router],
  );

  useEffect(() => {
    if (roomId === null || typeof BroadcastChannel === "undefined") return;
    const room = new BroadcastChannel(channelName(roomId));
    const send = (message: SyncMessage) => room.postMessage(message);
    room.onmessage = (event: MessageEvent) => {
      const message = parseSyncMessage(event.data);
      if (!message) return;
      if (message.type === "hello") {
        send({ type: "plan", param: current.current });
        return;
      }
      if (message.param === current.current) return;
      // Another window's change wins over any edit of ours still encoding,
      // and our own writes that haven't come back will not be told apart now.
      latestEdit.current++;
      written.current = [];
      replaceUrl(message.param);
    };
    channel.current = room;
    send({ type: "hello" });
    return () => {
      room.close();
      if (channel.current === room) channel.current = null;
    };
  }, [roomId, replaceUrl]);

  useEffect(() => {
    current.current = param;
    const own = written.current.indexOf(param);
    if (own >= 0) {
      written.current = written.current.slice(own + 1);
      return;
    }
    let stale = false;
    void loadPlan(param).then((loaded) => {
      if (!stale) setView(loaded);
    });
    return () => {
      stale = true;
    };
  }, [param]);

  const update = useCallback(
    (plan: PlanState) => {
      setView((old) => (old ? { plan, patch: old.patch, unreadable: false } : old));
      const edit = ++latestEdit.current;
      planToParam(plan).then(
        (next) => {
          if (edit !== latestEdit.current) return;
          // Writing the value the URL already holds changes nothing, and nothing comes back.
          if (next !== current.current) {
            written.current = [...written.current, next];
            channel.current?.postMessage({ type: "plan", param: next } satisfies SyncMessage);
          }
          replaceUrl(next);
        },
        // Too big for a link: the address keeps the last plan that fit, and
        // Copy link says why.
        () => {},
      );
    },
    [replaceUrl],
  );

  return { view, update, roomId };
}
