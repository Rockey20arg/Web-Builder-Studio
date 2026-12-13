import { store } from './store.js';
import { playSoundEffect } from './audioEngine.js';
import { openMaskEditorModal } from './maskEditor.js';
import { openGradientEditorModal, resolveGradientBackgroundCss } from './gradientEditor.js';
import { enhanceLinkAutocomplete, enhanceNumericScrubbers, parseColorAlpha } from './uiUtils.js';
import {
  bindGlobalScrollSection,
  bindPageTransitionSection,
  ELEMENT_EFFECT_OPTIONS,
  playElementPresetPreview,
  playTextAnimation,
  renderGlobalScrollSection,
  renderPageTransitionSection,
  TEXT_ANIM_EFFECTS,
  TEXT_GRANULARITIES,
} from './animatorEngine.js';

const BUTTON_SHAPE_PRESETS = {
  normal: { width: 'auto', height: 'auto', padding: '12px 28px', borderRadius: '8px' },
  wideThin: { width: '280px', height: '34px', padding: '4px 18px', borderRadius: '6px' },
  narrowThick: { width: '120px', height: '64px', padding: '14px 12px', borderRadius: '10px' },
  pill: { width: 'auto', height: 'auto', padding: '12px 32px', borderRadius: '999px' },
};

function hexToRgba(hex = '#2563eb', opacity = 1) {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const r = parseInt(full.slice(0, 2), 16) || 0;
  const g = parseInt(full.slice(2, 4), 16) || 0;
  const b = parseInt(full.slice(4, 6), 16) || 0;
  return `rgba(${r}, ${g}, ${b}, ${opacity})`;
}

function bindInput(id, handler, eventName = 'input') {
  const el = document.getElementById(id);
  if (el) el.addEventListener(eventName, (e) => handler(e.target.value, e.target));
}

function renderSectionInspector(container, sec) {
  const bg = sec.background || {};
  const flt = sec.filters || {};
  container.innerHTML = `
    <div class="inspector-group">
      <label>Sección seleccionada</label>
      <input type="text" id="sec-name" value="${sec.name || ''}" />
    </div>

    <div class="inspector-row">
      <div class="inspector-group">
        <label>Modo de diseño</label>
        <select id="sec-layout-mode">
          <option value="free" ${sec.layoutMode === 'free' ? 'selected' : ''}>Libre (x, y, capas)</option>
          <option value="columns" ${sec.layoutMode === 'columns' ? 'selected' : ''}>Columnas (ordenado)</option>
        </select>
      </div>
      ${sec.layoutMode === 'columns' ? `
        <div class="inspector-group">
          <label>Columnas</label>
          <select id="sec-cols">
            <option value="2" ${sec.columns === 2 ? 'selected' : ''}>2 Columnas</option>
            <option value="3" ${sec.columns === 3 ? 'selected' : ''}>3 Columnas</option>
            <option value="4" ${sec.columns === 4 ? 'selected' : ''}>4 Columnas</option>
          </select>
        </div>
      ` : `
        <div class="inspector-group">
          <label>Alto mínimo</label>
          <input type="text" id="sec-height" data-scrub="px" value="${sec.height || '420px'}" />
        </div>
      `}
    </div>

    <div class="inspector-divider"></div>

    <div class="inspector-group">
      <label>Tipo de fondo de sección</label>
      <select id="sec-bg-type">
        <option value="color" ${bg.type === 'color' ? 'selected' : ''}>Color sólido</option>
        <option value="gradient" ${bg.type === 'gradient' ? 'selected' : ''}>Degradado</option>
        <option value="image" ${bg.type === 'image' ? 'selected' : ''}>Imagen / GIF</option>
        <option value="video" ${bg.type === 'video' ? 'selected' : ''}>Video de fondo</option>
      </select>
    </div>

    ${bg.type === 'color' ? `
      <div class="inspector-group">
        <label>Color de fondo</label>
        <input type="color" id="sec-bg-color" value="${bg.color || '#ffffff'}" />
      </div>
    ` : ''}

    ${bg.type === 'gradient' ? `
      <div class="inspector-group">
        <label>Vista previa del degradado</label>
        <div id="sec-grad-swatch" style="height:42px;border-radius:6px;border:1px solid #475569;background:${resolveGradientBackgroundCss(bg.gradientConfig, bg.gradient)};cursor:pointer;" title="Clic para abrir el editor de degradado"></div>
        <button type="button" id="sec-open-grad" class="btn-mini btn-primary" style="margin-top:4px;">🎨 Personalizar Degradado / Vértices</button>
      </div>
    ` : ''}

    ${bg.type === 'image' || bg.type === 'video' ? `
      <div class="inspector-group">
        <label>URL de ${bg.type === 'video' ? 'video (.mp4)' : 'imagen / GIF'}</label>
        <input type="text" id="sec-bg-media" value="${bg.mediaUrl || ''}" placeholder="https://..." />
      </div>
    ` : ''}

    <div class="inspector-row">
      <div class="inspector-group">
        <label>Difuminado (Blur px)</label>
        <input type="text" id="sec-bg-blur" data-scrub="int" value="${bg.blur ?? 0}" />
      </div>
      <div class="inspector-group">
        <label>Capa oscura (0-1)</label>
        <input type="text" id="sec-bg-ov" data-scrub="float" value="${bg.overlayOpacity ?? 0}" />
      </div>
    </div>

    <div class="inspector-divider"></div>

    <div class="inspector-group"><label>Filtros visuales</label></div>
    <div class="inspector-row">
      <div class="inspector-group">
        <label>Saturación (%)</label>
        <input type="text" id="sec-f-sat" data-scrub="int" value="${flt.saturate ?? 100}" />
      </div>
      <div class="inspector-group">
        <label>Brillo / Luz (%)</label>
        <input type="text" id="sec-f-bri" data-scrub="int" value="${flt.brightness ?? 100}" />
      </div>
    </div>
    <div class="inspector-row">
      <div class="inspector-group">
        <label>Contraste (%)</label>
        <input type="text" id="sec-f-con" data-scrub="int" value="${flt.contrast ?? 100}" />
      </div>
      <div class="inspector-group">
        <label>Tono (Hue °)</label>
        <input type="text" id="sec-f-hue" data-scrub="signed" value="${flt.hueRotate ?? 0}" />
      </div>
    </div>
    <div class="inspector-group">
      <label>Sombra interior/exterior</label>
      <select id="sec-f-shadow">
        <option value="none" ${flt.shadow === 'none' ? 'selected' : ''}>Sin sombra</option>
        <option value="soft" ${flt.shadow === 'soft' ? 'selected' : ''}>Sombra suave</option>
        <option value="deep" ${flt.shadow === 'deep' ? 'selected' : ''}>Sombra profunda</option>
        <option value="inset" ${flt.shadow === 'inset' ? 'selected' : ''}>Viñeta interior</option>
      </select>
    </div>
  `;

  bindInput('sec-name', (v) => store.updateSection(sec.id, { name: v }));
  bindInput('sec-layout-mode', (v) => store.updateSection(sec.id, { layoutMode: v }, 'structure'), 'change');
  bindInput('sec-cols', (v) => store.updateSection(sec.id, { columns: Number(v) }, 'structure'), 'change');
  bindInput('sec-height', (v) => store.updateSection(sec.id, { height: v }));
  bindInput('sec-bg-type', (v) => store.updateSection(sec.id, { background: { type: v } }, 'structure'), 'change');
  bindInput('sec-bg-color', (v) => store.updateSection(sec.id, { background: { color: v } }));
  const openGradHandler = () => {
    openGradientEditorModal(sec.background?.gradientConfig, (nextGradCfg) => {
      const cssBg = resolveGradientBackgroundCss(nextGradCfg, sec.background?.gradient);
      store.updateSection(sec.id, { background: { gradientConfig: nextGradCfg, gradient: cssBg } });
      const sw = document.getElementById('sec-grad-swatch');
      if (sw) sw.style.background = cssBg;
    });
  };
  document.getElementById('sec-open-grad')?.addEventListener('click', openGradHandler);
  document.getElementById('sec-grad-swatch')?.addEventListener('click', openGradHandler);
  bindInput('sec-bg-media', (v) => store.updateSection(sec.id, { background: { mediaUrl: v } }));
  bindInput('sec-bg-blur', (v) => store.updateSection(sec.id, { background: { blur: parseFloat(v) || 0 } }));
  bindInput('sec-bg-ov', (v) => store.updateSection(sec.id, { background: { overlayOpacity: Math.max(0, Math.min(1, parseFloat(v) || 0)) } }));
  bindInput('sec-f-sat', (v) => store.updateSection(sec.id, { filters: { saturate: parseFloat(v) || 100 } }));
  bindInput('sec-f-bri', (v) => store.updateSection(sec.id, { filters: { brightness: parseFloat(v) || 100 } }));
  bindInput('sec-f-con', (v) => store.updateSection(sec.id, { filters: { contrast: parseFloat(v) || 100 } }));
  bindInput('sec-f-hue', (v) => store.updateSection(sec.id, { filters: { hueRotate: parseFloat(v) || 0 } }));
  bindInput('sec-f-shadow', (v) => store.updateSection(sec.id, { filters: { shadow: v } }), 'change');
}

function renderNavbarInspector(container, navbar) {
  const orderedPages = store.getOrderedTopPages();
  const orderListHtml = orderedPages
    .map(
      (p, idx) => `
      <div class="order-item">
        <span>${p.title}</span>
        <div class="order-actions">
          <button type="button" class="btn-mini" data-order-id="${p.id}" data-delta="-1" ${idx === 0 ? 'disabled' : ''}>↑</button>
          <button type="button" class="btn-mini" data-order-id="${p.id}" data-delta="1" ${idx === orderedPages.length - 1 ? 'disabled' : ''}>↓</button>
        </div>
      </div>`
    )
    .join('');

  container.innerHTML = `
    <div class="inspector-group">
      <div class="inspector-header-row">
        <label>Panel de navegación</label>
        <label class="toggle-inline"><input type="checkbox" id="nav-enabled" ${navbar.enabled ? 'checked' : ''} /> Activo</label>
      </div>
    </div>
    <div class="inspector-row">
      <div class="inspector-group"><label>Color barra</label><input type="color" id="nav-bg" value="${navbar.backgroundColor || '#0f172a'}" /></div>
      <div class="inspector-group"><label>Color texto</label><input type="color" id="nav-color" value="${navbar.textColor || '#f8fafc'}" /></div>
    </div>
    <div class="inspector-divider"></div>
    <div class="inspector-group">
      <label>Comportamiento</label>
      <select id="nav-behavior">
        <option value="static" ${navbar.behavior === 'static' ? 'selected' : ''}>Fijo en la página</option>
        <option value="floating" ${navbar.behavior === 'floating' ? 'selected' : ''}>Flotante</option>
        <option value="dynamicFloating" ${navbar.behavior === 'dynamicFloating' ? 'selected' : ''}>Flotante dinámico</option>
      </select>
    </div>
    <div class="inspector-row">
      <div class="inspector-group">
        <label>Diseño</label>
        <select id="nav-design">
          <option value="rect" ${navbar.design === 'rect' ? 'selected' : ''}>Rectangular</option>
          <option value="rounded" ${navbar.design === 'rounded' ? 'selected' : ''}>Redondeado</option>
          <option value="both" ${navbar.design === 'both' ? 'selected' : ''}>Ambos</option>
        </select>
      </div>
      <div class="inspector-group">
        <label>Animación</label>
        <select id="nav-anim-type">
          <option value="none" ${navbar.animation?.type === 'none' ? 'selected' : ''}>Ninguna</option>
          <option value="slide" ${navbar.animation?.type === 'slide' ? 'selected' : ''}>Desplazamiento</option>
          <option value="opacity" ${navbar.animation?.type === 'opacity' ? 'selected' : ''}>Transparencia</option>
          <option value="shape" ${navbar.animation?.type === 'shape' ? 'selected' : ''}>Cambiar Forma</option>
        </select>
      </div>
    </div>
    ${navbar.animation?.type && navbar.animation.type !== 'none' ? `
      <div class="inspector-row">
        <div class="inspector-group"><label>Velocidad (ms)</label><input type="text" id="nav-anim-speed" data-scrub="int" value="${navbar.animation.speedMs ?? 300}" /></div>
        ${navbar.animation.type === 'opacity' ? `<div class="inspector-group"><label>Sensibilidad (px)</label><input type="text" id="nav-anim-sens" data-scrub="int" value="${navbar.animation.sensitivity ?? 160}" /></div>` : '<div></div>'}
      </div>
    ` : ''}
    ${navbar.animation?.type === 'opacity' ? `
      <div class="inspector-group">
        <label>Referencia de transparencia</label>
        <select id="nav-op-mode">
          <option value="top" ${navbar.animation.opacityMode === 'top' ? 'selected' : ''}>Página Superior</option>
          <option value="dynamic" ${navbar.animation.opacityMode === 'dynamic' ? 'selected' : ''}>Desplazamiento / FD</option>
          <option value="reactive" ${navbar.animation.opacityMode === 'reactive' ? 'selected' : ''}>FD + Reactivo cursor</option>
        </select>
      </div>
      ${navbar.animation.opacityMode === 'reactive' ? `
        <div class="inspector-group">
          <label>Reacción cursor</label>
          <select id="nav-react-mode">
            <option value="instant" ${navbar.animation.reactiveMode === 'instant' ? 'selected' : ''}>Instantáneo</option>
            <option value="progressive" ${navbar.animation.reactiveMode === 'progressive' ? 'selected' : ''}>Progresivo</option>
          </select>
        </div>
      ` : ''}
      <div class="inspector-row">
        <div class="inspector-group"><label>Opacidad mín</label><input type="text" id="nav-op-min" data-scrub="float" value="${navbar.animation.minOpacity ?? 0}" /></div>
        <div class="inspector-group"><label>Opacidad máx</label><input type="text" id="nav-op-max" data-scrub="float" value="${navbar.animation.maxOpacity ?? 1}" /></div>
      </div>
    ` : ''}
    <div class="inspector-divider"></div>
    <div class="inspector-group"><label>Logo (Texto)</label><input type="text" id="nav-logo-text" value="${navbar.logo.text || ''}" /></div>
    <div class="inspector-group"><label>Logo (URL imagen)</label><input type="text" id="nav-logo-img" value="${navbar.logo.imageUrl || ''}" /></div>
    <div class="inspector-group">
      <label>Posición Logo</label>
      <select id="nav-logo-slot">
        <option value="left" ${navbar.logo.slot === 'left' ? 'selected' : ''}>Izquierda</option>
        <option value="center" ${navbar.logo.slot === 'center' ? 'selected' : ''}>Centro</option>
        <option value="right" ${navbar.logo.slot === 'right' ? 'selected' : ''}>Derecha</option>
      </select>
    </div>
    <div class="inspector-divider"></div>
    <div class="inspector-group">
      <label>Tipo de Menú</label>
      <select id="nav-menu-type">
        <option value="bar" ${navbar.menu.type === 'bar' ? 'selected' : ''}>Barra de texto</option>
        <option value="dropdown" ${navbar.menu.type === 'dropdown' ? 'selected' : ''}>Menú desplegable</option>
        <option value="panel" ${navbar.menu.type === 'panel' ? 'selected' : ''}>Panel lateral (arriba a abajo)</option>
      </select>
    </div>
    <div class="inspector-row">
      <div class="inspector-group">
        <label>Posición Menú</label>
        <select id="nav-menu-slot">
          <option value="left" ${navbar.menu.slot === 'left' ? 'selected' : ''}>Izquierda</option>
          <option value="center" ${navbar.menu.slot === 'center' ? 'selected' : ''}>Centro</option>
          <option value="right" ${navbar.menu.slot === 'right' ? 'selected' : ''}>Derecha</option>
        </select>
      </div>
      <div class="inspector-group">
        <label>Subpáginas</label>
        <select id="nav-menu-mode">
          <option value="grouped" ${navbar.menu.mode === 'grouped' ? 'selected' : ''}>Agrupadas</option>
          <option value="individual" ${navbar.menu.mode === 'individual' ? 'selected' : ''}>Individuales</option>
        </select>
      </div>
    </div>
    ${navbar.logo.slot === navbar.menu.slot && !navbar.menu.splitAroundCenter ? `
      <div class="inspector-group">
        <label>Lado respecto al logo</label>
        <select id="nav-menu-rel-logo">
          <option value="left" ${navbar.menu.relativeToLogo === 'left' ? 'selected' : ''}>Izquierda del logo</option>
          <option value="right" ${navbar.menu.relativeToLogo !== 'left' ? 'selected' : ''}>Derecha del logo</option>
        </select>
      </div>
    ` : ''}
    ${navbar.menu.type === 'panel' || navbar.menu.type === 'dropdown' ? `
      <div class="inspector-row">
        <div class="inspector-group">
          <label>Plegado</label>
          <select id="nav-fold-trigger">
            <option value="click" ${navbar.menu.foldTrigger === 'click' ? 'selected' : ''}>Al clic (fijo)</option>
            <option value="hover" ${navbar.menu.foldTrigger === 'hover' ? 'selected' : ''}>Al cursor</option>
          </select>
        </div>
        <div class="inspector-group">
          <label>División</label>
          <select id="nav-sec-divider">
            <option value="none" ${navbar.menu.sectionDivider === 'none' ? 'selected' : ''}>Predeterminado</option>
            <option value="line" ${navbar.menu.sectionDivider === 'line' ? 'selected' : ''}>Línea</option>
          </select>
        </div>
      </div>
      <div class="inspector-group">
        <label>Decoración subpáginas</label>
        <select id="nav-sub-marker">
          <option value="arrow" ${navbar.menu.subpageMarker === 'arrow' ? 'selected' : ''}>Flechas (↳)</option>
          <option value="dot" ${navbar.menu.subpageMarker === 'dot' ? 'selected' : ''}>Punto (•)</option>
          <option value="dash" ${navbar.menu.subpageMarker === 'dash' ? 'selected' : ''}>Guión (—)</option>
          <option value="icon" ${navbar.menu.subpageMarker === 'icon' ? 'selected' : ''}>Ícono (📄)</option>
          <option value="none" ${navbar.menu.subpageMarker === 'none' ? 'selected' : ''}>Sin marcador</option>
        </select>
      </div>
    ` : ''}
    ${navbar.menu.type === 'bar' && navbar.logo.slot === 'center' ? `
      <div class="inspector-group">
        <label class="toggle-inline"><input type="checkbox" id="nav-menu-split" ${navbar.menu.splitAroundCenter ? 'checked' : ''} /> Repartir botones a ambos lados</label>
      </div>
      ${navbar.menu.splitAroundCenter ? `
        <div class="inspector-group">
          <label>Distribución</label>
          <select id="nav-split-dist">
            <option value="edges" ${navbar.menu.splitDistribution === 'edges' ? 'selected' : ''}>En los extremos</option>
            <option value="nearLogo" ${navbar.menu.splitDistribution === 'nearLogo' ? 'selected' : ''}>Junto al logo</option>
          </select>
        </div>
      ` : ''}
    ` : ''}
    <div class="inspector-group"><label>Orden botones</label><div class="order-list" id="nav-order-list">${orderListHtml}</div></div>
    <div class="inspector-divider"></div>
    <div class="inspector-group">
      <label class="toggle-inline"><input type="checkbox" id="nav-search-enabled" ${navbar.search.enabled ? 'checked' : ''} /> Barra de búsqueda</label>
    </div>
    ${navbar.search.enabled ? `
      <div class="inspector-group">
        <label>Estilo búsqueda</label>
        <select id="nav-search-style">
          <option value="input" ${navbar.search.style !== 'iconToggle' ? 'selected' : ''}>Caja visible</option>
          <option value="iconToggle" ${navbar.search.style === 'iconToggle' ? 'selected' : ''}>Solo ícono (🔍)</option>
        </select>
      </div>
      <div class="inspector-row">
        <div class="inspector-group"><label>Placeholder</label><input type="text" id="nav-search-ph" value="${navbar.search.placeholder || ''}" /></div>
        <div class="inspector-group">
          <label>Posición</label>
          <select id="nav-search-slot">
            <option value="left" ${navbar.search.slot === 'left' ? 'selected' : ''}>Izquierda</option>
            <option value="center" ${navbar.search.slot === 'center' ? 'selected' : ''}>Centro</option>
            <option value="right" ${navbar.search.slot === 'right' ? 'selected' : ''}>Derecha</option>
          </select>
        </div>
      </div>
    ` : ''}
  `;

  document.getElementById('nav-enabled').addEventListener('change', (e) => store.updateNavbar({ enabled: e.target.checked }));
  bindInput('nav-bg', (v) => store.updateNavbar({ backgroundColor: v }));
  bindInput('nav-color', (v) => store.updateNavbar({ textColor: v }));
  bindInput('nav-behavior', (v) => store.updateNavbar({ behavior: v }, 'structure'), 'change');
  bindInput('nav-design', (v) => store.updateNavbar({ design: v }, 'structure'), 'change');
  bindInput('nav-anim-type', (v) => {
    const patch = { animation: { type: v } };
    if (v === 'shape') patch.design = 'both';
    store.updateNavbar(patch, 'structure');
  }, 'change');
  bindInput('nav-anim-speed', (v) => store.updateNavbar({ animation: { speedMs: Math.max(0, Number(v) || 300) } }));
  bindInput('nav-anim-sens', (v) => store.updateNavbar({ animation: { sensitivity: Math.max(10, Number(v) || 160) } }));
  bindInput('nav-op-mode', (v) => store.updateNavbar({ animation: { opacityMode: v } }, 'structure'), 'change');
  bindInput('nav-react-mode', (v) => store.updateNavbar({ animation: { reactiveMode: v } }), 'change');
  bindInput('nav-op-min', (v) => store.updateNavbar({ animation: { minOpacity: Math.max(0, Math.min(1, parseFloat(v) || 0)) } }));
  bindInput('nav-op-max', (v) => store.updateNavbar({ animation: { maxOpacity: Math.max(0, Math.min(1, parseFloat(v) || 1)) } }));
  bindInput('nav-logo-text', (v) => store.updateNavbar({ logo: { text: v } }));
  bindInput('nav-logo-img', (v) => store.updateNavbar({ logo: { imageUrl: v } }));
  bindInput('nav-logo-slot', (v) => store.updateNavbar({ logo: { slot: v } }, 'structure'), 'change');
  bindInput('nav-menu-type', (v) => store.updateNavbar({ menu: { type: v } }, 'structure'), 'change');
  bindInput('nav-menu-slot', (v) => store.updateNavbar({ menu: { slot: v } }, 'structure'), 'change');
  bindInput('nav-menu-mode', (v) => store.updateNavbar({ menu: { mode: v } }), 'change');
  bindInput('nav-menu-rel-logo', (v) => store.updateNavbar({ menu: { relativeToLogo: v } }), 'change');
  bindInput('nav-fold-trigger', (v) => store.updateNavbar({ menu: { foldTrigger: v } }), 'change');
  bindInput('nav-sec-divider', (v) => store.updateNavbar({ menu: { sectionDivider: v } }), 'change');
  bindInput('nav-sub-marker', (v) => store.updateNavbar({ menu: { subpageMarker: v } }), 'change');
  const splitChk = document.getElementById('nav-menu-split');
  if (splitChk) splitChk.addEventListener('change', (e) => store.updateNavbar({ menu: { splitAroundCenter: e.target.checked } }, 'structure'));
  bindInput('nav-split-dist', (v) => store.updateNavbar({ menu: { splitDistribution: v } }), 'change');
  document.getElementById('nav-order-list').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-order-id]');
    if (btn) store.moveMenuOrder(btn.dataset.orderId, Number(btn.dataset.delta));
  });
  document.getElementById('nav-search-enabled').addEventListener('change', (e) => store.updateNavbar({ search: { enabled: e.target.checked } }, 'structure'));
  bindInput('nav-search-style', (v) => store.updateNavbar({ search: { style: v } }), 'change');
  bindInput('nav-search-ph', (v) => store.updateNavbar({ search: { placeholder: v } }));
  bindInput('nav-search-slot', (v) => store.updateNavbar({ search: { slot: v } }), 'change');
}

