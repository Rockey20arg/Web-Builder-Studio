/**
 * Creador visual de Marcos y Máscaras (Formas nativas, Polígono libre y Escala de grises).
 */

export const MASK_PRESETS = {
  circle: { label: 'Círculo', css: 'circle(50% at 50% 50%)' },
  ellipse: { label: 'Óvalo', css: 'ellipse(48% 38% at 50% 50%)' },
  triangle: { label: 'Triángulo', css: 'polygon(50% 4%, 96% 94%, 4% 94%)' },
  diamond: { label: 'Diamante', css: 'polygon(50% 2%, 98% 50%, 50% 98%, 2% 50%)' },
  hexagon: { label: 'Hexágono', css: 'polygon(25% 4%, 75% 4%, 98% 50%, 75% 96%, 25% 96%, 2% 50%)' },
  star: { label: 'Estrella', css: 'polygon(50% 2%, 61% 35%, 98% 35%, 68% 57%, 79% 91%, 50% 70%, 21% 91%, 32% 57%, 2% 35%, 39% 35%)' },
  arch: { label: 'Arco', css: 'inset(0% 0% 0% 0% round 50% 50% 0 0)' },
  message: { label: 'Burbuja', css: 'polygon(0% 0%, 100% 0%, 100% 78%, 60% 78%, 45% 98%, 40% 78%, 0% 78%)' },
};

export function getMaskCssProps(mask) {
  if (!mask || mask.type === 'none') {
    return { clipPath: '', maskImage: '', maskMode: '', filter: '' };
  }
  const filter = mask.showGrayscale ? 'grayscale(100%)' : '';
  if (mask.type === 'preset') {
    const p = MASK_PRESETS[mask.preset] || MASK_PRESETS.circle;
    return { clipPath: p.css, maskImage: '', maskMode: '', filter };
  }
  if (mask.type === 'polygon' && Array.isArray(mask.points) && mask.points.length >= 3) {
    const poly = mask.points.map(([x, y]) => `${x}% ${y}%`).join(', ');
    return { clipPath: `polygon(${poly})`, maskImage: '', maskMode: '', filter };
  }
  if (mask.type === 'image' && mask.imageUrl) {
    return {
      clipPath: '',
      maskImage: `url("${mask.imageUrl}")`,
      maskMode: 'luminance',
      filter,
    };
  }
  return { clipPath: '', maskImage: '', maskMode: '', filter };
}

