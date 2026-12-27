import type { Patch } from "@/lib/game-data/schema";
import {
  matchingPreset,
  PRESET_LABELS,
  type Layout,
} from "@/lib/war-room/layout";
import { Icon } from "./room-pane";

type Props = {
  patch: Patch;
  layout: Layout;
  /** The plan is in the address bar, so the link is the save. */
  shared: boolean;
  tip: string | null;
  onLayouts: () => void;
  onDensity: () => void;
  onTipOff: () => void;
};

/**
 * The line under the room: which data the plan uses, whether the link holds
 * it, the layout and the density, and for the first few visits a tip.
 */
export function StatusBar({
  patch,
  layout,
  shared,
  tip,
  onLayouts,
  onDensity,
  onTipOff,
}: Props) {
  const name = matchingPreset(layout);
  return (
    <div className="war-room-status">
      <span title="The data this plan uses">
        {patch.patch.id} ·{" "}
        {patch.patch.stage === "live" ? "live data" : "preview data"}
      </span>
      <span data-shared={shared || undefined}>
        {shared ? "Plan saved in link" : "Not shared yet"}
      </span>
      <button
        type="button"
        className="status-button"
        onClick={onLayouts}
        aria-haspopup="dialog"
      >
        Layout: {name ? PRESET_LABELS[name] : "Custom"}
      </button>
      <button
        type="button"
        className="status-button"
        onClick={onDensity}
        aria-label={`Density: ${layout.density === "compact" ? "Compact" : "Comfortable"}. Switch.`}
      >
        {layout.density === "compact" ? "Compact" : "Comfortable"}
      </button>
      {tip ? (
        <span className="status-tip">
          <span>Tip: {tip}</span>
          <button
            type="button"
            className="status-tip-close"
            aria-label="Stop showing tips"
            onClick={onTipOff}
          >
            <Icon name="close" />
          </button>
        </span>
      ) : null}
    </div>
  );
}