function renderBannerInspector(container, banner) {
  const imagesText = (banner.images || []).join('\n');
  const adj = banner.imageAdjust || { sizeBehavior: 'cover', scale: 1, offsetX: 0, offsetY: 0, rotate: 0 };
  const scalePct = Math.round((adj.scale ?? 1) * 100);

  container.innerHTML = `
    <div class="inspector-group">
      <div class="inspector-header-row">
        <label>Banner (Solo Página Principal)</label>
        <label class="toggle-inline"><input type="checkbox" id="ban-enabled" ${banner.enabled ? 'checked' : ''} /> Visible</label>
      </div>
    </div>
    <div class="inspector-row">
      <div class="inspector-group">
        <label>Modo</label>
        <select id="ban-mode">
          <option value="simple" ${banner.mode === 'simple' ? 'selected' : ''}>Simple</option>
          <option value="carousel" ${banner.mode === 'carousel' ? 'selected' : ''}>Carrusel</option>
        </select>
      </div>
      <div class="inspector-group">
        <label>Tamaño</label>
        <select id="ban-size">
          <option value="nameOnly" ${banner.sizePreset === 'nameOnly' ? 'selected' : ''}>Solo nombre</option>
          <option value="narrow" ${banner.sizePreset === 'narrow' ? 'selected' : ''}>Estrecha</option>
          <option value="medium" ${banner.sizePreset === 'medium' ? 'selected' : ''}>Mediana</option>
          <option value="large" ${banner.sizePreset === 'large' ? 'selected' : ''}>Grande</option>
          <option value="custom" ${banner.sizePreset === 'custom' ? 'selected' : ''}>Personalizado</option>
        </select>
      </div>
    </div>
    ${banner.sizePreset === 'custom' ? `<div class="inspector-group"><label>Alto personalizado</label><input type="text" id="ban-custom-h" data-scrub="px" value="${banner.customHeight || '280px'}" /></div>` : ''}
    ${banner.mode === 'carousel' ? `<div class="inspector-group"><label>Tiempo cambio (s)</label><input type="text" id="ban-interval" data-scrub="int" value="${banner.intervalSeconds || 4}" /></div>` : ''}
    <div class="inspector-group"><label class="toggle-inline"><input type="checkbox" id="ban-show-title" ${banner.showTitle ? 'checked' : ''} /> Mostrar nombre</label></div>
    ${banner.showTitle ? `
      <div class="inspector-row">
        <div class="inspector-group"><label>Nombre</label><input type="text" id="ban-title-text" value="${banner.titleText || ''}" /></div>
        <div class="inspector-group"><label>Color título</label><input type="color" id="ban-title-color" value="${banner.titleColor || '#ffffff'}" /></div>
      </div>
    ` : ''}
    <div class="inspector-row">
      <div class="inspector-group"><label>Fondo banner</label><input type="color" id="ban-bg-color" value="${banner.backgroundColor || '#0f172a'}" /></div>
      <div class="inspector-group">
        <label>Oscurecimiento</label>
        <div class="range-row">
          <input type="range" id="ban-overlay" min="0" max="0.85" step="0.05" value="${banner.overlayOpacity ?? 0.35}" />
          <input type="text" id="ban-overlay-txt" data-scrub="float" style="width:68px;flex:none;" value="${banner.overlayOpacity ?? 0.35}" />
        </div>
      </div>
    </div>
    <div class="inspector-divider"></div>
    <div class="inspector-group">
      <div class="inspector-header-row"><label>Ajuste imagen</label><button type="button" id="ban-img-reset" class="btn-mini">Restablecer</button></div>
      <select id="ban-img-behavior">
        <option value="cover" ${adj.sizeBehavior === 'cover' ? 'selected' : ''}>Cover</option>
        <option value="lock" ${adj.sizeBehavior === 'lock' ? 'selected' : ''}>Fijar dimensiones</option>
        <option value="viewport" ${adj.sizeBehavior === 'viewport' ? 'selected' : ''}>Respecto a pantalla</option>
      </select>
    </div>
    <div class="inspector-row">
      <div class="inspector-group"><label>Escala (%)</label><input type="text" id="ban-img-scale" data-scrub="int" value="${scalePct}" /></div>
      <div class="inspector-group"><label>Rotar (°)</label><input type="text" id="ban-img-rotate" data-scrub="signed" value="${adj.rotate ?? 0}" /></div>
    </div>
    <div class="inspector-row">
      <div class="inspector-group"><label>Mover X (px)</label><input type="text" id="ban-img-x" data-scrub="signed" value="${adj.offsetX ?? 0}" /></div>
      <div class="inspector-group"><label>Mover Y (px)</label><input type="text" id="ban-img-y" data-scrub="signed" value="${adj.offsetY ?? 0}" /></div>
    </div>
    <div class="inspector-group"><label>Imágenes (1 URL/línea)</label><textarea id="ban-images" rows="3">${imagesText}</textarea></div>
  `;

  document.getElementById('ban-enabled').addEventListener('change', (e) => store.updateBanner({ enabled: e.target.checked }));
  bindInput('ban-mode', (v) => store.updateBanner({ mode: v }, 'structure'), 'change');
  bindInput('ban-size', (v) => store.updateBanner({ sizePreset: v }, 'structure'), 'change');
  bindInput('ban-custom-h', (v) => store.updateBanner({ customHeight: v }));
  bindInput('ban-interval', (v) => store.updateBanner({ intervalSeconds: Math.max(1, Number(v) || 4) }));
  document.getElementById('ban-show-title').addEventListener('change', (e) => store.updateBanner({ showTitle: e.target.checked }, 'structure'));
  bindInput('ban-title-text', (v) => store.updateBanner({ titleText: v }));
  bindInput('ban-title-color', (v) => store.updateBanner({ titleColor: v }));
  bindInput('ban-bg-color', (v) => store.updateBanner({ backgroundColor: v }));
  bindInput('ban-overlay', (v) => {
    const op = Math.max(0, Math.min(0.85, parseFloat(v) || 0));
    const txt = document.getElementById('ban-overlay-txt');
    if (txt) txt.value = String(op);
    store.updateBanner({ overlayOpacity: op });
  });
  bindInput('ban-overlay-txt', (v) => {
    const op = Math.max(0, Math.min(0.85, parseFloat(v) || 0));
    const rng = document.getElementById('ban-overlay');
    if (rng) rng.value = String(op);
    store.updateBanner({ overlayOpacity: op });
  });
  bindInput('ban-img-behavior', (v) => store.updateBanner({ imageAdjust: { sizeBehavior: v } }), 'change');
  bindInput('ban-img-scale', (v) => store.updateBanner({ imageAdjust: { scale: Math.max(10, Math.min(400, parseFloat(v) || 100)) / 100 } }));
  bindInput('ban-img-rotate', (v) => store.updateBanner({ imageAdjust: { rotate: parseFloat(v) || 0 } }));
  bindInput('ban-img-x', (v) => store.updateBanner({ imageAdjust: { offsetX: parseFloat(v) || 0 } }));
  bindInput('ban-img-y', (v) => store.updateBanner({ imageAdjust: { offsetY: parseFloat(v) || 0 } }));
  document.getElementById('ban-img-reset').addEventListener('click', () => {
    store.updateBanner({ imageAdjust: { sizeBehavior: adj.sizeBehavior, scale: 1, offsetX: 0, offsetY: 0, rotate: 0 } }, 'preset');
  });
  bindInput('ban-images', (v) => store.updateBanner({ images: v.split('\n').map((s) => s.trim()).filter(Boolean) }));
}

function renderFrameControls(block, loc) {
  const f = block.frame || { x: 0, y: 0, width: 320, zIndex: 1, columnIndex: 0 };
  const isFree = loc?.section?.layoutMode === 'free';
  return `
    <div class="inspector-group">
      <div class="inspector-header-row">
        <label>Posición, Ancho y Capas</label>
        <div style="display:flex;gap:3px;">
          <button type="button" class="btn-mini" data-zorder="back" title="Enviar atrás">⤓</button>
          <button type="button" class="btn-mini" data-zorder="down" title="Bajar 1 capa">↓</button>
          <button type="button" class="btn-mini" data-zorder="up" title="Subir 1 capa">↑</button>
          <button type="button" class="btn-mini" data-zorder="front" title="Traer al frente">⤒</button>
        </div>
      </div>
    </div>
    <div class="inspector-row">
      <div class="inspector-group">
        <label>Modo de ancho</label>
        <select id="frm-sizemode">
          <option value="partial" ${block.sizeMode !== 'full' ? 'selected' : ''}>Parcial (desde centro)</option>
          <option value="full" ${block.sizeMode === 'full' ? 'selected' : ''}>Ancho total</option>
        </select>
      </div>
      <div class="inspector-group"><label>Rotar elemento (°)</label><input type="text" id="frm-rot" data-scrub="signed" value="${Math.round(block.rotation || 0)}" /></div>
    </div>
    ${isFree ? `
      <div class="inspector-row">
        <div class="inspector-group"><label>X (px)</label><input type="text" id="frm-x" data-scrub="signed" value="${Math.round(f.x || 0)}" /></div>
        <div class="inspector-group"><label>Y (px)</label><input type="text" id="frm-y" data-scrub="signed" value="${Math.round(f.y || 0)}" /></div>
      </div>
      ${block.sizeMode !== 'full' ? `
        <div class="inspector-group"><label>Ancho elemento (px)</label><input type="text" id="frm-w" data-scrub="int" value="${Math.round(f.width || 320)}" /></div>
      ` : ''}
    ` : `
      <div class="inspector-group">
        <label>Columna</label>
        <select id="frm-col">
          ${Array.from({ length: loc?.section?.columns || 2 }, (_, i) => `<option value="${i}" ${f.columnIndex === i ? 'selected' : ''}>Columna ${i + 1}</option>`).join('')}
        </select>
      </div>
    `}
    <div class="inspector-group">
      <label>Escala del elemento (0.2 - 3.0)</label>
      <div class="range-row"><input type="range" id="frm-scale-r" min="0.2" max="2.5" step="0.05" value="${f.scale ?? 1}" /><input type="text" id="frm-scale" data-scrub="scale" value="${f.scale ?? 1}" /></div>
    </div>
    <div class="inspector-divider"></div>
  `;
}

function bindFrameControls(container, block) {
  container.querySelectorAll('[data-zorder]').forEach((b) => {
    b.addEventListener('click', () => store.setBlockLayerOrder(block.id, b.dataset.zorder));
  });
  bindInput('frm-sizemode', (v) => {
    const patch = v === 'full'
      ? { sizeMode: 'full', frame: { x: 0, width: 960 } }
      : { sizeMode: 'partial', frame: { width: Math.min(800, block.frame?.width || 420) } };
    if (block.type === 'image') {
      patch.styles = { width: v === 'full' ? '100%' : `${patch.frame.width}px` };
    }
    store.updateBlock(block.id, patch, 'structure');
  }, 'change');
  bindInput('frm-x', (v) => store.updateBlock(block.id, { frame: { x: parseFloat(v) || 0 } }));
  bindInput('frm-y', (v) => store.updateBlock(block.id, { frame: { y: parseFloat(v) || 0 } }));
  bindInput('frm-w', (v) => {
    const nextW = Math.max(50, parseFloat(v) || 320);
    const oldW = block.frame?.width || nextW;
    const nextX = Math.round((block.frame?.x || 0) - (nextW - oldW) / 2);
    const patch = { sizeMode: 'partial', frame: { x: nextX, width: nextW } };
    if (block.type === 'image') patch.styles = { width: `${nextW}px` };
    store.updateBlock(block.id, patch);
    const ix = document.getElementById('frm-x');
    if (ix) ix.value = String(nextX);
  });
  bindInput('frm-rot', (v) => store.updateBlock(block.id, { rotation: parseFloat(v) || 0 }));
  bindInput('frm-col', (v) => store.updateBlock(block.id, { frame: { columnIndex: Number(v) } }, 'structure'), 'change');
  bindInput('frm-scale-r', (v) => {
    const sc = Math.max(0.2, Math.min(3, parseFloat(v) || 1));
    const txt = document.getElementById('frm-scale');
    if (txt) txt.value = String(sc);
    store.updateBlock(block.id, { frame: { scale: sc } });
  });
  bindInput('frm-scale', (v) => {
    const sc = Math.max(0.2, Math.min(3, parseFloat(v) || 1));
    const rng = document.getElementById('frm-scale-r');
    if (rng) rng.value = String(sc);
    store.updateBlock(block.id, { frame: { scale: sc } });
  });
}

