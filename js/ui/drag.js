// גרירה עם Pointer Events בלבד (לא HTML5 DnD), וחלופת הקשה: מקישים על פריט ואז על היעד.
// makeDnD({ items, targets, onDrop(item, target) }) – onDrop מחזיר true אם הפריט התקבל.

export function makeDnD({ container, itemSelector, targetSelector, onDrop }) {
  let selected = null;
  let drag = null;
  let justDragged = 0;

  const targets = () => [...container.querySelectorAll(targetSelector)];
  const select = el => {
    if (selected) selected.setAttribute('aria-pressed', 'false');
    selected = el;
    if (el) el.setAttribute('aria-pressed', 'true');
  };

  function targetAt(x, y, self) {
    const prev = self.style.visibility;
    self.style.visibility = 'hidden';
    const el = document.elementFromPoint(x, y);
    self.style.visibility = prev;
    return el ? el.closest(targetSelector) : null;
  }

  container.addEventListener('pointerdown', e => {
    const item = e.target.closest(itemSelector);
    if (!item || !container.contains(item) || item.disabled) return;
    drag = { item, id: e.pointerId, x0: e.clientX, y0: e.clientY, moved: false, over: null };
    try { item.setPointerCapture(e.pointerId); } catch { /* ignore */ }
  });
  container.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x0, dy = e.clientY - drag.y0;
    if (!drag.moved && Math.hypot(dx, dy) < 8) return;
    drag.moved = true;
    e.preventDefault();
    drag.item.classList.add('dragging');
    drag.item.style.transform = `translate(${dx}px, ${dy}px)`;
    const t = targetAt(e.clientX, e.clientY, drag.item);
    if (t !== drag.over) {
      drag.over?.classList.remove('drop-over');
      drag.over = t;
      t?.classList.add('drop-over');
    }
  });
  const end = e => {
    if (!drag || e.pointerId !== drag.id) return;
    const { item, moved, over } = drag;
    drag = null;
    item.classList.remove('dragging');
    item.style.transform = '';
    over?.classList.remove('drop-over');
    if (moved) {
      justDragged = Date.now();
      select(null);
      if (over && e.type === 'pointerup') onDrop(item, over);
    }
  };
  container.addEventListener('pointerup', end);
  container.addEventListener('pointercancel', end);

  // חלופת הקשה (וגם מקלדת: Enter/רווח מפעילים click)
  container.addEventListener('click', e => {
    if (Date.now() - justDragged < 350) return;
    const item = e.target.closest(itemSelector);
    if (item && container.contains(item) && !item.disabled) {
      select(selected === item ? null : item);
      return;
    }
    const t = e.target.closest(targetSelector);
    if (t && selected && targets().includes(t)) {
      const it = selected;
      select(null);
      onDrop(it, t);
    }
  });

  return { clear: () => select(null), get selected() { return selected; }, recentDrag: () => Date.now() - justDragged < 350 };
}
