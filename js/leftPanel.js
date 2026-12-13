import { BLOCK_CATEGORIES, BLOCK_TEMPLATES } from './schema.js';
import { store } from './store.js';
import { enhanceNumericScrubbers } from './uiUtils.js';
import { bindGlobalScrollSection, bindPageTransitionSection, renderGlobalScrollSection, renderPageTransitionSection } from './animatorEngine.js';

export function renderLeftPanel(container, state) {
  if (!state.leftRailTab) {
    container.innerHTML = '';
    return;
  }

  if (state.leftRailTab === 'add') {
    let html = `
      <div class="inspector-group">
        <div class="inspector-header-row">
          <h2>Agregar elementos</h2>
          <button type="button" id="btn-add-section" class="btn-mini btn-primary">+ Sección</button>
        </div>
      </div>
    `;

    BLOCK_CATEGORIES.forEach((cat) => {
      const items = Object.values(BLOCK_TEMPLATES).filter((t) => t.category === cat.id);
      if (!items.length) return;
      html += `
        <div class="palette-category">
          <div class="palette-cat-title">${cat.label}</div>
          <div class="palette-grid">
            ${items
              .map(
                (t) => `
              <button type="button" class="palette-item" draggable="true" data-add-type="${t.type}" title="Arrastra a una sección o haz clic">
                <span class="palette-icon">${t.icon}</span>
                <span>${t.label}</span>
              </button>`
              )
              .join('')}
          </div>
        </div>
      `;
    });

    container.innerHTML = html;

    document.getElementById('btn-add-section').addEventListener('click', () => store.addSection());
    container.querySelectorAll('[data-add-type]').forEach((btn) => {
      const type = btn.dataset.addType;
      btn.addEventListener('click', () => store.addBlock(type));
      btn.addEventListener('dragstart', (e) => {
        e.dataTransfer.setData('application/x-block-type', type);
      });
    });
    return;
  }

  if (state.leftRailTab === 'layers') {
    const page = store.getActivePage();
    let html = `
      <div class="inspector-group">
        <div class="inspector-header-row">
          <h2>Capas (${page?.title || ''})</h2>
          <button type="button" id="layers-add-sec" class="btn-mini">+ Sección</button>
        </div>
      </div>
    `;

    (page?.sections || []).forEach((sec, sIdx) => {
      const isSecSel = state.selectedId === `sec:${sec.id}`;
      html += `
        <div class="layer-section-head ${isSecSel ? 'is-selected' : ''}" data-layer-sec="${sec.id}">
          <span>▤ ${sec.name || `Sección ${sIdx + 1}`} (${sec.layoutMode === 'columns' ? `${sec.columns} Col` : 'Libre'})</span>
        </div>
      `;
      const sortedBlocks = [...sec.blocks].sort((a, b) => (b.frame?.zIndex || 1) - (a.frame?.zIndex || 1));
      sortedBlocks.forEach((b) => {
        const isSel = state.selectedId === b.id;
        html += `
          <div class="layer-item ${isSel ? 'is-selected' : ''}" data-layer-blk="${b.id}">
            <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${b.icon || '▢'} ${b.label} <small style="color:#64748b;">z:${b.frame?.zIndex || 1}</small></span>
            <div style="display:flex;gap:2px;">
              <button type="button" class="btn-mini" data-z="up" data-bid="${b.id}" title="Subir capa">↑</button>
              <button type="button" class="btn-mini" data-z="down" data-bid="${b.id}" title="Bajar capa">↓</button>
            </div>
          </div>
        `;
      });
    });

    container.innerHTML = html;
    document.getElementById('layers-add-sec').addEventListener('click', () => store.addSection());
    container.querySelectorAll('[data-layer-sec]').forEach((el) => {
      el.addEventListener('click', () => store.selectSection(el.dataset.layerSec));
    });
    container.querySelectorAll('[data-layer-blk]').forEach((el) => {
      el.addEventListener('click', (e) => {
        if (e.target.closest('[data-z]')) return;
        store.selectBlock(el.dataset.layerBlk);
      });
    });
    container.querySelectorAll('[data-z]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        store.setBlockLayerOrder(btn.dataset.bid, btn.dataset.z);
      });
    });
    return;
  }

  if (state.leftRailTab === 'pages') {
    let draggedPageId = null;
    const activePage = store.getActivePage();
    container.innerHTML = `
      <div class="inspector-group">
        <div class="inspector-header-row">
          <h2>Páginas</h2>
          <button type="button" id="btn-new-root-page" class="btn-mini btn-primary">+ Nueva</button>
        </div>
      </div>
      <div id="page-root-dropzone" class="page-root-dropzone">
        Soltar aquí para convertir en página principal (nivel superior)
      </div>
      <div id="pages-tree" class="pages-tree"></div>
      ${renderPageTransitionSection(activePage, 'lp-pgt')}
      ${renderGlobalScrollSection(state.scrollConfig, 'lp-gsc')}
      <div class="inspector-future">
        Arrastra subpáginas sobre otra página para moverlas, o suéltalas arriba para independizarlas.
      </div>
    `;
    bindPageTransitionSection(container, activePage, 'lp-pgt', store);
    bindGlobalScrollSection(container, 'lp-gsc', store);
    enhanceNumericScrubbers(container);

    document.getElementById('btn-new-root-page').addEventListener('click', () => store.addPage(null));
    const rootDrop = document.getElementById('page-root-dropzone');
    rootDrop.addEventListener('dragover', (e) => { e.preventDefault(); rootDrop.classList.add('is-over'); });
    rootDrop.addEventListener('dragleave', () => rootDrop.classList.remove('is-over'));
    rootDrop.addEventListener('drop', (e) => {
      e.preventDefault();
      rootDrop.classList.remove('is-over');
      if (draggedPageId) {
        store.movePage(draggedPageId, null);
        draggedPageId = null;
      }
    });

    const treeEl = document.getElementById('pages-tree');
    const renderBranch = (parentId, depth) => {
      state.pages
        .filter((p) => (p.parentId || null) === parentId)
        .forEach((page) => {
          const item = document.createElement('div');
          item.className = `page-node ${page.id === state.activePageId ? 'is-active' : ''}`;
          item.style.marginLeft = `${depth * 12}px`;
          item.draggable = !page.isHome;
          item.innerHTML = `
            <div class="page-node-main" title="Clic para editar">
              <span class="page-home-badge">${page.isHome ? '★' : depth > 0 ? '↳' : '📄'}</span>
              <span class="page-title-text">${page.title}</span>
            </div>
            <div class="page-node-actions">
              ${!page.isHome ? '<button type="button" data-act="home" title="Hacer principal">★</button>' : ''}
              <button type="button" data-act="sub" title="Agregar subpágina">+Sub</button>
              <button type="button" data-act="rename" title="Renombrar">✎</button>
              ${state.pages.length > 1 ? '<button type="button" data-act="del" title="Eliminar">✕</button>' : ''}
            </div>
          `;
          item.querySelector('.page-node-main').addEventListener('click', () => store.setActivePage(page.id));
          item.querySelector('.page-node-actions').addEventListener('click', (e) => {
            const btn = e.target.closest('button');
            if (!btn) return;
            e.stopPropagation();
            const act = btn.dataset.act;
            if (act === 'home') store.setHomePage(page.id);
            if (act === 'sub') store.addPage(page.id);
            if (act === 'del') store.deletePage(page.id);
            if (act === 'rename') {
              const next = prompt('Nuevo nombre de la página:', page.title);
              if (next && next.trim()) {
                store.renamePage(page.id, next.trim());
                renderLeftPanel(container, store.state);
              }
            }
          });
          item.addEventListener('dragstart', () => { draggedPageId = page.id; });
          item.addEventListener('dragover', (e) => {
            if (!draggedPageId || draggedPageId === page.id) return;
            e.preventDefault();
            item.classList.add('drag-target');
          });
          item.addEventListener('dragleave', () => item.classList.remove('drag-target'));
          item.addEventListener('drop', (e) => {
            e.preventDefault();
            e.stopPropagation();
            item.classList.remove('drag-target');
            if (draggedPageId && draggedPageId !== page.id) {
              store.movePage(draggedPageId, page.id);
              draggedPageId = null;
            }
          });
          treeEl.appendChild(item);
          renderBranch(page.id, depth + 1);
        });
    };
    renderBranch(null, 0);
    return;
  }

  if (state.leftRailTab === 'audio') {
    const ga = state.globalAudio;
    container.innerHTML = `
      <h2>Audio en 2do Plano (Global)</h2>
      <div class="inspector-group">
        <label class="toggle-inline">
          <input type="checkbox" id="ga-enabled" ${ga.enabled ? 'checked' : ''} />
          Activar reproductor global continuo entre páginas
        </label>
      </div>
      <div class="inspector-group">
        <label>Título de pista</label>
        <input type="text" id="ga-title" value="${ga.title || ''}" />
      </div>
      <div class="inspector-group">
        <label>URL de archivo de audio (.mp3 / .ogg)</label>
        <input type="text" id="ga-url" value="${ga.url || ''}" placeholder="https://..." />
      </div>
      <div class="inspector-group">
        <label>Volumen (0-1)</label>
        <div class="range-row">
          <input type="range" id="ga-vol" min="0" max="1" step="0.02" value="${ga.volume ?? 0.45}" />
          <input type="text" id="ga-vol-txt" data-scrub="float" style="width:64px;flex:none;" value="${ga.volume ?? 0.45}" />
        </div>
      </div>
      <div class="inspector-group">
        <label class="toggle-inline">
          <input type="checkbox" id="ga-autoplay" ${ga.autoplay ? 'checked' : ''} /> Reproducir automáticamente al entrar
        </label>
      </div>
      <div class="inspector-group">
        <label class="toggle-inline">
          <input type="checkbox" id="ga-loop" ${ga.loop ? 'checked' : ''} /> Repetir en bucle
        </label>
      </div>
      <div class="inspector-divider"></div>
      <div class="inspector-group">
        <label>Ventana del reproductor</label>
        <select id="ga-pmode">
          <option value="minimizable" ${ga.playerMode === 'minimizable' ? 'selected' : ''}>Minimizable a botón (🎵)</option>
          <option value="slide" ${ga.playerMode === 'slide' ? 'selected' : ''}>Deslizar al borde (animado)</option>
          <option value="toggle" ${ga.playerMode === 'toggle' ? 'selected' : ''}>Mostrar / Ocultar ventana</option>
          <option value="hidden" ${ga.playerMode === 'hidden' || ga.showPlayer === false ? 'selected' : ''}>Ocultar ventana (solo 2do plano)</option>
        </select>
      </div>
      <div class="inspector-row">
        <div class="inspector-group">
          <label>Posición</label>
          <select id="ga-pos">
            <option value="bottom-right" ${ga.position !== 'bottom-left' ? 'selected' : ''}>Derecha</option>
            <option value="bottom-left" ${ga.position === 'bottom-left' ? 'selected' : ''}>Izquierda</option>
          </select>
        </div>
        <div class="inspector-group" style="justify-content:flex-end;">
          <label class="toggle-inline">
            <input type="checkbox" id="ga-collapsed" ${ga.startCollapsed ? 'checked' : ''} /> Iniciar plegado
          </label>
        </div>
      </div>
      <div class="inspector-future">
        El audio global seguirá sonando sin cortarse cuando el visitante cambie entre páginas y subpáginas.
      </div>
    `;

    document.getElementById('ga-enabled').addEventListener('change', (e) => store.updateGlobalAudio({ enabled: e.target.checked }, 'structure'));
    document.getElementById('ga-title').addEventListener('input', (e) => store.updateGlobalAudio({ title: e.target.value }));
    document.getElementById('ga-url').addEventListener('input', (e) => store.updateGlobalAudio({ url: e.target.value }));
    document.getElementById('ga-vol').addEventListener('input', (e) => {
      const vol = Math.max(0, Math.min(1, parseFloat(e.target.value) || 0));
      const txt = document.getElementById('ga-vol-txt');
      if (txt) txt.value = String(vol);
      store.updateGlobalAudio({ volume: vol }, 'audioVol');
    });
    document.getElementById('ga-vol-txt').addEventListener('input', (e) => {
      const vol = Math.max(0, Math.min(1, parseFloat(e.target.value) || 0));
      const rng = document.getElementById('ga-vol');
      if (rng) rng.value = String(vol);
      store.updateGlobalAudio({ volume: vol }, 'audioVol');
    });
    enhanceNumericScrubbers(container);
    document.getElementById('ga-autoplay').addEventListener('change', (e) => store.updateGlobalAudio({ autoplay: e.target.checked }));
    document.getElementById('ga-loop').addEventListener('change', (e) => store.updateGlobalAudio({ loop: e.target.checked }));
    document.getElementById('ga-pmode').addEventListener('change', (e) => {
      const mode = e.target.value;
      store.updateGlobalAudio({ playerMode: mode, showPlayer: mode !== 'hidden' }, 'structure');
    });
    document.getElementById('ga-pos').addEventListener('change', (e) => store.updateGlobalAudio({ position: e.target.value }, 'structure'));
    document.getElementById('ga-collapsed').addEventListener('change', (e) => store.updateGlobalAudio({ startCollapsed: e.target.checked }, 'structure'));
  }
}