function renderPanelStyleSection(s = {}, opts = {}) {
  const { hex: bgHex, alpha: bgAlpha } = parseColorAlpha(s.backgroundColor, '#0f172a');
  const { hex: accHex, alpha: accAlpha } = parseColorAlpha(s.accentColor, '#2563eb');
  return `
    <div class="inspector-divider"></div>
    <div class="inspector-group"><label>Colores y Bordes del Panel</label></div>
    ${opts.noBg ? '' : `
      <div class="inspector-row">
        <div class="inspector-group"><label>Fondo panel</label><input type="color" id="ps-bg" value="${bgHex}" /></div>
        <div class="inspector-group"><label>Color letra</label><input type="color" id="ps-col" value="${s.color && s.color.startsWith('#') ? s.color : '#f8fafc'}" /></div>
      </div>
      <div class="inspector-group">
        <label>Transparencia fondo panel (0-1)</label>
        <div class="range-row"><input type="range" id="ps-bg-op-r" min="0" max="1" step="0.05" value="${bgAlpha}" /><input type="text" id="ps-bg-op" data-scrub="float" value="${bgAlpha}" /></div>
      </div>
    `}
    ${opts.hasAccent ? `
      <div class="inspector-row">
        <div class="inspector-group"><label>Color botón / acento</label><input type="color" id="ps-acc" value="${accHex}" /></div>
        <div class="inspector-group"><label>Letra botón</label><input type="color" id="ps-btntxt" value="${s.buttonTextColor || '#ffffff'}" /></div>
      </div>
      <div class="inspector-group">
        <label>Transparencia botón interno (0-1)</label>
        <div class="range-row"><input type="range" id="ps-acc-op-r" min="0" max="1" step="0.05" value="${accAlpha}" /><input type="text" id="ps-acc-op" data-scrub="float" value="${accAlpha}" /></div>
      </div>
    ` : ''}
    <div class="inspector-row">
      <div class="inspector-group">
        <label>Estilo borde panel</label>
        <select id="ps-bstyle">
          <option value="solid" ${s.borderStyle === 'solid' ? 'selected' : ''}>Sólido</option>
          <option value="dashed" ${s.borderStyle === 'dashed' ? 'selected' : ''}>Guiones</option>
          <option value="dotted" ${s.borderStyle === 'dotted' ? 'selected' : ''}>Punteado</option>
          <option value="double" ${s.borderStyle === 'double' ? 'selected' : ''}>Doble</option>
          <option value="none" ${s.borderStyle === 'none' ? 'selected' : ''}>Sin borde</option>
        </select>
      </div>
      <div class="inspector-group"><label>Color borde</label><input type="color" id="ps-bcol" value="${s.borderColor || '#cbd5e1'}" /></div>
    </div>
    <div class="inspector-row">
      <div class="inspector-group"><label>Grosor borde</label><input type="text" id="ps-bw" data-scrub="px" value="${s.borderWidth || '0px'}" /></div>
      <div class="inspector-group"><label>Redondeo panel</label><input type="text" id="ps-rad" data-scrub="px" value="${s.borderRadius || '10px'}" /></div>
    </div>
    ${opts.hasBtnBorder ? `
      <div class="inspector-group"><label>Borde del botón interno</label></div>
      <div class="inspector-row">
        <div class="inspector-group">
          <label>Estilo</label>
          <select id="ps-btn-bs">
            <option value="solid" ${s.btnBorderStyle === 'solid' ? 'selected' : ''}>Sólido</option>
            <option value="dashed" ${s.btnBorderStyle === 'dashed' ? 'selected' : ''}>Guiones</option>
            <option value="dotted" ${s.btnBorderStyle === 'dotted' ? 'selected' : ''}>Punteado</option>
            <option value="none" ${s.btnBorderStyle === 'none' ? 'selected' : ''}>Sin borde</option>
          </select>
        </div>
        <div class="inspector-group"><label>Color</label><input type="color" id="ps-btn-bc" value="${s.btnBorderColor || '#1d4ed8'}" /></div>
      </div>
      <div class="inspector-row">
        <div class="inspector-group"><label>Grosor</label><input type="text" id="ps-btn-bw" data-scrub="px" value="${s.btnBorderWidth || '0px'}" /></div>
        <div class="inspector-group"><label>Redondeo botón</label><input type="text" id="ps-btn-br" data-scrub="px" value="${s.btnRadius || '8px'}" /></div>
      </div>
    ` : ''}
  `;
}

function bindPanelStyleSection(block) {
  const applyBgRgba = (hex, alpha) => {
    const a = Math.max(0, Math.min(1, parseFloat(alpha)));
    store.updateBlock(block.id, { styles: { backgroundColor: hexToRgba(hex, Number.isNaN(a) ? 1 : a) } });
  };
  bindInput('ps-bg', (v) => {
    const opEl = document.getElementById('ps-bg-op');
    const opRng = document.getElementById('ps-bg-op-r');
    let curA = parseFloat(opEl?.value ?? '1');
    if (block.styles?.backgroundColor === 'transparent' && curA === 0) {
      curA = 1;
      if (opEl) opEl.value = '1';
      if (opRng) opRng.value = '1';
    }
    applyBgRgba(v, curA);
  });
  bindInput('ps-bg-op-r', (v) => {
    const op = Math.max(0, Math.min(1, parseFloat(v) || 0));
    const txt = document.getElementById('ps-bg-op');
    if (txt) txt.value = String(op);
    applyBgRgba(document.getElementById('ps-bg')?.value || '#0f172a', op);
  });
  bindInput('ps-bg-op', (v) => {
    const op = Math.max(0, Math.min(1, parseFloat(v) || 0));
    const rng = document.getElementById('ps-bg-op-r');
    if (rng) rng.value = String(op);
    applyBgRgba(document.getElementById('ps-bg')?.value || '#0f172a', op);
  });

  const applyAccRgba = (hex, alpha) => {
    const a = Math.max(0, Math.min(1, parseFloat(alpha)));
    store.updateBlock(block.id, { styles: { accentColor: hexToRgba(hex, Number.isNaN(a) ? 1 : a) } });
  };
  bindInput('ps-acc', (v) => {
    const curA = parseFloat(document.getElementById('ps-acc-op')?.value ?? '1');
    applyAccRgba(v, curA);
  });
  bindInput('ps-acc-op-r', (v) => {
    const op = Math.max(0, Math.min(1, parseFloat(v) || 0));
    const txt = document.getElementById('ps-acc-op');
    if (txt) txt.value = String(op);
    applyAccRgba(document.getElementById('ps-acc')?.value || '#2563eb', op);
  });
  bindInput('ps-acc-op', (v) => {
    const op = Math.max(0, Math.min(1, parseFloat(v) || 0));
    const rng = document.getElementById('ps-acc-op-r');
    if (rng) rng.value = String(op);
    applyAccRgba(document.getElementById('ps-acc')?.value || '#2563eb', op);
  });

  bindInput('ps-col', (v) => store.updateBlock(block.id, { styles: { color: v } }));
  bindInput('ps-btntxt', (v) => store.updateBlock(block.id, { styles: { buttonTextColor: v } }));
  bindInput('ps-bstyle', (v) => store.updateBlock(block.id, { styles: { borderStyle: v } }), 'change');
  bindInput('ps-bcol', (v) => store.updateBlock(block.id, { styles: { borderColor: v } }));
  bindInput('ps-bw', (v) => store.updateBlock(block.id, { styles: { borderWidth: v } }));
  bindInput('ps-rad', (v) => store.updateBlock(block.id, { styles: { borderRadius: v } }));
  bindInput('ps-btn-bs', (v) => store.updateBlock(block.id, { styles: { btnBorderStyle: v } }), 'change');
  bindInput('ps-btn-bc', (v) => store.updateBlock(block.id, { styles: { btnBorderColor: v } }));
  bindInput('ps-btn-bw', (v) => store.updateBlock(block.id, { styles: { btnBorderWidth: v } }));
  bindInput('ps-btn-br', (v) => store.updateBlock(block.id, { styles: { btnRadius: v } }));
}