export function openMaskEditorModal(block, onApply) {
  const modal = document.getElementById('mask-modal');
  const body = document.getElementById('mask-modal-body');
  if (!modal || !body) return;

  const draft = structuredClone(
    block.mask || {
      type: 'none',
      preset: 'circle',
      points: [[50, 5], [95, 50], [50, 95], [5, 50]],
      imageUrl: '',
      showGrayscale: false,
    }
  );

  function render() {
    const presetBtns = Object.entries(MASK_PRESETS)
      .map(
        ([k, v]) =>
          `<button type="button" class="btn-mini ${draft.type === 'preset' && draft.preset === k ? 'btn-primary' : ''}" data-mpreset="${k}">${v.label}</button>`
      )
      .join('');

    const maskStyles = getMaskCssProps(draft);
    const previewStyle = [
      maskStyles.clipPath ? `clip-path:${maskStyles.clipPath};` : '',
      maskStyles.maskImage ? `-webkit-mask-image:${maskStyles.maskImage};mask-image:${maskStyles.maskImage};mask-mode:luminance;-webkit-mask-size:100% 100%;mask-size:100% 100%;` : '',
      maskStyles.filter ? `filter:${maskStyles.filter};` : '',
    ].join('');

    body.innerHTML = `
      <div class="mask-editor-grid">
        <div class="mask-preview-col">
          <div class="mask-stage" id="mask-stage">
            <img src="${block.src}" alt="" style="${previewStyle}" />
            ${draft.type === 'polygon' ? `<svg class="mask-svg-overlay" viewBox="0 0 100 100" preserveAspectRatio="none" id="mask-svg"></svg>` : ''}
          </div>
          <label class="toggle-inline" style="margin-top:8px;">
            <input type="checkbox" id="mask-grayscale-chk" ${draft.showGrayscale ? 'checked' : ''} />
            Mostrar imagen en escala de grises (efecto transparencia)
          </label>
        </div>

        <div class="mask-controls-col">
          <div class="inspector-group">
            <label>Modo de máscara</label>
            <select id="mask-type-sel">
              <option value="none" ${draft.type === 'none' ? 'selected' : ''}>Sin máscara</option>
              <option value="preset" ${draft.type === 'preset' ? 'selected' : ''}>Formas nativas</option>
              <option value="polygon" ${draft.type === 'polygon' ? 'selected' : ''}>Dibujar puntos (Polígono libre)</option>
              <option value="image" ${draft.type === 'image' ? 'selected' : ''}>Imagen en escala de grises (Blanco=visible, Negro=oculto)</option>
            </select>
          </div>

          ${draft.type === 'preset' ? `
            <div class="inspector-group">
              <label>Elige una forma</label>
              <div class="preset-grid">${presetBtns}</div>
            </div>
          ` : ''}

          ${draft.type === 'polygon' ? `
            <div class="inspector-group">
              <label>Puntos del polígono (arrastra los vértices en la vista previa)</label>
              <div style="display:flex;gap:6px;flex-wrap:wrap;">
                <button type="button" id="mask-add-pt" class="btn-mini">+ Agregar punto</button>
                <button type="button" id="mask-reset-pt" class="btn-mini">Restablecer rombo</button>
              </div>
              <small style="color:#94a3b8;font-size:11px;">Haz doble clic en un vértice para eliminarlo (mínimo 3 puntos).</small>
            </div>
          ` : ''}

          ${draft.type === 'image' ? `
            <div class="inspector-group">
              <label>URL de imagen máscara (escala de grises)</label>
              <input type="text" id="mask-img-url" value="${draft.imageUrl || ''}" placeholder="https://..." />
              <label style="margin-top:6px;">O subir archivo local</label>
              <input type="file" id="mask-img-file" accept="image/*" />
            </div>
          ` : ''}
        </div>
      </div>
    `;

    document.getElementById('mask-type-sel').addEventListener('change', (e) => {
      draft.type = e.target.value;
      render();
    });
    document.getElementById('mask-grayscale-chk').addEventListener('change', (e) => {
      draft.showGrayscale = e.target.checked;
      render();
    });

    body.querySelectorAll('[data-mpreset]').forEach((b) => {
      b.addEventListener('click', () => {
        draft.type = 'preset';
        draft.preset = b.dataset.mpreset;
        render();
      });
    });

    if (draft.type === 'polygon') {
      const svg = document.getElementById('mask-svg');
      const polyStr = draft.points.map(([x, y]) => `${x},${y}`).join(' ');
      svg.innerHTML = `<polygon points="${polyStr}" fill="none" stroke="#38bdf8" stroke-width="1" stroke-dasharray="2,2" />`;

      draft.points.forEach((pt, idx) => {
        const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        c.setAttribute('cx', String(pt[0]));
        c.setAttribute('cy', String(pt[1]));
        c.setAttribute('r', '3.2');
        c.setAttribute('fill', '#f59e0b');
        c.setAttribute('stroke', '#ffffff');
        c.setAttribute('stroke-width', '0.8');
        c.style.cursor = 'move';
        c.style.pointerEvents = 'all';

        c.addEventListener('mousedown', (e) => {
          e.preventDefault();
          const rect = svg.getBoundingClientRect();
          const onMove = (ev) => {
            const nx = Math.max(0, Math.min(100, Math.round(((ev.clientX - rect.left) / rect.width) * 100)));
            const ny = Math.max(0, Math.min(100, Math.round(((ev.clientY - rect.top) / rect.height) * 100)));
            draft.points[idx] = [nx, ny];
            const img = body.querySelector('.mask-stage img');
            if (img) img.style.clipPath = `polygon(${draft.points.map(([x, y]) => `${x}% ${y}%`).join(', ')})`;
            c.setAttribute('cx', String(nx));
            c.setAttribute('cy', String(ny));
            svg.querySelector('polygon').setAttribute('points', draft.points.map(([x, y]) => `${x},${y}`).join(' '));
          };
          const onUp = () => {
            window.removeEventListener('mousemove', onMove);
            window.removeEventListener('mouseup', onUp);
          };
          window.addEventListener('mousemove', onMove);
          window.addEventListener('mouseup', onUp);
        });

        c.addEventListener('dblclick', () => {
          if (draft.points.length > 3) {
            draft.points.splice(idx, 1);
            render();
          }
        });

        svg.appendChild(c);
      });

      document.getElementById('mask-add-pt').addEventListener('click', () => {
        const p1 = draft.points[0];
        const p2 = draft.points[draft.points.length - 1];
        draft.points.push([Math.round((p1[0] + p2[0]) / 2), Math.round((p1[1] + p2[1]) / 2)]);
        render();
      });
      document.getElementById('mask-reset-pt').addEventListener('click', () => {
        draft.points = [[50, 5], [95, 50], [50, 95], [5, 50]];
        render();
      });
    }

    if (draft.type === 'image') {
      document.getElementById('mask-img-url').addEventListener('input', (e) => {
        draft.imageUrl = e.target.value;
        const img = body.querySelector('.mask-stage img');
        if (img) {
          img.style.maskImage = draft.imageUrl ? `url("${draft.imageUrl}")` : '';
          img.style.webkitMaskImage = draft.imageUrl ? `url("${draft.imageUrl}")` : '';
        }
      });
      document.getElementById('mask-img-file').addEventListener('change', (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          draft.imageUrl = String(reader.result);
          render();
        };
        reader.readAsDataURL(file);
      });
    }
  }

  render();
  modal.classList.add('is-open');

  document.getElementById('mask-btn-cancel').onclick = () => modal.classList.remove('is-open');
  document.getElementById('mask-btn-apply').onclick = () => {
    modal.classList.remove('is-open');
    onApply(draft);
  };
}
