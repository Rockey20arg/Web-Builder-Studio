import { enhanceNumericScrubbers } from './uiUtils.js';

/**
 * Editor avanzado de Degradados:
 * 1) Niveles (Color Stops + tipo lineal/radial + ángulo de rotación)
 * 2) Código CSS directo
 * 3) Experimental: Malla de Vértices interactiva (posición, color, radio, intensidad/fuerza, prioridad y modo de colisión)
 */

export function createDefaultGradientConfig() {
  return {
    mode: 'levels', // 'levels' | 'css' | 'mesh'
    type: 'linear', // 'linear' | 'radial'
    angle: 135,
    stops: [
      { id: 'st_1', color: '#0f172a', pos: 0 },
      { id: 'st_2', color: '#2563eb', pos: 55 },
      { id: 'st_3', color: '#06b6d4', pos: 100 },
    ],
    rawCss: 'linear-gradient(135deg, #0f172a 0%, #2563eb 55%, #06b6d4 100%)',
    mesh: {
      baseColor: '#0f172a',
      blendCollision: 'blend', // 'blend' | 'hard'
      gridCols: 3,
      gridRows: 3,
      vertices: [
        { id: 'v_1', x: 18, y: 22, color: '#2563eb', radius: 65, strength: 1.4, priority: 5 },
        { id: 'v_2', x: 80, y: 25, color: '#ec4899', radius: 60, strength: 1.4, priority: 5 },
        { id: 'v_3', x: 50, y: 78, color: '#06b6d4', radius: 70, strength: 1.6, priority: 6 },
      ],
      cachedDataUrl: '',
    },
  };
}

function hexToRgb(hex = '#000000') {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  return [
    parseInt(full.slice(0, 2), 16) || 0,
    parseInt(full.slice(2, 4), 16) || 0,
    parseInt(full.slice(4, 6), 16) || 0,
  ];
}

export function compileLevelsToCss(cfg) {
  const sorted = [...(cfg.stops || [])].sort((a, b) => a.pos - b.pos);
  if (!sorted.length) return 'linear-gradient(135deg, #0f172a, #1e293b)';
  const stopsStr = sorted.map((s) => `${s.color} ${Math.round(s.pos)}%`).join(', ');
  if (cfg.type === 'radial') {
    return `radial-gradient(circle at 50% 50%, ${stopsStr})`;
  }
  return `linear-gradient(${Math.round(cfg.angle ?? 135)}deg, ${stopsStr})`;
}

/**
 * Renderiza matemáticamente la malla de vértices con radio, fuerza/intensidad y prioridad.
 */