function renderBlockAnimatorTab(container, block) {
  const anim = block.animation || { mode: 'none', durationMs: 2200, direction: 'alternate', keyframes: [] };
  const mode = anim.mode || 'none';
  const trig = anim.presetTrigger || 'onEnter';
  const enterList = Array.isArray(anim.enterEffects) && anim.enterEffects.length ? anim.enterEffects.slice(0, 3) : ['fade'];
  const exitList = Array.isArray(anim.exitEffects) && anim.exitEffects.length ? anim.exitEffects.slice(0, 3) : ['fade'];

  const renderSlotList = (list, kind) =>
    list
      .map(
        (effId, idx) => `
      <div class="inspector-row" style="align-items:center;margin-bottom:4px;">
        <select data-eff-kind="${kind}" data-eff-idx="${idx}" style="flex:1;">
          ${ELEMENT_EFFECT_OPTIONS.map((o) => `<option value="${o.id}" ${effId === o.id ? 'selected' : ''}>${o.label}</option>`).join('')}
        </select>
        ${list.length > 1 ? `<button type="button" class="btn-mini btn-danger" data-del-eff="${kind}" data-eff-idx="${idx}">✕</button>` : ''}
      </div>`
      )
      .join('');

  container.innerHTML = `
    <div class="inspector-group">
      <div class="inspector-header-row">
        <label>Animator (${block.label})</label>
        <button type="button" id="ins-open-dock" class="btn-mini btn-primary">Timeline</button>
      </div>
    </div>
    <div class="inspector-group">
      <label>Modo de animación</label>
      <select id="ins-anim-mode">
        <option value="none" ${mode === 'none' ? 'selected' : ''}>Ninguna</option>
        <option value="presets" ${mode === 'presets' ? 'selected' : ''}>Efectos combinables (hasta 3)</option>
        <option value="scrollProgress" ${mode === 'scrollProgress' ? 'selected' : ''}>Progreso de Scroll (Keyframes)</option>
        <option value="loop" ${mode === 'loop' ? 'selected' : ''}>Bucle continuo (Keyframes)</option>
        <option value="onEnter" ${mode === 'onEnter' ? 'selected' : ''}>Keyframes al aparecer</option>
      </select>
    </div>
    ${mode === 'presets' ? `
      <div class="inspector-group">
        <label>Momento de reproducción</label>
        <select id="ins-preset-trig">
          <option value="onEnter" ${trig === 'onEnter' ? 'selected' : ''}>Al entrar (pantalla o página)</option>
          <option value="onExit" ${trig === 'onExit' ? 'selected' : ''}>Al salir de la página</option>
          <option value="both" ${trig === 'both' ? 'selected' : ''}>Entrada y Salida independientes</option>
          <option value="loop" ${trig === 'loop' ? 'selected' : ''}>Bucle continuo</option>
        </select>
      </div>
      ${trig !== 'onExit' ? `
        <div style="border:1px solid #334155;border-radius:8px;padding:8px;margin-bottom:8px;">
          <div class="inspector-header-row" style="margin-bottom:6px;">
            <label style="color:#38bdf8;">${trig === 'loop' ? 'Efectos en bucle' : 'Efectos de Entrada'} (${enterList.length}/3)</label>
            ${enterList.length < 3 ? `<button type="button" id="btn-add-enter-eff" class="btn-mini">+ Combinar</button>` : ''}
          </div>
          ${renderSlotList(enterList, 'enter')}
          <div class="preset-grid" style="margin-top:6px;">
            <button type="button" class="btn-mini" data-combo="slideUp,fade">Deslizar + Fade</button>
            <button type="button" class="btn-mini" data-combo="zoom,fade">Zoom + Fade</button>
            <button type="button" class="btn-mini" data-combo="blur,zoom,fade">Blur + Zoom + Fade</button>
            <button type="button" class="btn-mini" data-combo="pixelate,flicker">Pixel + Titileo</button>
          </div>
        </div>
      ` : ''}
      ${(trig === 'onExit' || trig === 'both') ? `
        <div style="border:1px solid #334155;border-radius:8px;padding:8px;margin-bottom:8px;">
          <div class="inspector-header-row" style="margin-bottom:6px;">
            <label style="color:#f59e0b;">Efectos de Salida (${exitList.length}/3)</label>
            ${exitList.length < 3 ? `<button type="button" id="btn-add-exit-eff" class="btn-mini">+ Combinar</button>` : ''}
          </div>
          ${renderSlotList(exitList, 'exit')}
        </div>
      ` : ''}
      <div class="inspector-row">
        <div class="inspector-group"><label>Duración (ms)</label><input type="text" id="ins-pre-dur" data-scrub="int" value="${anim.presetDurationMs ?? 650}" /></div>
        <div class="inspector-group"><label>Retardo (ms)</label><input type="text" id="ins-pre-del" data-scrub="int" value="${anim.enterDelayMs ?? 0}" /></div>
      </div>
      ${(() => {
        const ep = anim.effectParams || {};
        const act = new Set([...(trig !== 'onExit' ? enterList : []), ...(trig === 'onExit' || trig === 'both' ? exitList : [])]);
        const hasSlide = ['slideLeft', 'slideRight', 'slideUp', 'slideDown'].some((k) => act.has(k));
        return `
        <div style="border:1px solid #334155;border-radius:8px;padding:8px;margin-bottom:8px;">
          <small style="display:block;color:#38bdf8;font-weight:600;margin-bottom:6px;">Ajustes de los efectos seleccionados</small>
          ${hasSlide ? `<div class="inspector-group"><label>Distancia deslizamiento (px)</label><input type="text" id="ins-pre-dist" data-scrub="int" value="${anim.slideDistance ?? 60}" /></div>` : ''}
          ${act.has('zoom') ? `<div class="inspector-group"><label>Escala inicial Zoom (0.1 - 2.5)</label><input type="text" id="ep-zoom-from" data-scrub="scale" value="${ep.zoomFrom ?? 0.55}" /></div>` : ''}
          ${act.has('fade') ? `<div class="inspector-group"><label>Opacidad inicial (0 - 1)</label><input type="text" id="ep-fade-from" data-scrub="float" value="${ep.fadeFrom ?? 0}" /></div>` : ''}
          ${act.has('blur') ? `<div class="inspector-group"><label>Desenfoque Blur (px)</label><input type="text" id="ep-blur-px" data-scrub="int" value="${ep.blurPx ?? 14}" /></div>` : ''}
          ${act.has('pixelate') ? `<div class="inspector-group"><label>Tamaño píxel</label><select id="ep-pix-sz"><option value="4" ${Number(ep.pixelSize) === 4 ? 'selected' : ''}>4px (Fino)</option><option value="8" ${Number(ep.pixelSize) === 8 ? 'selected' : ''}>8px (Medio)</option><option value="12" ${!ep.pixelSize || Number(ep.pixelSize) === 12 ? 'selected' : ''}>12px (Grande)</option><option value="16" ${Number(ep.pixelSize) === 16 ? 'selected' : ''}>16px (Muy grande)</option></select></div>` : ''}
          ${act.has('rotate') ? `<div class="inspector-group"><label>Ángulo Rotación (°)</label><input type="text" id="ep-rot-deg" data-scrub="signed" value="${ep.rotateDeg ?? 140}" /></div>` : ''}
          ${act.has('flip') ? `<div class="inspector-row"><div class="inspector-group"><label>Eje Vuelta</label><select id="ep-flip-ax"><option value="Y" ${ep.flipAxis !== 'X' ? 'selected' : ''}>Horizontal (Y)</option><option value="X" ${ep.flipAxis === 'X' ? 'selected' : ''}>Vertical (X)</option></select></div><div class="inspector-group"><label>Ángulo Vuelta (°)</label><input type="text" id="ep-flip-deg" data-scrub="signed" value="${ep.flipDeg ?? 90}" /></div></div>` : ''}
          ${act.has('swing') ? `<div class="inspector-group"><label>Ángulo Balanceo (°)</label><input type="text" id="ep-swing-deg" data-scrub="int" value="${ep.swingDeg ?? 14}" /></div>` : ''}
          ${act.has('bounce') ? `<div class="inspector-group"><label>Altura Rebote (px)</label><input type="text" id="ep-bounce-h" data-scrub="int" value="${ep.bounceHeight ?? 18}" /></div>` : ''}
          ${act.has('flicker') ? `<div class="inspector-row"><div class="inspector-group"><label>Destellos</label><input type="text" id="ep-flick-cnt" data-scrub="int" value="${ep.flickerCount ?? 3}" /></div><div class="inspector-group"><label>Opacidad mín.</label><input type="text" id="ep-flick-op" data-scrub="float" value="${ep.flickerMinOp ?? 0.18}" /></div></div>` : ''}
          <div class="inspector-row">
            <div class="inspector-group">
              <label>Curva Easing</label>
              <select id="ep-easing">
                <option value="cubic-bezier(0.22, 1, 0.36, 1)" ${!ep.easing || ep.easing.includes('0.22') ? 'selected' : ''}>Suave (Out)</option>
                <option value="ease-in-out" ${ep.easing === 'ease-in-out' ? 'selected' : ''}>Entrada/Salida</option>
                <option value="ease-in" ${ep.easing === 'ease-in' ? 'selected' : ''}>Acelerar (In)</option>
                <option value="linear" ${ep.easing === 'linear' ? 'selected' : ''}>Lineal</option>
              </select>
            </div>
            <div class="inspector-group">
              <label>Punto de origen</label>
              <select id="ep-origin">
                <option value="center center" ${!ep.transformOrigin || ep.transformOrigin === 'center center' ? 'selected' : ''}>Centro</option>
                <option value="top center" ${ep.transformOrigin === 'top center' ? 'selected' : ''}>Arriba (Péndulo)</option>
                <option value="bottom center" ${ep.transformOrigin === 'bottom center' ? 'selected' : ''}>Abajo</option>
                <option value="left center" ${ep.transformOrigin === 'left center' ? 'selected' : ''}>Izquierda</option>
                <option value="right center" ${ep.transformOrigin === 'right center' ? 'selected' : ''}>Derecha</option>
              </select>
            </div>
          </div>
        </div>`;
      })()}
      <div class="inspector-row" style="margin-bottom:8px;">
        ${trig !== 'onExit' ? `<button type="button" id="btn-test-enter" class="btn-mini btn-primary" style="flex:1;">▶ ${trig === 'loop' ? 'Probar Bucle' : 'Probar Entrada'}</button>` : ''}
        ${(trig === 'onExit' || trig === 'both') ? `<button type="button" id="btn-test-exit" class="btn-mini" style="flex:1;">▶ Probar Salida</button>` : ''}
      </div>
    ` : `
      <div class="inspector-row">
        <div class="inspector-group"><label>Duración (ms)</label><input type="text" id="ins-anim-dur" data-scrub="int" value="${anim.durationMs ?? 2200}" /></div>
        <div class="inspector-group">
          <label>Dirección</label>
          <select id="ins-anim-dir">
            <option value="alternate" ${anim.direction === 'alternate' ? 'selected' : ''}>Ida y vuelta</option>
            <option value="normal" ${anim.direction === 'normal' ? 'selected' : ''}>Normal</option>
          </select>
        </div>
      </div>
    `}
    <div class="inspector-future">
      Puedes combinar hasta 3 efectos por entrada o salida, o usar el Timeline inferior para Keyframes personalizados.
    </div>
    ${['heading', 'text', 'section', 'interactiveCard', 'heroCallout'].includes(block.type) ? (() => {
      const ta = block.textAnimation || { enabled: false, granularity: 'word', effect: 'fade', scrambleCharset: 'alnum', trigger: 'onEnter', durationMs: 1100, staggerMs: 45 };
      return `
        <div class="inspector-divider"></div>
        <div class="inspector-group">
          <div class="inspector-header-row">
            <label style="color:#38bdf8;font-weight:600;">Animación de Texto</label>
            <label class="toggle-inline"><input type="checkbox" id="ta-enabled" ${ta.enabled ? 'checked' : ''} /> Activo</label>
          </div>
        </div>
        ${ta.enabled ? `
          <div class="inspector-row">
            <div class="inspector-group">
              <label>Animar por</label>
              <select id="ta-gran">${TEXT_GRANULARITIES.map((g) => `<option value="${g.id}" ${ta.granularity === g.id ? 'selected' : ''}>${g.label}</option>`).join('')}</select>
            </div>
            <div class="inspector-group">
              <label>Efecto</label>
              <select id="ta-eff">${TEXT_ANIM_EFFECTS.map((ef) => `<option value="${ef.id}" ${ta.effect === ef.id ? 'selected' : ''}>${ef.label}</option>`).join('')}</select>
            </div>
          </div>
          ${ta.effect === 'militaryScramble' ? `
            <div class="inspector-group">
              <label>Caracteres aleatorios (Militar / COD)</label>
              <select id="ta-charset">
                <option value="alnum" ${ta.scrambleCharset === 'alnum' ? 'selected' : ''}>Letras y Números</option>
                <option value="symbols" ${ta.scrambleCharset === 'symbols' ? 'selected' : ''}>Caracteres especiales</option>
                <option value="mixed" ${ta.scrambleCharset === 'mixed' ? 'selected' : ''}>Mixto (Letras, Números y Símbolos)</option>
              </select>
            </div>
          ` : ''}
          <div class="inspector-row">
            <div class="inspector-group">
              <label>Disparador</label>
              <select id="ta-trig">
                <option value="onEnter" ${ta.trigger === 'onEnter' ? 'selected' : ''}>Al entrar</option>
                <option value="loop" ${ta.trigger === 'loop' ? 'selected' : ''}>Bucle</option>
                <option value="hover" ${ta.trigger === 'hover' ? 'selected' : ''}>Al pasar cursor</option>
              </select>
            </div>
            <div class="inspector-group"><label>Duración (ms)</label><input type="text" id="ta-dur" data-scrub="int" value="${ta.durationMs ?? 1100}" /></div>
          </div>
          <div class="inspector-row">
            <div class="inspector-group"><label>Retardo unidad (ms)</label><input type="text" id="ta-stag" data-scrub="int" value="${ta.staggerMs ?? 45}" /></div>
            <div class="inspector-group" style="justify-content:flex-end;"><button type="button" id="ta-test" class="btn-mini btn-primary">▶ Probar Texto</button></div>
          </div>
        ` : ''}
      `;
    })() : ''}
  `;

  document.getElementById('ins-open-dock').addEventListener('click', () => store.toggleAnimatorDock(true));
  document.getElementById('ta-enabled')?.addEventListener('change', (e) => store.updateBlock(block.id, { textAnimation: { enabled: e.target.checked } }, 'structure'));
  bindInput('ta-gran', (v) => store.updateBlock(block.id, { textAnimation: { granularity: v } }), 'change');
  bindInput('ta-eff', (v) => store.updateBlock(block.id, { textAnimation: { effect: v } }, 'structure'), 'change');
  bindInput('ta-charset', (v) => store.updateBlock(block.id, { textAnimation: { scrambleCharset: v } }), 'change');
  bindInput('ta-trig', (v) => store.updateBlock(block.id, { textAnimation: { trigger: v } }), 'change');
  bindInput('ta-dur', (v) => store.updateBlock(block.id, { textAnimation: { durationMs: Math.max(200, Number(v) || 1100) } }));
  bindInput('ta-stag', (v) => store.updateBlock(block.id, { textAnimation: { staggerMs: Math.max(5, Number(v) || 45) } }));
  document.getElementById('ta-test')?.addEventListener('click', () => {
    const wrap = document.querySelector(`.canvas-block[data-id="${block.id}"]`);
    if (!wrap) return;
    const cfg = { ...(store.getSelectedBlock()?.textAnimation || {}), trigger: 'onEnter' };
    const targets = ['interactiveCard', 'heroCallout'].includes(block.type)
      ? Array.from(wrap.querySelectorAll('h3, p'))
      : [wrap.querySelector('h1, p, section')].filter(Boolean);
    targets.forEach((el) => {
      const handle = playTextAnimation(el, cfg);
      if (handle) setTimeout(() => handle.cancel(), Math.max(1800, (cfg.durationMs || 1100) + 1200));
    });
  });
  bindInput('ins-anim-mode', (v) => store.updateBlock(block.id, { animation: { mode: v } }, 'structure'), 'change');
  bindInput('ins-anim-dur', (v) => store.updateBlock(block.id, { animation: { durationMs: Math.max(200, Number(v) || 2200) } }));
  bindInput('ins-anim-dir', (v) => store.updateBlock(block.id, { animation: { direction: v } }), 'change');

  bindInput('ins-preset-trig', (v) => store.updateBlock(block.id, { animation: { presetTrigger: v } }, 'structure'), 'change');
  bindInput('ins-pre-dur', (v) => store.updateBlock(block.id, { animation: { presetDurationMs: Math.max(150, Number(v) || 650) } }));
  bindInput('ins-pre-del', (v) => store.updateBlock(block.id, { animation: { enterDelayMs: Math.max(0, Number(v) || 0) } }));
  bindInput('ins-pre-dist', (v) => store.updateBlock(block.id, { animation: { slideDistance: Math.max(0, Number(v) || 60) } }));
  const updEp = (patch) => store.updateBlock(block.id, { animation: { effectParams: patch } });
  bindInput('ep-zoom-from', (v) => updEp({ zoomFrom: Math.max(0.05, Math.min(3, parseFloat(v) || 0.55)) }));
  bindInput('ep-fade-from', (v) => updEp({ fadeFrom: Math.max(0, Math.min(1, parseFloat(v) || 0)) }));
  bindInput('ep-blur-px', (v) => updEp({ blurPx: Math.max(0, parseInt(v, 10) || 0) }));
  bindInput('ep-pix-sz', (v) => updEp({ pixelSize: Number(v) || 12 }), 'change');
  bindInput('ep-rot-deg', (v) => updEp({ rotateDeg: parseFloat(v) || 0 }));
  bindInput('ep-flip-ax', (v) => updEp({ flipAxis: v }), 'change');
  bindInput('ep-flip-deg', (v) => updEp({ flipDeg: parseFloat(v) || 90 }));
  bindInput('ep-swing-deg', (v) => updEp({ swingDeg: Math.max(1, parseInt(v, 10) || 14) }));
  bindInput('ep-bounce-h', (v) => updEp({ bounceHeight: Math.max(1, parseInt(v, 10) || 18) }));
  bindInput('ep-flick-cnt', (v) => updEp({ flickerCount: Math.max(1, Math.min(6, parseInt(v, 10) || 3)) }));
  bindInput('ep-flick-op', (v) => updEp({ flickerMinOp: Math.max(0, Math.min(0.9, parseFloat(v) || 0.18)) }));
  bindInput('ep-easing', (v) => updEp({ easing: v }), 'change');
  bindInput('ep-origin', (v) => updEp({ transformOrigin: v }), 'change');

  container.querySelectorAll('[data-eff-kind]').forEach((sel) => {
    sel.addEventListener('change', (e) => {
      const kind = sel.dataset.effKind;
      const idx = Number(sel.dataset.effIdx);
      const base = kind === 'exit' ? [...exitList] : [...enterList];
      base[idx] = e.target.value;
      store.updateBlock(block.id, { animation: kind === 'exit' ? { exitEffects: base } : { enterEffects: base } }, 'structure');
    });
  });
  container.querySelectorAll('[data-del-eff]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const kind = btn.dataset.delEff;
      const idx = Number(btn.dataset.effIdx);
      const base = (kind === 'exit' ? exitList : enterList).filter((_, i) => i !== idx);
      store.updateBlock(block.id, { animation: kind === 'exit' ? { exitEffects: base } : { enterEffects: base } }, 'structure');
    });
  });
  document.getElementById('btn-add-enter-eff')?.addEventListener('click', () => {
    if (enterList.length < 3) store.updateBlock(block.id, { animation: { enterEffects: [...enterList, 'zoom'] } }, 'structure');
  });
  document.getElementById('btn-add-exit-eff')?.addEventListener('click', () => {
    if (exitList.length < 3) store.updateBlock(block.id, { animation: { exitEffects: [...exitList, 'zoom'] } }, 'structure');
  });
  container.querySelectorAll('[data-combo]').forEach((btn) => {
    btn.addEventListener('click', () => {
      store.updateBlock(block.id, { animation: { enterEffects: btn.dataset.combo.split(',').slice(0, 3) } }, 'structure');
    });
  });
  const getAnimTarget = () => document.querySelector(`.canvas-block[data-id="${block.id}"] .block-anim-layer`) || document.querySelector(`.canvas-block[data-id="${block.id}"]`);
  document.getElementById('btn-test-enter')?.addEventListener('click', () => {
    const el = getAnimTarget();
    const a = store.getSelectedBlock()?.animation || anim;
    const playing = playElementPresetPreview(el, a.enterEffects || enterList, trig === 'loop' ? 'loop' : 'enter', {
      durationMs: a.presetDurationMs ?? 650,
      delayMs: 0,
      distance: a.slideDistance ?? 60,
      effectParams: a.effectParams || {},
    });
    if (trig === 'loop' && playing) setTimeout(() => playing.cancel(), 3200);
  });
  document.getElementById('btn-test-exit')?.addEventListener('click', () => {
    const el = getAnimTarget();
    const a = store.getSelectedBlock()?.animation || anim;
    const playing = playElementPresetPreview(el, a.exitEffects || exitList, 'exit', {
      durationMs: a.presetDurationMs ?? 650,
      delayMs: 0,
      distance: a.slideDistance ?? 60,
      effectParams: a.effectParams || {},
    });
    if (playing) playing.onfinish = () => setTimeout(() => playing.cancel(), 450);
  });
}

function renderBlockSoundTab(container, block) {
  const snd = block.sound || {};
  container.innerHTML = `
    <div class="inspector-group">
      <div class="inspector-header-row">
        <label>Efecto de sonido (${block.label})</label>
        <label class="toggle-inline"><input type="checkbox" id="snd-enabled" ${snd.enabled ? 'checked' : ''} /> Activo</label>
      </div>
    </div>
    <div class="inspector-row">
      <div class="inspector-group">
        <label>Evento</label>
        <select id="snd-trigger">
          <option value="click" ${snd.trigger === 'click' ? 'selected' : ''}>Al hacer clic</option>
          <option value="hover" ${snd.trigger === 'hover' ? 'selected' : ''}>Al pasar cursor</option>
          <option value="input" ${snd.trigger === 'input' ? 'selected' : ''}>Al escribir</option>
          <option value="scroll" ${snd.trigger === 'scroll' ? 'selected' : ''}>Al desplazarse</option>
        </select>
      </div>
      <div class="inspector-group">
        <label>Sonido</label>
        <select id="snd-preset">
          <option value="pop" ${snd.preset === 'pop' ? 'selected' : ''}>Pop suave</option>
          <option value="click" ${snd.preset === 'click' ? 'selected' : ''}>Clic mecánico</option>
          <option value="blip" ${snd.preset === 'blip' ? 'selected' : ''}>Blip digital</option>
          <option value="whoosh" ${snd.preset === 'whoosh' ? 'selected' : ''}>Whoosh</option>
          <option value="key" ${snd.preset === 'key' ? 'selected' : ''}>Tecla</option>
          <option value="chime" ${snd.preset === 'chime' ? 'selected' : ''}>Campana</option>
          <option value="custom" ${snd.preset === 'custom' ? 'selected' : ''}>URL personalizada</option>
        </select>
      </div>
    </div>
    ${snd.preset === 'custom' ? `<div class="inspector-group"><label>URL archivo audio</label><input type="text" id="snd-url" value="${snd.customUrl || ''}" placeholder="https://..." /></div>` : ''}
    <div class="inspector-row">
      <div class="inspector-group"><label>Volumen (0-1)</label><input type="text" id="snd-vol" data-scrub="float" value="${snd.volume ?? 0.6}" /></div>
      <div class="inspector-group"><label>Rango var. vol (±)</label><input type="text" id="snd-vol-var" data-scrub="float" value="${snd.volumeVar ?? 0.05}" /></div>
    </div>
    <div class="inspector-row">
      <div class="inspector-group"><label>Tono (0.5-2.0)</label><input type="text" id="snd-pitch" data-scrub="float" value="${snd.pitch ?? 1.0}" /></div>
      <div class="inspector-group"><label>Rango var. tono (±)</label><input type="text" id="snd-pitch-var" data-scrub="float" value="${snd.pitchVar ?? 0.1}" /></div>
    </div>
    ${snd.trigger === 'scroll' ? `<div class="inspector-group"><label>Sensibilidad scroll (px)</label><input type="text" id="snd-sens" data-scrub="int" value="${snd.sensitivity ?? 120}" /></div>` : ''}
    <button type="button" id="snd-test-btn" class="btn-mini btn-primary" style="width:100%;">🔊 Probar sonido</button>
  `;

  document.getElementById('snd-enabled').addEventListener('change', (e) => store.updateBlock(block.id, { sound: { enabled: e.target.checked } }));
  bindInput('snd-trigger', (v) => store.updateBlock(block.id, { sound: { trigger: v } }, 'structure'), 'change');
  bindInput('snd-preset', (v) => store.updateBlock(block.id, { sound: { preset: v } }, 'structure'), 'change');
  bindInput('snd-url', (v) => store.updateBlock(block.id, { sound: { customUrl: v } }));
  bindInput('snd-vol', (v) => store.updateBlock(block.id, { sound: { volume: Math.max(0, Math.min(1, parseFloat(v) || 0)) } }));
  bindInput('snd-vol-var', (v) => store.updateBlock(block.id, { sound: { volumeVar: Math.max(0, Math.min(0.5, parseFloat(v) || 0)) } }));
  bindInput('snd-pitch', (v) => store.updateBlock(block.id, { sound: { pitch: Math.max(0.25, Math.min(3, parseFloat(v) || 1)) } }));
  bindInput('snd-pitch-var', (v) => store.updateBlock(block.id, { sound: { pitchVar: Math.max(0, Math.min(1, parseFloat(v) || 0)) } }));
  bindInput('snd-sens', (v) => store.updateBlock(block.id, { sound: { sensitivity: Math.max(20, Number(v) || 120) } }));
  document.getElementById('snd-test-btn').addEventListener('click', () => {
    playSoundEffect({ ...(store.getSelectedBlock()?.sound || {}), enabled: true });
  });
}

