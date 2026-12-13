import { store } from './store.js';
import { enhanceNumericScrubbers } from './uiUtils.js';
import {
  EASE_TYPES,
  getKfPos,
  HANDLE_TYPES,
  INTERP_TYPES,
  interpolateKeyframes,
  playElementPresetPreview,
  playTextAnimation,
} from './animatorEngine.js';

let selectedKfIndices = new Set([0]);
let primaryKfIndex = 0;
let dockViewMode = 'dope'; // 'dope' | 'curve'
let activeChannel = 'y'; // 'x' | 'y' | 'scale' | 'rotate' | 'opacity' | 'blur'
let timelineZoom = 1;
let kfClipboard = [];
let previewRafId = 0;
let isPreviewPlaying = false;

const CHANNEL_META = {
  x: { label: 'Mover X (px)', min: -300, max: 300, step: 1, def: 0 },
  y: { label: 'Mover Y (px)', min: -300, max: 300, step: 1, def: 0 },
  scale: { label: 'Escala', min: 0.1, max: 2.5, step: 0.05, def: 1 },
  rotate: { label: 'Rotar (°)', min: -360, max: 360, step: 1, def: 0 },
  opacity: { label: 'Opacidad', min: 0, max: 1, step: 0.05, def: 1 },
  blur: { label: 'Blur (px)', min: 0, max: 30, step: 1, def: 0 },
};

export function stopDockAnimPreview() {
  if (previewRafId) cancelAnimationFrame(previewRafId);
  previewRafId = 0;
  isPreviewPlaying = false;
  const btn = document.getElementById('dock-preview-anim');
  if (btn) btn.textContent = '▶ Vista previa';
}

function enforceHandleConstraint(kfs, idx, movedSide) {
  const kf = kfs[idx];
  if (!kf) return;
  const ht = kf.handleType || 'autoClamped';
  if (ht === 'free') return;
  const hIn = kf.hIn || { dx: -0.25, dy: 0 };
  const hOut = kf.hOut || { dx: 0.25, dy: 0 };

  if (ht === 'aligned') {
    if (movedSide === 'out') {
      const lenOut = Math.hypot(hOut.dx, hOut.dy) || 0.25;
      const lenIn = Math.hypot(hIn.dx, hIn.dy) || 0.25;
      kf.hIn = { dx: -Math.abs((hOut.dx / lenOut) * lenIn), dy: -(hOut.dy / lenOut) * lenIn };
    } else if (movedSide === 'in') {
      const lenIn = Math.hypot(hIn.dx, hIn.dy) || 0.25;
      const lenOut = Math.hypot(hOut.dx, hOut.dy) || 0.25;
      kf.hOut = { dx: Math.abs((hIn.dx / lenIn) * lenOut), dy: -(hIn.dy / lenIn) * lenOut };
    }
  } else if (ht === 'vector') {
    kf.hIn = { dx: -0.2, dy: -0.2 };
    kf.hOut = { dx: 0.2, dy: 0.2 };
  } else if (ht === 'auto' || ht === 'autoClamped') {
    const prev = kfs[idx - 1];
    const next = kfs[idx + 1];
    if (!prev || !next || ht === 'autoClamped') {
      kf.hIn = { dx: -0.28, dy: 0 };
      kf.hOut = { dx: 0.28, dy: 0 };
    } else {
      const slope = ((next[activeChannel] ?? 0) - (prev[activeChannel] ?? 0)) / 2;
      const span = Math.max(0.1, Math.abs((next[activeChannel] ?? 0) - (kf[activeChannel] ?? 0)) || 1);
      const normDy = Math.max(-0.5, Math.min(0.5, slope / span));
      kf.hIn = { dx: -0.25, dy: -normDy };
      kf.hOut = { dx: 0.25, dy: normDy };
    }
  }
}

export function syncAnimatorPlayheadInPlace(pct, displayVal, suffix) {
  const dockEl = document.getElementById('animator-dock-content');
  if (!dockEl) return;
  const marker = dockEl.querySelector('.anim-scroll-marker');
  if (marker) marker.style.left = `${pct}%`;
  const txt = document.getElementById('dock-scroll-txt');
  if (txt && document.activeElement !== txt) txt.value = String(Math.round(displayVal));
  const lbl = document.getElementById('dock-scroll-lbl');
  if (lbl) lbl.textContent = `${suffix} (${Math.round(pct)}%)`;
  const svgMarker = dockEl.querySelector('#curve-playhead-line');
  if (svgMarker) {
    const svg = document.getElementById('anim-curve-svg');
    const vbW = svg ? parseFloat(svg.getAttribute('viewBox')?.split(' ')[2] || '1000') : 1000;
    const mx = (pct / 100) * vbW;
    svgMarker.setAttribute('x1', mx.toFixed(1));
    svgMarker.setAttribute('x2', mx.toFixed(1));
  }
}

