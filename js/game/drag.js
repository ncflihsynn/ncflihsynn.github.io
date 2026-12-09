// Pointer and keyboard drag interactions for puzzle tags.

export function attachDrag(root, { itemSelector, targetSelector, onDrop, swipe = false }) {
  let active = null;
  let ghost = null;
  let start = null;

  function finish(item, target) {
    if (swipe) item.style.transform = "";
    const accepted = target && onDrop(item.dataset.dragItem, target.dataset.dragTarget);
    if (!accepted && ghost && start) {
      ghost.style.transition = "left 180ms steps(3, end), top 180ms steps(3, end)";
      ghost.style.left = `${start.x}px`;
      ghost.style.top = `${start.y}px`;
      const rejected = ghost;
      setTimeout(() => rejected.remove(), 200);
    } else {
      ghost?.remove();
    }
    active = null;
    ghost = null;
    start = null;
    return accepted;
  }

  root.addEventListener("pointerdown", (event) => {
    const item = event.target instanceof Element && event.target.closest(itemSelector);
    if (!(item instanceof HTMLElement) || event.button !== 0) return;
    event.preventDefault();
    item.setPointerCapture(event.pointerId);
    active = item;
    start = { x: event.clientX, y: event.clientY };
    if (!swipe) {
      ghost = document.createElement("span");
      ghost.className = "drag-ghost";
      ghost.textContent = item.textContent;
      ghost.style.left = `${start.x}px`;
      ghost.style.top = `${start.y}px`;
      document.body.append(ghost);
    }
  });
  root.addEventListener("pointermove", (event) => {
    if (!active || !active.hasPointerCapture(event.pointerId)) return;
    if (swipe) {
      const distance = event.clientX - start.x;
      active.style.transform = `translateX(${distance}px) rotate(${Math.max(-8, Math.min(8, distance / 15))}deg)`;
    } else if (ghost) {
      ghost.style.left = `${event.clientX}px`;
      ghost.style.top = `${event.clientY}px`;
    }
  });
  root.addEventListener("pointerup", (event) => {
    if (!active || !active.hasPointerCapture(event.pointerId)) return;
    const distance = event.clientX - start.x;
    const target = swipe
      ? Math.abs(distance) >= 60
        ? root.querySelector(`${targetSelector}[data-drag-target="${distance > 0}"]`)
        : null
      : document.elementFromPoint(event.clientX, event.clientY)?.closest(targetSelector);
    finish(active, target instanceof HTMLElement ? target : null);
  });
  root.addEventListener("pointercancel", () => {
    if (active) finish(active, null);
  });
  root.addEventListener("keydown", (event) => {
    if (swipe) return;
    const item = event.target instanceof Element && event.target.closest(itemSelector);
    const target = event.target instanceof Element && event.target.closest(targetSelector);
    const options = [...root.querySelectorAll(active ? targetSelector : itemSelector)]
      .filter((element) => element instanceof HTMLElement && element.getClientRects().length);
    if (event.key.startsWith("Arrow") && (item || target) && options.length) {
      event.preventDefault();
      const index = options.indexOf(document.activeElement);
      const direction = ["ArrowRight", "ArrowDown"].includes(event.key) ? 1 : -1;
      options[(index + direction + options.length) % options.length].focus();
    } else if (event.key === "Enter" && item instanceof HTMLElement && !active) {
      event.preventDefault();
      active = item;
      root.querySelector(targetSelector)?.focus();
    } else if (event.key === "Enter" && active && target instanceof HTMLElement) {
      event.preventDefault();
      const column = active.dataset.dragItem;
      finish(active, target);
      root.querySelector(`${itemSelector}[data-drag-item="${column}"]`)?.focus();
    } else if (event.key === "Escape" && active) {
      finish(active, null);
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  });
}