function renderBlockStyleInspector(container, block, loc, state) {
  const frameHtml = renderFrameControls(block, loc);

  if (block.type === 'button') {
    const layout = block.layout || { direction: 'row', justify: 'center', gap: '12px' };
    const safeIdx = Math.min(state.selectedButtonIndex, block.items.length - 1);
    const item = block.items[safeIdx];
    const s = item.styles || {};
    const tabsHtml = block.items.map((_, i) => `<button type="button" class="btn-tab ${i === safeIdx ? 'is-active' : ''}" data-btn-idx="${i}">#${i + 1}</button>`).join('');

    container.innerHTML = `${frameHtml}
      <div class="inspector-group">
        <label>Disposición</label>
        <div class="inspector-row">
          <select id="btn-layout-dir"><option value="row" ${layout.direction === 'row' ? 'selected' : ''}>Horizontal</option><option value="column" ${layout.direction === 'column' ? 'selected' : ''}>Vertical</option></select>
          <select id="btn-layout-justify"><option value="flex-start" ${layout.justify === 'flex-start' ? 'selected' : ''}>Izquierda</option><option value="center" ${layout.justify === 'center' ? 'selected' : ''}>Centro</option><option value="flex-end" ${layout.justify === 'flex-end' ? 'selected' : ''}>Derecha</option><option value="space-between" ${layout.justify === 'space-between' ? 'selected' : ''}>Espaciado</option></select>
        </div>
      </div>
      <div class="inspector-group"><label>Separación</label><input type="text" id="btn-layout-gap" data-scrub="px" value="${layout.gap || '12px'}" /></div>
      <div class="inspector-group">
        <div class="inspector-header-row"><label>Botones</label><button type="button" id="btn-add-item" class="btn-mini">+ Agregar</button></div>
        <div class="btn-tabs" id="btn-tabs-container">${tabsHtml}${block.items.length > 1 ? '<button type="button" id="btn-remove-item" class="btn-mini btn-danger">✕</button>' : ''}</div>
      </div>
      <div class="inspector-group"><label>Texto #${safeIdx + 1}</label><input type="text" id="prop-btn-content" value="${item.content || ''}" /></div>
      <div class="inspector-group"><label>Enlace</label><input type="text" id="prop-btn-href" data-link-ac="1" placeholder="#pagina o https://..." value="${item.href || '#'}" /></div>
      <div class="inspector-group"><label>Forma rápida</label><div class="preset-grid"><button type="button" class="btn-mini" data-preset="normal">Normal</button><button type="button" class="btn-mini" data-preset="wideThin">Ancho y fino</button><button type="button" class="btn-mini" data-preset="narrowThick">Estrecho y grueso</button><button type="button" class="btn-mini" data-preset="pill">Píldora</button></div></div>
      <div class="inspector-row">
        <div class="inspector-group"><label>Ancho</label><input type="text" id="prop-btn-width" data-scrub="px" value="${s.width || 'auto'}" /></div>
        <div class="inspector-group"><label>Alto</label><input type="text" id="prop-btn-height" data-scrub="px" value="${s.height || 'auto'}" /></div>
      </div>
      <div class="inspector-row">
        <div class="inspector-group"><label>Relleno</label><input type="text" id="prop-btn-padding" data-scrub="padding" value="${s.padding || '12px 28px'}" /></div>
        <div class="inspector-group"><label>Redondeo</label><input type="text" id="prop-btn-radius" data-scrub="px" value="${s.borderRadius || '8px'}" /></div>
      </div>
      <div class="inspector-row">
        <div class="inspector-group"><label>Color texto</label><input type="color" id="prop-btn-color" value="${s.color && s.color.startsWith('#') ? s.color : '#ffffff'}" /></div>
        <div class="inspector-group"><label>Color relleno</label><input type="color" id="prop-btn-bg" value="${item.bgHex || '#2563eb'}" /></div>
      </div>
      <div class="inspector-group">
        <label>Transparencia relleno</label>
        <div class="range-row"><input type="range" id="prop-btn-opacity" min="0" max="1" step="0.05" value="${item.bgOpacity ?? 1}" /><input type="text" id="prop-btn-opacity-txt" data-scrub="float" style="width:68px;flex:none;" value="${item.bgOpacity ?? 1}" /></div>
      </div>
      <div class="inspector-row">
        <div class="inspector-group"><label>Borde</label><select id="prop-btn-border-style"><option value="solid" ${s.borderStyle === 'solid' ? 'selected' : ''}>Sólido</option><option value="dashed" ${s.borderStyle === 'dashed' ? 'selected' : ''}>Guiones</option><option value="dotted" ${s.borderStyle === 'dotted' ? 'selected' : ''}>Punteado</option><option value="double" ${s.borderStyle === 'double' ? 'selected' : ''}>Doble</option><option value="none" ${s.borderStyle === 'none' ? 'selected' : ''}>Sin borde</option></select></div>
        <div class="inspector-group"><label>Color borde</label><input type="color" id="prop-btn-border-color" value="${s.borderColor || '#1d4ed8'}" /></div>
      </div>
      <div class="inspector-row">
        <div class="inspector-group"><label>Grosor borde</label><input type="text" id="prop-btn-border-width" data-scrub="px" value="${s.borderWidth || '0px'}" /></div>
        <div class="inspector-group"><label>Fuente</label><input type="text" id="prop-btn-fontSize" data-scrub="px" value="${s.fontSize || '16px'}" /></div>
      </div>
      <div class="inspector-row">
        <div class="inspector-group">
          <label>Efecto al pasar cursor</label>
          <select id="prop-btn-hover">
            <option value="none" ${(item.hoverEffect || 'none') === 'none' ? 'selected' : ''}>Ninguno</option>
            <option value="lift" ${item.hoverEffect === 'lift' ? 'selected' : ''}>Elevar + Sombra</option>
            <option value="grow" ${item.hoverEffect === 'grow' ? 'selected' : ''}>Agrandar suave</option>
            <option value="glow" ${item.hoverEffect === 'glow' ? 'selected' : ''}>Resplandor</option>
            <option value="brightness" ${item.hoverEffect === 'brightness' ? 'selected' : ''}>Iluminar</option>
            <option value="slide" ${item.hoverEffect === 'slide' ? 'selected' : ''}>Deslizar</option>
          </select>
        </div>
        <div class="inspector-group">
          <label>Efecto al presionar</label>
          <select id="prop-btn-active">
            <option value="none" ${(item.activeEffect || 'none') === 'none' ? 'selected' : ''}>Ninguno</option>
            <option value="pressDown" ${item.activeEffect === 'pressDown' ? 'selected' : ''}>Hundir</option>
            <option value="shrink" ${item.activeEffect === 'shrink' ? 'selected' : ''}>Encoger</option>
            <option value="rippleGlow" ${item.activeEffect === 'rippleGlow' ? 'selected' : ''}>Destello clic</option>
          </select>
        </div>
      </div>
    `;

    bindFrameControls(container, block);
    bindInput('btn-layout-dir', (v) => store.updateBlock(block.id, { layout: { direction: v } }), 'change');
    bindInput('btn-layout-justify', (v) => store.updateBlock(block.id, { layout: { justify: v } }), 'change');
    bindInput('btn-layout-gap', (v) => store.updateBlock(block.id, { layout: { gap: v } }));
    document.getElementById('btn-add-item').addEventListener('click', () => store.addButtonToBlock(block.id));
    const rm = document.getElementById('btn-remove-item');
    if (rm) rm.addEventListener('click', () => store.removeButtonFromBlock(block.id, safeIdx));
    document.getElementById('btn-tabs-container').addEventListener('click', (e) => {
      const t = e.target.closest('[data-btn-idx]');
      if (t) store.selectButtonInBlock(Number(t.dataset.btnIdx));
    });
    container.querySelectorAll('[data-preset]').forEach((b) => b.addEventListener('click', () => {
      const p = BUTTON_SHAPE_PRESETS[b.dataset.preset];
      if (p) store.updateButtonItem(block.id, safeIdx, { styles: p }, 'preset');
    }));
    bindInput('prop-btn-content', (v) => store.updateButtonItem(block.id, safeIdx, { content: v }));
    bindInput('prop-btn-href', (v) => store.updateButtonItem(block.id, safeIdx, { href: v }));
    bindInput('prop-btn-width', (v) => store.updateButtonItem(block.id, safeIdx, { styles: { width: v } }));
    bindInput('prop-btn-height', (v) => store.updateButtonItem(block.id, safeIdx, { styles: { height: v } }));
    bindInput('prop-btn-padding', (v) => store.updateButtonItem(block.id, safeIdx, { styles: { padding: v } }));
    bindInput('prop-btn-radius', (v) => store.updateButtonItem(block.id, safeIdx, { styles: { borderRadius: v } }));
    bindInput('prop-btn-color', (v) => store.updateButtonItem(block.id, safeIdx, { styles: { color: v } }));
    bindInput('prop-btn-bg', (v) => store.updateButtonItem(block.id, safeIdx, { bgHex: v, styles: { backgroundColor: hexToRgba(v, item.bgOpacity ?? 1) } }));
    bindInput('prop-btn-opacity', (v) => {
      const op = Math.max(0, Math.min(1, parseFloat(v) || 0));
      const txt = document.getElementById('prop-btn-opacity-txt');
      if (txt) txt.value = String(op);
      store.updateButtonItem(block.id, safeIdx, { bgOpacity: op, styles: { backgroundColor: hexToRgba(item.bgHex || '#2563eb', op) } });
    });
    bindInput('prop-btn-opacity-txt', (v) => {
      const op = Math.max(0, Math.min(1, parseFloat(v) || 0));
      const rng = document.getElementById('prop-btn-opacity');
      if (rng) rng.value = String(op);
      store.updateButtonItem(block.id, safeIdx, { bgOpacity: op, styles: { backgroundColor: hexToRgba(item.bgHex || '#2563eb', op) } });
    });
    bindInput('prop-btn-border-style', (v) => store.updateButtonItem(block.id, safeIdx, { styles: { borderStyle: v } }), 'change');
    bindInput('prop-btn-border-color', (v) => store.updateButtonItem(block.id, safeIdx, { styles: { borderColor: v } }));
    bindInput('prop-btn-border-width', (v) => store.updateButtonItem(block.id, safeIdx, { styles: { borderWidth: v } }));
    bindInput('prop-btn-fontSize', (v) => store.updateButtonItem(block.id, safeIdx, { styles: { fontSize: v } }));
    bindInput('prop-btn-hover', (v) => store.updateButtonItem(block.id, safeIdx, { hoverEffect: v }), 'change');
    bindInput('prop-btn-active', (v) => store.updateButtonItem(block.id, safeIdx, { activeEffect: v }), 'change');
    return;
  }

  if (block.type === 'image') {
    const s = block.styles || {};
    const adj = block.imageAdjust || { scale: 1, offsetX: 0, offsetY: 0, rotate: 0 };
    const scalePct = Math.round((adj.scale ?? 1) * 100);
    container.innerHTML = `${frameHtml}
      <div class="inspector-group"><label>URL de imagen</label><input type="text" id="prop-src" value="${block.src || ''}" /></div>
      <div class="inspector-row">
        <div class="inspector-group">
          <label>Tamaño</label>
          <select id="prop-img-sizemode">
            <option value="partial" ${block.sizeMode !== 'full' ? 'selected' : ''}>Parcial (desde centro)</option>
            <option value="full" ${block.sizeMode === 'full' ? 'selected' : ''}>Ancho total</option>
          </select>
        </div>
        <div class="inspector-group">
          <label>Aspecto</label>
          <select id="prop-img-aspect">
            <option value="cover" ${block.aspectMode !== 'contain' && block.aspectMode !== 'fill' ? 'selected' : ''}>Cover</option>
            <option value="contain" ${block.aspectMode === 'contain' ? 'selected' : ''}>Contain</option>
            <option value="fill" ${block.aspectMode === 'fill' ? 'selected' : ''}>Fill</option>
          </select>
        </div>
      </div>
      <div class="inspector-row">
        <div class="inspector-group"><label>Ancho marco</label><input type="text" id="prop-img-w" data-scrub="px" value="${s.width || '420px'}" /></div>
        <div class="inspector-group"><label>Alto marco</label><input type="text" id="prop-img-h" data-scrub="px" value="${s.height || '260px'}" /></div>
      </div>
      <div class="inspector-group">
        <div class="inspector-header-row">
          <label>Recorte y Máscara</label>
          <div style="display:flex;gap:4px;">
            <button type="button" id="prop-img-crop" class="btn-mini ${state.cropModeBlockId === block.id ? 'btn-primary' : ''}">✂ Recortar</button>
            <button type="button" id="prop-img-mask" class="btn-mini btn-primary">🎭 Máscara</button>
          </div>
        </div>
      </div>
      <div class="inspector-row">
        <div class="inspector-group"><label>Escala foto (%)</label><input type="text" id="prop-img-scale" data-scrub="int" value="${scalePct}" /></div>
        <div class="inspector-group"><label>Rotar foto (°)</label><input type="text" id="prop-img-rotate" data-scrub="signed" value="${adj.rotate ?? 0}" /></div>
      </div>
      <div class="inspector-row">
        <div class="inspector-group"><label>Mover X (px)</label><input type="text" id="prop-img-x" data-scrub="signed" value="${adj.offsetX ?? 0}" /></div>
        <div class="inspector-group"><label>Mover Y (px)</label><input type="text" id="prop-img-y" data-scrub="signed" value="${adj.offsetY ?? 0}" /></div>
      </div>
      <div class="inspector-group">
        <label>Redondeo</label>
        <div class="range-row"><input type="range" id="prop-img-radius-range" min="0" max="200" step="2" value="${parseInt(s.borderRadius, 10) || 0}" /><input type="text" id="prop-img-radius" data-scrub="px" style="width:74px;flex:none;" value="${s.borderRadius || '12px'}" /></div>
      </div>
      <div class="inspector-row">
        <div class="inspector-group"><label>Borde</label><select id="prop-img-bstyle"><option value="solid" ${s.borderStyle === 'solid' ? 'selected' : ''}>Sólido</option><option value="dashed" ${s.borderStyle === 'dashed' ? 'selected' : ''}>Guiones</option><option value="dotted" ${s.borderStyle === 'dotted' ? 'selected' : ''}>Punteado</option><option value="none" ${s.borderStyle === 'none' ? 'selected' : ''}>Sin borde</option></select></div>
        <div class="inspector-group"><label>Color borde</label><input type="color" id="prop-img-bcolor" value="${s.borderColor || '#cbd5e1'}" /></div>
      </div>
      <div class="inspector-group"><label>Grosor borde</label><input type="text" id="prop-img-bwidth" data-scrub="px" value="${s.borderWidth || '0px'}" /></div>
    `;

    bindFrameControls(container, block);
    bindInput('prop-src', (v) => store.updateBlock(block.id, { src: v }));
    bindInput('prop-img-sizemode', (v) => {
      const patch = v === 'full' ? { sizeMode: 'full', frame: { x: 0, width: 960 }, styles: { width: '100%' } } : { sizeMode: 'partial', frame: { width: 420 }, styles: { width: '420px' } };
      store.updateBlock(block.id, patch, 'structure');
    }, 'change');
    bindInput('prop-img-aspect', (v) => store.updateBlock(block.id, { aspectMode: v }), 'change');
    bindInput('prop-img-w', (v) => store.updateBlock(block.id, { sizeMode: 'partial', frame: { width: parseInt(v, 10) || 420 }, styles: { width: v } }));
    bindInput('prop-img-h', (v) => store.updateBlock(block.id, { styles: { height: v } }));
    document.getElementById('prop-img-crop').addEventListener('click', () => store.toggleCropMode(block.id));
    document.getElementById('prop-img-mask').addEventListener('click', () => {
      openMaskEditorModal(block, (nextMask) => store.updateBlock(block.id, { mask: nextMask }, 'structure'));
    });
    bindInput('prop-img-scale', (v) => store.updateBlock(block.id, { imageAdjust: { scale: Math.max(10, Math.min(400, parseFloat(v) || 100)) / 100 } }));
    bindInput('prop-img-rotate', (v) => store.updateBlock(block.id, { imageAdjust: { rotate: parseFloat(v) || 0 } }));
    bindInput('prop-img-x', (v) => store.updateBlock(block.id, { imageAdjust: { offsetX: parseFloat(v) || 0 } }));
    bindInput('prop-img-y', (v) => store.updateBlock(block.id, { imageAdjust: { offsetY: parseFloat(v) || 0 } }));
    bindInput('prop-img-radius-range', (v) => {
      const val = `${v}px`;
      const txt = document.getElementById('prop-img-radius');
      if (txt) txt.value = val;
      store.updateBlock(block.id, { styles: { borderRadius: val } });
    });
    bindInput('prop-img-radius', (v) => store.updateBlock(block.id, { styles: { borderRadius: v } }));
    bindInput('prop-img-bstyle', (v) => store.updateBlock(block.id, { styles: { borderStyle: v } }), 'change');
    bindInput('prop-img-bcolor', (v) => store.updateBlock(block.id, { styles: { borderColor: v } }));
    bindInput('prop-img-bwidth', (v) => store.updateBlock(block.id, { styles: { borderWidth: v } }));
    return;
  }

  if (block.type === 'divider') {
    const s = block.styles || {};
    container.innerHTML = `${frameHtml}
      <div class="inspector-group"><label>Modo</label><select id="prop-div-mode"><option value="line" ${block.mode === 'line' ? 'selected' : ''}>Línea visible</option><option value="space" ${block.mode === 'space' ? 'selected' : ''}>Espacio vacío</option></select></div>
      <div class="inspector-group"><label>Espaciado vertical</label><input type="text" id="prop-div-spacing" data-scrub="px" value="${s.spacing || '20px'}" /></div>
      ${block.mode === 'line' ? `
        <div class="inspector-row">
          <div class="inspector-group"><label>Estilo</label><select id="prop-div-style"><option value="solid" ${s.lineStyle === 'solid' ? 'selected' : ''}>Sólida</option><option value="dashed" ${s.lineStyle === 'dashed' ? 'selected' : ''}>Guiones</option><option value="dotted" ${s.lineStyle === 'dotted' ? 'selected' : ''}>Punteada</option></select></div>
          <div class="inspector-group"><label>Color</label><input type="color" id="prop-div-color" value="${s.color || '#cbd5e1'}" /></div>
        </div>
        <div class="inspector-row">
          <div class="inspector-group"><label>Grosor</label><input type="text" id="prop-div-thick" data-scrub="px" value="${s.thickness || '2px'}" /></div>
          <div class="inspector-group"><label>Ancho</label><input type="text" id="prop-div-width" data-scrub="px" value="${s.width || '100%'}" /></div>
        </div>
      ` : ''}
    `;
    bindFrameControls(container, block);
    bindInput('prop-div-mode', (v) => store.updateBlock(block.id, { mode: v }, 'structure'), 'change');
    bindInput('prop-div-spacing', (v) => store.updateBlock(block.id, { styles: { spacing: v } }));
    bindInput('prop-div-style', (v) => store.updateBlock(block.id, { styles: { lineStyle: v } }), 'change');
    bindInput('prop-div-color', (v) => store.updateBlock(block.id, { styles: { color: v } }));
    bindInput('prop-div-thick', (v) => store.updateBlock(block.id, { styles: { thickness: v } }));
    bindInput('prop-div-width', (v) => store.updateBlock(block.id, { styles: { width: v } }));
    return;
  }

  // Nuevos bloques especializados con personalización completa
  if (block.type === 'accordion') {
    const itemsHtml = (block.items || [])
      .map(
        (it, i) => `
      <div style="border:1px solid #334155;padding:6px;border-radius:6px;margin-bottom:6px;">
        <div style="display:flex;justify-content:space-between;margin-bottom:4px;">
          <small>Ítem #${i + 1}</small>
          ${block.items.length > 1 ? `<button type="button" class="btn-mini btn-danger" data-del-acc="${i}">✕</button>` : ''}
        </div>
        <input type="text" data-acc-title="${i}" value="${it.title}" style="margin-bottom:4px;" />
        <textarea rows="2" data-acc-body="${i}">${it.body}</textarea>
      </div>`
      )
      .join('');
    container.innerHTML = `${frameHtml}
      <div class="inspector-group"><div class="inspector-header-row"><label>Ítems desplegables (FAQ)</label><button type="button" id="acc-add" class="btn-mini">+ Agregar</button></div></div>
      ${itemsHtml}
      ${renderPanelStyleSection(block.styles, { hasAccent: true })}
    `;
    bindFrameControls(container, block);
    bindPanelStyleSection(block);
    document.getElementById('acc-add').addEventListener('click', () => {
      store.updateBlock(block.id, { items: [...block.items, { id: `faq_${Date.now()}`, title: 'Nueva pregunta', body: 'Respuesta...' }] }, 'structure');
    });
    container.querySelectorAll('[data-del-acc]').forEach((b) => b.addEventListener('click', () => {
      store.updateBlock(block.id, { items: block.items.filter((_, idx) => idx !== Number(b.dataset.delAcc)) }, 'structure');
    }));
    container.querySelectorAll('[data-acc-title]').forEach((inp) => inp.addEventListener('input', (e) => {
      const next = block.items.map((it, idx) => (idx === Number(inp.dataset.accTitle) ? { ...it, title: e.target.value } : it));
      store.updateBlock(block.id, { items: next });
    }));
    container.querySelectorAll('[data-acc-body]').forEach((inp) => inp.addEventListener('input', (e) => {
      const next = block.items.map((it, idx) => (idx === Number(inp.dataset.accBody) ? { ...it, body: e.target.value } : it));
      store.updateBlock(block.id, { items: next });
    }));
    return;
  }

  if (block.type === 'bookmark') {
    container.innerHTML = `${frameHtml}
      <div class="inspector-row">
        <label class="toggle-inline"><input type="checkbox" id="bm-show-bg" ${block.showBackground !== false ? 'checked' : ''} /> Mostrar fondo</label>
        <label class="toggle-inline"><input type="checkbox" id="bm-show-txt" ${block.showText !== false ? 'checked' : ''} /> Mostrar texto</label>
      </div>
      <div class="inspector-row" style="margin-top:6px;">
        <div class="inspector-group"><label>Ícono / Emoji</label><input type="text" id="bm-ico" value="${block.iconChar || '★'}" /></div>
        <div class="inspector-group"><label>Tamaño ícono</label><input type="text" id="bm-icosz" data-scrub="px" value="${block.iconSize || '22px'}" /></div>
      </div>
      <div class="inspector-group"><label>O imagen de ícono (URL / archivo)</label><input type="text" id="bm-icourl" value="${block.iconUrl || ''}" placeholder="https://..." /><input type="file" id="bm-icofile" accept="image/*" style="margin-top:4px;font-size:11px;" /></div>
      ${block.showText !== false ? `<div class="inspector-group"><label>Texto marcador</label><input type="text" id="bm-title" value="${block.title || ''}" /></div>` : ''}
      <div class="inspector-group"><label>Enlace (URL)</label><input type="text" id="bm-href" data-link-ac="1" placeholder="#pagina o https://..." value="${block.href || '#'}" /></div>
      ${renderPanelStyleSection(block.styles)}
    `;
    bindFrameControls(container, block);
    bindPanelStyleSection(block);
    document.getElementById('bm-show-bg').addEventListener('change', (e) => store.updateBlock(block.id, { showBackground: e.target.checked }, 'structure'));
    document.getElementById('bm-show-txt').addEventListener('change', (e) => store.updateBlock(block.id, { showText: e.target.checked }, 'structure'));
    bindInput('bm-ico', (v) => store.updateBlock(block.id, { iconChar: v }));
    bindInput('bm-icosz', (v) => store.updateBlock(block.id, { iconSize: v }));
    bindInput('bm-icourl', (v) => store.updateBlock(block.id, { iconUrl: v }));
    document.getElementById('bm-icofile').addEventListener('change', (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      const r = new FileReader();
      r.onload = () => store.updateBlock(block.id, { iconUrl: String(r.result) }, 'structure');
      r.readAsDataURL(f);
    });
    bindInput('bm-title', (v) => store.updateBlock(block.id, { title: v }));
    bindInput('bm-href', (v) => store.updateBlock(block.id, { href: v }));
    return;
  }

  if (block.type === 'social') {
    const itemsHtml = (block.items || [])
      .map(
        (it, i) => `
      <div style="border:1px solid #334155;padding:6px;border-radius:6px;margin-bottom:6px;">
        <div style="display:flex;justify-content:space-between;margin-bottom:4px;">
          <input type="text" data-soc-lbl="${i}" value="${it.label || `Red #${i + 1}`}" style="width:65%;font-size:11px;padding:2px 5px;" />
          ${block.items.length > 1 ? `<button type="button" class="btn-mini btn-danger" data-del-soc="${i}">✕</button>` : ''}
        </div>
        <div class="inspector-row">
          <input type="text" data-soc-ico="${i}" value="${it.icon || ''}" placeholder="Emoji / texto" />
          <input type="text" data-soc-img="${i}" value="${it.imageUrl || ''}" placeholder="URL imagen ícono" />
        </div>
        <input type="file" data-soc-file="${i}" accept="image/*" style="margin:4px 0;font-size:10px;width:100%;" />
        <div class="inspector-row">
          <div class="inspector-group"><label>Fondo</label><input type="color" data-soc-bg="${i}" value="${it.bgColor || '#2563eb'}" /></div>
          <div class="inspector-group"><label>Letra/Ícono</label><input type="color" data-soc-col="${i}" value="${it.color || '#ffffff'}" /></div>
        </div>
        <label class="toggle-inline" style="margin:3px 0;"><input type="checkbox" data-soc-tr="${i}" ${it.transparentBg ? 'checked' : ''} /> Sin fondo (transparente)</label>
        <input type="text" data-soc-href="${i}" data-link-ac="1" value="${it.href}" placeholder="#pagina o https://..." style="margin-top:4px;" />
      </div>`
      )
      .join('');
    container.innerHTML = `${frameHtml}
      <div class="inspector-row">
        <div class="inspector-group"><label>Máx. por fila</label><input type="text" id="soc-max" data-scrub="int" value="${block.maxPerRow || 4}" /></div>
        <div class="inspector-group"><label>Tamaño botón</label><input type="text" id="soc-size" data-scrub="px" value="${block.iconSize || '42px'}" /></div>
      </div>
      <div class="inspector-row">
        <div class="inspector-group"><label>Separación</label><input type="text" id="soc-gap" data-scrub="px" value="${block.gap || '12px'}" /></div>
        <div class="inspector-group"><label>Redondeo</label><input type="text" id="soc-rad" data-scrub="px" value="${block.shapeRadius || '50%'}" /></div>
      </div>
      <div class="inspector-row">
        <div class="inspector-group">
          <label>Borde íconos</label>
          <select id="soc-bs"><option value="solid" ${block.borderStyle === 'solid' ? 'selected' : ''}>Sólido</option><option value="dashed" ${block.borderStyle === 'dashed' ? 'selected' : ''}>Guiones</option><option value="none" ${block.borderStyle === 'none' ? 'selected' : ''}>Sin borde</option></select>
        </div>
        <div class="inspector-group"><label>Color borde</label><input type="color" id="soc-bc" value="${block.borderColor || '#38bdf8'}" /></div>
      </div>
      <div class="inspector-group"><label>Grosor borde</label><input type="text" id="soc-bw" data-scrub="px" value="${block.borderWidth || '0px'}" /></div>
      <div class="inspector-group"><div class="inspector-header-row"><label>Íconos de redes</label><button type="button" id="soc-add" class="btn-mini">+ Agregar</button></div></div>
      ${itemsHtml}
    `;
    bindFrameControls(container, block);
    bindInput('soc-max', (v) => store.updateBlock(block.id, { maxPerRow: Math.max(1, Number(v) || 4) }));
    bindInput('soc-size', (v) => store.updateBlock(block.id, { iconSize: v }));
    bindInput('soc-gap', (v) => store.updateBlock(block.id, { gap: v }));
    bindInput('soc-rad', (v) => store.updateBlock(block.id, { shapeRadius: v }));
    bindInput('soc-bs', (v) => store.updateBlock(block.id, { borderStyle: v }), 'change');
    bindInput('soc-bc', (v) => store.updateBlock(block.id, { borderColor: v }));
    bindInput('soc-bw', (v) => store.updateBlock(block.id, { borderWidth: v }));
    document.getElementById('soc-add').addEventListener('click', () => {
      store.updateBlock(block.id, { items: [...block.items, { id: `soc_${Date.now()}`, label: 'Enlace', icon: '🔗', imageUrl: '', href: 'https://', bgColor: '#0284c7', transparentBg: false, color: '#ffffff' }] }, 'structure');
    });
    const updSoc = (idx, patch, reason = 'prop') => {
      const next = block.items.map((it, i) => (i === idx ? { ...it, ...patch } : it));
      store.updateBlock(block.id, { items: next }, reason);
    };
    container.querySelectorAll('[data-del-soc]').forEach((b) => b.addEventListener('click', () => store.updateBlock(block.id, { items: block.items.filter((_, idx) => idx !== Number(b.dataset.delSoc)) }, 'structure')));
    container.querySelectorAll('[data-soc-lbl]').forEach((inp) => inp.addEventListener('input', (e) => updSoc(Number(inp.dataset.socLbl), { label: e.target.value })));
    container.querySelectorAll('[data-soc-ico]').forEach((inp) => inp.addEventListener('input', (e) => updSoc(Number(inp.dataset.socIco), { icon: e.target.value })));
    container.querySelectorAll('[data-soc-img]').forEach((inp) => inp.addEventListener('input', (e) => updSoc(Number(inp.dataset.socImg), { imageUrl: e.target.value })));
    container.querySelectorAll('[data-soc-file]').forEach((inp) => inp.addEventListener('change', (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      const r = new FileReader();
      r.onload = () => updSoc(Number(inp.dataset.socFile), { imageUrl: String(r.result) }, 'structure');
      r.readAsDataURL(f);
    }));
    container.querySelectorAll('[data-soc-bg]').forEach((inp) => inp.addEventListener('input', (e) => updSoc(Number(inp.dataset.socBg), { bgColor: e.target.value })));
    container.querySelectorAll('[data-soc-col]').forEach((inp) => inp.addEventListener('input', (e) => updSoc(Number(inp.dataset.socCol), { color: e.target.value })));
    container.querySelectorAll('[data-soc-tr]').forEach((chk) => chk.addEventListener('change', (e) => updSoc(Number(chk.dataset.socTr), { transparentBg: e.target.checked })));
    container.querySelectorAll('[data-soc-href]').forEach((inp) => inp.addEventListener('input', (e) => updSoc(Number(inp.dataset.socHref), { href: e.target.value })));
    return;
  }

  if (block.type === 'video' || block.type === 'audio') {
    container.innerHTML = `${frameHtml}
      ${block.type === 'audio' ? `<div class="inspector-group"><label>Título pista</label><input type="text" id="med-title" value="${block.title || ''}" /></div>` : ''}
      <div class="inspector-group"><label>URL multimedia</label><input type="text" id="med-src" value="${block.src || ''}" placeholder="https://..." /></div>
      ${block.type === 'audio' ? `
        <div class="inspector-group">
          <label>Volumen inicial (0-1)</label>
          <div class="range-row">
            <input type="range" id="med-vol" min="0" max="1" step="0.02" value="${block.volume ?? 0.7}" />
            <input type="text" id="med-vol-txt" data-scrub="float" style="width:68px;flex:none;" value="${block.volume ?? 0.7}" />
          </div>
        </div>
      ` : ''}
      <div class="inspector-group"><label class="toggle-inline"><input type="checkbox" id="med-loop" ${block.loop ? 'checked' : ''} /> Repetir en bucle</label></div>
      <div class="inspector-group"><label class="toggle-inline"><input type="checkbox" id="med-auto" ${block.autoplay ? 'checked' : ''} /> Reproducir automáticamente</label></div>
      ${renderPanelStyleSection(block.styles, { noBg: block.type === 'video' })}
    `;
    bindFrameControls(container, block);
    bindPanelStyleSection(block);
    bindInput('med-title', (v) => store.updateBlock(block.id, { title: v }));
    bindInput('med-src', (v) => store.updateBlock(block.id, { src: v }));
    bindInput('med-vol', (v) => {
      const vol = Math.max(0, Math.min(1, parseFloat(v) || 0));
      const txt = document.getElementById('med-vol-txt');
      if (txt) txt.value = String(vol);
      store.updateBlock(block.id, { volume: vol });
    });
    bindInput('med-vol-txt', (v) => {
      const vol = Math.max(0, Math.min(1, parseFloat(v) || 0));
      const rng = document.getElementById('med-vol');
      if (rng) rng.value = String(vol);
      store.updateBlock(block.id, { volume: vol });
    });
    document.getElementById('med-loop').addEventListener('change', (e) => store.updateBlock(block.id, { loop: e.target.checked }));
    document.getElementById('med-auto').addEventListener('change', (e) => store.updateBlock(block.id, { autoplay: e.target.checked, muted: block.type === 'video' ? e.target.checked : false }));
    return;
  }

  if (block.type === 'mediaCarousel') {
    const slidesHtml = (block.slides || [])
      .map(
        (sl, i) => `
      <div style="border:1px solid #334155;padding:6px;border-radius:6px;margin-bottom:6px;">
        <div style="display:flex;justify-content:space-between;margin-bottom:4px;">
          <small>Slide #${i + 1}</small>
          ${block.slides.length > 1 ? `<button type="button" class="btn-mini btn-danger" data-del-sl="${i}">✕</button>` : ''}
        </div>
        <select data-sl-type="${i}" style="margin-bottom:4px;"><option value="image" ${sl.type === 'image' ? 'selected' : ''}>Imagen / GIF</option><option value="video" ${sl.type === 'video' ? 'selected' : ''}>Video</option></select>
        <input type="text" data-sl-src="${i}" value="${sl.src}" placeholder="URL..." style="margin-bottom:4px;" />
        <input type="text" data-sl-cap="${i}" value="${sl.caption || ''}" placeholder="Leyenda opcional..." />
      </div>`
      )
      .join('');
    container.innerHTML = `${frameHtml}
      <div class="inspector-row">
        <div class="inspector-group"><label>Intervalo auto (s)</label><input type="text" id="mc-int" data-scrub="int" value="${block.intervalSeconds || 4}" /></div>
        <div class="inspector-group"><label>Espera tras clic (s)</label><input type="text" id="mc-res" data-scrub="int" value="${block.resumeDelaySeconds ?? 6}" /></div>
      </div>
      <div class="inspector-group">
        <label class="toggle-inline"><input type="checkbox" id="mc-nav" ${block.allowManualNav !== false ? 'checked' : ''} /> Permitir botones Anterior / Siguiente</label>
      </div>
      <div class="inspector-group">
        <label>Si el cursor está encima</label>
        <select id="mc-hover">
          <option value="ignore" ${block.hoverBehavior === 'ignore' ? 'selected' : ''}>Ignorar (respetar tiempo)</option>
          <option value="pause" ${!block.hoverBehavior || block.hoverBehavior === 'pause' ? 'selected' : ''}>Pausar temporizador</option>
          <option value="reset" ${block.hoverBehavior === 'reset' ? 'selected' : ''}>Pausar y reiniciar contador</option>
        </select>
      </div>
      <div class="inspector-group">
        <label>En videos / archivos con duración</label>
        <select id="mc-vid">
          <option value="waitEnd" ${block.videoBehavior !== 'strictTimer' ? 'selected' : ''}>Esperar a que finalice</option>
          <option value="strictTimer" ${block.videoBehavior === 'strictTimer' ? 'selected' : ''}>Respetar tiempo de cambio automático</option>
        </select>
      </div>
      <div class="inspector-group"><div class="inspector-header-row"><label>Slides</label><button type="button" id="mc-add" class="btn-mini">+ Agregar</button></div></div>
      ${slidesHtml}
      ${renderPanelStyleSection(block.styles, { noBg: true })}
    `;
    bindFrameControls(container, block);
    bindPanelStyleSection(block);
    bindInput('mc-int', (v) => store.updateBlock(block.id, { intervalSeconds: Math.max(1, Number(v) || 4) }));
    bindInput('mc-res', (v) => store.updateBlock(block.id, { resumeDelaySeconds: Math.max(0, Number(v) || 0) }));
    document.getElementById('mc-nav').addEventListener('change', (e) => store.updateBlock(block.id, { allowManualNav: e.target.checked }));
    bindInput('mc-hover', (v) => store.updateBlock(block.id, { hoverBehavior: v }), 'change');
    bindInput('mc-vid', (v) => store.updateBlock(block.id, { videoBehavior: v }), 'change');
    document.getElementById('mc-add').addEventListener('click', () => {
      store.updateBlock(block.id, { slides: [...block.slides, { type: 'image', src: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=900&q=80', caption: '' }] }, 'structure');
    });
    container.querySelectorAll('[data-del-sl]').forEach((b) => b.addEventListener('click', () => store.updateBlock(block.id, { slides: block.slides.filter((_, idx) => idx !== Number(b.dataset.delSl)) }, 'structure')));
    container.querySelectorAll('[data-sl-type]').forEach((sel) => sel.addEventListener('change', (e) => {
      const next = block.slides.map((sl, idx) => (idx === Number(sel.dataset.slType) ? { ...sl, type: e.target.value } : sl));
      store.updateBlock(block.id, { slides: next }, 'structure');
    }));
    container.querySelectorAll('[data-sl-src]').forEach((inp) => inp.addEventListener('input', (e) => {
      const next = block.slides.map((sl, idx) => (idx === Number(inp.dataset.slSrc) ? { ...sl, src: e.target.value } : sl));
      store.updateBlock(block.id, { slides: next });
    }));
    container.querySelectorAll('[data-sl-cap]').forEach((inp) => inp.addEventListener('input', (e) => {
      const next = block.slides.map((sl, idx) => (idx === Number(inp.dataset.slCap) ? { ...sl, caption: e.target.value } : sl));
      store.updateBlock(block.id, { slides: next });
    }));
    return;
  }

  if (block.type === 'tabs') {
    const s = block.styles || {};
    const tabsHtml = (block.items || [])
      .map(
        (t, i) => `
      <div style="border:1px solid #334155;padding:6px;border-radius:6px;margin-bottom:6px;">
        <div style="display:flex;justify-content:space-between;margin-bottom:4px;"><small>Pestaña #${i + 1}</small>${block.items.length > 1 ? `<button type="button" class="btn-mini btn-danger" data-del-tab="${i}">✕</button>` : ''}</div>
        <input type="text" data-tab-lbl="${i}" value="${t.label}" style="margin-bottom:4px;" />
        <textarea rows="2" data-tab-cnt="${i}">${t.content}</textarea>
      </div>`
      )
      .join('');
    container.innerHTML = `${frameHtml}
      <div class="inspector-group"><div class="inspector-header-row"><label>Pestañas</label><button type="button" id="tab-add" class="btn-mini">+ Agregar</button></div></div>
      ${tabsHtml}
      <div style="border:1px solid #334155;border-radius:8px;padding:8px;margin-bottom:8px;">
        <small style="display:block;color:#38bdf8;font-weight:600;margin-bottom:6px;">Colores de Viñetas (Orejas)</small>
        <div class="inspector-row">
          <div class="inspector-group"><label>Fondo normal</label><input type="color" id="tab-bg" value="${parseColorAlpha(s.tabBg, '#f1f5f9').hex}" /></div>
          <div class="inspector-group"><label>Letra normal</label><input type="color" id="tab-txt" value="${parseColorAlpha(s.tabTextColor, '#475569').hex}" /></div>
        </div>
        <div class="inspector-row">
          <div class="inspector-group"><label>Fondo viñeta activa</label><input type="color" id="tab-act-bg" value="${parseColorAlpha(s.activeTabBg || s.accentColor, '#2563eb').hex}" /></div>
          <div class="inspector-group"><label>Letra resaltada</label><input type="color" id="tab-act-txt" value="${parseColorAlpha(s.activeTabTextColor, '#ffffff').hex}" /></div>
        </div>
      </div>
      ${renderPanelStyleSection(s, { hasAccent: false })}
    `;
    bindFrameControls(container, block);
    bindPanelStyleSection(block);
    bindInput('tab-bg', (v) => store.updateBlock(block.id, { styles: { tabBg: v } }));
    bindInput('tab-txt', (v) => store.updateBlock(block.id, { styles: { tabTextColor: v } }));
    bindInput('tab-act-bg', (v) => store.updateBlock(block.id, { styles: { activeTabBg: v, accentColor: v } }));
    bindInput('tab-act-txt', (v) => store.updateBlock(block.id, { styles: { activeTabTextColor: v } }));
    document.getElementById('tab-add').addEventListener('click', () => {
      store.updateBlock(block.id, { items: [...block.items, { id: `tab_${Date.now()}`, label: 'Nueva', content: 'Contenido...' }] }, 'structure');
    });
    container.querySelectorAll('[data-del-tab]').forEach((b) => b.addEventListener('click', () => store.updateBlock(block.id, { items: block.items.filter((_, idx) => idx !== Number(b.dataset.delTab)) }, 'structure')));
    container.querySelectorAll('[data-tab-lbl]').forEach((inp) => inp.addEventListener('input', (e) => {
      const next = block.items.map((t, idx) => (idx === Number(inp.dataset.tabLbl) ? { ...t, label: e.target.value } : t));
      store.updateBlock(block.id, { items: next });
    }));
    container.querySelectorAll('[data-tab-cnt]').forEach((inp) => inp.addEventListener('input', (e) => {
      const next = block.items.map((t, idx) => (idx === Number(inp.dataset.tabCnt) ? { ...t, content: e.target.value } : t));
      store.updateBlock(block.id, { items: next });
    }));
    return;
  }

  if (block.type === 'interactiveCard' || block.type === 'heroCallout') {
    const ec = block.effectConfig || {};
    const eff = block.hoverEffect || 'liftGlow';
    let effOptsHtml = '';
    if (block.type === 'interactiveCard') {
      if (eff === 'tilt3d') {
        effOptsHtml = `
          <div class="inspector-group"><label>Inclinación máxima (deg)</label><div class="range-row"><input type="range" id="ic-tilt-deg-r" min="2" max="40" step="1" value="${ec.tiltMaxDeg ?? 14}" /><input type="text" id="ic-tilt-deg" data-scrub="int" value="${ec.tiltMaxDeg ?? 14}" /></div></div>
          <div class="inspector-group"><label>Rango fuera del cuadro (px)</label><div class="range-row"><input type="range" id="ic-tilt-out-r" min="0" max="300" step="5" value="${ec.tiltOuterRange ?? 0}" /><input type="text" id="ic-tilt-out" data-scrub="int" value="${ec.tiltOuterRange ?? 0}" /></div></div>
          <div class="inspector-row">
            <div class="inspector-group"><label>Perspectiva 3D (px)</label><input type="text" id="ic-tilt-persp" data-scrub="int" value="${ec.tiltPerspective ?? 600}" /></div>
            <div class="inspector-group"><label>Suavidad (ms)</label><input type="text" id="ic-tilt-spd" data-scrub="int" value="${ec.tiltSpeed ?? 180}" /></div>
          </div>`;
      } else if (eff === 'spotlight') {
        effOptsHtml = `
          <div class="inspector-row">
            <div class="inspector-group"><label>Color del foco</label><input type="color" id="ic-spot-col" value="${ec.spotColor || '#38bdf8'}" /></div>
            <div class="inspector-group"><label>Radio de luz (px)</label><input type="text" id="ic-spot-rad" data-scrub="int" value="${ec.spotRadius ?? 180}" /></div>
          </div>
          <div class="inspector-group"><label>Intensidad (0-1)</label><div class="range-row"><input type="range" id="ic-spot-int-r" min="0.05" max="1" step="0.05" value="${ec.spotIntensity ?? 0.3}" /><input type="text" id="ic-spot-int" data-scrub="float" value="${ec.spotIntensity ?? 0.3}" /></div></div>`;
      } else if (eff === 'liftGlow') {
        effOptsHtml = `
          <div class="inspector-row">
            <div class="inspector-group"><label>Elevación (px)</label><input type="text" id="ic-lift-y" data-scrub="int" value="${ec.liftY ?? 6}" /></div>
            <div class="inspector-group"><label>Difuminado brillo (px)</label><input type="text" id="ic-glow-blur" data-scrub="int" value="${ec.glowBlur ?? 30}" /></div>
          </div>
          <div class="inspector-row">
            <div class="inspector-group"><label>Color brillo</label><input type="color" id="ic-glow-col" value="${ec.glowColor || '#38bdf8'}" /></div>
            <div class="inspector-group"><label>Intensidad (0-1)</label><input type="text" id="ic-glow-int" data-scrub="float" value="${ec.glowIntensity ?? 0.3}" /></div>
          </div>`;
      } else if (eff === 'zoom') {
        effOptsHtml = `
          <div class="inspector-group"><label>Escala de zoom</label><div class="range-row"><input type="range" id="ic-zoom-sc-r" min="1.01" max="1.3" step="0.01" value="${ec.zoomScale ?? 1.04}" /><input type="text" id="ic-zoom-sc" data-scrub="float" value="${ec.zoomScale ?? 1.04}" /></div></div>
          <div class="inspector-group"><label>Velocidad transición (ms)</label><input type="text" id="ic-zoom-spd" data-scrub="int" value="${ec.zoomSpeed ?? 220}" /></div>`;
      } else if (eff === 'pulseBorder') {
        effOptsHtml = `
          <div class="inspector-row">
            <div class="inspector-group"><label>Color resplandor</label><input type="color" id="ic-bdr-col" value="${ec.borderGlowColor || '#38bdf8'}" /></div>
            <div class="inspector-group"><label>Grosor aro (px)</label><input type="text" id="ic-bdr-w" data-scrub="int" value="${ec.borderGlowWidth ?? 3}" /></div>
          </div>
          <div class="inspector-row">
            <div class="inspector-group"><label>Difuminado (px)</label><input type="text" id="ic-bdr-blur" data-scrub="int" value="${ec.borderGlowBlur ?? 28}" /></div>
            <div class="inspector-group"><label>Intensidad (0-1)</label><input type="text" id="ic-bdr-int" data-scrub="float" value="${ec.borderGlowIntensity ?? 0.35}" /></div>
          </div>`;
      } else if (eff === 'blurReveal') {
        effOptsHtml = `
          <div class="inspector-group"><label>Texto revelado</label><input type="text" id="ic-sec" value="${block.secondaryText || ''}" /></div>
          <div class="inspector-row">
            <div class="inspector-group"><label>Desenfoque inicial (px)</label><input type="text" id="ic-blur-amt" data-scrub="int" value="${ec.blurAmount ?? 5}" /></div>
            <div class="inspector-group"><label>Opacidad inicial (0-1)</label><input type="text" id="ic-blur-op" data-scrub="float" value="${ec.revealOpacity ?? 0.35}" /></div>
          </div>
          <div class="inspector-group"><label>Velocidad transición (ms)</label><input type="text" id="ic-blur-spd" data-scrub="int" value="${ec.revealSpeed ?? 250}" /></div>`;
      }
    }
    container.innerHTML = `${frameHtml}
      <div class="inspector-group"><label>Título</label><input type="text" id="ic-title" value="${block.title || ''}" /></div>
      <div class="inspector-group"><label>Descripción</label><textarea id="ic-body" rows="3">${block.body || block.subtitle || ''}</textarea></div>
      ${block.type === 'interactiveCard' ? `
        <div class="inspector-group">
          <label>Efecto interactivo al cursor</label>
          <select id="ic-eff">
            <option value="liftGlow" ${eff === 'liftGlow' ? 'selected' : ''}>Elevar + Brillo</option>
            <option value="zoom" ${eff === 'zoom' ? 'selected' : ''}>Zoom suave</option>
            <option value="tilt3d" ${eff === 'tilt3d' ? 'selected' : ''}>Inclinación 3D al cursor</option>
            <option value="spotlight" ${eff === 'spotlight' ? 'selected' : ''}>Foco de luz radial al cursor</option>
            <option value="pulseBorder" ${eff === 'pulseBorder' ? 'selected' : ''}>Resplandor de borde</option>
            <option value="blurReveal" ${eff === 'blurReveal' ? 'selected' : ''}>Revelar texto oculto (Blur)</option>
          </select>
        </div>
        <div style="border:1px solid #334155;border-radius:8px;padding:8px;margin-bottom:8px;">
          <small style="display:block;color:#38bdf8;font-weight:600;margin-bottom:6px;">Ajustes del efecto</small>
          ${effOptsHtml}
        </div>
      ` : `
        <div class="inspector-row">
          <div class="inspector-group"><label>Texto botón</label><input type="text" id="ic-btxt" value="${block.buttonText || ''}" /></div>
          <div class="inspector-group"><label>Enlace</label><input type="text" id="ic-bhref" data-link-ac="1" placeholder="#pagina o https://..." value="${block.buttonHref || '#'}" /></div>
        </div>
        <div class="inspector-row">
          <div class="inspector-group">
            <label>Posición botón</label>
            <select id="ic-balign">
              <option value="left" ${(block.btnAlign || 'left') === 'left' ? 'selected' : ''}>Izquierda</option>
              <option value="center" ${block.btnAlign === 'center' ? 'selected' : ''}>Centro</option>
              <option value="right" ${block.btnAlign === 'right' ? 'selected' : ''}>Derecha</option>
            </select>
          </div>
          <div class="inspector-group"><label>Relleno botón</label><input type="text" id="ic-bpad" data-scrub="padding" value="${block.btnPadding || '10px 20px'}" /></div>
        </div>
        <div class="inspector-row">
          <div class="inspector-group"><label>Ancho botón</label><input type="text" id="ic-bw" data-scrub="px" value="${block.btnWidth || 'auto'}" /></div>
          <div class="inspector-group"><label>Alto botón</label><input type="text" id="ic-bh" data-scrub="px" value="${block.btnHeight || 'auto'}" /></div>
        </div>
      `}
      ${block.type === 'interactiveCard' ? (() => {
        const allowFull = ['liftGlow', 'zoom', 'tilt3d', 'pulseBorder'].includes(eff);
        const imgMode = block.imageMode || 'none';
        return `
        <div style="border:1px solid #334155;border-radius:8px;padding:8px;margin-bottom:8px;">
          <small style="display:block;color:#38bdf8;font-weight:600;margin-bottom:6px;">Imagen y Botón</small>
          <div class="inspector-group">
            <label>Modo de imagen</label>
            <select id="ic-img-mode">
              <option value="none" ${imgMode === 'none' ? 'selected' : ''}>Sin imagen</option>
              <option value="header" ${imgMode === 'header' ? 'selected' : ''}>Imagen + texto</option>
              ${allowFull ? `<option value="full" ${imgMode === 'full' ? 'selected' : ''}>Cuadro completo (solo imagen)</option>` : ''}
            </select>
          </div>
          ${imgMode !== 'none' ? `
            <div class="inspector-group"><label>URL de imagen</label><input type="text" id="ic-img-url" value="${block.imageUrl || ''}" placeholder="https://..." /></div>
            <div class="inspector-row">
              ${imgMode === 'header' ? `<div class="inspector-group"><label>Alto imagen</label><input type="text" id="ic-img-h" data-scrub="px" value="${block.imageHeight || '160px'}" /></div>` : ''}
              <div class="inspector-group"><label>Ajuste</label><select id="ic-img-fit"><option value="cover" ${block.imageFit !== 'contain' ? 'selected' : ''}>Cubrir (cover)</option><option value="contain" ${block.imageFit === 'contain' ? 'selected' : ''}>Contener (contain)</option></select></div>
            </div>
          ` : ''}
          ${imgMode !== 'full' ? `
            <div class="inspector-group"><label class="toggle-inline"><input type="checkbox" id="ic-btn-show" ${block.showButton ? 'checked' : ''} /> Incluir botón en el cuadro</label></div>
            ${block.showButton ? `
              <div class="inspector-row">
                <div class="inspector-group"><label>Texto botón</label><input type="text" id="ic-btxt" value="${block.buttonText || 'Ver más'}" /></div>
                <div class="inspector-group"><label>Enlace</label><input type="text" id="ic-bhref" data-link-ac="1" placeholder="#pagina o https://..." value="${block.buttonHref || '#'}" /></div>
              </div>
            ` : ''}
          ` : ''}
        </div>`;
      })() : ''}
      ${renderPanelStyleSection(block.styles, { hasAccent: true, hasBtnBorder: block.type === 'heroCallout' || Boolean(block.showButton) })}
    `;
    bindFrameControls(container, block);
    bindPanelStyleSection(block);
    bindInput('ic-title', (v) => store.updateBlock(block.id, { title: v }));
    bindInput('ic-body', (v) => store.updateBlock(block.id, block.type === 'interactiveCard' ? { body: v } : { subtitle: v }));
    bindInput('ic-eff', (v) => {
      const allowFull = ['liftGlow', 'zoom', 'tilt3d', 'pulseBorder'].includes(v);
      const patch = { hoverEffect: v };
      if (!allowFull && block.imageMode === 'full') patch.imageMode = 'header';
      store.updateBlock(block.id, patch, 'structure');
    }, 'change');
    bindInput('ic-img-mode', (v) => {
      const patch = { imageMode: v };
      if (v === 'full' && (!block.frame?.height || block.frame.height === 'auto')) {
        patch.frame = { height: 240 };
      }
      store.updateBlock(block.id, patch, 'structure');
    }, 'change');
    bindInput('ic-img-url', (v) => store.updateBlock(block.id, { imageUrl: v }));
    bindInput('ic-img-h', (v) => store.updateBlock(block.id, { imageHeight: v }));
    bindInput('ic-img-fit', (v) => store.updateBlock(block.id, { imageFit: v }), 'change');
    const chkBtn = document.getElementById('ic-btn-show');
    if (chkBtn) chkBtn.addEventListener('change', (e) => store.updateBlock(block.id, { showButton: e.target.checked }, 'structure'));
    bindInput('ic-sec', (v) => store.updateBlock(block.id, { secondaryText: v }));
    bindInput('ic-btxt', (v) => store.updateBlock(block.id, { buttonText: v }));
    bindInput('ic-bhref', (v) => store.updateBlock(block.id, { buttonHref: v }));
    bindInput('ic-balign', (v) => store.updateBlock(block.id, { btnAlign: v }), 'change');
    bindInput('ic-bpad', (v) => store.updateBlock(block.id, { btnPadding: v }));
    bindInput('ic-bw', (v) => store.updateBlock(block.id, { btnWidth: v }));
    bindInput('ic-bh', (v) => store.updateBlock(block.id, { btnHeight: v }));

    const updEc = (patch) => store.updateBlock(block.id, { effectConfig: { ...(block.effectConfig || {}), ...patch } });
    const bindPair = (rangeId, txtId, key, parseFn = parseFloat) => {
      bindInput(rangeId, (v) => {
        const val = parseFn(v);
        const t = document.getElementById(txtId);
        if (t) t.value = String(val);
        updEc({ [key]: val });
      });
      bindInput(txtId, (v) => {
        const val = parseFn(v);
        const r = document.getElementById(rangeId);
        if (r) r.value = String(val);
        updEc({ [key]: val });
      });
    };
    bindPair('ic-tilt-deg-r', 'ic-tilt-deg', 'tiltMaxDeg', (v) => Math.max(0, parseInt(v, 10) || 0));
    bindPair('ic-tilt-out-r', 'ic-tilt-out', 'tiltOuterRange', (v) => Math.max(0, parseInt(v, 10) || 0));
    bindInput('ic-tilt-persp', (v) => updEc({ tiltPerspective: Math.max(150, parseInt(v, 10) || 600) }));
    bindInput('ic-tilt-spd', (v) => updEc({ tiltSpeed: Math.max(0, parseInt(v, 10) || 0) }));
    bindInput('ic-spot-col', (v) => updEc({ spotColor: v }));
    bindInput('ic-spot-rad', (v) => updEc({ spotRadius: Math.max(20, parseInt(v, 10) || 180) }));
    bindPair('ic-spot-int-r', 'ic-spot-int', 'spotIntensity', (v) => Math.max(0, Math.min(1, parseFloat(v) || 0)));
    bindInput('ic-lift-y', (v) => updEc({ liftY: Math.max(0, parseInt(v, 10) || 0) }));
    bindInput('ic-glow-blur', (v) => updEc({ glowBlur: Math.max(0, parseInt(v, 10) || 0) }));
    bindInput('ic-glow-col', (v) => updEc({ glowColor: v }));
    bindInput('ic-glow-int', (v) => updEc({ glowIntensity: Math.max(0, Math.min(1, parseFloat(v) || 0)) }));
    bindPair('ic-zoom-sc-r', 'ic-zoom-sc', 'zoomScale', (v) => Math.max(1, Math.min(2, parseFloat(v) || 1.04)));
    bindInput('ic-zoom-spd', (v) => updEc({ zoomSpeed: Math.max(0, parseInt(v, 10) || 0) }));
    bindInput('ic-bdr-col', (v) => updEc({ borderGlowColor: v }));
    bindInput('ic-bdr-w', (v) => updEc({ borderGlowWidth: Math.max(0, parseInt(v, 10) || 0) }));
    bindInput('ic-bdr-blur', (v) => updEc({ borderGlowBlur: Math.max(0, parseInt(v, 10) || 0) }));
    bindInput('ic-bdr-int', (v) => updEc({ borderGlowIntensity: Math.max(0, Math.min(1, parseFloat(v) || 0)) }));
    bindInput('ic-blur-amt', (v) => updEc({ blurAmount: Math.max(0, parseInt(v, 10) || 0) }));
    bindInput('ic-blur-op', (v) => updEc({ revealOpacity: Math.max(0, Math.min(1, parseFloat(v) || 0)) }));
    bindInput('ic-blur-spd', (v) => updEc({ revealSpeed: Math.max(0, parseInt(v, 10) || 0) }));
    return;
  }

  if (block.type === 'form') {
    const flds = (block.fields || [])
      .map(
        (fl, i) => `
      <div style="border:1px solid #334155;padding:6px;border-radius:6px;margin-bottom:6px;">
        <div style="display:flex;justify-content:space-between;margin-bottom:4px;"><small>Campo #${i + 1}</small>${block.fields.length > 1 ? `<button type="button" class="btn-mini btn-danger" data-del-fld="${i}">✕</button>` : ''}</div>
        <div class="inspector-row">
          <input type="text" data-fld-lbl="${i}" value="${fl.label}" />
          <select data-fld-type="${i}"><option value="text" ${fl.type === 'text' ? 'selected' : ''}>Texto</option><option value="email" ${fl.type === 'email' ? 'selected' : ''}>Correo</option><option value="textarea" ${fl.type === 'textarea' ? 'selected' : ''}>Área de texto</option></select>
        </div>
      </div>`
      )
      .join('');
    container.innerHTML = `${frameHtml}
      <div class="inspector-group"><label>Título formulario</label><input type="text" id="frm-title" value="${block.title || ''}" /></div>
      <div class="inspector-group"><label>Texto botón enviar</label><input type="text" id="frm-sub" value="${block.submitText || 'Enviar'}" /></div>
      <div class="inspector-group"><div class="inspector-header-row"><label>Campos</label><button type="button" id="fld-add" class="btn-mini">+ Campo</button></div></div>
      ${flds}
      ${renderPanelStyleSection(block.styles, { hasAccent: true, hasBtnBorder: true })}
    `;
    bindFrameControls(container, block);
    bindPanelStyleSection(block);
    bindInput('frm-title', (v) => store.updateBlock(block.id, { title: v }));
    bindInput('frm-sub', (v) => store.updateBlock(block.id, { submitText: v }));
    document.getElementById('fld-add').addEventListener('click', () => {
      store.updateBlock(block.id, { fields: [...block.fields, { id: `f_${Date.now()}`, label: 'Campo', type: 'text', placeholder: '...' }] }, 'structure');
    });
    container.querySelectorAll('[data-del-fld]').forEach((b) => b.addEventListener('click', () => store.updateBlock(block.id, { fields: block.fields.filter((_, idx) => idx !== Number(b.dataset.delFld)) }, 'structure')));
    container.querySelectorAll('[data-fld-lbl]').forEach((inp) => inp.addEventListener('input', (e) => {
      const next = block.fields.map((fl, idx) => (idx === Number(inp.dataset.fldLbl) ? { ...fl, label: e.target.value } : fl));
      store.updateBlock(block.id, { fields: next });
    }));
    container.querySelectorAll('[data-fld-type]').forEach((sel) => sel.addEventListener('change', (e) => {
      const next = block.fields.map((fl, idx) => (idx === Number(sel.dataset.fldType) ? { ...fl, type: e.target.value } : fl));
      store.updateBlock(block.id, { fields: next }, 'structure');
    }));
    return;
  }

  if (block.type === 'gallery') {
    const items = block.items || (block.images || []).map((src, gi) => ({ id: `g_${gi}`, src, caption: '', colSpan: 1, rowSpan: 1, posX: 50, posY: 50 }));
    const itemsHtml = items
      .map(
        (it, i) => `
      <div style="border:1px solid #334155;padding:6px;border-radius:6px;margin-bottom:6px;">
        <div style="display:flex;justify-content:space-between;margin-bottom:4px;">
          <small>Imagen #${i + 1}</small>
          ${items.length > 1 ? `<button type="button" class="btn-mini btn-danger" data-del-gal="${i}">✕</button>` : ''}
        </div>
        <input type="text" data-gal-src="${i}" value="${it.src}" placeholder="URL..." style="margin-bottom:4px;" />
        <div class="inspector-row">
          <div class="inspector-group"><label>Ancho cols (1-3)</label><input type="text" data-gal-cs="${i}" data-scrub="int" value="${it.colSpan || 1}" /></div>
          <div class="inspector-group"><label>Alto filas (1-3)</label><input type="text" data-gal-rs="${i}" data-scrub="int" value="${it.rowSpan || 1}" /></div>
        </div>
        <div class="inspector-row">
          <div class="inspector-group"><label>Foco X (%)</label><input type="text" data-gal-px="${i}" data-scrub="int" value="${it.posX ?? 50}" /></div>
          <div class="inspector-group"><label>Foco Y (%)</label><input type="text" data-gal-py="${i}" data-scrub="int" value="${it.posY ?? 50}" /></div>
        </div>
      </div>`
      )
      .join('');

    container.innerHTML = `${frameHtml}
      <div class="inspector-row">
        <div class="inspector-group">
          <label>Distribución</label>
          <select id="gal-layout">
            <option value="grid" ${block.layoutType === 'grid' ? 'selected' : ''}>Cuadrícula uniforme</option>
            <option value="spans" ${block.layoutType === 'spans' ? 'selected' : ''}>Mosaico libre (Spans)</option>
            <option value="masonry" ${block.layoutType === 'masonry' ? 'selected' : ''}>Columnas Masonry</option>
          </select>
        </div>
        <div class="inspector-group">
          <label>Efecto al cursor</label>
          <select id="gal-hover">
            <option value="zoom" ${block.hoverEffect === 'zoom' ? 'selected' : ''}>Zoom foto</option>
            <option value="lift" ${block.hoverEffect === 'lift' ? 'selected' : ''}>Elevar tarjeta</option>
            <option value="grayscale" ${block.hoverEffect === 'grayscale' ? 'selected' : ''}>Gris a Color</option>
            <option value="none" ${block.hoverEffect === 'none' ? 'selected' : ''}>Ninguno</option>
          </select>
        </div>
      </div>
      <div class="inspector-row">
        <div class="inspector-group"><label>Columnas</label><input type="text" id="gal-cols" data-scrub="int" value="${block.columns || 3}" /></div>
        <div class="inspector-group"><label>Espaciado</label><input type="text" id="gal-gap" data-scrub="px" value="${block.gap || '12px'}" /></div>
      </div>
      <div class="inspector-row">
        <div class="inspector-group"><label>Alto base celda</label><input type="text" id="gal-h" data-scrub="px" value="${block.itemHeight || '160px'}" /></div>
        <div class="inspector-group">
          <label>Encuadre</label>
          <select id="gal-fit"><option value="cover" ${block.objectFit !== 'contain' ? 'selected' : ''}>Cover</option><option value="contain" ${block.objectFit === 'contain' ? 'selected' : ''}>Contain</option></select>
        </div>
      </div>
      <div class="inspector-group"><div class="inspector-header-row"><label>Fotos de la galería</label><button type="button" id="gal-add" class="btn-mini">+ Foto</button></div></div>
      ${itemsHtml}
      ${renderPanelStyleSection(block.styles, { noBg: true })}
    `;
    bindFrameControls(container, block);
    bindPanelStyleSection(block);
    bindInput('gal-layout', (v) => store.updateBlock(block.id, { layoutType: v }), 'change');
    bindInput('gal-hover', (v) => store.updateBlock(block.id, { hoverEffect: v }), 'change');
    bindInput('gal-cols', (v) => store.updateBlock(block.id, { columns: Math.max(1, Math.min(6, Number(v) || 3)) }));
    bindInput('gal-gap', (v) => store.updateBlock(block.id, { gap: v }));
    bindInput('gal-h', (v) => store.updateBlock(block.id, { itemHeight: v }));
    bindInput('gal-fit', (v) => store.updateBlock(block.id, { objectFit: v }), 'change');
    const updGal = (next, reason = 'prop') => store.updateBlock(block.id, { items: next, images: next.map((x) => x.src) }, reason);
    document.getElementById('gal-add').addEventListener('click', () => {
      updGal([...items, { id: `g_${Date.now()}`, src: 'https://images.unsplash.com/photo-1519389950473-47ba0277781c?auto=format&fit=crop&w=600&q=80', caption: '', colSpan: 1, rowSpan: 1, posX: 50, posY: 50 }], 'structure');
    });
    container.querySelectorAll('[data-del-gal]').forEach((b) => b.addEventListener('click', () => updGal(items.filter((_, i) => i !== Number(b.dataset.delGal)), 'structure')));
    container.querySelectorAll('[data-gal-src]').forEach((inp) => inp.addEventListener('input', (e) => updGal(items.map((it, i) => (i === Number(inp.dataset.galSrc) ? { ...it, src: e.target.value } : it)))));
    container.querySelectorAll('[data-gal-cs]').forEach((inp) => inp.addEventListener('input', (e) => updGal(items.map((it, i) => (i === Number(inp.dataset.galCs) ? { ...it, colSpan: Math.max(1, Number(e.target.value) || 1) } : it)))));
    container.querySelectorAll('[data-gal-rs]').forEach((inp) => inp.addEventListener('input', (e) => updGal(items.map((it, i) => (i === Number(inp.dataset.galRs) ? { ...it, rowSpan: Math.max(1, Number(e.target.value) || 1) } : it)))));
    container.querySelectorAll('[data-gal-px]').forEach((inp) => inp.addEventListener('input', (e) => updGal(items.map((it, i) => (i === Number(inp.dataset.galPx) ? { ...it, posX: Number(e.target.value) } : it)))));
    container.querySelectorAll('[data-gal-py]').forEach((inp) => inp.addEventListener('input', (e) => updGal(items.map((it, i) => (i === Number(inp.dataset.galPy) ? { ...it, posY: Number(e.target.value) } : it)))));
    return;
  }

  // heading, text, section card
  const s = block.styles || {};
  container.innerHTML = `${frameHtml}
    <div class="inspector-group"><label>Texto</label><textarea id="prop-content" rows="3">${block.content || ''}</textarea></div>
    <div class="inspector-row">
      <div class="inspector-group"><label>Tamaño fuente</label><input type="text" id="prop-fontSize" data-scrub="px" value="${s.fontSize || '16px'}" /></div>
      <div class="inspector-group">
        <label>Alineación</label>
        <select id="prop-align"><option value="left" ${s.textAlign === 'left' ? 'selected' : ''}>Izquierda</option><option value="center" ${s.textAlign === 'center' ? 'selected' : ''}>Centro</option><option value="right" ${s.textAlign === 'right' ? 'selected' : ''}>Derecha</option></select>
      </div>
    </div>
    ${renderPanelStyleSection(s)}
  `;
  bindFrameControls(container, block);
  bindPanelStyleSection(block);
  bindInput('prop-content', (v) => store.updateBlock(block.id, { content: v }));
  bindInput('prop-fontSize', (v) => store.updateBlock(block.id, { styles: { fontSize: v } }));
  bindInput('prop-align', (v) => store.updateBlock(block.id, { styles: { textAlign: v } }), 'change');
}

export function renderRightPanel(container, state) {
  if (state.selectedId === 'navbar') {
    renderNavbarInspector(container, state.navbar);
    enhanceNumericScrubbers(container);
    return;
  }
  if (state.selectedId === 'banner') {
    const activePage = store.getActivePage();
    if (activePage?.isHome) renderBannerInspector(container, state.banner);
    else container.innerHTML = '<p class="inspector-empty">El Banner solo está disponible en la página principal.</p>';
    enhanceNumericScrubbers(container);
    return;
  }
  const block = store.getSelectedBlock();
  if (!block && state.rightInspectorTab === 'animator') {
    const activePage = store.getActivePage();
    if (activePage) {
      container.innerHTML = `<p class="inspector-empty" style="margin-bottom:6px;">Configura las transiciones de la página actual o selecciona un elemento para animarlo:</p>${renderPageTransitionSection(activePage, 'rp-pgt')}${renderGlobalScrollSection(state.scrollConfig, 'rp-gsc')}`;
      bindPageTransitionSection(container, activePage, 'rp-pgt', store);
      bindGlobalScrollSection(container, 'rp-gsc', store);
      enhanceNumericScrubbers(container);
      return;
    }
  }
  if (state.selectedId?.startsWith('sec:')) {
    const sec = store.getSelectedSection();
    if (sec) renderSectionInspector(container, sec);
    enhanceNumericScrubbers(container);
    return;
  }

  if (!block) {
    const sec = store.getSelectedSection();
    if (sec) {
      container.innerHTML = '<p class="inspector-empty" style="margin-bottom:10px;">Selecciona un elemento o edita la sección actual:</p>';
      const sub = document.createElement('div');
      container.appendChild(sub);
      renderSectionInspector(sub, sec);
      enhanceNumericScrubbers(container);
    } else {
      container.innerHTML = '<p class="inspector-empty">Selecciona una sección o un elemento en el lienzo.</p>';
    }
    return;
  }

  const loc = store.findBlockLocation(block.id);
  if (state.rightInspectorTab === 'animator') {
    renderBlockAnimatorTab(container, block);
  } else if (state.rightInspectorTab === 'sound') {
    renderBlockSoundTab(container, block);
  } else {
    renderBlockStyleInspector(container, block, loc, state);
  }
  enhanceNumericScrubbers(container);
  enhanceLinkAutocomplete(container, state.pages);
}