function buildCurveSvgInner(kfs, isScrollPx, pageSpan, curPosPct) {
  const chMeta = CHANNEL_META[activeChannel] || CHANNEL_META.y;
  const w = Math.round(1000 * timelineZoom);
  const h = 120;
  const padY = 14;
  const toSvgY = (val) => {
    const norm = (val - chMeta.min) / Math.max(0.0001, chMeta.max - chMeta.min);
    return h - padY - Math.max(0, Math.min(1, norm)) * (h - padY * 2);
  };
  const kfPctOf = (k) => (isScrollPx ? Math.max(0, Math.min(100, (getKfPos(k, true, pageSpan) / pageSpan) * 100)) : Math.max(0, Math.min(100, k.at ?? 0)));
  const sorted = kfs.map((k, i) => ({ k, i, pct: kfPctOf(k) })).sort((a, b) => a.pct - b.pct);
  const pts = [];
  const stepX = Math.max(4, Math.round(6 * timelineZoom));
  for (let sx = 0; sx <= w; sx += stepX) {
    const pct = (sx / w) * 100;
    const prog = isScrollPx ? (pct / 100) * pageSpan : pct;
    const res = interpolateKeyframes(kfs, prog, { isScrollPx, pageScrollSpan: pageSpan });
    pts.push(`${sx},${toSvgY(res[activeChannel] ?? chMeta.def).toFixed(1)}`);
  }
  const handlesSvg = sorted
    .map(({ k, i, pct }) => {
      const cx = (pct / 100) * w;
      const val = k[activeChannel] ?? chMeta.def;
      const cy = toSvgY(val);
      let hLines = '';
      if ((k.interp || 'bezier') === 'bezier' && i === primaryKfIndex) {
        const ho = k.hOut || { dx: 0.25, dy: 0 };
        const hi = k.hIn || { dx: -0.25, dy: 0 };
        const hox = cx + (ho.dx ?? 0.25) * 160 * timelineZoom;
        const hoy = cy - (ho.dy ?? 0) * 45;
        const hix = cx + (hi.dx ?? -0.25) * 160 * timelineZoom;
        const hiy = cy - (hi.dy ?? 0) * 45;
        hLines = `
          <line x1="${cx}" y1="${cy}" x2="${hix}" y2="${hiy}" stroke="#a855f7" stroke-width="1.4" />
          <circle class="curve-handle-dot" data-hside="in" data-kf="${i}" cx="${hix}" cy="${hiy}" r="5" fill="#a855f7" stroke="#fff" stroke-width="1.2" style="cursor:move;" />
          <line x1="${cx}" y1="${cy}" x2="${hox}" y2="${hoy}" stroke="#38bdf8" stroke-width="1.4" />
          <circle class="curve-handle-dot" data-hside="out" data-kf="${i}" cx="${hox}" cy="${hoy}" r="5" fill="#38bdf8" stroke="#fff" stroke-width="1.2" style="cursor:move;" />
        `;
      }
      const rDia = i === primaryKfIndex ? 6.5 : 5;
      return `${hLines}<polygon class="curve-kf-dot" data-kf="${i}" points="${cx},${cy - rDia} ${cx + rDia},${cy} ${cx},${cy + rDia} ${cx - rDia},${cy}" fill="${i === primaryKfIndex ? '#38bdf8' : selectedKfIndices.has(i) ? '#a855f7' : '#f59e0b'}" stroke="#ffffff" stroke-width="1.5" style="cursor:grab;" />`;
    })
    .join('');

  const markerX = (curPosPct / 100) * w;
  return `
    <line x1="0" y1="${toSvgY(chMeta.def)}" x2="${w}" y2="${toSvgY(chMeta.def)}" stroke="#1e293b" stroke-dasharray="4 4" />
    <line id="curve-playhead-line" x1="${markerX}" y1="0" x2="${markerX}" y2="${h}" stroke="#ec4899" stroke-width="1.5" />
    <polyline fill="none" stroke="#38bdf8" stroke-width="2.2" points="${pts.join(' ')}" />
    ${handlesSvg}
  `;
}

function getElementScrollTargets(block, pageSpan) {
  const blkEl = document.querySelector(`.canvas-block[data-id="${block.id}"]`);
  const frameEl = document.getElementById('site-frame');
  const canvasArea = document.getElementById('canvas-area');
  const vpH = canvasArea ? Math.max(360, canvasArea.clientHeight) : 720;
  let elemTopPx = (block.frame?.y || 0) + 120;
  let elemH = 180;
  if (blkEl && frameEl) {
    const bRect = blkEl.getBoundingClientRect();
    const fRect = frameEl.getBoundingClientRect();
    const scale = fRect.width ? (fRect.width / Math.max(1, frameEl.offsetWidth || 1280)) : 1;
    elemTopPx = Math.max(0, (bRect.top - fRect.top) / scale);
    elemH = Math.max(40, bRect.height / scale);
  }
  const scaledVpH = Math.round(vpH / (frameEl && frameEl.offsetWidth ? (frameEl.getBoundingClientRect().width / frameEl.offsetWidth) : 1));
  return {
    enterBottom: Math.max(0, Math.min(pageSpan, Math.round(elemTopPx - scaledVpH + 40))),
    screenCenter: Math.max(0, Math.min(pageSpan, Math.round(elemTopPx - (scaledVpH - elemH) / 2))),
    topEdge: Math.max(0, Math.min(pageSpan, Math.round(elemTopPx - 70))),
  };
}

export function handleAnimatorKeydown(e) {
  const state = store.state;
  if (!state.animatorDockOpen) return false;
  const block = store.getSelectedBlock();
  if (!block) return false;
  const anim = block.animation || { mode: 'none', durationMs: 2200, keyframes: [] };
  const kfs = anim.keyframes || [];
  const isScrollPx = anim.mode === 'scrollProgress';
  const span = isScrollPx ? store.getActivePageScrollSpan() : Math.max(200, anim.durationMs || 2200);
  const mod = e.ctrlKey || e.metaKey;
  const key = e.key.toLowerCase();

  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    e.preventDefault();
    const deltaPct = (e.shiftKey ? 5 : 1) * (e.key === 'ArrowRight' ? 1 : -1);
    if (isScrollPx) {
      store.setAnimatorScrollPx((state.animatorScrollPx ?? 0) + Math.round((deltaPct / 100) * span));
    } else {
      store.setAnimatorScrollPct((state.animatorScrollPct ?? 0) + deltaPct);
    }
    return true;
  }

  const sel = [...selectedKfIndices].filter((i) => i >= 0 && i < kfs.length);
  if (mod && key === 'c' && sel.length) {
    e.preventDefault();
    kfClipboard = sel.map((i) => structuredClone(kfs[i]));
    store.notify('view', { toast: `${kfClipboard.length} keyframe(s) copiado(s).` });
    return true;
  }
  if (mod && key === 'x' && sel.length && kfs.length > sel.length) {
    e.preventDefault();
    kfClipboard = sel.map((i) => structuredClone(kfs[i]));
    const nextKfs = kfs.filter((_, i) => !selectedKfIndices.has(i));
    primaryKfIndex = 0;
    selectedKfIndices = new Set([0]);
    store.updateBlock(block.id, { animation: { keyframes: nextKfs } }, 'structure');
    store.notify('view', { toast: `${kfClipboard.length} keyframe(s) cortado(s).` });
    return true;
  }
  if (mod && key === 'v' && kfClipboard.length) {
    e.preventDefault();
    const basePos = isScrollPx ? (state.animatorScrollPx ?? 0) : (state.animatorScrollPct ?? 0);
    const firstClipPos = getKfPos(kfClipboard[0], isScrollPx, span);
    const pasted = kfClipboard.map((c) => {
      const copy = structuredClone(c);
      const rel = getKfPos(c, isScrollPx, span) - firstClipPos;
      if (isScrollPx) {
        copy.scrollPx = Math.max(0, Math.min(span, Math.round(basePos + rel)));
        copy.at = Math.round((copy.scrollPx / span) * 100);
      } else {
        copy.at = Math.max(0, Math.min(100, Math.round(basePos + rel)));
      }
      return copy;
    });
    const merged = [...kfs, ...pasted];
    merged.sort((a, b) => getKfPos(a, isScrollPx, span) - getKfPos(b, isScrollPx, span));
    selectedKfIndices = new Set(pasted.map((p) => merged.indexOf(p)));
    primaryKfIndex = merged.indexOf(pasted[0]);
    store.updateBlock(block.id, { animation: { keyframes: merged } }, 'structure');
    return true;
  }
  if (mod && key === 'd' && sel.length) {
    e.preventDefault();
    const duped = sel.map((i) => {
      const c = structuredClone(kfs[i]);
      if (isScrollPx) {
        c.scrollPx = Math.min(span, Math.round(getKfPos(c, true, span) + 28));
        c.at = Math.round((c.scrollPx / span) * 100);
      } else {
        c.at = Math.min(100, Math.round((c.at ?? 0) + 4));
      }
      return c;
    });
    const merged = [...kfs, ...duped];
    merged.sort((a, b) => getKfPos(a, isScrollPx, span) - getKfPos(b, isScrollPx, span));
    selectedKfIndices = new Set(duped.map((p) => merged.indexOf(p)));
    primaryKfIndex = merged.indexOf(duped[0]);
    store.updateBlock(block.id, { animation: { keyframes: merged } }, 'structure');
    return true;
  }
  if (e.key === 'Delete' && sel.length && kfs.length > sel.length) {
    e.preventDefault();
    const nextKfs = kfs.filter((_, i) => !selectedKfIndices.has(i));
    primaryKfIndex = 0;
    selectedKfIndices = new Set([0]);
    store.updateBlock(block.id, { animation: { keyframes: nextKfs } }, 'structure');
    return true;
  }
  return false;
}

