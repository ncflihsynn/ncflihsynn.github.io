// Update the stamp tray and draw the interaction card.

import { getWorldLayout } from "./world.js";
import { ACTIVE_GATES } from "./state.js";

export function updateStampTray(root, state) {
  for (const slot of root.querySelectorAll("[data-stamp]")) {
    const stamp = slot.dataset.stamp;
    const collected = state.stamps[stamp] === true;
    slot.classList.toggle("is-collected", collected);
    slot.setAttribute(
      "aria-label",
      `${stamp[0].toUpperCase()}${stamp.slice(1)} stamp, ${collected ? "collected" : "not collected"}`,
    );
  }
  const gateCount = ACTIVE_GATES.filter((id) => state.gates[id]?.opened).length;
  const gateLabel = root.querySelector("[data-gate-count]");
  if (gateLabel instanceof HTMLElement) {
    gateLabel.textContent = `${gateCount} / ${ACTIVE_GATES.length}`;
  }
  for (const slot of root.querySelectorAll("[data-gate-slot]")) {
    const gateId = slot.dataset.gateSlot;
    const opened = state.gates[gateId]?.opened === true;
    slot.classList.toggle("is-opened", opened);
    slot.setAttribute(
      "aria-label",
      `Gate ${gateId?.toUpperCase() ?? ""}, ${opened ? "open" : "closed"}`,
    );
  }
}

export function drawInteractionCard(context, state, viewport, palette) {
  if (state.screen !== "interacting" || !state.interaction) return;
  const { zones } = getWorldLayout(viewport.width);
  const zone = zones.find(({ id }) => id === state.interaction);
  if (!zone) return;

  const width = Math.min(290, viewport.width - 32);
  const left = Math.round((viewport.width - width) / 2);
  const top = 84;
  context.save();
  context.fillStyle = palette.paper;
  context.strokeStyle = palette.ink;
  context.lineWidth = 3;
  context.fillRect(left, top, width, 84);
  context.strokeRect(left, top, width, 84);
  context.fillStyle = palette.accent;
  context.fillRect(left + 12, top + 12, width - 24, 4);
  context.fillStyle = palette.ink;
  context.font = `700 22px ${palette.display}`;
  context.textBaseline = "top";
  context.fillText(zone.label, left + 14, top + 24);
  context.font = `500 12px ${palette.mono}`;
  context.fillText("Press E to return", left + 14, top + 56);
  context.restore();
}
