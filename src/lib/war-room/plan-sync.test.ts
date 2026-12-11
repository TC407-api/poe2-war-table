import { describe, expect, it } from "vitest";
import { MAX_PARAM_LENGTH } from "@/lib/planner/limits";
import {
  channelName,
  isNewer,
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

const FROM = "0b5c7c1e-1111-4222-8333-944455556666";
const v = { seq: 3, from: FROM };

describe("isNewer", () => {
  it("orders by counter, then by sender id, so every window picks the same winner", () => {
    expect(isNewer({ seq: 2, from: "a" }, { seq: 1, from: "z" })).toBe(true);
    expect(isNewer({ seq: 1, from: "z" }, { seq: 2, from: "a" })).toBe(false);
    expect(isNewer({ seq: 2, from: "b" }, { seq: 2, from: "a" })).toBe(true);
    expect(isNewer({ seq: 2, from: "a" }, { seq: 2, from: "b" })).toBe(false);
    expect(isNewer({ seq: 2, from: "a" }, { seq: 2, from: "a" })).toBe(false);
  });
});

describe("parseSyncMessage", () => {
  it("reads the two message shapes", () => {
    expect(parseSyncMessage({ type: "hello" })).toEqual({ type: "hello" });
    expect(parseSyncMessage({ type: "plan", param: null, ...v })).toEqual({
      type: "plan",
      param: null,
      ...v,
    });
    expect(parseSyncMessage({ type: "plan", param: "abc_-123", ...v })).toEqual({
      type: "plan",
      param: "abc_-123",
      ...v,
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
      { type: "plan", ...v },
      { type: "plan", param: "abc" },
      { type: "plan", param: "abc", seq: 1 },
      { type: "plan", param: "abc", seq: -1, from: FROM },
      { type: "plan", param: "abc", seq: 1.5, from: FROM },
      { type: "plan", param: "abc", seq: "1", from: FROM },
      { type: "plan", param: "abc", seq: 1, from: "bad" },
      { type: "plan", param: 7, ...v },
      { type: "plan", param: "", ...v },
      { type: "plan", param: "a b", ...v },
      { type: "plan", param: "<b>x</b>", ...v },
      { type: "plan", param: "abc=", ...v },
      { type: "plan", param: "a".repeat(MAX_PARAM_LENGTH + 1), ...v },
      { type: "plan", param: "abc", extra: true, ...v },
      { type: "layout", param: "abc", ...v },
    ]) {
      expect(parseSyncMessage(data)).toBeNull();
    }
    expect(
      parseSyncMessage({ type: "plan", param: "a".repeat(MAX_PARAM_LENGTH), ...v }),
    ).not.toBeNull();
  });
});
