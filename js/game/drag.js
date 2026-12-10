// One drag component for the whole game: pointer events with capture, a ghost that follows the cursor,
// drop targets found with elementFromPoint, and a keyboard path (arrows, Enter to pick up, Enter to drop).

const DRAG_START_PX = 5;

export function attachDrag(root, { itemSelector, targetSelector, onDrop, swipe = false, onStatus = () => {} }) {
  let active = null;
  let ghost = null;
  let start = null;
  let moved = false;
  let hovered = null;

  function setHover(target) {
    if (hovered === target) return;
    hovered?.classList.remove("is-drop-hover");
    hovered = target;
    hovered?.classList.add("is-drop-hover");
  }

  function findItem(id) {
    return [...root.querySelectorAll(itemSelector)].find((element) => element.dataset.dragItem === id);
  }

  function finish(item, target) {
    setHover(null);
    item.classList.remove("is-dragging", "is-picked");
    if (swipe) item.style.transform = "";
    const id = item.dataset.dragItem;
    const accepted = Boolean(target) && onDrop(id, target.dataset.dragTarget);
    if (!accepted && ghost && start) {
      // A wrong drop slides the tag back in three steps.
      const rejected = ghost;
      rejected.style.transition = "left 180ms steps(3, end), top 180ms steps(3, end)";
      rejected.style.left = `${start.x}px`;
      rejected.style.top = `${start.y}px`;
      window.setTimeout(() => rejected.remove(), 200);
    } else {
      ghost?.remove();
    }
    active = null;
    ghost = null;
    start = null;
    moved = false;
    return accepted;
  }

  root.addEventListener("pointerdown", (event) => {
    const item = event.target instanceof Element && event.target.closest(itemSelector);
    if (!(item instanceof HTMLElement) || (event.pointerType === "mouse" && event.button !== 0)) return;
    event.preventDefault();
    item.setPointerCapture(event.pointerId);
    active = item;
    moved = false;
    start = { x: event.clientX, y: event.clientY };
  });

  root.addEventListener("pointermove", (event) => {
    if (!active || !active.hasPointerCapture(event.pointerId)) return;
    const distance = event.clientX - start.x;
    if (!moved && Math.hypot(distance, event.clientY - start.y) < DRAG_START_PX) return;
    moved = true;
    if (swipe) {
      active.style.transform = `translateX(${distance}px) rotate(${Math.max(-8, Math.min(8, distance / 15))}deg)`;
      return;
    }
    if (!ghost) {
      ghost = document.createElement("span");
      ghost.className = "drag-ghost";
      ghost.textContent = active.textContent;
      document.body.append(ghost);
      active.classList.add("is-dragging");
    }
    ghost.style.left = `${event.clientX}px`;
    ghost.style.top = `${event.clientY}px`;
    const under = document.elementFromPoint(event.clientX, event.clientY)?.closest(targetSelector);
    setHover(under instanceof HTMLElement && root.contains(under) ? under : null);
  });

  root.addEventListener("pointerup", (event) => {
    if (!active || !active.hasPointerCapture(event.pointerId)) return;
    if (!moved) {
      active = null;
      start = null;
      return;
    }
    const distance = event.clientX - start.x;
    const target = swipe
      ? Math.abs(distance) >= 60
        ? root.querySelector(`${targetSelector}[data-drag-target="${distance > 0}"]`)
        : null
      : document.elementFromPoint(event.clientX, event.clientY)?.closest(targetSelector);
    finish(active, target instanceof HTMLElement && root.contains(target) ? target : null);
  });

  root.addEventListener("pointercancel", () => {
    if (active) finish(active, null);
  });

  root.addEventListener("keydown", (event) => {
    if (swipe) return;
    const item = event.target instanceof Element && event.target.closest(itemSelector);
    const target = event.target instanceof Element && event.target.closest(targetSelector);
    const visible = (element) => element instanceof HTMLElement && element.getClientRects().length > 0;
    const options = [...root.querySelectorAll(active ? targetSelector : itemSelector)].filter(visible);
    if (event.key.startsWith("Arrow") && (item || target) && options.length) {
      event.preventDefault();
      const index = options.indexOf(document.activeElement);
      const direction = ["ArrowRight", "ArrowDown"].includes(event.key) ? 1 : -1;
      options[(index + direction + options.length) % options.length].focus();
    } else if (event.key === "Enter" && item instanceof HTMLElement && !active) {
      event.preventDefault();
      active = item;
      item.classList.add("is-picked");
      onStatus(`Picked up ${item.dataset.dragItem}. Arrows choose a box. Enter drops it.`);
      root.querySelector(targetSelector)?.focus();
    } else if (event.key === "Enter" && active && target instanceof HTMLElement) {
      event.preventDefault();
      const id = active.dataset.dragItem;
      const accepted = finish(active, target);
      onStatus(accepted ? `Dropped ${id}.` : `${id} stays where it was.`);
      findItem(id)?.focus();
    } else if (event.key === "Escape" && active) {
      const id = active.dataset.dragItem;
      finish(active, null);
      findItem(id)?.focus();
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  });
}
