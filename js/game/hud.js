// Update the stamp and gate counters in the top bar.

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
