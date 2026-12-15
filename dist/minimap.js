// Overview of the original UML geometry. The scrollable sheet remains the
// source of truth for both the camera and the active block.
window.AtlasMiniMap = (() => {
  'use strict';
  const ns = 'http://www.w3.org/2000/svg';
  let nextId = 0;
  function svg(tag, attributes = {}) {
    const node = document.createElementNS(ns, tag);
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
    return node;
  }

  function create({ viewport, stage, sheet, toolbar, frame, picture, getActive, getMarks }) {
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'reader-btn reader-square reader-minimap-toggle';
    const icon = svg('svg', { class: 'reader-icon', viewBox: '0 0 24 24', 'aria-hidden': true });
    icon.append(svg('path', { d: 'M3 4h18v16H3z M6 7h5v4H6z M14 13h4v4h-4z M8.5 11v4H14' }));
    toggle.append(icon);
    toolbar.insertBefore(toggle, toolbar.querySelector('.reader-toggle'));

    const map = document.createElement('div');
    map.id = 'reader-overview-' + (++nextId);
    map.className = 'reader-minimap';
    map.hidden = true;
    map.tabIndex = 0;
    map.setAttribute('role', 'group');
    map.setAttribute('aria-label', 'Мини-карта схемы. Стрелки перемещают область просмотра, Escape скрывает мини-карту.');
    toggle.setAttribute('aria-controls', map.id);
    const canvas = svg('svg', { preserveAspectRatio: 'none', 'aria-hidden': true });
    const blocks = svg('g');
    const camera = svg('rect', { class: 'mini-camera' });
    canvas.append(blocks, camera);
    map.append(canvas);
    stage.append(map);

    let source, selected, drag, pending, preference, lastTarget;
    const copies = new Map();
    function rebuild(overlay) {
      source = overlay;
      copies.clear();
      blocks.replaceChildren();
      canvas.setAttribute('viewBox', overlay.getAttribute('viewBox'));
      for (const path of overlay.querySelectorAll('.reader-lines path')) {
        blocks.append(svg('path', { class: 'mini-edge', d: path.getAttribute('d') }));
      }
      for (const [id, mark] of getMarks()) {
        const node = svg(mark.localName, { class: 'mini-node' });
        for (const key of ['x','y','width','height','rx','ry','r','cx','cy','points','d','transform']) {
          if (mark.hasAttribute(key)) node.setAttribute(key, mark.getAttribute(key));
        }
        blocks.append(node);
        copies.set(id, node);
      }
    }

    // Prefer a free corner. Protect the current block first, then its
    // neighbours. Keep the same corner while dragging or scrolling.
    function position(active) {
      if (drag || !active) return;
      const box = active.getBoundingClientRect();
      const retarget = lastTarget !== active;
      lastTarget = active;
      const frameBox = viewport.getBoundingClientRect();
      const width = map.offsetWidth, height = map.offsetHeight;
      const corners = ['br', 'bl', 'tr', 'tl'];
      const overlap = (corner, box) => {
        const x = corner[1] === 'r' ? frameBox.right - 14 - width : frameBox.left + 14;
        const y = corner[0] === 'b' ? frameBox.bottom - 14 - height : frameBox.top + 14;
        return Math.max(0, Math.min(x+width,box.right+6) - Math.max(x,box.left-6)) *
          Math.max(0, Math.min(y+height,box.bottom+6) - Math.max(y,box.top-6));
      };
      if (retarget || !map.dataset.corner || overlap(map.dataset.corner,box)) {
        const others = [...getMarks().values()].filter(mark => mark !== active)
          .map(mark => ({rect:mark.getBoundingClientRect(), weight:mark.classList.contains('is-near') ? 3 : 1}));
        const score = corner => overlap(corner,box)*100 +
          others.reduce((sum,other)=>sum+overlap(corner,other.rect)*other.weight,0);
        map.dataset.corner = corners.sort((a,b) => score(a)-score(b))[0];
      }
    }

    function paint() {
      pending = null;
      if (!frame.isConnected) return destroy();
      const w = viewport.clientWidth, h = viewport.clientHeight;
      const width = picture.clientWidth, height = picture.clientHeight;
      const overlay = sheet.querySelector('.reader-overlay');
      const available = !!(w && h && width && height && overlay && getMarks().size &&
        (width > w + 2 || height > h + 2));
      const open = available && (preference ?? (window.innerWidth > 820 && w >= 560 && h >= 320 &&
        (width > w * 1.15 || height > h * 1.15)));
      toggle.disabled = !available;
      toggle.title = !available ? 'Схема видна целиком' : open ? 'Скрыть мини-карту' : 'Показать мини-карту';
      toggle.setAttribute('aria-label', toggle.title);
      toggle.setAttribute('aria-expanded', String(open));
      map.hidden = !open;
      if (!open) return;
      if (source !== overlay) rebuild(overlay);
      const active = getActive();
      if (selected !== copies.get(active)) {
        selected?.classList.remove('is-active');
        selected = copies.get(active);
        selected?.classList.add('is-active');
      }
      // Narrow flows can be ten times taller than wide. Give these enough
      // horizontal space to remain a usable touch target.
      const maxW = Math.min(148, w * .23), maxH = Math.min(172, h * .38);
      map.style.width = Math.round(Math.max(60, Math.min(maxW, maxH * width / height))) + 'px';
      map.style.height = Math.round(Math.max(60, Math.min(maxH, maxW * height / width))) + 'px';
      const view = canvas.viewBox.baseVal;
      const dx = Math.min(1, w / width), dy = Math.min(1, h / height);
      const left = Math.max(0, Math.min(1-dx, viewport.scrollLeft / width));
      const top = Math.max(0, Math.min(1-dy, viewport.scrollTop / height));
      camera.setAttribute('x', view.x + left * view.width);
      camera.setAttribute('y', view.y + top * view.height);
      camera.setAttribute('width', dx * view.width);
      camera.setAttribute('height', dy * view.height);
      position(getMarks().get(active));
    }

    const update = () => { pending ??= requestAnimationFrame(paint); };
    const observer = new ResizeObserver(update);
    observer.observe(viewport);
    observer.observe(picture);
    viewport.addEventListener('scroll', update, { passive: true });
    frame.addEventListener('reader-select', update);
    function destroy() {
      cancelAnimationFrame(pending);
      observer.disconnect();
      viewport.removeEventListener('scroll', update);
      frame.removeEventListener('reader-select', update);
      map.remove();
      toggle.remove();
    }

    toggle.addEventListener('click', event => {
      preference = map.hidden;
      update();
      if (preference && event.detail === 0) requestAnimationFrame(() => map.focus({preventScroll:true}));
    });
    map.addEventListener('keydown', event => {
      const dx = viewport.clientWidth * .4, dy = viewport.clientHeight * .4;
      const shifts = {
        ArrowLeft: [-dx,0], ArrowRight: [dx,0], ArrowUp: [0,-dy], ArrowDown: [0,dy],
        PageUp: [0,-dy*2], PageDown: [0,dy*2]
      };
      if (event.key === 'Escape') {
        preference = false;
        toggle.focus({preventScroll:true});
        update();
      } else if (event.key === 'Home') viewport.scrollTo(0,0);
      else if (event.key === 'End') viewport.scrollTo(viewport.scrollLeft, viewport.scrollHeight);
      else if (shifts[event.key]) viewport.scrollBy(...shifts[event.key]);
      else return;
      event.preventDefault();
      event.stopPropagation();
    });

    function pan(event) {
      if (drag?.id !== event.pointerId) return;
      const rect = canvas.getBoundingClientRect();
      viewport.scrollTo((event.clientX - rect.left - drag.x) * picture.clientWidth / rect.width,
        (event.clientY - rect.top - drag.y) * picture.clientHeight / rect.height);
    }
    map.addEventListener('pointerdown', event => {
      if (event.button !== 0 || !event.isPrimary) return;
      const rect = camera.getBoundingClientRect();
      const inside = event.clientX >= rect.left && event.clientX <= rect.right &&
        event.clientY >= rect.top && event.clientY <= rect.bottom;
      drag = { id:event.pointerId, x:inside ? event.clientX-rect.left : rect.width/2,
        y:inside ? event.clientY-rect.top : rect.height/2 };
      map.setPointerCapture(event.pointerId);
      pan(event);
    });
    map.addEventListener('pointermove', pan);
    map.addEventListener('lostpointercapture', () => { drag = null; update(); });
    update();
    return { update, destroy };
  }

  return { create };
})();