export function renderAnimatorDock(container, state) {
  const dockEl = document.getElementById('animator-dock');
  if (!dockEl) return;
  dockEl.classList.toggle('is-open', state.animatorDockOpen);
  if (!state.animatorDockOpen) {
    stopDockAnimPreview();
    return;
  }

  const block = store.getSelectedBlock();
  if (!block) {
    stopDockAnimPreview();
    container.innerHTML = `
      <div class="anim-dock-head">
        <strong>⏱ Animator Timeline</strong>
        <button type="button" id="anim-dock-close" class="btn-mini">✕</button>
      </div>
      <p class="inspector-empty">Selecciona cualquier elemento en el lienzo para editar su línea de tiempo, porcentaje de scroll o curvas de animación.</p>
    `;
    document.getElementById('anim-dock-close').addEventListener('click', () => store.toggleAnimatorDock(false));
    return;
  }

  const anim = block.animation || { mode: 'none', durationMs: 2200, direction: 'alternate', keyframes: [] };
  const kfs = anim.keyframes || [];
  const isScrollPx = anim.mode === 'scrollProgress';
  const pageSpan = store.getActivePageScrollSpan();
  const totalTimeMs = Math.max(200, anim.durationMs || 2200);

  kfs.forEach((k) => {
    if (k.scrollPx === undefined || k.scrollPx === null) {
      k.scrollPx = Math.round(((k.at ?? 0) / 100) * pageSpan);
    }
  });

  if (primaryKfIndex >= kfs.length) primaryKfIndex = Math.max(0, kfs.length - 1);
  if (!selectedKfIndices.size && kfs.length) selectedKfIndices.add(primaryKfIndex);
  const kf = kfs[primaryKfIndex];

  const curPosPct = isScrollPx
    ? Math.max(0, Math.min(100, ((state.animatorScrollPx ?? Math.round((state.animatorScrollPct / 100) * pageSpan)) / pageSpan) * 100))
    : Math.max(0, Math.min(100, state.animatorScrollPct ?? 0));
  const curScrollPx = isScrollPx
    ? Math.round((curPosPct / 100) * pageSpan)
    : Math.round((curPosPct / 100) * totalTimeMs);

  const kfPctOf = (k) => (isScrollPx ? Math.max(0, Math.min(100, (getKfPos(k, true, pageSpan) / pageSpan) * 100)) : Math.max(0, Math.min(100, k.at ?? 0)));

  const tickCount = Math.max(5, Math.min(20, Math.round(8 * timelineZoom)));
  const ticksHtml = Array.from({ length: tickCount + 1 }, (_, i) => {
    const pct = (i / tickCount) * 100;
    const lbl = isScrollPx ? `${Math.round((pct / 100) * pageSpan)}px (${Math.round(pct)}%)` : `${Math.round((pct / 100) * totalTimeMs)}ms`;
    return `<span style="position:absolute;left:${pct}%;transform:translateX(${i === 0 ? '2px' : i === tickCount ? '-100%' : '-50%'});top:1px;white-space:nowrap;">${lbl}</span>`;
  }).join('');

  const pinsHtml = kfs
    .map((k, idx) => {
      const pct = kfPctOf(k);
      const isAct = idx === primaryKfIndex;
      const isMulti = selectedKfIndices.has(idx) && !isAct;
      const labelTip = isScrollPx ? `${Math.round(getKfPos(k, true, pageSpan))}px (${Math.round(pct)}%)` : `${Math.round(((k.at ?? 0) / 100) * totalTimeMs)}ms (${k.at}%)`;
      return `<button type="button" class="anim-kf-pin ${isAct ? 'is-active' : ''} ${isMulti ? 'is-multi' : ''}" data-kf-idx="${idx}" style="left:${pct}%;" title="Keyframe en ${labelTip} — Ctrl/Shift+Clic multiselección"></button>`;
    })
    .join('');

  const svgW = Math.round(1000 * timelineZoom);

  container.innerHTML = `
    <div class="anim-dock-head">
      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
        <strong>⏱ Animator — ${block.label}</strong>
        <select id="dock-anim-mode" style="background:#0f172a;color:#f8fafc;border:1px solid #334155;border-radius:5px;padding:3px 6px;font-size:11px;">
          <option value="none" ${anim.mode === 'none' ? 'selected' : ''}>Desactivado</option>
          <option value="scrollProgress" ${anim.mode === 'scrollProgress' ? 'selected' : ''}>Scroll página (px adaptativo)</option>
          <option value="loop" ${anim.mode === 'loop' ? 'selected' : ''}>Línea de tiempo: Bucle (ms)</option>
          <option value="onEnter" ${anim.mode === 'onEnter' ? 'selected' : ''}>Línea de tiempo: Entrada (ms)</option>
          <option value="presets" ${anim.mode === 'presets' ? 'selected' : ''}>Efectos combinables</option>
        </select>
        <div class="seg-group">
          <button type="button" id="dock-view-dope" class="btn-mini ${dockViewMode === 'dope' ? 'btn-primary' : ''}">📍 Timeline</button>
          <button type="button" id="dock-view-curve" class="btn-mini ${dockViewMode === 'curve' ? 'btn-primary' : ''}">📈 Curvas</button>
        </div>
        ${dockViewMode === 'curve' ? `
          <select id="dock-curve-ch" style="background:#0f172a;color:#38bdf8;border:1px solid #334155;border-radius:5px;padding:3px 6px;font-size:11px;">
            ${Object.entries(CHANNEL_META).map(([k, m]) => `<option value="${k}" ${activeChannel === k ? 'selected' : ''}>${m.label}</option>`).join('')}
          </select>
        ` : ''}
        <label style="font-size:11px;color:#94a3b8;display:inline-flex;align-items:center;gap:4px;">
          ${isScrollPx ? 'Scroll:' : 'Tiempo:'}
          <input type="text" id="dock-scroll-txt" data-scrub="int" value="${curScrollPx}" style="width:62px;background:#0f172a;color:#f8fafc;border:1px solid #334155;border-radius:4px;padding:2px 5px;font-size:11px;" />
          <span id="dock-scroll-lbl" style="font-size:10px;color:#64748b;">${isScrollPx ? 'px' : 'ms'} (${Math.round(curPosPct)}%)</span>
        </label>
        <div style="display:inline-flex;align-items:center;gap:3px;">
          <button type="button" id="dock-zoom-out" class="btn-mini" title="Alejar (Shift+Rueda)">－</button>
          <span style="font-size:10px;color:#94a3b8;min-width:32px;text-align:center;">${timelineZoom.toFixed(1)}x</span>
          <button type="button" id="dock-zoom-in" class="btn-mini" title="Acercar (Shift+Rueda)">＋</button>
        </div>
      </div>
      <div style="display:flex;gap:4px;flex-wrap:wrap;align-items:center;">
        <button type="button" id="dock-preview-anim" class="btn-mini" style="background:#0284c7;color:#fff;" title="Visualizar animación en vivo en el lienzo">${isPreviewPlaying ? '■ Detener' : '▶ Vista previa'}</button>
        <button type="button" id="dock-add-kf" class="btn-mini btn-primary">+ KF</button>
        <div class="anim-align-wrap">
          <button type="button" id="dock-align-kf" class="btn-mini" title="Alinear keyframe(s) a la aguja">${selectedKfIndices.size >= 2 ? '◆ A aguja ▾' : '◆ A aguja'}</button>
          <div class="anim-align-popover hidden" id="dock-align-pop">
            <button type="button" data-align-mode="left">⫷ Izquierda</button>
            <button type="button" data-align-mode="center">⌖ Centro / Promedio</button>
            <button type="button" data-align-mode="right">⫸ Derecha</button>
          </div>
        </div>
        ${isScrollPx ? `
          <div class="anim-align-wrap">
            <button type="button" id="dock-elpos-kf" class="btn-mini" title="Mover keyframe al punto en px donde aparece el elemento en la página">📍 A Elemento ▾</button>
            <div class="anim-align-popover hidden" id="dock-elpos-pop">
              <button type="button" data-elpos-mode="enterBottom">⬇ Al entrar abajo</button>
              <button type="button" data-elpos-mode="screenCenter">◎ Centro de pantalla</button>
              <button type="button" data-elpos-mode="topEdge">⬆ Tope superior</button>
            </div>
          </div>
        ` : ''}
        <button type="button" id="dock-dup-kf" class="btn-mini" title="Duplicar (Ctrl+D)">⧉</button>
        ${kfs.length > 1 ? '<button type="button" id="dock-del-kf" class="btn-mini btn-danger" title="Eliminar (Supr)">✕</button>' : ''}
        <button type="button" id="anim-dock-close" class="btn-mini">Cerrar</button>
      </div>
    </div>

    <div class="anim-ruler-viewport" id="anim-ruler-viewport">
      ${dockViewMode === 'dope' ? `
        <div class="anim-timeline-track" id="anim-timeline-track" style="width:${timelineZoom * 100}%;">
          <div class="anim-ruler-ticks">${ticksHtml}</div>
          <div class="anim-scroll-marker" style="left:${curPosPct}%;"></div>
          ${pinsHtml}
        </div>
      ` : `
        <div class="anim-curve-wrap" style="width:${timelineZoom * 100}%;">
          <svg class="anim-curve-svg" id="anim-curve-svg" viewBox="0 0 ${svgW} 120" preserveAspectRatio="none">
            ${buildCurveSvgInner(kfs, isScrollPx, pageSpan, curPosPct)}
          </svg>
        </div>
      `}
    </div>

    ${kf ? `
      <div style="display:grid;grid-template-columns:repeat(10, minmax(0, 1fr));gap:6px;align-items:end;">
        <div class="inspector-group"><label>${isScrollPx ? 'Pos (px)' : 'Pos (%)'}</label><input type="text" id="kf-pos" data-scrub="int" value="${isScrollPx ? Math.round(getKfPos(kf, true, pageSpan)) : Math.round(kf.at ?? 0)}" /></div>
        <div class="inspector-group"><label>X (px)</label><input type="text" id="kf-x" data-scrub="signed" value="${kf.x ?? 0}" /></div>
        <div class="inspector-group"><label>Y (px)</label><input type="text" id="kf-y" data-scrub="signed" value="${kf.y ?? 0}" /></div>
        <div class="inspector-group"><label>Escala</label><input type="text" id="kf-scale" data-scrub="scale" value="${kf.scale ?? 1}" /></div>
        <div class="inspector-group"><label>Rot (°)</label><input type="text" id="kf-rot" data-scrub="signed" value="${kf.rotate ?? 0}" /></div>
        <div class="inspector-group"><label>Opac.</label><input type="text" id="kf-op" data-scrub="float" value="${kf.opacity ?? 1}" /></div>
        <div class="inspector-group"><label>Blur</label><input type="text" id="kf-blur" data-scrub="int" value="${kf.blur ?? 0}" /></div>
        <div class="inspector-group">
          <label>Interpolación</label>
          <select id="kf-interp">${INTERP_TYPES.map((o) => `<option value="${o.id}" ${(kf.interp || 'bezier') === o.id ? 'selected' : ''}>${o.label}</option>`).join('')}</select>
        </div>
        <div class="inspector-group">
          <label>Tipo Ease</label>
          <select id="kf-ease">${EASE_TYPES.map((o) => `<option value="${o.id}" ${(kf.easeType || 'easeInOut') === o.id ? 'selected' : ''}>${o.label}</option>`).join('')}</select>
        </div>
        <div class="inspector-group">
          <label>Manija</label>
          <select id="kf-handle">${HANDLE_TYPES.map((o) => `<option value="${o.id}" ${(kf.handleType || 'autoClamped') === o.id ? 'selected' : ''}>${o.label}</option>`).join('')}</select>
        </div>
      </div>
    ` : ''}
  `;

  const getFreshKfs = () => store.getSelectedBlock()?.animation?.keyframes || kfs;
  const refreshVisualInPlace = (liveKfs) => {
    const livePct = isScrollPx
      ? Math.max(0, Math.min(100, ((store.state.animatorScrollPx ?? 0) / pageSpan) * 100))
      : Math.max(0, Math.min(100, store.state.animatorScrollPct ?? 0));
    const curveSvg = document.getElementById('anim-curve-svg');
    if (curveSvg) {
      curveSvg.innerHTML = buildCurveSvgInner(liveKfs, isScrollPx, pageSpan, livePct);
    }
    const pk = liveKfs[primaryKfIndex];
    if (pk) {
      const setV = (id, v) => {
        const el = document.getElementById(id);
        if (el && document.activeElement !== el) el.value = String(v);
      };
      setV('kf-pos', isScrollPx ? Math.round(getKfPos(pk, true, pageSpan)) : Math.round(pk.at ?? 0));
      setV('kf-x', Math.round((pk.x ?? 0) * 100) / 100);
      setV('kf-y', Math.round((pk.y ?? 0) * 100) / 100);
      setV('kf-scale', Math.round((pk.scale ?? 1) * 100) / 100);
      setV('kf-rot', Math.round((pk.rotate ?? 0) * 100) / 100);
      setV('kf-op', Math.round((pk.opacity ?? 1) * 100) / 100);
      setV('kf-blur', Math.round((pk.blur ?? 0) * 100) / 100);
    }
  };

  document.getElementById('anim-dock-close').addEventListener('click', () => store.toggleAnimatorDock(false));
  document.getElementById('dock-anim-mode').addEventListener('change', (e) => {
    stopDockAnimPreview();
    store.updateBlock(block.id, { animation: { mode: e.target.value } }, 'structure');
  });
  document.getElementById('dock-view-dope').addEventListener('click', () => { dockViewMode = 'dope'; renderAnimatorDock(container, store.state); });
  document.getElementById('dock-view-curve').addEventListener('click', () => { dockViewMode = 'curve'; renderAnimatorDock(container, store.state); });
  document.getElementById('dock-curve-ch')?.addEventListener('change', (e) => { activeChannel = e.target.value; renderAnimatorDock(container, store.state); });
  document.getElementById('dock-zoom-in').addEventListener('click', () => { timelineZoom = Math.min(8, Math.round((timelineZoom + 0.5) * 10) / 10); renderAnimatorDock(container, store.state); });
  document.getElementById('dock-zoom-out').addEventListener('click', () => { timelineZoom = Math.max(1, Math.round((timelineZoom - 0.5) * 10) / 10); renderAnimatorDock(container, store.state); });

  // Botón de Visualización previa dentro del editor
  document.getElementById('dock-preview-anim').addEventListener('click', () => {
    if (isPreviewPlaying) {
      stopDockAnimPreview();
      return;
    }
    const blkNow = store.getSelectedBlock();
    if (!blkNow) return;
    const animNow = blkNow.animation || {};
    const animLayer = document.querySelector(`.canvas-block[data-id="${blkNow.id}"] .block-anim-layer`);

    if (blkNow.textAnimation?.enabled) {
      const wrap = document.querySelector(`.canvas-block[data-id="${blkNow.id}"]`);
      const targets = ['interactiveCard', 'heroCallout'].includes(blkNow.type)
        ? Array.from(wrap?.querySelectorAll('h3, p') || [])
        : [wrap?.querySelector('h1, p, section')].filter(Boolean);
      targets.forEach((t) => playTextAnimation(t, { ...blkNow.textAnimation, trigger: 'onEnter' }));
    }

    if (animNow.mode === 'presets') {
      if (animLayer) {
        const isL = animNow.presetTrigger === 'loop';
        const p = playElementPresetPreview(animLayer, animNow.enterEffects || ['fade'], isL ? 'loop' : 'enter', {
          durationMs: animNow.presetDurationMs ?? 650,
          delayMs: animNow.enterDelayMs ?? 0,
          distance: animNow.slideDistance ?? 60,
          effectParams: animNow.effectParams || {},
        });
        if (isL && p) setTimeout(() => p.cancel(), 3600);
      }
      return;
    }

    isPreviewPlaying = true;
    const btnEl = document.getElementById('dock-preview-anim');
    if (btnEl) btnEl.textContent = '■ Detener';
    const liveKfs = getFreshKfs();
    const sorted = [...liveKfs].sort((a, b) => getKfPos(a, isScrollPx, pageSpan) - getKfPos(b, isScrollPx, pageSpan));
    const startVal = sorted.length ? getKfPos(sorted[0], isScrollPx, pageSpan) : 0;
    const endVal = sorted.length > 1 ? getKfPos(sorted[sorted.length - 1], isScrollPx, pageSpan) : (isScrollPx ? pageSpan : 100);
    const rangeSpan = Math.max(20, Math.abs(endVal - startVal));
    const dur = animNow.mode === 'scrollProgress' ? Math.max(1200, Math.min(4500, rangeSpan * 2.2)) : Math.max(400, animNow.durationMs || 2200);
    const t0 = performance.now();

    const stepPreview = (now) => {
      if (!isPreviewPlaying) return;
      const elapsed = (now - t0) % (dur * (animNow.direction === 'alternate' || isScrollPx ? 2 : 1));
      const raw = elapsed / dur;
      const u = (animNow.direction === 'alternate' || isScrollPx) ? (raw <= 1 ? raw : 2 - raw) : raw;
      const val = startVal + (endVal - startVal) * Math.max(0, Math.min(1, u));
      if (isScrollPx) {
        store.setAnimatorScrollPx(val);
        syncAnimatorPlayheadInPlace((val / pageSpan) * 100, val, 'px');
      } else {
        store.setAnimatorScrollPct(Math.round(val));
        syncAnimatorPlayheadInPlace(val, (val / 100) * totalTimeMs, 'ms');
      }
      if (animNow.mode === 'onEnter' && raw >= 1) {
        stopDockAnimPreview();
        return;
      }
      previewRafId = requestAnimationFrame(stepPreview);
    };
    previewRafId = requestAnimationFrame(stepPreview);
  });

  const vp = document.getElementById('anim-ruler-viewport');
  vp.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (e.shiftKey) {
      const delta = e.deltaY < 0 ? 0.4 : -0.4;
      timelineZoom = Math.max(1, Math.min(8, Math.round((timelineZoom + delta) * 10) / 10));
      renderAnimatorDock(container, store.state);
    } else if (timelineZoom > 1) {
      vp.scrollLeft += e.deltaY;
    } else {
      const stepPct = e.deltaY > 0 ? 2 : -2;
      if (isScrollPx) {
        const nextPx = Math.max(0, Math.min(pageSpan, (store.state.animatorScrollPx ?? 0) + Math.round((stepPct / 100) * pageSpan)));
        store.setAnimatorScrollPx(nextPx);
        syncAnimatorPlayheadInPlace((nextPx / pageSpan) * 100, nextPx, 'px');
      } else {
        const nextPct = Math.max(0, Math.min(100, (store.state.animatorScrollPct ?? 0) + stepPct));
        store.setAnimatorScrollPct(nextPct);
        syncAnimatorPlayheadInPlace(nextPct, (nextPct / 100) * totalTimeMs, 'ms');
      }
    }
  }, { passive: false });

  const applyPlayheadFromClientX = (clientX) => {
    const innerEl = document.getElementById('anim-timeline-track') || document.getElementById('anim-curve-svg');
    if (!innerEl) return;
    const r = innerEl.getBoundingClientRect();
    const pct = Math.max(0, Math.min(100, ((clientX - r.left) / Math.max(1, r.width)) * 100));
    if (isScrollPx) {
      const px = Math.round((pct / 100) * pageSpan);
      store.setAnimatorScrollPx(px);
      syncAnimatorPlayheadInPlace(pct, px, 'px');
      const canvasArea = document.getElementById('canvas-area');
      const frameDom = document.getElementById('site-frame');
      if (canvasArea && frameDom) {
        const sc = frameDom.offsetWidth ? (frameDom.getBoundingClientRect().width / frameDom.offsetWidth) : 1;
        canvasArea.scrollTop = Math.round(px * sc);
      }
    } else {
      store.setAnimatorScrollPct(Math.round(pct));
      syncAnimatorPlayheadInPlace(pct, (pct / 100) * totalTimeMs, 'ms');
    }
  };

  const track = document.getElementById('anim-timeline-track');
  if (track) {
    track.addEventListener('mousedown', (e) => {
      if (e.target.closest('[data-kf-idx]')) return;
      e.preventDefault();
      applyPlayheadFromClientX(e.clientX);
      const onMove = (ev) => applyPlayheadFromClientX(ev.clientX);
      const onUp = () => {
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
      };
      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
    });
  }

  // Arrastrar keyframes (uno o varios) en Dope Sheet
  container.querySelectorAll('[data-kf-idx]').forEach((pin) => {
    pin.addEventListener('mousedown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const idx = Number(pin.dataset.kfIdx);
      if (e.shiftKey || e.ctrlKey || e.metaKey) {
        if (selectedKfIndices.has(idx) && selectedKfIndices.size > 1) selectedKfIndices.delete(idx);
        else selectedKfIndices.add(idx);
        primaryKfIndex = idx;
      } else if (!selectedKfIndices.has(idx)) {
        selectedKfIndices = new Set([idx]);
        primaryKfIndex = idx;
      } else {
        primaryKfIndex = idx;
      }

      const trackEl = document.getElementById('anim-timeline-track');
      const r = trackEl.getBoundingClientRect();
      const startX = e.clientX;
      const startPositions = new Map();
      const liveNow = getFreshKfs();
      selectedKfIndices.forEach((si) => {
        if (liveNow[si]) startPositions.set(si, isScrollPx ? getKfPos(liveNow[si], true, pageSpan) : (liveNow[si].at ?? 0));
      });
      let moved = false;

      const onMove = (ev) => {
        const dx = ev.clientX - startX;
        if (Math.abs(dx) >= 2) moved = true;
        if (!moved) return;
        const deltaRatio = dx / Math.max(1, r.width);
        const nextKfs = getFreshKfs().map((item, i) => {
          if (!startPositions.has(i)) return item;
          const base = startPositions.get(i);
          if (isScrollPx) {
            const nextPx = Math.max(0, Math.min(pageSpan, Math.round(base + deltaRatio * pageSpan)));
            const pct = Math.round((nextPx / pageSpan) * 100);
            const pEl = container.querySelector(`[data-kf-idx="${i}"]`);
            if (pEl) pEl.style.left = `${(nextPx / pageSpan) * 100}%`;
            return { ...item, scrollPx: nextPx, at: pct };
          }
          const nextPct = Math.max(0, Math.min(100, Math.round(base + deltaRatio * 100)));
          const pEl = container.querySelector(`[data-kf-idx="${i}"]`);
          if (pEl) pEl.style.left = `${nextPct}%`;
          return { ...item, at: nextPct };
        });
        store.updateBlock(block.id, { animation: { keyframes: nextKfs } }, 'animPreview');
        refreshVisualInPlace(nextKfs);
      };

      const onUp = () => {
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
        if (moved) {
          const curKfs = [...getFreshKfs()];
          const primaryRef = curKfs[primaryKfIndex];
          curKfs.sort((a, b) => getKfPos(a, isScrollPx, pageSpan) - getKfPos(b, isScrollPx, pageSpan));
          primaryKfIndex = Math.max(0, curKfs.indexOf(primaryRef));
          selectedKfIndices = new Set([primaryKfIndex]);
          store.updateBlock(block.id, { animation: { keyframes: curKfs } }, 'structure');
        } else {
          renderAnimatorDock(container, store.state);
        }
      };

      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
    });
  });

  // Interacción en SVG Curve Editor con actualización en tiempo real de curva + manijas
  const curveSvg = document.getElementById('anim-curve-svg');
  if (curveSvg) {
    const chMeta = CHANNEL_META[activeChannel] || CHANNEL_META.y;
    curveSvg.addEventListener('mousedown', (e) => {
      const kfDot = e.target.closest('.curve-kf-dot');
      const hDot = e.target.closest('.curve-handle-dot');
      if (!kfDot && !hDot) {
        applyPlayheadFromClientX(e.clientX);
        const onMove = (ev) => applyPlayheadFromClientX(ev.clientX);
        const onUp = () => { window.removeEventListener('mousemove', onMove); window.removeEventListener('mouseup', onUp); };
        window.addEventListener('mousemove', onMove);
        window.addEventListener('mouseup', onUp);
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      const svgRect = curveSvg.getBoundingClientRect();
      if (kfDot) {
        const idx = Number(kfDot.dataset.kf);
        primaryKfIndex = idx;
        selectedKfIndices = new Set([idx]);
        const liveStart = getFreshKfs();
        const startX = e.clientX;
        const startY = e.clientY;
        const origPos = isScrollPx ? getKfPos(liveStart[idx], true, pageSpan) : (liveStart[idx].at ?? 0);
        const origVal = liveStart[idx][activeChannel] ?? chMeta.def;
        const onMove = (ev) => {
          const dxRatio = (ev.clientX - startX) / Math.max(1, svgRect.width);
          const dyRatio = (startY - ev.clientY) / Math.max(1, svgRect.height - 28);
          const nextVal = Math.max(chMeta.min, Math.min(chMeta.max, Math.round((origVal + dyRatio * (chMeta.max - chMeta.min)) * 100) / 100));
          const nextKfs = getFreshKfs().map((it, i) => {
            if (i !== idx) return it;
            if (isScrollPx) {
              const np = Math.max(0, Math.min(pageSpan, Math.round(origPos + dxRatio * pageSpan)));
              return { ...it, scrollPx: np, at: Math.round((np / pageSpan) * 100), [activeChannel]: nextVal };
            }
            return { ...it, at: Math.max(0, Math.min(100, Math.round(origPos + dxRatio * 100))), [activeChannel]: nextVal };
          });
          store.updateBlock(block.id, { animation: { keyframes: nextKfs } }, 'animPreview');
          refreshVisualInPlace(nextKfs);
        };
        const onUp = () => {
          window.removeEventListener('mousemove', onMove);
          window.removeEventListener('mouseup', onUp);
          renderAnimatorDock(container, store.state);
        };
        window.addEventListener('mousemove', onMove);
        window.addEventListener('mouseup', onUp);
      } else if (hDot) {
        const idx = Number(hDot.dataset.kf);
        const side = hDot.dataset.hside;
        const startX = e.clientX;
        const startY = e.clientY;
        const liveStart = getFreshKfs();
        const curH = (side === 'in' ? liveStart[idx].hIn : liveStart[idx].hOut) || { dx: side === 'in' ? -0.25 : 0.25, dy: 0 };
        const onMove = (ev) => {
          const dx = (ev.clientX - startX) / (140 * timelineZoom);
          const dy = (startY - ev.clientY) / 45;
          const nextKfs = structuredClone(getFreshKfs());
          const target = nextKfs[idx];
          if (side === 'in') {
            target.hIn = { dx: Math.max(-0.95, Math.min(-0.02, curH.dx + dx)), dy: Math.max(-1.5, Math.min(1.5, curH.dy + dy)) };
          } else {
            target.hOut = { dx: Math.max(0.02, Math.min(0.95, curH.dx + dx)), dy: Math.max(-1.5, Math.min(1.5, curH.dy + dy)) };
          }
          enforceHandleConstraint(nextKfs, idx, side);
          store.updateBlock(block.id, { animation: { keyframes: nextKfs } }, 'animPreview');
          refreshVisualInPlace(nextKfs);
        };
        const onUp = () => {
          window.removeEventListener('mousemove', onMove);
          window.removeEventListener('mouseup', onUp);
          renderAnimatorDock(container, store.state);
        };
        window.addEventListener('mousemove', onMove);
        window.addEventListener('mouseup', onUp);
      }
    });
  }

  document.getElementById('dock-scroll-txt').addEventListener('input', (e) => {
    const val = Math.max(0, Number(e.target.value) || 0);
    if (isScrollPx) {
      store.setAnimatorScrollPx(val);
      syncAnimatorPlayheadInPlace((Math.min(pageSpan, val) / pageSpan) * 100, val, 'px');
    } else {
      const pct = Math.max(0, Math.min(100, Math.round((val / totalTimeMs) * 100)));
      store.setAnimatorScrollPct(pct);
      syncAnimatorPlayheadInPlace(pct, val, 'ms');
    }
  });

  const alignSelectedKfsTo = (mode, explicitTarget = null) => {
    const liveKfs = structuredClone(getFreshKfs());
    const sel = [...selectedKfIndices].filter((i) => liveKfs[i]);
    if (!sel.length) return;
    const livePct = Math.max(0, Math.min(100, store.state.animatorScrollPct ?? 0));
    const targetPos = explicitTarget !== null
      ? explicitTarget
      : (isScrollPx
        ? Math.max(0, Math.min(pageSpan, Math.round(store.state.animatorScrollPx ?? ((livePct / 100) * pageSpan))))
        : livePct);
    const posOf = (item) => (isScrollPx ? getKfPos(item, true, pageSpan) : (item.at ?? 0));
    const positions = sel.map((i) => posOf(liveKfs[i]));
    let anchor = positions[0];
    if (sel.length >= 2) {
      if (mode === 'left') anchor = Math.min(...positions);
      else if (mode === 'right') anchor = Math.max(...positions);
      else anchor = positions.reduce((a, b) => a + b, 0) / positions.length;
    }
    const delta = targetPos - anchor;
    const refs = sel.map((i) => liveKfs[i]);
    sel.forEach((i) => {
      const item = liveKfs[i];
      if (isScrollPx) {
        item.scrollPx = Math.max(0, Math.min(pageSpan, Math.round(posOf(item) + delta)));
        item.at = Math.round((item.scrollPx / pageSpan) * 100);
      } else {
        item.at = Math.max(0, Math.min(100, Math.round(posOf(item) + delta)));
      }
    });
    const primRef = liveKfs[primaryKfIndex];
    liveKfs.sort((a, b) => getKfPos(a, isScrollPx, pageSpan) - getKfPos(b, isScrollPx, pageSpan));
    selectedKfIndices = new Set(refs.map((r) => liveKfs.indexOf(r)).filter((idx) => idx >= 0));
    primaryKfIndex = Math.max(0, liveKfs.indexOf(primRef));
    store.updateBlock(block.id, { animation: { keyframes: liveKfs } }, 'structure');
  };

  const alignBtn = document.getElementById('dock-align-kf');
  const alignPop = document.getElementById('dock-align-pop');
  alignBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (selectedKfIndices.size >= 2 && alignPop) alignPop.classList.toggle('hidden');
    else alignSelectedKfsTo('center');
  });
  alignPop?.querySelectorAll('[data-align-mode]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      alignPop.classList.add('hidden');
      alignSelectedKfsTo(btn.dataset.alignMode);
    });
  });

  const elPosBtn = document.getElementById('dock-elpos-kf');
  const elPosPop = document.getElementById('dock-elpos-pop');
  elPosBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    elPosPop?.classList.toggle('hidden');
  });
  elPosPop?.querySelectorAll('[data-elpos-mode]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      elPosPop.classList.add('hidden');
      const targets = getElementScrollTargets(block, pageSpan);
      const px = targets[btn.dataset.elposMode] ?? targets.screenCenter;
      alignSelectedKfsTo('center', px);
      store.setAnimatorScrollPx(px);
    });
  });

  document.getElementById('dock-add-kf').addEventListener('click', () => {
    const livePct = Math.max(0, Math.min(100, store.state.animatorScrollPct ?? 0));
    const livePx = isScrollPx
      ? Math.round(store.state.animatorScrollPx ?? ((livePct / 100) * pageSpan))
      : Math.round((livePct / 100) * pageSpan);
    const newKf = {
      at: Math.round(livePct),
      scrollPx: livePx,
      x: 0,
      y: 0,
      scale: 1,
      rotate: 0,
      opacity: 1,
      blur: 0,
      interp: 'bezier',
      easeType: 'easeInOut',
      handleType: 'autoClamped',
      hIn: { dx: -0.25, dy: 0 },
      hOut: { dx: 0.25, dy: 0 },
    };
    const nextKfs = [...getFreshKfs(), newKf];
    nextKfs.sort((a, b) => getKfPos(a, isScrollPx, pageSpan) - getKfPos(b, isScrollPx, pageSpan));
    primaryKfIndex = nextKfs.indexOf(newKf);
    selectedKfIndices = new Set([primaryKfIndex]);
    store.updateBlock(block.id, { animation: { keyframes: nextKfs } }, 'structure');
  });

  document.getElementById('dock-dup-kf')?.addEventListener('click', () => {
    handleAnimatorKeydown({ ctrlKey: true, key: 'd', preventDefault: () => {} });
  });

  document.getElementById('dock-del-kf')?.addEventListener('click', () => {
    const nextKfs = getFreshKfs().filter((_, i) => !selectedKfIndices.has(i));
    if (!nextKfs.length) return;
    primaryKfIndex = Math.max(0, primaryKfIndex - 1);
    selectedKfIndices = new Set([primaryKfIndex]);
    store.updateBlock(block.id, { animation: { keyframes: nextKfs } }, 'structure');
  });

  const updateKfField = (id, key, clampFn = (v) => v, raw = false) => {
    const el = document.getElementById(id);
    if (!el || !kf) return;
    el.addEventListener(raw ? 'change' : 'input', (e) => {
      const val = raw ? e.target.value : clampFn(parseFloat(e.target.value) || 0);
      const nextKfs = structuredClone(getFreshKfs());
      const item = nextKfs[primaryKfIndex];
      if (!item) return;
      if (key === '__pos') {
        if (isScrollPx) {
          item.scrollPx = Math.max(0, val);
          item.at = Math.round((item.scrollPx / pageSpan) * 100);
        } else {
          item.at = Math.max(0, Math.min(100, val));
        }
      } else {
        item[key] = val;
        if (key === 'handleType') enforceHandleConstraint(nextKfs, primaryKfIndex, 'out');
      }
      store.updateBlock(block.id, { animation: { keyframes: nextKfs } }, raw ? 'structure' : 'animPreview');
      refreshVisualInPlace(nextKfs);
    });
  };

  updateKfField('kf-pos', '__pos', (v) => Math.max(0, v));
  updateKfField('kf-x', 'x');
  updateKfField('kf-y', 'y');
  updateKfField('kf-scale', 'scale', (v) => Math.max(0.05, v));
  updateKfField('kf-rot', 'rotate');
  updateKfField('kf-op', 'opacity', (v) => Math.max(0, Math.min(1, v)));
  updateKfField('kf-blur', 'blur', (v) => Math.max(0, v));
  updateKfField('kf-interp', 'interp', null, true);
  updateKfField('kf-ease', 'easeType', null, true);
  updateKfField('kf-handle', 'handleType', null, true);
  enhanceNumericScrubbers(container);
}
