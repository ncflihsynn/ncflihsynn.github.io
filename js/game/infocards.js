// Non-blocking info cards: a small queue model plus a DOM view. They never pause the game loop.

export const CARD_LIFETIME_MS = 6000;
export const CARD_LEAVE_MS = 400;
export const CARD_WALK_AWAY_PX = 8 * 48;

export function createInfoCards(maxVisible = 2) {
  return { cards: [], maxVisible, nextId: 1, version: 0 };
}

export function visibleInfoCards(model) {
  return model.cards.slice(0, model.maxVisible);
}

// A card with the same tag and text that is already waiting or showing is not added twice.
export function pushInfoCard(model, { tag, lines, anchorX = null }) {
  const same = model.cards.some((card) => card.tag === tag &&
    card.lines.join("|") === lines.join("|") && !card.leaving);
  if (same) return null;
  const card = { id: model.nextId, tag, lines, anchorX, ageMs: 0, leaving: false, leaveMs: 0 };
  model.nextId += 1;
  model.cards.push(card);
  model.version += 1;
  return card;
}

export function dismissInfoCard(model, id, immediate = false) {
  const card = model.cards.find((item) => item.id === id);
  if (!card) return false;
  if (immediate) model.cards = model.cards.filter((item) => item !== card);
  else if (!card.leaving) Object.assign(card, { leaving: true, leaveMs: 0 });
  model.version += 1;
  return true;
}

export function dismissAllInfoCards(model, immediate = false) {
  for (const card of [...model.cards]) dismissInfoCard(model, card.id, immediate);
}

export function clearInfoCards(model) {
  model.cards = [];
  model.version += 1;
}

// Only the cards on screen age; the ones waiting in the queue start their six seconds when shown.
export function updateInfoCards(model, deltaMs, playerX) {
  for (const card of visibleInfoCards(model)) {
    if (card.leaving) {
      card.leaveMs += deltaMs;
      continue;
    }
    card.ageMs += deltaMs;
    const walkedAway = card.anchorX !== null && Math.abs(playerX - card.anchorX) > CARD_WALK_AWAY_PX;
    if (card.ageMs >= CARD_LIFETIME_MS || walkedAway) Object.assign(card, { leaving: true, leaveMs: 0 });
  }
  const before = model.cards.length;
  model.cards = model.cards.filter((card) => !(card.leaving && card.leaveMs >= CARD_LEAVE_MS));
  if (model.cards.length !== before) model.version += 1;
  return model.cards.length !== before;
}

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export function createInfoCardView(container, model, onClose) {
  const nodes = new Map();
  let renderedVersion = -1;

  function build(card) {
    const node = element("aside", "info-card");
    node.dataset.infoCard = String(card.id);
    const header = element("div", "info-card-tag");
    header.append(element("span", "", card.tag));
    const close = element("button", "info-card-close", "x");
    close.type = "button";
    close.setAttribute("aria-label", `Close ${card.tag} card`);
    close.addEventListener("click", () => onClose(card.id));
    header.append(close);
    const body = element("div", "info-card-body");
    for (const line of card.lines) body.append(element("p", "", line));
    node.append(header, body, element("span", "info-card-notch"));
    container.append(node);
    return {
      node,
      width: node.offsetWidth,
      height: node.offsetHeight,
      stageWidth: 0,
      left: null,
      top: null,
      notch: null,
      leaving: false,
    };
  }

  // Places the visible cards at the top of the stage, each notch pointing toward its object.
  function render(cameraX, stageWidth, topOffset = 0) {
    const visible = visibleInfoCards(model);
    if (renderedVersion !== model.version) {
      for (const [id, entry] of nodes) {
        if (!visible.some((card) => card.id === id)) {
          entry.node.remove();
          nodes.delete(id);
        }
      }
      for (const card of visible) if (!nodes.has(card.id)) nodes.set(card.id, build(card));
      renderedVersion = model.version;
    }
    if (visible.length === 0) return;

    let top = 8 + topOffset;
    for (const card of visible) {
      const entry = nodes.get(card.id);
      if (!entry) continue;
      if (entry.stageWidth !== stageWidth) {
        entry.width = entry.node.offsetWidth;
        entry.height = entry.node.offsetHeight;
        entry.stageWidth = stageWidth;
      }
      if (entry.leaving !== card.leaving) {
        entry.leaving = card.leaving;
        entry.node.classList.toggle("is-leaving", card.leaving);
      }
      const anchor = card.anchorX === null ? stageWidth / 2 : card.anchorX - cameraX;
      const left = Math.round(Math.max(6, Math.min(stageWidth - entry.width - 6, anchor - entry.width / 2)));
      const notch = Math.round(Math.max(14, Math.min(entry.width - 14, anchor - left)));
      if (entry.left !== left) {
        entry.left = left;
        entry.node.style.left = `${left}px`;
      }
      if (entry.top !== top) {
        entry.top = top;
        entry.node.style.top = `${top}px`;
      }
      if (entry.notch !== notch) {
        entry.notch = notch;
        entry.node.style.setProperty("--notch-x", `${notch}px`);
      }
      top += entry.height + 16;
    }
  }

  function clear() {
    for (const entry of nodes.values()) entry.node.remove();
    nodes.clear();
    renderedVersion = -1;
  }

  return { render, clear };
}
