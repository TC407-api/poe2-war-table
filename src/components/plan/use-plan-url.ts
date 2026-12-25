"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { getCurrentPatch, getPatch } from "@/lib/game-data";
import type { Patch } from "@/lib/game-data/schema";
import { emptyPlan, type PlanState } from "@/lib/game-data/share-state";
import { decodePlan, encodePlan, PLAN_PARAM } from "@/lib/planner/share-url";
import {
  channelName,
  isNewer,
  newRoomId,
  parseSyncMessage,
  roomFromHash,
  roomHash,
  type SyncMessage,
  type Version,
} from "@/lib/war-room/plan-sync";

export type PlanView = {
  plan: PlanState;
  /** The patch the plan is pinned to, which may be older than the current one. */
  patch: Patch;
  /** True when the link in the URL could not be read and an empty plan was started. */
  unreadable: boolean;
};

export function isEmptyPlan(plan: PlanState): boolean {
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

type Room = {
  /** Shared by a War Room and its pop-outs. */
  id: string;
  /** This window's own id, to break ties between changes. */
  self: string;
  /** True in a window a War Room popped out; it keeps `#room=` in its URL. */
  poppedOut: boolean;
};

/** The War Room's own page. It always opens its own room, even if a pop-out navigated to it. */
const ROOM_PATH = "/plan";

function joinRoom(pathname: string): Room | null {
  if (typeof BroadcastChannel === "undefined") return null;
  try {
    const fromHash = pathname === ROOM_PATH ? null : roomFromHash(window.location.hash);
    return { id: fromHash ?? newRoomId(), self: newRoomId(), poppedOut: fromHash !== null };
  } catch {
    return null; // No crypto.randomUUID outside a secure context: no sync, the page still works.
  }
}

/**
 * Keeps a plan in the `p` query parameter. Opening a link restores its plan;
 * every change rewrites `p` in place without adding history or scrolling.
 * `view` is null until the URL has been read.
 *
 * A War Room and the panels it popped out share every change, so the plan
 * is the same in all of them. `roomId` is null where the browser can't sync
 * windows; pass it to a pop-out as `#room=<id>`.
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
  const [room] = useState(() => (typeof window === "undefined" ? null : joinRoom(pathname)));
  /** The newest plan this window knows of, and its version, whether or not the URL shows it yet. */
  const known = useRef<{ param: string | null } & Version>({
    param,
    seq: 0,
    from: room?.self ?? "",
  });

  /** The `p` this window last asked the router for, which the URL may not show yet. */
  const target = useRef(param);

  const replaceUrl = useCallback(
    (next: string | null) => {
      target.current = next;
      const hash = room?.poppedOut ? roomHash(room.id) : "";
      router.replace(next ? `${pathname}?${PLAN_PARAM}=${next}${hash}` : `${pathname}${hash}`, {
        scroll: false,
      });
    },
    [pathname, router, room],
  );

  useEffect(() => {
    if (room === null) return;
    const channel_ = new BroadcastChannel(channelName(room.id));
    const sendKnown = () =>
      channel_.postMessage({ type: "plan", ...known.current } satisfies SyncMessage);
    channel_.onmessage = (event: MessageEvent) => {
      const message = parseSyncMessage(event.data);
      if (!message) return;
      if (message.type === "hello") {
        // Only the War Room answers, so a pop-out always takes its plan.
        if (!room.poppedOut) sendKnown();
        return;
      }
      if (!isNewer(message, known.current)) return;
      known.current = { param: message.param, seq: message.seq, from: message.from };
      if (message.param === target.current) return;
      // A newer change wins over any edit of ours still encoding, and our own
      // writes that haven't come back can't be told apart from it now.
      latestEdit.current++;
      written.current = [];
      replaceUrl(message.param);
    };
    channel.current = channel_;
    // A pop-out asks for the plan, in case it changed while this window loaded.
    // A War Room keeps the plan it opened with until someone edits.
    if (room.poppedOut) channel_.postMessage({ type: "hello" } satisfies SyncMessage);
    return () => {
      channel_.close();
      if (channel.current === channel_) channel.current = null;
    };
  }, [room, replaceUrl]);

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
          if (next !== current.current) written.current = [...written.current, next];
          if (next !== known.current.param) {
            known.current = { param: next, seq: known.current.seq + 1, from: room?.self ?? "" };
            channel.current?.postMessage({ type: "plan", ...known.current } satisfies SyncMessage);
          }
          replaceUrl(next);
        },
        // Too big for a link: the address keeps the last plan that fit, and
        // Copy link says why.
        () => {},
      );
    },
    [replaceUrl, room],
  );

  return { view, update, roomId: room?.id ?? null };
}
