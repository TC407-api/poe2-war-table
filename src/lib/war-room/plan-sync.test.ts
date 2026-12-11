import { describe, expect, it } from "vitest";
import { MAX_PARAM_LENGTH } from "@/lib/planner/limits";
import {
  channelName,
  isRoomId,
  newRoomId,
  parseSyncMessage,
  roomFromHash,
  roomHash,
} from "./plan-sync";

describe("room ids", () => {
  it("makes ids that pass its own check and round-trip through the hash", () => {
    const id = newRoomId();
    expect(isRoomId(id)).toBe(true);
    expect(roomFromHash(roomHash(id))).toBe(id);
    expect(channelName(id)).toBe(`war-table-plan:${id}`);
  });

  it("ignores a missing or malformed room in the hash", () => {
    expect(roomFromHash("")).toBeNull();
    expect(roomFromHash("#other=1")).toBeNull();
    expect(roomFromHash("#room=short")).toBeNull();
    expect(roomFromHash("#room=<script>alert(1)</script>")).toBeNull();
    expect(roomFromHash(`#room=${"a".repeat(65)}`)).toBeNull();
    expect(isRoomId(42)).toBe(false);
  });
});

describe("parseSyncMessage", () => {
  it("reads the two message shapes", () => {
    expect(parseSyncMessage({ type: "hello" })).toEqual({ type: "hello" });
    expect(parseSyncMessage({ type: "plan", param: null })).toEqual({ type: "plan", param: null });
    expect(parseSyncMessage({ type: "plan", param: "abc_-123" })).toEqual({
      type: "plan",
      param: "abc_-123",
    });
  });

  it("drops anything else", () => {
    for (const data of [
      null,
      undefined,
      "plan",
      42,
      [],
      {},
      { type: "hello", extra: 1 },
      { type: "plan" },
      { type: "plan", param: 7 },
      { type: "plan", param: "" },
      { type: "plan", param: "a b" },
      { type: "plan", param: "<b>x</b>" },
      { type: "plan", param: "abc=" },
      { type: "plan", param: "a".repeat(MAX_PARAM_LENGTH + 1) },
      { type: "plan", param: "abc", extra: true },
      { type: "layout", param: "abc" },
    ]) {
      expect(parseSyncMessage(data)).toBeNull();
    }
    expect(parseSyncMessage({ type: "plan", param: "a".repeat(MAX_PARAM_LENGTH) })).not.toBeNull();
  });
});
