/**
 * Utilidades de UI compartidas (scrubbers numéricos estilo Unity y conversión de color).
 */

export function hexToRgba(hex = '#38bdf8', opacity = 1) {
  const clean = String(hex || '#38bdf8').replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const r = parseInt(full.slice(0, 2), 16) || 0;
  const g = parseInt(full.slice(2, 4), 16) || 0;
  const b = parseInt(full.slice(4, 6), 16) || 0;
  return `rgba(${r}, ${g}, ${b}, ${opacity})`;
}

export function parseColorAlpha(colorStr, fallbackHex = '#0f172a') {
  const str = String(colorStr || '').trim();
  if (!str || str === 'transparent') return { hex: fallbackHex, alpha: str === 'transparent' ? 0 : 1 };
  const rgbaMatch = str.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?\s*\)$/i);
  if (rgbaMatch) {
    const toHex = (n) => Math.max(0, Math.min(255, parseInt(n, 10) || 0)).toString(16).padStart(2, '0');
    const hex = `#${toHex(rgbaMatch[1])}${toHex(rgbaMatch[2])}${toHex(rgbaMatch[3])}`;
    const alpha = rgbaMatch[4] !== undefined ? Math.max(0, Math.min(1, parseFloat(rgbaMatch[4]))) : 1;
    return { hex, alpha };
  }
  if (str.startsWith('#')) {
    const clean = str.slice(1);
    const full = clean.length === 3 ? `#${clean.split('').map((c) => c + c).join('')}` : `#${clean.slice(0, 6).padEnd(6, '0')}`;
    return { hex: full, alpha: 1 };
  }
  return { hex: fallbackHex, alpha: 1 };
}

function stepCssValue(raw, delta, mode) {
  const str = String(raw || '').trim();
  if (mode === 'float') {
    const num = parseFloat(str) || 0;
    return String(Math.max(0, Math.min(1, Math.round((num + delta * 0.05) * 100) / 100)));
  }
  if (mode === 'scale') {
    const num = parseFloat(str) || 1;
    return String(Math.max(0.2, Math.min(3, Math.round((num + delta * 0.05) * 100) / 100)));
  }
  if (mode === 'int') {
    return String(Math.max(0, (parseInt(str, 10) || 0) + delta));
  }
  if (mode === 'signed') {
    return String((parseInt(str, 10) || 0) + delta);
  }
  if (mode === 'padding') {
    const parts = str.split(/\s+/).filter(Boolean);
    if (!parts.length) return `${Math.max(0, delta)}px`;
    return parts
      .map((p) => {
        const m = p.match(/^(-?\d+(?:\.\d+)?)([a-z%]*)$/i);
        return m ? `${Math.max(0, Math.round(parseFloat(m[1]) + delta))}${m[2] || 'px'}` : p;
      })
      .join(' ');
  }
  if (str === 'auto' || str === '') return `${Math.max(0, 100 + delta)}px`;
  const match = str.match(/^(-?\d+(?:\.\d+)?)([a-z%]*)$/i);
  if (!match) return str;
  return `${Math.max(0, Math.round(parseFloat(match[1]) + delta))}${match[2] || 'px'}`;
}