export function renderMeshToDataUrl(meshCfg, width = 220, height = 140) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const imgData = ctx.createImageData(width, height);
  const data = imgData.data;
  const baseRgb = hexToRgb(meshCfg.baseColor || '#0f172a');
  const verts = (meshCfg.vertices || []).map((v) => ({
    ...v,
    rgb: hexToRgb(v.color || '#2563eb'),
    rad: Math.max(4, Number(v.radius ?? 60)),
    str: Math.max(0.15, Number(v.strength ?? 1.2)),
    pri: Number(v.priority ?? 5),
  }));
  const isHard = meshCfg.blendCollision === 'hard';

  for (let py = 0; py < height; py++) {
    const ny = (py / Math.max(1, height - 1)) * 100;
    for (let px = 0; px < width; px++) {
      const nx = (px / Math.max(1, width - 1)) * 100;

      let maxActivePri = -Infinity;
      const active = [];

      for (let i = 0; i < verts.length; i++) {
        const v = verts[i];
        const dist = Math.hypot(nx - v.x, ny - v.y);
        if (dist < v.rad) {
          const t = 1 - dist / v.rad;
          // Mayor fuerza = núcleo más sólido y menos difuminado
          const rawW = Math.pow(t, 1.6 / v.str) * v.str;
          if (rawW > 0.001) {
            if (v.pri > maxActivePri) maxActivePri = v.pri;
            active.push({ v, rawW });
          }
        }
      }

      let r = baseRgb[0];
      let g = baseRgb[1];
      let b = baseRgb[2];

      if (active.length > 0) {
        // Ajustar dominancia por prioridad
        let totalW = 0;
        let bestItem = null;
        let bestEffW = -1;

        for (let i = 0; i < active.length; i++) {
          const item = active[i];
          const priDiff = item.v.pri - maxActivePri; // <= 0
          const priFactor = Math.exp(priDiff * 1.45);
          const effW = item.rawW * priFactor;
          item.effW = effW;
          totalW += effW;
          if (effW > bestEffW) {
            bestEffW = effW;
            bestItem = item;
          }
        }

        if (isHard && bestItem) {
          // Sin mezcla en colisión: gana el vértice dominante en ese punto
          const cov = Math.min(1, bestEffW);
          r = baseRgb[0] * (1 - cov) + bestItem.v.rgb[0] * cov;
          g = baseRgb[1] * (1 - cov) + bestItem.v.rgb[1] * cov;
          b = baseRgb[2] * (1 - cov) + bestItem.v.rgb[2] * cov;
        } else if (totalW > 0) {
          let sr = 0;
          let sg = 0;
          let sb = 0;
          for (let i = 0; i < active.length; i++) {
            const it = active[i];
            sr += it.v.rgb[0] * it.effW;
            sg += it.v.rgb[1] * it.effW;
            sb += it.v.rgb[2] * it.effW;
          }
          const mr = sr / totalW;
          const mg = sg / totalW;
          const mb = sb / totalW;
          const cov = Math.min(1, totalW);
          r = baseRgb[0] * (1 - cov) + mr * cov;
          g = baseRgb[1] * (1 - cov) + mg * cov;
          b = baseRgb[2] * (1 - cov) + mb * cov;
        }
      }

      const idx = (py * width + px) * 4;
      data[idx] = Math.round(r);
      data[idx + 1] = Math.round(g);
      data[idx + 2] = Math.round(b);
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(imgData, 0, 0);
  return canvas.toDataURL('image/png');
}

export function resolveGradientBackgroundCss(gradCfg, fallbackCss = '') {
  if (!gradCfg) return fallbackCss || 'linear-gradient(135deg, #0f172a, #1e293b)';
  if (gradCfg.mode === 'css') return gradCfg.rawCss || fallbackCss;
  if (gradCfg.mode === 'mesh') {
    const url = gradCfg.mesh?.cachedDataUrl || renderMeshToDataUrl(gradCfg.mesh);
    if (gradCfg.mesh) gradCfg.mesh.cachedDataUrl = url;
    return `url("${url}") center / 100% 100% no-repeat`;
  }
  return compileLevelsToCss(gradCfg);
}

/**
 * Abre el modal interactivo de Degradado (Niveles, CSS y Malla de Vértices).
 */
export function openGradientEditorModal(initialCfg, onChange) {
  const modal = document.getElementById('gradient-modal');
  const body = document.getElementById('gradient-modal-body');
  if (!modal || !body) return;

  const def = createDefaultGradientConfig();
  const draft = structuredClone({
    ...def,
    ...(initialCfg || {}),
    mesh: { ...def.mesh, ...(initialCfg?.mesh || {}) },
  });

  let selectedStopIdx = 0;
  let selectedVertexIdx = 0;

  function emitLive() {
    if (draft.mode === 'levels') {
      draft.rawCss = compileLevelsToCss(draft);
    } else if (draft.mode === 'mesh') {
      draft.mesh.cachedDataUrl = renderMeshToDataUrl(draft.mesh);
    }
    onChange(structuredClone(draft));
  }

  function render() {
    if (selectedStopIdx >= draft.stops.length) selectedStopIdx = 0;
    if (selectedVertexIdx >= draft.mesh.vertices.length) selectedVertexIdx = 0;

    const previewBg = resolveGradientBackgroundCss(draft);
    const activeStop = draft.stops[selectedStopIdx];
    const activeVert = draft.mesh.vertices[selectedVertexIdx];

    body.innerHTML = `
      <div class="panel-tabs three-tabs" style="margin-bottom:12px;">
        <button type="button" class="panel-tab ${draft.mode === 'levels' ? 'is-active' : ''}" data-gmode="levels">Niveles y Rotación</button>
        <button type="button" class="panel-tab ${draft.mode === 'css' ? 'is-active' : ''}" data-gmode="css">Código CSS</button>
        <button type="button" class="panel-tab ${draft.mode === 'mesh' ? 'is-active' : ''}" data-gmode="mesh">Malla de Vértices (Exp.)</button>
      </div>

      ${draft.mode === 'levels' ? `
        <div class="grad-preview-box" style="background:${previewBg};"></div>
        <div class="inspector-group">
          <label>Barra de niveles (haz clic en la barra para añadir un nivel, arrastra para mover)</label>
          <div class="grad-stops-bar" id="grad-stops-bar" style="background:linear-gradient(90deg, ${[...draft.stops].sort((a, b) => a.pos - b.pos).map((s) => `${s.color} ${s.pos}%`).join(', ')});">
            ${draft.stops
              .map(
                (st, i) => `
              <button type="button" class="grad-stop-handle ${i === selectedStopIdx ? 'is-active' : ''}" data-stop-idx="${i}" style="left:${st.pos}%;background:${st.color};" title="${Math.round(st.pos)}%"></button>`
              )
              .join('')}
          </div>
        </div>
        <div class="inspector-row">
          <div class="inspector-group">
            <label>Forma</label>
            <select id="grad-lvl-type">
              <option value="linear" ${draft.type === 'linear' ? 'selected' : ''}>Lineal</option>
              <option value="radial" ${draft.type === 'radial' ? 'selected' : ''}>Radial</option>
            </select>
          </div>
          <div class="inspector-group">
            <label>Rotación (°)</label>
            <div class="range-row">
              <input type="range" id="grad-lvl-angle" min="0" max="360" value="${draft.angle ?? 135}" ${draft.type === 'radial' ? 'disabled' : ''} />
              <input type="text" id="grad-lvl-angle-txt" data-scrub="int" style="width:68px;flex:none;" value="${Math.round(draft.angle ?? 135)}" ${draft.type === 'radial' ? 'disabled' : ''} />
            </div>
          </div>
        </div>
        ${activeStop ? `
          <div class="inspector-divider"></div>
          <div class="inspector-row">
            <div class="inspector-group">
              <label>Color del nivel #${selectedStopIdx + 1}</label>
              <input type="color" id="grad-stop-color" value="${activeStop.color}" />
            </div>
            <div class="inspector-group">
              <label>Posición (%)</label>
              <input type="text" id="grad-stop-pos" data-scrub="int" value="${Math.round(activeStop.pos)}" />
            </div>
          </div>
          ${draft.stops.length > 2 ? `<button type="button" id="grad-stop-del" class="btn-mini btn-danger">Eliminar este nivel</button>` : ''}
        ` : ''}
      ` : ''}

      ${draft.mode === 'css' ? `
        <div class="grad-preview-box" id="grad-css-prev" style="background:${previewBg};"></div>
        <div class="inspector-group">
          <label>Expresión CSS personalizada</label>
          <textarea id="grad-raw-css" rows="3" placeholder="linear-gradient(135deg, #0f172a 0%, #2563eb 100%)">${draft.rawCss || ''}</textarea>
        </div>
      ` : ''}

      ${draft.mode === 'mesh' ? `
        <div class="mask-editor-grid">
          <div>
            <div class="mesh-stage" id="mesh-stage" style="background:${previewBg};">
              <div class="mesh-grid-overlay" style="background-size:${100 / (draft.mesh.gridCols || 3)}% ${100 / (draft.mesh.gridRows || 3)}%;"></div>
              ${draft.mesh.vertices
                .map(
                  (v, i) => `
                <button type="button" class="mesh-vertex-pin ${i === selectedVertexIdx ? 'is-active' : ''}" data-vidx="${i}" style="left:${v.x}%;top:${v.y}%;background:${v.color};" title="P${v.priority}"></button>`
                )
                .join('')}
            </div>
            <div style="display:flex;gap:6px;margin-top:8px;flex-wrap:wrap;">
              <button type="button" id="mesh-add-v" class="btn-mini btn-primary">+ Vértice</button>
              <button type="button" id="mesh-gen-grid" class="btn-mini">Generar Grilla ${draft.mesh.gridCols}×${draft.mesh.gridRows}</button>
              ${draft.mesh.vertices.length > 1 ? `<button type="button" id="mesh-del-v" class="btn-mini btn-danger">Eliminar vértice</button>` : ''}
            </div>
          </div>

          <div>
            <div class="inspector-row">
              <div class="inspector-group">
                <label>Color base fondo</label>
                <input type="color" id="mesh-base-col" value="${draft.mesh.baseColor || '#0f172a'}" />
              </div>
              <div class="inspector-group">
                <label>Colisión igual prioridad</label>
                <select id="mesh-collision">
                  <option value="blend" ${draft.mesh.blendCollision === 'blend' ? 'selected' : ''}>Mezclar colores</option>
                  <option value="hard" ${draft.mesh.blendCollision === 'hard' ? 'selected' : ''}>Sin mezcla (dominante)</option>
                </select>
              </div>
            </div>
            <div class="inspector-row">
              <div class="inspector-group"><label>Columnas grilla</label><input type="text" id="mesh-gcols" data-scrub="int" value="${draft.mesh.gridCols || 3}" /></div>
              <div class="inspector-group"><label>Filas grilla</label><input type="text" id="mesh-grows" data-scrub="int" value="${draft.mesh.gridRows || 3}" /></div>
            </div>

            ${activeVert ? `
              <div class="inspector-divider"></div>
              <div class="inspector-group"><label><strong>Vértice #${selectedVertexIdx + 1}</strong> (${Math.round(activeVert.x)}%, ${Math.round(activeVert.y)}%)</label></div>
              <div class="inspector-row">
                <div class="inspector-group"><label>Color</label><input type="color" id="mv-color" value="${activeVert.color}" /></div>
                <div class="inspector-group"><label>Prioridad (1-10)</label><input type="text" id="mv-pri" data-scrub="int" value="${activeVert.priority ?? 5}" /></div>
              </div>
              <div class="inspector-group">
                <label>Radio de influencia (%)</label>
                <div class="range-row">
                  <input type="range" id="mv-rad" min="8" max="140" value="${activeVert.radius ?? 60}" />
                  <input type="text" id="mv-rad-txt" data-scrub="int" style="width:64px;flex:none;" value="${Math.round(activeVert.radius ?? 60)}" />
                </div>
              </div>
              <div class="inspector-group">
                <label>Intensidad / Fuerza</label>
                <div class="range-row">
                  <input type="range" id="mv-str" min="0.2" max="4" step="0.1" value="${activeVert.strength ?? 1.4}" />
                  <input type="text" id="mv-str-txt" data-scrub="float" style="width:64px;flex:none;" value="${Number(activeVert.strength ?? 1.4).toFixed(1)}" />
                </div>
              </div>
            ` : ''}
          </div>
        </div>
      ` : ''}
    `;

    body.querySelectorAll('[data-gmode]').forEach((b) => {
      b.addEventListener('click', () => {
        draft.mode = b.dataset.gmode;
        emitLive();
        render();
      });
    });

    if (draft.mode === 'levels') {
      const bar = document.getElementById('grad-stops-bar');
      bar.addEventListener('mousedown', (e) => {
        const handle = e.target.closest('[data-stop-idx]');
        const rect = bar.getBoundingClientRect();
        if (handle) {
          e.preventDefault();
          e.stopPropagation();
          selectedStopIdx = Number(handle.dataset.stopIdx);
          const onMove = (ev) => {
            const pct = Math.max(0, Math.min(100, Math.round(((ev.clientX - rect.left) / rect.width) * 100)));
            draft.stops[selectedStopIdx].pos = pct;
            handle.style.left = `${pct}%`;
            emitLive();
            const posInp = document.getElementById('grad-stop-pos');
            if (posInp) posInp.value = String(pct);
            body.querySelector('.grad-preview-box').style.background = resolveGradientBackgroundCss(draft);
            bar.style.background = `linear-gradient(90deg, ${[...draft.stops].sort((a, b) => a.pos - b.pos).map((s) => `${s.color} ${s.pos}%`).join(', ')})`;
          };
          const onUp = () => {
            window.removeEventListener('mousemove', onMove);
            window.removeEventListener('mouseup', onUp);
            render();
          };
          window.addEventListener('mousemove', onMove);
          window.addEventListener('mouseup', onUp);
        } else {
          const pct = Math.max(0, Math.min(100, Math.round(((e.clientX - rect.left) / rect.width) * 100)));
          draft.stops.push({ id: `st_${Date.now()}`, color: '#38bdf8', pos: pct });
          selectedStopIdx = draft.stops.length - 1;
          emitLive();
          render();
        }
      });

      document.getElementById('grad-lvl-type').addEventListener('change', (e) => {
        draft.type = e.target.value;
        emitLive();
        render();
      });
      document.getElementById('grad-lvl-angle').addEventListener('input', (e) => {
        draft.angle = Math.max(0, Math.min(360, Number(e.target.value) || 0));
        emitLive();
        body.querySelector('.grad-preview-box').style.background = resolveGradientBackgroundCss(draft);
        const txt = document.getElementById('grad-lvl-angle-txt');
        if (txt) txt.value = String(draft.angle);
      });
      document.getElementById('grad-lvl-angle-txt').addEventListener('input', (e) => {
        draft.angle = Math.max(0, Math.min(360, Number(e.target.value) || 0));
        emitLive();
        body.querySelector('.grad-preview-box').style.background = resolveGradientBackgroundCss(draft);
        const rng = document.getElementById('grad-lvl-angle');
        if (rng) rng.value = String(draft.angle);
      });
      const colInp = document.getElementById('grad-stop-color');
      if (colInp) {
        colInp.addEventListener('input', (e) => {
          draft.stops[selectedStopIdx].color = e.target.value;
          emitLive();
          body.querySelector('.grad-preview-box').style.background = resolveGradientBackgroundCss(draft);
          bar.style.background = `linear-gradient(90deg, ${[...draft.stops].sort((a, b) => a.pos - b.pos).map((s) => `${s.color} ${s.pos}%`).join(', ')})`;
          const h = bar.querySelector(`[data-stop-idx="${selectedStopIdx}"]`);
          if (h) h.style.background = e.target.value;
        });
      }
      const posInp = document.getElementById('grad-stop-pos');
      if (posInp) {
        posInp.addEventListener('input', (e) => {
          draft.stops[selectedStopIdx].pos = Math.max(0, Math.min(100, Number(e.target.value) || 0));
          emitLive();
          render();
        });
      }
      const delBtn = document.getElementById('grad-stop-del');
      if (delBtn) {
        delBtn.addEventListener('click', () => {
          draft.stops.splice(selectedStopIdx, 1);
          selectedStopIdx = 0;
          emitLive();
          render();
        });
      }
    }

    if (draft.mode === 'css') {
      document.getElementById('grad-raw-css').addEventListener('input', (e) => {
        draft.rawCss = e.target.value;
        document.getElementById('grad-css-prev').style.background = draft.rawCss;
        emitLive();
      });
    }

    if (draft.mode === 'mesh') {
      const stage = document.getElementById('mesh-stage');
      stage.querySelectorAll('[data-vidx]').forEach((pin) => {
        pin.addEventListener('mousedown', (e) => {
          e.preventDefault();
          e.stopPropagation();
          selectedVertexIdx = Number(pin.dataset.vidx);
          const rect = stage.getBoundingClientRect();
          const onMove = (ev) => {
            const nx = Math.max(0, Math.min(100, Math.round(((ev.clientX - rect.left) / rect.width) * 100)));
            const ny = Math.max(0, Math.min(100, Math.round(((ev.clientY - rect.top) / rect.height) * 100)));
            draft.mesh.vertices[selectedVertexIdx].x = nx;
            draft.mesh.vertices[selectedVertexIdx].y = ny;
            pin.style.left = `${nx}%`;
            pin.style.top = `${ny}%`;
            emitLive();
            stage.style.background = resolveGradientBackgroundCss(draft);
          };
          const onUp = () => {
            window.removeEventListener('mousemove', onMove);
            window.removeEventListener('mouseup', onUp);
            render();
          };
          window.addEventListener('mousemove', onMove);
          window.addEventListener('mouseup', onUp);
        });
      });

      document.getElementById('mesh-add-v').addEventListener('click', () => {
        draft.mesh.vertices.push({ id: `v_${Date.now()}`, x: 50, y: 50, color: '#f59e0b', radius: 55, strength: 1.4, priority: 5 });
        selectedVertexIdx = draft.mesh.vertices.length - 1;
        emitLive();
        render();
      });
      document.getElementById('mesh-gen-grid').addEventListener('click', () => {
        const cols = Math.max(2, Math.min(5, Number(draft.mesh.gridCols) || 3));
        const rows = Math.max(2, Math.min(5, Number(draft.mesh.gridRows) || 3));
        const palette = ['#2563eb', '#ec4899', '#06b6d4', '#8b5cf6', '#10b981', '#f59e0b'];
        const verts = [];
        let k = 0;
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            verts.push({
              id: `vg_${r}_${c}`,
              x: Math.round((c / (cols - 1)) * 84 + 8),
              y: Math.round((r / (rows - 1)) * 84 + 8),
              color: palette[k++ % palette.length],
              radius: Math.round(115 / Math.max(cols, rows)),
              strength: 1.3,
              priority: 5,
            });
          }
        }
        draft.mesh.vertices = verts;
        selectedVertexIdx = 0;
        emitLive();
        render();
      });
      const delV = document.getElementById('mesh-del-v');
      if (delV) {
        delV.addEventListener('click', () => {
          draft.mesh.vertices.splice(selectedVertexIdx, 1);
          selectedVertexIdx = 0;
          emitLive();
          render();
        });
      }
      document.getElementById('mesh-base-col').addEventListener('input', (e) => {
        draft.mesh.baseColor = e.target.value;
        emitLive();
        stage.style.background = resolveGradientBackgroundCss(draft);
      });
      document.getElementById('mesh-collision').addEventListener('change', (e) => {
        draft.mesh.blendCollision = e.target.value;
        emitLive();
        render();
      });
      document.getElementById('mesh-gcols').addEventListener('input', (e) => { draft.mesh.gridCols = Number(e.target.value) || 3; });
      document.getElementById('mesh-grows').addEventListener('input', (e) => { draft.mesh.gridRows = Number(e.target.value) || 3; });

      const bindMeshField = (id, fn, rerenderLabel = null) => {
        const el = document.getElementById(id);
        if (!el) return;
        el.addEventListener('input', (e) => {
          fn(e.target.value);
          emitLive();
          stage.style.background = resolveGradientBackgroundCss(draft);
          const pin = stage.querySelector(`[data-vidx="${selectedVertexIdx}"]`);
          if (pin) pin.style.background = draft.mesh.vertices[selectedVertexIdx].color;
          if (rerenderLabel) rerenderLabel(e.target);
        });
      };
      bindMeshField('mv-color', (v) => { draft.mesh.vertices[selectedVertexIdx].color = v; });
      bindMeshField('mv-pri', (v) => { draft.mesh.vertices[selectedVertexIdx].priority = Math.max(1, Math.min(10, Number(v) || 5)); });
      bindMeshField(
        'mv-rad',
        (v) => { draft.mesh.vertices[selectedVertexIdx].radius = Number(v); },
        (el) => { const t = document.getElementById('mv-rad-txt'); if (t) t.value = String(Math.round(Number(el.value))); }
      );
      bindMeshField(
        'mv-rad-txt',
        (v) => { draft.mesh.vertices[selectedVertexIdx].radius = Math.max(8, Math.min(140, Number(v) || 60)); },
        (el) => { const r = document.getElementById('mv-rad'); if (r) r.value = String(draft.mesh.vertices[selectedVertexIdx].radius); }
      );
      bindMeshField(
        'mv-str',
        (v) => { draft.mesh.vertices[selectedVertexIdx].strength = Number(v); },
        (el) => { const t = document.getElementById('mv-str-txt'); if (t) t.value = Number(el.value).toFixed(1); }
      );
      bindMeshField(
        'mv-str-txt',
        (v) => { draft.mesh.vertices[selectedVertexIdx].strength = Math.max(0.2, Math.min(4, parseFloat(v) || 1.4)); },
        (el) => { const r = document.getElementById('mv-str'); if (r) r.value = String(draft.mesh.vertices[selectedVertexIdx].strength); }
      );
    }
    enhanceNumericScrubbers(body);
  }

  render();
  modal.classList.add('is-open');
  document.getElementById('grad-btn-close').onclick = () => modal.classList.remove('is-open');
  document.getElementById('grad-btn-done').onclick = () => {
    emitLive();
    modal.classList.remove('is-open');
  };
}
