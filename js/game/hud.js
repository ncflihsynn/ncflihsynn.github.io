// Top bar: stamps, the final door, gates, shields, and perk badges. Totals come from state.js, not from the page.

import { ACTIVE_GATES, MAX_SHIELDS, STAMPS } from "./state.js";

export { MAX_SHIELDS };

export function hudModel(state) {
  const stamps = STAMPS.filter((stamp) => state.stamps[stamp]).length;
  const gates = ACTIVE_GATES.filter((id) => state.gates[id]?.opened).length;
  return {
    stamps,
    stampText: `${stamps} of ${STAMPS.length}`,
    gates,
    gateText: `${gates} of ${ACTIVE_GATES.length}`,
    doorOpen: stamps === STAMPS.length,
    doorText: `Final door: ${STAMPS.length} stamps`,
    shields: state.shields ?? 0,
    perks: { lyceumLogic: state.perks?.lyceumLogic === true, campusBoots: state.perks?.campusBoots === true },
  };
}

function buildSlots(container, className, items) {
  if (container.children.length === items.length) return;
  container.replaceChildren(...items.map((item) => {
    const slot = document.createElement("span");
    slot.className = className;
    slot.setAttribute("role", "img");
    for (const [key, value] of Object.entries(item)) slot.dataset[key] = value;
    return slot;
  }));
}

export function updateStampTray(root, state) {
  const model = hudModel(state);
  for (const slot of root.querySelectorAll("[data-stamp]")) {
    const stamp = slot.dataset.stamp;
    const collected = state.stamps[stamp] === true;
    if (collected && !slot.classList.contains("is-collected")) {
      slot.classList.add("is-flashing");
      slot.addEventListener("animationend", () => slot.classList.remove("is-flashing"), { once: true });
    }
    slot.classList.toggle("is-collected", collected);
    const name = `${stamp[0].toUpperCase()}${stamp.slice(1)}`;
    slot.setAttribute("aria-label", `${name} stamp, ${collected ? "collected" : "not collected"}`);
  }
  const stampCount = root.querySelector("[data-stamp-count]");
  if (stampCount instanceof HTMLElement) stampCount.textContent = model.stampText;

  const doorText = root.querySelector("[data-door-text]");
  if (doorText instanceof HTMLElement) doorText.textContent = model.doorOpen ? "Final door: open" : model.doorText;
  const doorIcon = root.querySelector("[data-door-icon]");
  if (doorIcon instanceof SVGElement) doorIcon.classList.toggle("is-open", model.doorOpen);

  const gateLabel = root.querySelector("[data-gate-count]");
  if (gateLabel instanceof HTMLElement) gateLabel.textContent = model.gateText;
  const gateBar = root.querySelector("[data-gate-bar]");
  if (gateBar instanceof HTMLElement) {
    buildSlots(gateBar, "gate-slot", ACTIVE_GATES.map((id) => ({ gateSlot: id })));
    for (const slot of gateBar.children) {
      const gateId = slot.dataset.gateSlot;
      const opened = state.gates[gateId]?.opened === true;
      slot.classList.toggle("is-opened", opened);
      slot.setAttribute("aria-label", `Gate ${gateId.toUpperCase()}, ${opened ? "open" : "closed"}`);
      slot.title = `Gate ${gateId.toUpperCase()}`;
    }
  }

  const shieldRow = root.querySelector("[data-shield-row]");
  if (shieldRow instanceof HTMLElement) {
    buildSlots(shieldRow, "shield-slot", Array.from({ length: MAX_SHIELDS }, (_, index) => ({ shieldSlot: String(index) })));
    [...shieldRow.children].forEach((slot, index) => {
      slot.classList.toggle("is-full", index < model.shields);
      slot.setAttribute("aria-label", index < model.shields ? "Shield held" : "Shield slot empty");
    });
  }
  for (const badge of root.querySelectorAll("[data-perk-badge]")) {
    badge.hidden = !model.perks[badge.dataset.perkBadge];
  }
  const power = root.querySelector("[data-hud-power]");
  if (power instanceof HTMLElement) power.classList.toggle("is-idle", model.shields === 0 && !model.perks.lyceumLogic && !model.perks.campusBoots);
}