export function enhanceNumericScrubbers(container) {
  container.querySelectorAll('input[data-scrub]').forEach((input) => {
    if (input.closest('.scrub-wrap')) return;
    const mode = input.dataset.scrub || 'px';
    const wrap = document.createElement('div');
    wrap.className = 'scrub-wrap';
    if (input.closest('.range-row') || input.style.flex === 'none') {
      wrap.classList.add('is-compact');
      if (input.style.width) {
        wrap.style.width = input.style.width;
        input.style.width = '';
      }
      input.style.flex = '';
    }
    input.parentNode.insertBefore(wrap, input);
    wrap.appendChild(input);

    const arrows = document.createElement('div');
    arrows.className = 'scrub-arrows';
    const upBtn = document.createElement('button');
    upBtn.type = 'button';
    upBtn.className = 'scrub-btn';
    upBtn.textContent = '▲';
    upBtn.tabIndex = -1;
    const downBtn = document.createElement('button');
    downBtn.type = 'button';
    downBtn.className = 'scrub-btn';
    downBtn.textContent = '▼';
    downBtn.tabIndex = -1;

    const applyDelta = (delta) => {
      input.value = stepCssValue(input.value, delta, mode);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    };
    upBtn.addEventListener('click', (e) => { e.preventDefault(); applyDelta(e.shiftKey ? 10 : 1); });
    downBtn.addEventListener('click', (e) => { e.preventDefault(); applyDelta(e.shiftKey ? -10 : -1); });
    arrows.appendChild(upBtn);
    arrows.appendChild(downBtn);
    wrap.appendChild(arrows);

    const attachScrub = (targetEl) => {
      targetEl.addEventListener('mousedown', (e) => {
        if (e.button !== 0) return;
        const startX = e.clientX;
        const startVal = input.value;
        let isDragging = false;
        const onMove = (ev) => {
          const dx = ev.clientX - startX;
          if (!isDragging && Math.abs(dx) >= 4) {
            isDragging = true;
            document.body.style.cursor = 'ew-resize';
            input.blur();
          }
          if (isDragging) {
            const step = ev.shiftKey ? Math.round(dx * 2) : Math.round(dx / 2);
            input.value = stepCssValue(startVal, step, mode);
            input.dispatchEvent(new Event('input', { bubbles: true }));
          }
        };
        const onUp = () => {
          document.body.style.cursor = '';
          window.removeEventListener('mousemove', onMove);
          window.removeEventListener('mouseup', onUp);
        };
        window.addEventListener('mousemove', onMove);
        window.addEventListener('mouseup', onUp);
      });
    };

    attachScrub(input);
    const lbl = wrap.closest('.inspector-group')?.querySelector('label');
    if (lbl) {
      lbl.style.cursor = 'ew-resize';
      attachScrub(lbl);
    }
  });
}

export function enhanceLinkAutocomplete(container, pages = []) {
  if (!container || !Array.isArray(pages)) return;
  container.querySelectorAll('input[data-link-ac]').forEach((input) => {
    if (input.dataset.acBound) return;
    input.dataset.acBound = '1';
    let menu = null;
    let activeIdx = 0;
    let curMatches = [];

    const closeMenu = () => {
      if (menu) {
        menu.remove();
        menu = null;
      }
      curMatches = [];
    };

    const pickItem = (page) => {
      input.value = `#${page.slug}`;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      closeMenu();
    };

    const renderMenu = () => {
      const raw = String(input.value || '');
      if (!raw.startsWith('#') && !raw.startsWith('/')) {
        closeMenu();
        return;
      }
      const q = raw.slice(1).trim().toLowerCase();
      curMatches = pages.filter((p) => {
        if (!q) return true;
        const t = (p.title || '').toLowerCase();
        const s = (p.slug || '').toLowerCase();
        const initials = t.split(/\s+/).map((w) => w[0] || '').join('');
        return t.includes(q) || s.includes(q) || initials.startsWith(q);
      });
      if (!curMatches.length) {
        closeMenu();
        return;
      }
      if (!menu) {
        menu = document.createElement('div');
        menu.className = 'link-ac-menu';
        document.body.appendChild(menu);
      }
      const r = input.getBoundingClientRect();
      menu.style.left = `${Math.max(8, Math.min(window.innerWidth - 260, r.left))}px`;
      menu.style.top = `${r.bottom + 4}px`;
      menu.style.width = `${Math.max(210, r.width)}px`;

      activeIdx = Math.min(activeIdx, curMatches.length - 1);
      menu.innerHTML = '';
      curMatches.forEach((p, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `link-ac-item ${idx === activeIdx ? 'is-active' : ''}`;
        const ico = p.isHome ? '★' : p.parentId ? '↳' : '📄';
        btn.innerHTML = `<span>${ico} ${p.title}</span><small>#${p.slug}</small>`;
        btn.addEventListener('mousedown', (e) => {
          e.preventDefault();
          pickItem(p);
        });
        menu.appendChild(btn);
      });
    };

    input.addEventListener('input', () => { activeIdx = 0; renderMenu(); });
    input.addEventListener('focus', () => { if (input.value.startsWith('#') || input.value.startsWith('/')) renderMenu(); });
    input.addEventListener('blur', () => setTimeout(closeMenu, 140));
    input.addEventListener('keydown', (e) => {
      if (!menu || !curMatches.length) return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        activeIdx = (activeIdx + 1) % curMatches.length;
        renderMenu();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        activeIdx = (activeIdx - 1 + curMatches.length) % curMatches.length;
        renderMenu();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        pickItem(curMatches[activeIdx]);
      } else if (e.key === 'Escape') {
        closeMenu();
      }
    });
  });
}
