import { slugify } from './schema.js';
import { store } from './store.js';
import { generateSiteCode } from './exporter.js';
import { renderLeftPanel } from './leftPanel.js';
import { renderRightPanel } from './inspector.js';
import { renderAnimatorDock, handleAnimatorKeydown, syncAnimatorPlayheadInPlace } from './animatorDock.js';
import { getMaskCssProps } from './maskEditor.js';
import { resolveGradientBackgroundCss } from './gradientEditor.js';
import { clearFileAssociation, openExistingProject, triggerSmartSave } from './fileManager.js';
import { applyKeyframeToElement, ensureSvgPixelFilters, getPageTransitionCss, interpolateKeyframes, playElementPresetPreview } from './animatorEngine.js';
import { playSoundEffect } from './audioEngine.js';
import { hexToRgba } from './uiUtils.js';

function computeResizeBox({ side, dx, dy, startW, startH, startX, startY, minW = 60, minH = 40, symmetric = false }) {
  let width = startW;
  let height = startH;
  let x = startX;
  let y = startY;
  if (side === 'e') {
    width = symmetric ? Math.max(minW, Math.round(startW + dx * 2)) : Math.max(minW, Math.round(startW + dx));
    x = symmetric ? Math.round(startX - (width - startW) / 2) : startX;
  } else if (side === 'w') {
    width = symmetric ? Math.max(minW, Math.round(startW - dx * 2)) : Math.max(minW, Math.round(startW - dx));
    x = symmetric ? Math.round(startX - (width - startW) / 2) : Math.round(startX + (startW - width));
  } else if (side === 's') {
    height = symmetric ? Math.max(minH, Math.round(startH + dy * 2)) : Math.max(minH, Math.round(startH + dy));
    y = symmetric ? Math.round(startY - (height - startH) / 2) : startY;
  } else if (side === 'n') {
    height = symmetric ? Math.max(minH, Math.round(startH - dy * 2)) : Math.max(minH, Math.round(startH - dy));
    y = symmetric ? Math.round(startY - (height - startH) / 2) : Math.round(startY + (startH - height));
  }
  return { width, height, x, y };
}

function measureBlockMinHeight(wrapper, block) {
  if (block.type === 'interactiveCard' && block.imageMode === 'full') return 80;
  const anim = wrapper.querySelector('.block-anim-layer');
  const inner = anim?.firstElementChild;
  const prevWrapH = wrapper.style.height;
  const prevWrapMinH = wrapper.style.minHeight;
  const prevAnimH = anim ? anim.style.height : '';
  const prevInnerH = inner ? inner.style.height : '';
  const prevInnerMinH = inner ? inner.style.minHeight : '';

  wrapper.style.height = 'auto';
  wrapper.style.minHeight = '0px';
  if (anim) anim.style.height = 'auto';
  if (inner) {
    inner.style.height = 'auto';
    inner.style.minHeight = '0px';
  }
  const measured = Math.max(32, Math.ceil(wrapper.offsetHeight));

  wrapper.style.height = prevWrapH;
  wrapper.style.minHeight = prevWrapMinH;
  if (anim) anim.style.height = prevAnimH;
  if (inner) {
    inner.style.height = prevInnerH;
    inner.style.minHeight = prevInnerMinH;
  }
  return measured;
}
import {
  loadFromLocalStorage,
  parseImportedContent,
  saveToLocalStorage,
  serializeProject,
} from './projectIO.js';

const leftPanelEl = document.getElementById('left-panel-content');
const inspectorEl = document.getElementById('inspector-content');
const animatorDockContentEl = document.getElementById('animator-dock-content');
const workspaceEl = document.getElementById('workspace');
const viewportShellEl = document.getElementById('viewport-shell');
const canvasAreaEl = document.getElementById('canvas-area');
const canvasEl = document.getElementById('canvas');
const rulerHEl = document.getElementById('ruler-h');
const rulerVEl = document.getElementById('ruler-v');
const siteTitleInput = document.getElementById('site-title-input');
const pageBgInput = document.getElementById('page-bg-input');
const exportModal = document.getElementById('export-modal');
const exportHtmlPre = document.getElementById('export-html-code');
const exportCssPre = document.getElementById('export-css-code');
const toastEl = document.getElementById('toast-banner');
const unsavedDotEl = document.getElementById('unsaved-dot');

let carouselIndex = 0;
let carouselTimer = null;
let toastTimer = null;
let previewDrawerOpen = false;
let previewSearchOpen = false;
let hasUnsavedChanges = false;
let currentViewportScale = 1;
const expandedDrawerSections = new Set();
const activeTabPerBlock = new Map();
const openAccordionPerBlock = new Map();
const activeSlidePerCarousel = new Map();
const sectionVideoCache = new Map();
const sectionImgCache = new Map();
let globalAudioCollapsed = false;
let animatorDockFocused = false;
let blockClipboard = null;

function setUnsaved(flag) {
  hasUnsavedChanges = flag;
  if (unsavedDotEl) unsavedDotEl.classList.toggle('is-visible', flag);
}

window.addEventListener('beforeunload', (e) => {
  if (!hasUnsavedChanges) return;
  e.preventDefault();
  e.returnValue = '';
});

function getSubpagePrefix(marker) {
  switch (marker) {
    case 'arrow': return '↳ ';
    case 'dot': return '• ';
    case 'dash': return '— ';
    case 'icon': return '📄 ';
    default: return '';
  }
}

// --- Viewport fijo con escalado proporcional intacto ---
const scaleStageEl = document.createElement('div');
scaleStageEl.className = 'canvas-scale-stage';
const siteFrameEl = document.createElement('div');
siteFrameEl.className = 'canvas-site-frame';
const pageBarEl = document.createElement('div');
pageBarEl.className = 'canvas-page-bar';
const navbarHostEl = document.createElement('div');
navbarHostEl.className = 'canvas-navbar-wrap';
const bannerHostEl = document.createElement('div');
const sidePanelHostEl = document.createElement('div');
const viewportGuidesEl = document.createElement('div');
viewportGuidesEl.className = 'viewport-guides';
viewportGuidesEl.innerHTML = `
  <div class="viewport-wing"><span class="viewport-wing-label">Solo Monitor PC</span></div>
  <div class="viewport-safe-zone"><span class="viewport-safe-badge">Zona Principal (960px)</span></div>
  <div class="viewport-wing"><span class="viewport-wing-label">Solo Monitor PC</span></div>
`;

canvasAreaEl.innerHTML = '';
siteFrameEl.appendChild(pageBarEl);
siteFrameEl.appendChild(navbarHostEl);
siteFrameEl.appendChild(bannerHostEl);
siteFrameEl.appendChild(canvasEl);
siteFrameEl.appendChild(viewportGuidesEl);
siteFrameEl.appendChild(sidePanelHostEl);
scaleStageEl.appendChild(siteFrameEl);
canvasAreaEl.appendChild(scaleStageEl);

function renderRulers() {
  if (!store.state.showRulers) return;
  const s = currentViewportScale || 1;
  const frameRect = siteFrameEl.getBoundingClientRect();
  const hRect = rulerHEl.getBoundingClientRect();
  const vRect = rulerVEl.getBoundingClientRect();
  const offsetX = frameRect.left - hRect.left;
  const offsetY = frameRect.top - vRect.top;
  const targetW = store.state.previewMode === 'mobile' ? 390 : 1280;

  let hHtml = '';
  for (let x = 0; x <= targetW; x += 100) {
    hHtml += `<div class="ruler-tick" style="left:${Math.round(offsetX + x * s)}px;">${x}</div>`;
  }
  rulerHEl.innerHTML = hHtml;

  let vHtml = '';
  const maxH = Math.max(800, siteFrameEl.offsetHeight);
  for (let y = 0; y <= maxH; y += 100) {
    vHtml += `<div class="ruler-tick" style="top:${Math.round(offsetY + y * s)}px;">${y}</div>`;
  }
  rulerVEl.innerHTML = vHtml;
}

function updateViewportScale() {
  const isMobile = store.state.previewMode === 'mobile';
  const targetW = isMobile ? 390 : 1280;
  const availableW = Math.max(200, canvasAreaEl.clientWidth - 44);
  currentViewportScale = Math.min(1, availableW / targetW);
  siteFrameEl.style.transform = `scale(${currentViewportScale})`;
  scaleStageEl.style.width = `${Math.round(targetW * currentViewportScale)}px`;
  scaleStageEl.style.height = `${Math.round(siteFrameEl.offsetHeight * currentViewportScale)}px`;
  renderRulers();
}

const viewportObserver = new ResizeObserver(() => updateViewportScale());
viewportObserver.observe(canvasAreaEl);
viewportObserver.observe(siteFrameEl);

const handleTooltip = document.createElement('div');
handleTooltip.className = 'btn-handle-tooltip';
document.body.appendChild(handleTooltip);

function showToast(msg) {
  if (!msg) return;
  toastEl.textContent = msg;
  toastEl.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('is-visible'), 5500);
}

function setupSidebarResizers() {
  const initResizer = (resizerId, cssVar, side) => {
    const resizer = document.getElementById(resizerId);
    if (!resizer) return;
    resizer.addEventListener('mousedown', (e) => {
      e.preventDefault();
      resizer.classList.add('is-dragging');
      const startX = e.clientX;
      const startWidth = parseInt(getComputedStyle(workspaceEl).getPropertyValue(cssVar), 10) || 260;

      const onMove = (ev) => {
        const delta = side === 'left' ? ev.clientX - startX : startX - ev.clientX;
        const nextWidth = Math.max(180, Math.min(520, startWidth + delta));
        workspaceEl.style.setProperty(cssVar, `${nextWidth}px`);
      };
      const onUp = () => {
        resizer.classList.remove('is-dragging');
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
      };
      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
    });
  };
  initResizer('resizer-left', '--left-width', 'left');
  initResizer('resizer-right', '--right-width', 'right');
}

// --- Navbar & Banner ---
function buildSectionsDom(state, prefix, foldByHover) {
  const topPages = store.getOrderedTopPages();
  const frag = document.createDocumentFragment();
  topPages.forEach((p, idx) => {
    const kids = state.pages.filter((c) => c.parentId === p.id);
    const sec = document.createElement('div');
    const isLast = idx === topPages.length - 1;
    const isExpanded = expandedDrawerSections.has(p.id);
    sec.className = `nav-drawer-section ${state.navbar.menu.sectionDivider === 'line' && !isLast ? 'has-divider' : ''} ${isExpanded ? 'is-expanded' : ''}`;

    const row = document.createElement('div');
    row.className = 'nav-drawer-row';
    row.innerHTML = `<span>${p.title}</span>${kids.length ? `<span>${isExpanded ? '▾' : '▸'}</span>` : ''}`;
    row.addEventListener('click', () => {
      if (kids.length && !foldByHover) {
        if (expandedDrawerSections.has(p.id)) expandedDrawerSections.delete(p.id);
        else expandedDrawerSections.add(p.id);
        renderNavbarPreview(store.state);
      } else {
        store.setActivePage(p.id);
      }
    });
    if (kids.length && foldByHover) {
      sec.addEventListener('mouseenter', () => sec.classList.add('is-expanded'));
      sec.addEventListener('mouseleave', () => sec.classList.remove('is-expanded'));
    }
    sec.appendChild(row);
    if (kids.length) {
      const subList = document.createElement('div');
      subList.className = 'nav-drawer-sublist';
      kids.forEach((k) => {
        const subRow = document.createElement('div');
        subRow.className = 'nav-drawer-row';
        subRow.textContent = `${prefix}${k.title}`;
        subRow.addEventListener('click', () => store.setActivePage(k.id));
        subList.appendChild(subRow);
      });
      sec.appendChild(subList);
    }
    frag.appendChild(sec);
  });
  return frag;
}

let lastCanvasScrollTop = 0;
let navHiddenByScroll = false;

function applyNavbarDynamicState(scrollTop, cursorY = null) {
  const nb = store.state.navbar;
  const navEl = navbarHostEl.querySelector('.canvas-navbar');
  if (!nb.enabled || !navEl) return;

  const isSticky = nb.behavior === 'floating' || nb.behavior === 'dynamicFloating';
  navbarHostEl.classList.toggle('is-sticky', isSticky);

  const anim = nb.animation || {};
  const speed = Number(anim.speedMs ?? 300);
  const sens = Math.max(10, Number(anim.sensitivity ?? 160));
  const minOp = Number(anim.minOpacity ?? 0);
  const maxOp = Number(anim.maxOpacity ?? 1);

  if (anim.type === 'shape' || nb.design === 'both') {
    navbarHostEl.style.transition = `padding ${speed}ms ease`;
    navEl.style.transition = `border-radius ${speed}ms ease, transform ${speed}ms ease, opacity ${speed}ms ease`;
    navbarHostEl.classList.toggle('is-rounded', scrollTop > 12);
  } else {
    navbarHostEl.classList.toggle('is-rounded', nb.design === 'rounded');
    navEl.style.transition = anim.type === 'none' ? 'none' : `transform ${speed}ms ease, opacity ${speed}ms ease`;
  }

  const delta = scrollTop - lastCanvasScrollTop;
  if (delta > 3 && scrollTop > 60) navHiddenByScroll = true;
  else if (delta < -3 || scrollTop <= 20) navHiddenByScroll = false;
  lastCanvasScrollTop = scrollTop;

  if (nb.behavior === 'dynamicFloating') {
    if (anim.type === 'slide') {
      navEl.style.transform = navHiddenByScroll ? 'translateY(-130%)' : 'translateY(0)';
      navEl.style.visibility = 'visible';
    } else if (anim.type === 'none') {
      navEl.style.transform = 'translateY(0)';
      navEl.style.visibility = navHiddenByScroll ? 'hidden' : 'visible';
      navEl.style.opacity = navHiddenByScroll ? '0' : '1';
    }
  } else {
    navEl.style.transform = 'translateY(0)';
    navEl.style.visibility = 'visible';
  }

  if (anim.type === 'opacity') {
    let op = maxOp;
    if (anim.opacityMode === 'top') {
      op = maxOp - Math.min(1, Math.max(0, scrollTop / sens)) * (maxOp - minOp);
    } else {
      op = navHiddenByScroll ? minOp : maxOp;
      if (anim.opacityMode === 'reactive' && cursorY !== null && navHiddenByScroll) {
        const navRect = navbarHostEl.getBoundingClientRect();
        const dist = Math.max(0, cursorY - navRect.bottom);
        if (anim.reactiveMode === 'instant') {
          if (dist <= 60) op = maxOp;
        } else {
          op = Math.max(op, minOp + Math.max(0, 1 - dist / Math.max(60, sens)) * (maxOp - minOp));
        }
      }
    }
    navEl.style.opacity = String(Math.max(0, Math.min(1, op)));
  } else if (!(nb.behavior === 'dynamicFloating' && anim.type === 'none')) {
    navEl.style.opacity = '1';
  }
}

canvasAreaEl.addEventListener('scroll', () => {
  applyNavbarDynamicState(canvasAreaEl.scrollTop);
  renderRulers();
});
canvasAreaEl.addEventListener('mousemove', (e) => {
  if (store.state.navbar?.animation?.opacityMode === 'reactive') {
    applyNavbarDynamicState(canvasAreaEl.scrollTop, e.clientY);
  }
});

function renderNavbarPreview(state) {
  navbarHostEl.innerHTML = '';
  sidePanelHostEl.innerHTML = '';
  const nb = state.navbar;
  if (!nb.enabled) return;

  const navEl = document.createElement('nav');
  navEl.className = `canvas-navbar ${state.selectedId === 'navbar' ? 'is-selected' : ''}`;
  navEl.style.backgroundColor = nb.backgroundColor;
  navEl.style.color = nb.textColor;
  navEl.addEventListener('click', (e) => { e.stopPropagation(); store.selectBlock('navbar'); });

  const slots = { left: document.createElement('div'), center: document.createElement('div'), right: document.createElement('div') };
  slots.left.className = 'nav-slot nav-slot-left';
  slots.center.className = 'nav-slot nav-slot-center';
  slots.right.className = 'nav-slot nav-slot-right';

  const logoEl = document.createElement('div');
  logoEl.className = 'nav-logo';
  if (nb.logo.imageUrl) {
    const img = document.createElement('img');
    img.src = nb.logo.imageUrl;
    img.alt = nb.logo.text || 'Logo';
    logoEl.appendChild(img);
  }
  if (nb.logo.text) {
    const span = document.createElement('span');
    span.textContent = nb.logo.text;
    logoEl.appendChild(span);
  }

  const insertInSlot = (slotKey, el, isMenu = false) => {
    const target = slots[slotKey];
    if (isMenu && nb.logo.slot === slotKey && nb.menu.relativeToLogo === 'left' && target.contains(logoEl)) {
      target.insertBefore(el, logoEl);
    } else {
      target.appendChild(el);
    }
  };
  slots[nb.logo.slot || 'left'].appendChild(logoEl);

  const topPages = store.getOrderedTopPages();
  const makeLink = (page, hasChildren = false) => {
    const a = document.createElement('span');
    a.className = 'nav-link-item';
    a.textContent = hasChildren ? `${page.title} ▾` : page.title;
    a.addEventListener('click', (e) => { e.stopPropagation(); store.setActivePage(page.id); });
    return a;
  };

  if (nb.menu.type === 'panel') {
    const toggleBtn = document.createElement('span');
    toggleBtn.className = 'nav-link-item';
    toggleBtn.textContent = '☰ Panel';
    toggleBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      previewDrawerOpen = !previewDrawerOpen;
      renderNavbarPreview(store.state);
    });
    insertInSlot(nb.menu.slot || 'left', toggleBtn, true);

    const backdrop = document.createElement('div');
    backdrop.className = `nav-side-backdrop ${previewDrawerOpen ? 'is-open' : ''}`;
    backdrop.addEventListener('click', (e) => { e.stopPropagation(); previewDrawerOpen = false; renderNavbarPreview(store.state); });

    const sidePanel = document.createElement('aside');
    sidePanel.className = `nav-side-panel ${nb.menu.slot === 'right' ? 'side-right' : 'side-left'} ${previewDrawerOpen ? 'is-open' : ''}`;
    sidePanel.addEventListener('click', (e) => e.stopPropagation());
    const header = document.createElement('div');
    header.className = 'nav-side-header';
    header.innerHTML = `<span>${nb.logo.text || 'Menú'}</span>`;
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'btn-mini';
    closeBtn.textContent = '✕';
    closeBtn.addEventListener('click', () => { previewDrawerOpen = false; renderNavbarPreview(store.state); });
    header.appendChild(closeBtn);
    sidePanel.appendChild(header);
    sidePanel.appendChild(buildSectionsDom(state, getSubpagePrefix(nb.menu.subpageMarker), nb.menu.foldTrigger === 'hover'));
    sidePanelHostEl.appendChild(backdrop);
    sidePanelHostEl.appendChild(sidePanel);
  } else if (nb.menu.type === 'dropdown') {
    const wrap = document.createElement('div');
    wrap.className = 'nav-panel-wrap';
    const toggleBtn = document.createElement('span');
    toggleBtn.className = 'nav-link-item';
    toggleBtn.textContent = '☰ Menú';
    toggleBtn.addEventListener('click', (e) => { e.stopPropagation(); previewDrawerOpen = !previewDrawerOpen; renderNavbarPreview(store.state); });
    const drawer = document.createElement('div');
    drawer.className = `nav-panel-drawer ${previewDrawerOpen ? 'is-open' : ''}`;
    drawer.addEventListener('click', (e) => e.stopPropagation());
    drawer.appendChild(buildSectionsDom(state, getSubpagePrefix(nb.menu.subpageMarker), nb.menu.foldTrigger === 'hover'));
    wrap.appendChild(toggleBtn);
    wrap.appendChild(drawer);
    insertInSlot(nb.menu.slot || 'left', wrap, true);
  } else if (nb.menu.splitAroundCenter && nb.logo.slot === 'center') {
    const list = nb.menu.mode === 'individual' ? state.pages : topPages;
    const half = Math.ceil(list.length / 2);
    const leftGroup = document.createElement('div');
    leftGroup.className = 'nav-menu-links';
    const rightGroup = document.createElement('div');
    rightGroup.className = 'nav-menu-links';
    list.slice(0, half).forEach((p) => leftGroup.appendChild(makeLink(p, nb.menu.mode === 'grouped' && state.pages.some((c) => c.parentId === p.id))));
    list.slice(half).forEach((p) => rightGroup.appendChild(makeLink(p, nb.menu.mode === 'grouped' && state.pages.some((c) => c.parentId === p.id))));
    if (nb.menu.splitDistribution === 'nearLogo') {
      slots.left.style.justifyContent = 'flex-end';
      slots.right.style.justifyContent = 'flex-start';
    }
    slots.left.appendChild(leftGroup);
    slots.right.appendChild(rightGroup);
  } else {
    const list = nb.menu.mode === 'individual' ? state.pages : topPages;
    const menuGroup = document.createElement('div');
    menuGroup.className = 'nav-menu-links';
    list.forEach((p) => menuGroup.appendChild(makeLink(p, nb.menu.mode === 'grouped' && state.pages.some((c) => c.parentId === p.id))));
    insertInSlot(nb.menu.slot || 'right', menuGroup, true);
  }

  if (nb.search.enabled) {
    const searchSlot = nb.search.slot || 'right';
    const isNearLogo = nb.menu.type === 'bar' && nb.logo.slot === 'center' && nb.menu.splitAroundCenter && nb.menu.splitDistribution === 'nearLogo';
    let searchNode;
    if (nb.search.style === 'iconToggle') {
      const searchWrap = document.createElement('div');
      searchWrap.style.display = 'inline-flex';
      searchWrap.style.alignItems = 'center';
      searchWrap.style.gap = '6px';
      const iconBtn = document.createElement('button');
      iconBtn.type = 'button';
      iconBtn.className = 'nav-search-icon-btn';
      iconBtn.textContent = '🔍';
      iconBtn.addEventListener('click', (e) => { e.stopPropagation(); previewSearchOpen = !previewSearchOpen; renderNavbarPreview(store.state); });
      searchWrap.appendChild(iconBtn);
      if (previewSearchOpen) {
        const input = document.createElement('input');
        input.type = 'search';
        input.className = 'nav-search-box';
        input.placeholder = nb.search.placeholder || 'Buscar...';
        input.addEventListener('click', (e) => e.stopPropagation());
        searchWrap.appendChild(input);
      }
      searchNode = searchWrap;
    } else {
      const input = document.createElement('input');
      input.type = 'search';
      input.className = 'nav-search-box';
      input.placeholder = nb.search.placeholder || 'Buscar...';
      input.addEventListener('click', (e) => { e.stopPropagation(); store.selectBlock('navbar'); });
      searchNode = input;
    }
    if (isNearLogo && searchSlot === 'right') { searchNode.style.marginLeft = 'auto'; slots.right.appendChild(searchNode); }
    else if (isNearLogo && searchSlot === 'left') { searchNode.style.marginRight = 'auto'; slots.left.prepend(searchNode); }
    else slots[searchSlot].appendChild(searchNode);
  }

  navEl.appendChild(slots.left);
  navEl.appendChild(slots.center);
  navEl.appendChild(slots.right);
  navbarHostEl.appendChild(navEl);
  applyNavbarDynamicState(canvasAreaEl.scrollTop);
}

function getBannerHeight(banner) {
  const isViewport = banner.imageAdjust?.sizeBehavior === 'viewport';
  switch (banner.sizePreset) {
    case 'nameOnly': return '110px';
    case 'narrow': return isViewport ? '18vh' : '160px';
    case 'medium': return isViewport ? '36vh' : '300px';
    case 'large': return isViewport ? '58vh' : '460px';
    case 'custom': return banner.customHeight || '280px';
    default: return isViewport ? '36vh' : '300px';
  }
}

function applyBannerImgTransform(imgEl, banner) {
  const adj = banner.imageAdjust || { sizeBehavior: 'cover', scale: 1, offsetX: 0, offsetY: 0, rotate: 0 };
  if (adj.sizeBehavior === 'lock') {
    imgEl.style.width = 'auto'; imgEl.style.height = 'auto'; imgEl.style.maxWidth = 'none'; imgEl.style.objectFit = 'contain';
  } else if (adj.sizeBehavior === 'viewport') {
    imgEl.style.width = '100vw'; imgEl.style.height = 'auto'; imgEl.style.minHeight = '100%'; imgEl.style.maxWidth = 'none'; imgEl.style.objectFit = 'cover';
  } else {
    imgEl.style.width = '100%'; imgEl.style.height = '100%'; imgEl.style.maxWidth = 'none'; imgEl.style.objectFit = 'cover';
  }
  imgEl.style.transform = `translate(-50%, -50%) translate(${adj.offsetX || 0}px, ${adj.offsetY || 0}px) scale(${adj.scale ?? 1}) rotate(${adj.rotate || 0}deg)`;
}

function renderBannerPreview(state) {
  clearInterval(carouselTimer);
  bannerHostEl.innerHTML = '';
  const activePage = store.getActivePage();
  const banner = state.banner;
  if (!activePage?.isHome || !banner.enabled) return;

  const images = banner.images?.length ? banner.images : [];
  if (carouselIndex >= images.length) carouselIndex = 0;

  const bannerEl = document.createElement('div');
  bannerEl.className = `canvas-banner ${state.selectedId === 'banner' ? 'is-selected' : ''}`;
  bannerEl.style.height = getBannerHeight(banner);
  bannerEl.style.backgroundColor = banner.backgroundColor || '#0f172a';

  let imgEl = null;
  if (banner.sizePreset !== 'nameOnly' && images.length > 0) {
    imgEl = document.createElement('img');
    imgEl.className = 'canvas-banner-img';
    imgEl.src = banner.mode === 'carousel' ? images[carouselIndex] : images[0];
    imgEl.alt = banner.titleText || 'Banner';
    applyBannerImgTransform(imgEl, banner);
    bannerEl.appendChild(imgEl);
  }

  const overlay = document.createElement('div');
  overlay.className = 'canvas-banner-overlay';
  overlay.style.backgroundColor = `rgba(0, 0, 0, ${banner.overlayOpacity ?? 0.35})`;
  bannerEl.appendChild(overlay);

  if (banner.showTitle) {
    const titleEl = document.createElement('div');
    titleEl.className = 'canvas-banner-title';
    titleEl.style.color = banner.titleColor || '#ffffff';
    titleEl.textContent = banner.titleText || activePage.title;
    bannerEl.appendChild(titleEl);
  }

  if (banner.mode === 'carousel' && banner.sizePreset !== 'nameOnly' && images.length > 1) {
    const dots = document.createElement('div');
    dots.className = 'canvas-banner-dots';
    images.forEach((_, idx) => {
      const dot = document.createElement('button');
      dot.type = 'button';
      dot.className = `canvas-banner-dot ${idx === carouselIndex ? 'is-active' : ''}`;
      dot.addEventListener('click', (e) => { e.stopPropagation(); carouselIndex = idx; renderBannerPreview(store.state); });
      dots.appendChild(dot);
    });
    bannerEl.appendChild(dots);
    carouselTimer = setInterval(() => {
      carouselIndex = (carouselIndex + 1) % images.length;
      renderBannerPreview(store.state);
    }, Math.max(1, banner.intervalSeconds || 4) * 1000);
  }

  bannerEl.addEventListener('mousedown', (e) => {
    if (store.state.selectedId !== 'banner' || !imgEl || e.target.closest('button')) return;
    e.preventDefault();
    const startX = e.clientX;
    const startY = e.clientY;
    const origX = banner.imageAdjust?.offsetX || 0;
    const origY = banner.imageAdjust?.offsetY || 0;
    const s = currentViewportScale || 1;
    const onMove = (ev) => {
      const nextX = Math.round(origX + (ev.clientX - startX) / s);
      const nextY = Math.round(origY + (ev.clientY - startY) / s);
      store.updateBanner({ imageAdjust: { offsetX: nextX, offsetY: nextY } }, 'handle');
      applyBannerImgTransform(imgEl, store.state.banner);
      const ix = document.getElementById('ban-img-x');
      const iy = document.getElementById('ban-img-y');
      if (ix) ix.value = String(nextX);
      if (iy) iy.value = String(nextY);
    };
    const onUp = () => { window.removeEventListener('mousemove', onMove); window.removeEventListener('mouseup', onUp); };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  });

  bannerEl.addEventListener('click', (e) => {
    e.stopPropagation();
    if (store.state.selectedId !== 'banner') store.selectBlock('banner');
  });
  bannerHostEl.appendChild(bannerEl);
}

// --- Renderizado de cada Bloque ---
function renderBlockInner(block, wrapper, isSelected, state) {
  const animWrap = document.createElement('div');
  animWrap.className = 'block-anim-layer';

  // Aplicar rotación + escala del elemento (separada de la foto en imágenes) + vista previa de Animator
  const elScale = block.frame?.scale ?? 1;
  if (state.animatorDockOpen && ['scrollProgress', 'loop', 'onEnter'].includes(block.animation?.mode)) {
    const isSp = block.animation.mode === 'scrollProgress';
    const pageSpan = store.getActivePageScrollSpan();
    const progVal = isSp ? (state.animatorScrollPx ?? Math.round((state.animatorScrollPct / 100) * pageSpan)) : (state.animatorScrollPct ?? 0);
    const kf = interpolateKeyframes(block.animation.keyframes, progVal, isSp ? { isScrollPx: true, pageScrollSpan: pageSpan } : {});
    applyKeyframeToElement(animWrap, kf, block.rotation || 0);
    if (elScale !== 1) {
      wrapper.style.transformOrigin = 'center center';
      wrapper.style.transform = `scale(${elScale})`;
    }
  } else {
    wrapper.style.transformOrigin = 'center center';
    const tfParts = [
      block.rotation ? `rotate(${block.rotation}deg)` : '',
      elScale !== 1 ? `scale(${elScale})` : '',
    ].filter(Boolean);
    wrapper.style.transform = tfParts.join(' ');
  }

  // Sonidos interactivos de vista previa en canvas
  if (block.sound?.enabled) {
    if (block.sound.trigger === 'click') {
      animWrap.addEventListener('click', () => playSoundEffect(block.sound));
    } else if (block.sound.trigger === 'hover') {
      animWrap.addEventListener('mouseenter', () => playSoundEffect(block.sound));
    }
  }

  if (block.type === 'button') {
    const groupEl = document.createElement('div');
    const layout = block.layout || { direction: 'row', justify: 'center', gap: '12px' };
    const isColumn = layout.direction === 'column';
    groupEl.style.display = 'flex';
    groupEl.style.flexDirection = layout.direction || 'row';
    groupEl.style.flexWrap = isColumn ? 'nowrap' : 'wrap';
    groupEl.style.justifyContent = layout.justify || 'center';
    groupEl.style.alignItems = isColumn ? (layout.justify === 'flex-start' ? 'flex-start' : layout.justify === 'flex-end' ? 'flex-end' : 'center') : 'center';
    groupEl.style.gap = layout.gap || '12px';

    (block.items || []).forEach((item, bIdx) => {
      const isBtnSelected = isSelected && bIdx === state.selectedButtonIndex;
      const btnEl = document.createElement('a');
      btnEl.href = '#';
      btnEl.textContent = item.content;
      const hoverCls = item.hoverEffect && item.hoverEffect !== 'none' ? `wb-btn-hover-${item.hoverEffect}` : '';
      const activeCls = item.activeEffect && item.activeEffect !== 'none' ? `wb-btn-active-${item.activeEffect}` : '';
      btnEl.className = ['wb-btn-eff', hoverCls, activeCls].filter(Boolean).join(' ');
      Object.assign(btnEl.style, item.styles);
      btnEl.style.display = 'inline-flex';
      btnEl.style.alignItems = 'center';
      btnEl.style.justifyContent = 'center';
      btnEl.style.textAlign = 'center';
      btnEl.style.textDecoration = 'none';
      btnEl.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        store.selectBlock(block.id, bIdx);
        if (block.sound?.enabled && block.sound.trigger === 'click') playSoundEffect(block.sound);
      });

      if (isBtnSelected) {
        btnEl.style.outline = '2px dashed #38bdf8';
        btnEl.style.outlineOffset = '3px';
        const handleWrap = document.createElement('div');
        handleWrap.className = 'btn-handle-wrap';
        handleWrap.appendChild(btnEl);

        const attachHandle = (cls, title, mode) => {
          const h = document.createElement('div');
          h.className = `btn-handle ${cls}`;
          h.title = title;
          h.addEventListener('mousedown', (e) => {
            e.preventDefault();
            e.stopPropagation();
            h.classList.add('is-active');
            const startX = e.clientX;
            const startY = e.clientY;
            const s = currentViewportScale || 1;
            const rect = btnEl.getBoundingClientRect();
            const startW = Math.round(rect.width / s);
            const startH = Math.round(rect.height / s);
            const startR = parseInt(item.styles.borderRadius, 10) || 0;
            const showTip = (ev, txt) => {
              handleTooltip.textContent = txt;
              handleTooltip.style.left = `${ev.clientX + 12}px`;
              handleTooltip.style.top = `${ev.clientY + 12}px`;
              handleTooltip.style.display = 'block';
            };
            const onMove = (ev) => {
              const dx = (ev.clientX - startX) / s;
              const dy = (ev.clientY - startY) / s;
              if (mode === 'height') {
                const nextH = Math.max(20, Math.round(startH + dy));
                btnEl.style.height = `${nextH}px`;
                store.updateButtonItem(block.id, bIdx, { styles: { height: `${nextH}px` } }, 'handle');
                const inp = document.getElementById('prop-btn-height');
                if (inp) inp.value = `${nextH}px`;
                showTip(ev, `Alto: ${nextH}px`);
              } else if (mode === 'width') {
                const nextW = Math.max(40, Math.round(startW + dx));
                btnEl.style.width = `${nextW}px`;
                store.updateButtonItem(block.id, bIdx, { styles: { width: `${nextW}px` } }, 'handle');
                const inp = document.getElementById('prop-btn-width');
                if (inp) inp.value = `${nextW}px`;
                showTip(ev, `Ancho: ${nextW}px`);
              } else if (mode === 'radius') {
                const maxR = Math.round(Math.min(startW, startH) / 2);
                const nextR = Math.max(0, Math.min(maxR, Math.round(startR + (dx + dy) / 2)));
                btnEl.style.borderRadius = `${nextR}px`;
                store.updateButtonItem(block.id, bIdx, { styles: { borderRadius: `${nextR}px` } }, 'handle');
                const inp = document.getElementById('prop-btn-radius');
                if (inp) inp.value = `${nextR}px`;
                showTip(ev, `Redondeo: ${nextR}px`);
              }
            };
            const onUp = () => {
              h.classList.remove('is-active');
              handleTooltip.style.display = 'none';
              window.removeEventListener('mousemove', onMove);
              window.removeEventListener('mouseup', onUp);
            };
            window.addEventListener('mousemove', onMove);
            window.addEventListener('mouseup', onUp);
          });
          handleWrap.appendChild(h);
        };
        attachHandle('handle-height', 'Alto/grosor', 'height');
        attachHandle('handle-width', 'Ancho', 'width');
        attachHandle('handle-radius', 'Redondeo', 'radius');
        groupEl.appendChild(handleWrap);
      } else {
        groupEl.appendChild(btnEl);
      }
    });
    animWrap.appendChild(groupEl);
  } else if (block.type === 'image') {
    const s = block.styles || {};
    const isCropping = isSelected && state.cropModeBlockId === block.id;
    const outer = document.createElement('div');
    outer.className = 'canvas-image-outer';
    outer.style.justifyContent = block.frameAlign === 'left' ? 'flex-start' : block.frameAlign === 'right' ? 'flex-end' : 'center';

    const frame = document.createElement('div');
    frame.className = `canvas-image-frame ${isSelected ? 'is-panning' : ''}`;
    frame.style.width = block.sizeMode === 'full' ? '100%' : (s.width || '420px');
    frame.style.height = !s.height || s.height === 'auto' ? '260px' : s.height;
    frame.style.maxWidth = '100%';
    frame.style.borderRadius = s.borderRadius || '12px';
    frame.style.borderWidth = s.borderWidth || '0px';
    frame.style.borderStyle = s.borderStyle || 'solid';
    frame.style.borderColor = s.borderColor || '#cbd5e1';
    frame.style.zIndex = '2';

    const maskProps = getMaskCssProps(block.mask);
    if (maskProps.clipPath) frame.style.clipPath = maskProps.clipPath;
    if (maskProps.maskImage) {
      frame.style.maskImage = maskProps.maskImage;
      frame.style.webkitMaskImage = maskProps.maskImage;
      frame.style.maskMode = 'luminance';
      frame.style.maskSize = '100% 100%';
      frame.style.webkitMaskSize = '100% 100%';
    }

    const imgEl = document.createElement('img');
    imgEl.className = 'canvas-image-inner';
    imgEl.src = block.src;
    imgEl.alt = block.alt || '';
    if (maskProps.filter) imgEl.style.filter = maskProps.filter;

    let ghostEl = null;
    if (isCropping) {
      ghostEl = document.createElement('img');
      ghostEl.className = 'canvas-image-ghost';
      ghostEl.src = block.src;
    }

    const syncImageFitAndTransform = () => {
      const a = block.imageAdjust || { scale: 1, offsetX: 0, offsetY: 0, rotate: 0 };
      const fw = frame.clientWidth || parseInt(frame.style.width, 10) || 420;
      const fh = frame.clientHeight || parseInt(frame.style.height, 10) || 260;
      const natW = imgEl.naturalWidth || fw;
      const natH = imgEl.naturalHeight || fh;
      const natR = natW / natH;
      const frmR = fw / fh;
      let baseW;
      let baseH;
      if (block.aspectMode === 'fill') { baseW = fw; baseH = fh; }
      else if (block.aspectMode === 'contain') {
        if (natR >= frmR) { baseW = fw; baseH = Math.round(fw / natR); }
        else { baseH = fh; baseW = Math.round(fh * natR); }
      } else {
        if (natR >= frmR) { baseH = fh; baseW = Math.round(fh * natR); }
        else { baseW = fw; baseH = Math.round(fw / natR); }
      }
      const tf = `translate(-50%, -50%) translate(${a.offsetX || 0}px, ${a.offsetY || 0}px) scale(${a.scale ?? 1}) rotate(${a.rotate || 0}deg)`;
      imgEl.style.width = `${baseW}px`;
      imgEl.style.height = `${baseH}px`;
      imgEl.style.transform = tf;
      if (ghostEl) {
        ghostEl.style.width = `${baseW}px`;
        ghostEl.style.height = `${baseH}px`;
        ghostEl.style.transform = tf;
      }
    };

    imgEl.addEventListener('load', syncImageFitAndTransform);
    syncImageFitAndTransform();
    frame.appendChild(imgEl);
    if (isCropping) {
      const grid = document.createElement('div');
      grid.className = 'canvas-crop-grid';
      frame.appendChild(grid);
    }

    frame.addEventListener('dblclick', (e) => {
      e.stopPropagation();
      if (store.state.cropModeBlockId !== block.id) store.toggleCropMode(block.id);
    });

    if (isSelected) {
      const handleWrap = document.createElement('div');
      handleWrap.className = 'btn-handle-wrap';
      handleWrap.style.maxWidth = '100%';
      if (block.sizeMode === 'full') handleWrap.style.width = '100%';
      if (isCropping) {
        handleWrap.style.zIndex = '45';
        handleWrap.appendChild(ghostEl);
      }
      handleWrap.appendChild(frame);

      if (isCropping) {
        const cropBar = document.createElement('div');
        cropBar.className = 'canvas-crop-bar';
        cropBar.innerHTML = `<button type="button" class="btn-mini btn-primary" data-c="done">✓ Aplicar recorte</button><button type="button" class="btn-mini" data-c="center">↺ Centrar</button>`;
        cropBar.querySelector('[data-c="done"]').addEventListener('click', (e) => { e.stopPropagation(); store.toggleCropMode(block.id); });
        cropBar.querySelector('[data-c="center"]').addEventListener('click', (e) => {
          e.stopPropagation();
          store.updateBlock(block.id, { imageAdjust: { offsetX: 0, offsetY: 0, scale: 1, rotate: 0 } }, 'preset');
        });
        handleWrap.appendChild(cropBar);

        frame.addEventListener('mousedown', (e) => {
          if (e.button !== 0) return;
          e.preventDefault();
          e.stopPropagation();
          const startX = e.clientX;
          const startY = e.clientY;
          const sc = currentViewportScale || 1;
          const origX = block.imageAdjust?.offsetX || 0;
          const origY = block.imageAdjust?.offsetY || 0;
          const onMove = (ev) => {
            const nextX = Math.round(origX + (ev.clientX - startX) / sc);
            const nextY = Math.round(origY + (ev.clientY - startY) / sc);
            store.updateBlock(block.id, { imageAdjust: { offsetX: nextX, offsetY: nextY } }, 'handle');
            syncImageFitAndTransform();
          };
          const onUp = () => { window.removeEventListener('mousemove', onMove); window.removeEventListener('mouseup', onUp); };
          window.addEventListener('mousemove', onMove);
          window.addEventListener('mouseup', onUp);
        });
      }

      const attachImgHandle = (cls, title, mode) => {
        const h = document.createElement('div');
        h.className = `btn-handle ${cls}`;
        h.title = title;
        h.addEventListener('mousedown', (e) => {
          e.preventDefault();
          e.stopPropagation();
          h.classList.add('is-active');
          const startX = e.clientX;
          const startY = e.clientY;
          const sc = currentViewportScale || 1;
          const rect = frame.getBoundingClientRect();
          const startW = Math.round(rect.width / sc);
          const startH = Math.round(rect.height / sc);
          const startXPos = block.frame?.x || 0;
          const startYPos = block.frame?.y || 0;
          const startR = parseInt(s.borderRadius, 10) || 0;
          const startRot = block.imageAdjust?.rotate || 0;
          const showTip = (ev, txt) => {
            handleTooltip.textContent = txt;
            handleTooltip.style.left = `${ev.clientX + 12}px`;
            handleTooltip.style.top = `${ev.clientY + 12}px`;
            handleTooltip.style.display = 'block';
          };

          const onMove = (ev) => {
            const dx = (ev.clientX - startX) / sc;
            const dy = (ev.clientY - startY) / sc;
            const isSym = Boolean(store.state.resizeSymmetric) !== Boolean(ev.altKey);
            const modeLabel = isSym ? 'centro' : 'lado';
            if (mode === 'e' || mode === 'w') {
              const box = computeResizeBox({ side: mode, dx, dy, startW, startH, startX: startXPos, startY: startYPos, minW: 60, symmetric: isSym });
              frame.style.width = `${box.width}px`;
              wrapper.style.width = `${box.width}px`;
              wrapper.style.left = `${box.x}px`;
              syncImageFitAndTransform();
              store.updateBlock(block.id, { sizeMode: 'partial', frame: { x: box.x, width: box.width }, styles: { width: `${box.width}px` } }, 'handle');
              const inp = document.getElementById('prop-img-w');
              if (inp) inp.value = `${box.width}px`;
              showTip(ev, `Ancho (${modeLabel}): ${box.width}px`);
            } else if (mode === 'n' || mode === 's') {
              const box = computeResizeBox({ side: mode, dx, dy, startW, startH, startX: startXPos, startY: startYPos, minH: 60, symmetric: isSym });
              frame.style.height = `${box.height}px`;
              wrapper.style.top = `${box.y}px`;
              syncImageFitAndTransform();
              store.updateBlock(block.id, { frame: { y: box.y }, styles: { height: `${box.height}px` } }, 'handle');
              const inp = document.getElementById('prop-img-h');
              if (inp) inp.value = `${box.height}px`;
              showTip(ev, `Alto (${modeLabel}): ${box.height}px`);
            } else if (mode === 'radius') {
              const maxR = Math.round(Math.min(startW, startH) / 2);
              const nextR = Math.max(0, Math.min(maxR, Math.round(startR + (dx + dy) / 2)));
              frame.style.borderRadius = `${nextR}px`;
              store.updateBlock(block.id, { styles: { borderRadius: `${nextR}px` } }, 'handle');
              showTip(ev, `Redondeo: ${nextR}px`);
            } else if (mode === 'rotate') {
              const nextRot = Math.max(-180, Math.min(180, Math.round(startRot + dx)));
              store.updateBlock(block.id, { imageAdjust: { rotate: nextRot } }, 'handle');
              syncImageFitAndTransform();
              showTip(ev, `Rotar foto: ${nextRot}°`);
            }
          };
          const onUp = () => {
            h.classList.remove('is-active');
            handleTooltip.style.display = 'none';
            window.removeEventListener('mousemove', onMove);
            window.removeEventListener('mouseup', onUp);
          };
          window.addEventListener('mousemove', onMove);
          window.addEventListener('mouseup', onUp);
        });
        handleWrap.appendChild(h);
      };

      attachImgHandle('handle-e', 'Ancho derecho (Alt: simétrico)', 'e');
      attachImgHandle('handle-w', 'Ancho izquierdo (Alt: simétrico)', 'w');
      attachImgHandle('handle-s', 'Alto inferior (Alt: simétrico)', 's');
      attachImgHandle('handle-n', 'Alto superior (Alt: simétrico)', 'n');
      attachImgHandle('handle-radius', 'Redondeo', 'radius');
      attachImgHandle('handle-rotate', 'Rotar foto interior', 'rotate');
      outer.appendChild(handleWrap);
    } else {
      outer.appendChild(frame);
    }
    animWrap.appendChild(outer);
  } else if (block.type === 'divider') {
    const s = block.styles || {};
    const divWrap = document.createElement('div');
    divWrap.style.padding = `${s.spacing || '20px'} 0`;
    divWrap.style.display = 'flex';
    divWrap.style.justifyContent = 'center';
    if (block.mode === 'line') {
      const hr = document.createElement('hr');
      hr.style.border = 'none';
      hr.style.borderTop = `${s.thickness || '2px'} ${s.lineStyle || 'solid'} ${s.color || '#cbd5e1'}`;
      hr.style.width = s.width || '100%';
      divWrap.appendChild(hr);
    }
    animWrap.appendChild(divWrap);
  } else if (block.type === 'accordion') {
    const s = block.styles || {};
    const wrap = document.createElement('div');
    wrap.style.backgroundColor = s.backgroundColor || '#f8fafc';
    wrap.style.color = s.color || '#0f172a';
    wrap.style.borderRadius = s.borderRadius || '10px';
    wrap.style.border = `${s.borderWidth || '1px'} ${s.borderStyle || 'solid'} ${s.borderColor || '#cbd5e1'}`;
    wrap.style.padding = '8px';
    const openIdx = openAccordionPerBlock.get(block.id) ?? 0;
    (block.items || []).forEach((it, idx) => {
      const box = document.createElement('div');
      box.className = 'wb-accordion-item';
      const head = document.createElement('button');
      head.type = 'button';
      head.className = 'wb-accordion-head';
      head.innerHTML = `<span>${it.title}</span><span style="color:${s.accentColor || '#2563eb'};">${openIdx === idx ? '▾' : '▸'}</span>`;
      head.addEventListener('click', (e) => {
        e.stopPropagation();
        openAccordionPerBlock.set(block.id, openIdx === idx ? -1 : idx);
        renderCanvas(store.state);
      });
      box.appendChild(head);
      if (openIdx === idx) {
        const body = document.createElement('div');
        body.className = 'wb-accordion-body';
        body.textContent = it.body;
        box.appendChild(body);
      }
      wrap.appendChild(box);
    });
    animWrap.appendChild(wrap);
  } else if (block.type === 'bookmark') {
    const s = block.styles || {};
    const a = document.createElement('a');
    a.href = '#';
    a.draggable = false;
    a.style.display = 'inline-flex';
    a.style.alignItems = 'center';
    a.style.gap = '10px';
    a.style.textDecoration = 'none';
    a.style.backgroundColor = block.showBackground === false ? 'transparent' : (s.backgroundColor || '#1e293b');
    a.style.color = s.color || '#f8fafc';
    a.style.borderRadius = s.borderRadius || '10px';
    a.style.padding = block.showBackground === false ? '4px' : (s.padding || '12px 16px');
    a.style.border = `${s.borderWidth || '0px'} ${s.borderStyle || 'solid'} ${s.borderColor || '#38bdf8'}`;
    const icoSz = block.iconSize || '22px';
    const icoHtml = block.iconUrl
      ? `<img src="${block.iconUrl}" alt="" draggable="false" style="width:${icoSz};height:${icoSz};object-fit:contain;display:block;" />`
      : `<span style="font-size:${icoSz};line-height:1;">${block.iconChar || '★'}</span>`;
    const txtHtml = block.showText === false ? '' : `<span style="font-weight:600;">${block.title || 'Marcador'}</span>`;
    a.innerHTML = `${icoHtml}${txtHtml}`;
    a.addEventListener('click', (e) => e.preventDefault());
    animWrap.appendChild(a);
  } else if (block.type === 'social') {
    const grid = document.createElement('div');
    grid.style.display = 'grid';
    grid.style.gridTemplateColumns = `repeat(${block.maxPerRow || 4}, ${block.iconSize || '42px'})`;
    grid.style.gap = block.gap || '12px';
    (block.items || []).forEach((it) => {
      const a = document.createElement('a');
      a.href = '#';
      a.draggable = false;
      a.title = it.label;
      a.style.width = block.iconSize || '42px';
      a.style.height = block.iconSize || '42px';
      a.style.borderRadius = block.shapeRadius || '50%';
      a.style.display = 'inline-flex';
      a.style.alignItems = 'center';
      a.style.justifyContent = 'center';
      a.style.textDecoration = 'none';
      a.style.overflow = 'hidden';
      a.style.backgroundColor = it.transparentBg ? 'transparent' : (it.bgColor || '#2563eb');
      a.style.color = it.color || '#ffffff';
      a.style.border = `${block.borderWidth || '0px'} ${block.borderStyle || 'solid'} ${block.borderColor || '#38bdf8'}`;
      if (it.imageUrl) {
        a.innerHTML = `<img src="${it.imageUrl}" alt="" draggable="false" style="width:70%;height:70%;object-fit:contain;" />`;
      } else {
        a.textContent = it.icon;
      }
      a.addEventListener('click', (e) => e.preventDefault());
      grid.appendChild(a);
    });
    animWrap.appendChild(grid);
  } else if (block.type === 'video') {
    const s = block.styles || {};
    const vBox = document.createElement('div');
    vBox.style.position = 'relative';
    vBox.style.borderRadius = s.borderRadius || '12px';
    vBox.style.border = `${s.borderWidth || '0px'} ${s.borderStyle || 'solid'} ${s.borderColor || '#334155'}`;
    vBox.style.overflow = 'hidden';
    const vid = document.createElement('video');
    vid.src = block.src || '';
    vid.controls = block.controls !== false;
    vid.loop = Boolean(block.loop);
    vid.muted = Boolean(block.muted);
    vid.style.width = '100%';
    vid.style.display = 'block';
    vid.style.pointerEvents = 'none'; // Evita congelamiento al arrastrar el bloque en el lienzo
    vBox.appendChild(vid);
    animWrap.appendChild(vBox);
  } else if (block.type === 'audio') {
    const s = block.styles || {};
    const box = document.createElement('div');
    box.style.backgroundColor = s.backgroundColor || '#1e293b';
    box.style.color = s.color || '#f8fafc';
    box.style.borderRadius = s.borderRadius || '10px';
    box.style.padding = s.padding || '12px';
    box.style.border = `${s.borderWidth || '0px'} ${s.borderStyle || 'solid'} ${s.borderColor || '#334155'}`;
    box.innerHTML = `<div style="font-size:13px;font-weight:600;margin-bottom:6px;display:flex;justify-content:space-between;"><span>🎵 ${block.title || 'Audio'}</span><small style="opacity:0.7;">Vol: ${Math.round((block.volume ?? 0.7) * 100)}%</small></div>`;
    const aud = document.createElement('audio');
    aud.src = block.src || '';
    aud.controls = true;
    aud.loop = Boolean(block.loop);
    aud.volume = Math.max(0, Math.min(1, block.volume ?? 0.7));
    aud.style.width = '100%';
    aud.style.pointerEvents = 'none'; // Permite arrastrar el bloque suavemente sin bloqueo nativo
    box.appendChild(aud);
    animWrap.appendChild(box);
  } else if (block.type === 'mediaCarousel') {
    const s = block.styles || {};
    const slides = block.slides || [];
    const curS = Math.min(slides.length - 1, Math.max(0, activeSlidePerCarousel.get(block.id) ?? 0));
    const sl = slides[curS];
    const box = document.createElement('div');
    box.style.position = 'relative';
    box.style.borderRadius = s.borderRadius || '12px';
    box.style.border = `${s.borderWidth || '0px'} ${s.borderStyle || 'solid'} ${s.borderColor || '#334155'}`;
    box.style.overflow = 'hidden';
    box.style.height = '260px';
    box.style.background = '#0f172a';
    if (sl?.type === 'video') {
      const v = document.createElement('video');
      v.src = sl.src; v.controls = true; v.style.width = '100%'; v.style.height = '100%'; v.style.objectFit = 'cover'; v.style.pointerEvents = 'none';
      box.appendChild(v);
    } else if (sl) {
      const i = document.createElement('img');
      i.src = sl.src; i.draggable = false; i.style.width = '100%'; i.style.height = '100%'; i.style.objectFit = 'cover';
      box.appendChild(i);
    }
    if (block.allowManualNav !== false && slides.length > 1) {
      const mkBtn = (txt, side, delta) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = txt;
        b.style.position = 'absolute';
        b.style.top = '50%';
        b.style[side] = '10px';
        b.style.transform = 'translateY(-50%)';
        b.style.background = 'rgba(15,23,42,0.75)';
        b.style.color = '#ffffff';
        b.style.borderRadius = '50%';
        b.style.width = '32px';
        b.style.height = '32px';
        b.addEventListener('click', (e) => {
          e.stopPropagation();
          activeSlidePerCarousel.set(block.id, (curS + delta + slides.length) % slides.length);
          renderCanvas(store.state);
        });
        return b;
      };
      box.appendChild(mkBtn('‹', 'left', -1));
      box.appendChild(mkBtn('›', 'right', 1));
    }
    animWrap.appendChild(box);
  } else if (block.type === 'tabs') {
    const s = block.styles || {};
    const box = document.createElement('div');
    box.style.backgroundColor = s.backgroundColor || '#ffffff';
    box.style.color = s.color || '#0f172a';
    box.style.borderRadius = s.borderRadius || '10px';
    box.style.padding = '14px';
    box.style.border = `${s.borderWidth || '1px'} ${s.borderStyle || 'solid'} ${s.borderColor || '#cbd5e1'}`;
    const curIdx = activeTabPerBlock.get(block.id) ?? 0;
    const bar = document.createElement('div');
    bar.className = 'wb-tabs-bar';
    (block.items || []).forEach((item, idx) => {
      const b = document.createElement('button');
      b.type = 'button';
      const isAct = idx === curIdx;
      b.className = `wb-tabs-btn ${isAct ? 'is-active' : ''}`;
      b.style.backgroundColor = isAct ? (s.activeTabBg || s.accentColor || '#2563eb') : (s.tabBg || '#f1f5f9');
      b.style.color = isAct ? (s.activeTabTextColor || '#ffffff') : (s.tabTextColor || '#475569');
      b.textContent = item.label;
      b.addEventListener('click', (e) => { e.stopPropagation(); activeTabPerBlock.set(block.id, idx); renderCanvas(store.state); });
      bar.appendChild(b);
    });
    const body = document.createElement('div');
    body.style.fontSize = '14px';
    body.style.whiteSpace = 'pre-wrap';
    body.style.overflowWrap = 'anywhere';
    body.textContent = block.items?.[curIdx]?.content || '';
    box.appendChild(bar);
    box.appendChild(body);
    animWrap.appendChild(box);
  } else if (block.type === 'interactiveCard' || block.type === 'heroCallout') {
    const s = block.styles || {};
    const eff = block.hoverEffect || 'liftGlow';
    const ec = block.effectConfig || {};
    const card = document.createElement('div');
    card.className = block.type === 'interactiveCard' ? `wb-interactive-card eff-${eff}` : 'wb-hero-callout';
    card.style.backgroundColor = s.backgroundColor || '#0f172a';
    card.style.color = s.color || '#f8fafc';
    card.style.borderRadius = s.borderRadius || '14px';
    card.style.padding = s.padding || '24px';
    card.style.border = `${s.borderWidth || '1px'} ${s.borderStyle || 'solid'} ${s.borderColor || '#1e293b'}`;
    if (block.type === 'interactiveCard') {
      card.style.setProperty('--wb-lift-y', `-${Math.abs(Number(ec.liftY ?? 6))}px`);
      card.style.setProperty('--wb-glow-blur', `${Number(ec.glowBlur ?? 30)}px`);
      card.style.setProperty('--wb-glow-rgba', hexToRgba(ec.glowColor || '#38bdf8', Number(ec.glowIntensity ?? 0.3)));
      card.style.setProperty('--wb-zoom-scale', String(Number(ec.zoomScale ?? 1.04)));
      const speedMs = eff === 'zoom' ? Number(ec.zoomSpeed ?? 220) : eff === 'blurReveal' ? Number(ec.revealSpeed ?? 250) : eff === 'tilt3d' ? Number(ec.tiltSpeed ?? 180) : 220;
      card.style.setProperty('--wb-eff-speed', `${speedMs}ms`);
      card.style.setProperty('--wb-bdr-color', ec.borderGlowColor || '#38bdf8');
      card.style.setProperty('--wb-bdr-w', `${Number(ec.borderGlowWidth ?? 3)}px`);
      card.style.setProperty('--wb-bdr-blur', `${Number(ec.borderGlowBlur ?? 28)}px`);
      card.style.setProperty('--wb-bdr-rgba', hexToRgba(ec.borderGlowColor || '#38bdf8', Number(ec.borderGlowIntensity ?? 0.35)));
      card.style.setProperty('--wb-blur-px', `${Number(ec.blurAmount ?? 5)}px`);
      card.style.setProperty('--wb-blur-op', String(Number(ec.revealOpacity ?? 0.35)));
    }
    const isFullImg = block.type === 'interactiveCard' && block.imageMode === 'full' && ['liftGlow', 'zoom', 'tilt3d', 'pulseBorder'].includes(eff);
    const hasExplicitH = block.frame?.height && block.frame.height !== 'auto';
    if (hasExplicitH || block.type === 'heroCallout' || block.type === 'interactiveCard') {
      card.style.display = 'flex';
      card.style.flexDirection = 'column';
      if (hasExplicitH && isFullImg) card.style.height = '100%';
    }
    const imgFallback = 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=800&q=80';
    if (isFullImg) {
      card.style.padding = '0';
      card.style.minHeight = '180px';
      card.innerHTML = `<img src="${block.imageUrl || imgFallback}" alt="" style="width:100%;height:100%;object-fit:${block.imageFit || 'cover'};display:block;flex:1;" />`;
    } else {
      const headerImg = block.type === 'interactiveCard' && block.imageMode === 'header'
        ? `<img src="${block.imageUrl || imgFallback}" alt="" style="width:100%;height:${block.imageHeight || '160px'};object-fit:${block.imageFit || 'cover'};border-radius:8px;margin-bottom:12px;display:block;" />`
        : '';
      card.innerHTML = `<div class="wb-icard-spot"></div>${headerImg}<h3 style="margin-bottom:8px;font-size:20px;position:relative;">${block.title || ''}</h3><p style="opacity:0.85;font-size:14px;position:relative;">${block.body || block.subtitle || ''}</p>`;
      if (block.type === 'interactiveCard' && eff === 'blurReveal' && block.secondaryText) {
        const ex = document.createElement('p');
        ex.className = 'wb-icard-extra';
        ex.style.marginTop = '10px';
        ex.style.fontSize = '13px';
        ex.style.color = s.accentColor || '#38bdf8';
        ex.textContent = block.secondaryText;
        card.appendChild(ex);
      }
      if (block.type === 'interactiveCard' && block.showButton) {
        const btn = document.createElement('a');
        btn.href = '#';
        btn.draggable = false;
        btn.textContent = block.buttonText || 'Ver más';
        btn.style.display = 'inline-block';
        btn.style.alignSelf = 'flex-start';
        btn.style.marginTop = '14px';
        btn.style.padding = '10px 20px';
        btn.style.borderRadius = s.btnRadius || '8px';
        btn.style.border = `${s.btnBorderWidth || '0px'} ${s.btnBorderStyle || 'solid'} ${s.btnBorderColor || '#1d4ed8'}`;
        btn.style.backgroundColor = s.accentColor || '#2563eb';
        btn.style.color = s.buttonTextColor || '#ffffff';
        btn.style.textDecoration = 'none';
        btn.style.position = 'relative';
        card.appendChild(btn);
      }
    }
    if (block.type === 'interactiveCard' && eff === 'tilt3d') {
      const maxDeg = Number(ec.tiltMaxDeg ?? 14);
      const persp = Number(ec.tiltPerspective ?? 600);
      const outer = Math.max(0, Number(ec.tiltOuterRange ?? 0));
      const applyTilt = (ev) => {
        const r = card.getBoundingClientRect();
        if (!r.width || !r.height) return;
        const px = Math.max(0, Math.min(1, (ev.clientX - r.left + outer) / (r.width + outer * 2)));
        const py = Math.max(0, Math.min(1, (ev.clientY - r.top + outer) / (r.height + outer * 2)));
        card.style.transform = `perspective(${persp}px) rotateX(${(0.5 - py) * maxDeg}deg) rotateY(${(px - 0.5) * maxDeg}deg)`;
      };
      if (outer > 0) {
        const onDocMove = (ev) => {
          if (!card.isConnected) {
            document.removeEventListener('mousemove', onDocMove);
            return;
          }
          const r = card.getBoundingClientRect();
          const inside = ev.clientX >= r.left - outer && ev.clientX <= r.right + outer && ev.clientY >= r.top - outer && ev.clientY <= r.bottom + outer;
          if (inside) applyTilt(ev);
          else card.style.transform = '';
        };
        document.addEventListener('mousemove', onDocMove);
      } else {
        card.addEventListener('mousemove', applyTilt);
        card.addEventListener('mouseleave', () => { card.style.transform = ''; });
      }
    } else if (block.type === 'interactiveCard' && eff === 'spotlight') {
      const spColor = hexToRgba(ec.spotColor || '#38bdf8', Number(ec.spotIntensity ?? 0.3));
      const spRadius = Number(ec.spotRadius ?? 180);
      card.addEventListener('mousemove', (ev) => {
        const r = card.getBoundingClientRect();
        const px = (ev.clientX - r.left) / r.width;
        const py = (ev.clientY - r.top) / r.height;
        const spot = card.querySelector('.wb-icard-spot');
        if (spot) spot.style.background = `radial-gradient(${spRadius}px circle at ${Math.round(px * 100)}% ${Math.round(py * 100)}%, ${spColor}, transparent 70%)`;
      });
    }
    if (block.type === 'heroCallout') {
      const btn = document.createElement('a');
      btn.href = '#';
      btn.draggable = false;
      btn.textContent = block.buttonText || 'Comenzar';
      btn.style.display = 'inline-flex';
      btn.style.alignItems = 'center';
      btn.style.justifyContent = 'center';
      btn.style.textAlign = 'center';
      btn.style.alignSelf = block.btnAlign === 'center' ? 'center' : block.btnAlign === 'right' ? 'flex-end' : 'flex-start';
      btn.style.width = block.btnWidth || 'auto';
      btn.style.height = block.btnHeight || 'auto';
      btn.style.marginTop = '14px';
      btn.style.padding = block.btnPadding || '10px 20px';
      btn.style.borderRadius = s.btnRadius || '8px';
      btn.style.backgroundColor = s.accentColor || '#2563eb';
      btn.style.color = s.buttonTextColor || '#ffffff';
      btn.style.border = `${s.btnBorderWidth || '0px'} ${s.btnBorderStyle || 'solid'} ${s.btnBorderColor || '#1d4ed8'}`;
      btn.style.textDecoration = 'none';
      btn.addEventListener('click', (e) => e.preventDefault());
      card.appendChild(btn);
    }
    animWrap.appendChild(card);
  } else if (block.type === 'form') {
    const s = block.styles || {};
    const frm = document.createElement('div');
    frm.style.backgroundColor = s.backgroundColor || '#f8fafc';
    frm.style.color = s.color || '#0f172a';
    frm.style.borderRadius = s.borderRadius || '12px';
    frm.style.padding = s.padding || '20px';
    frm.style.border = `${s.borderWidth || '1px'} ${s.borderStyle || 'solid'} ${s.borderColor || '#cbd5e1'}`;
    frm.innerHTML = `<h3 style="margin-bottom:10px;font-size:18px;">${block.title || 'Formulario'}</h3>`;
    (block.fields || []).forEach((fl) => {
      const row = document.createElement('div');
      row.style.marginBottom = '8px';
      row.innerHTML = `<label style="display:block;font-size:12px;margin-bottom:3px;">${fl.label}</label>${
        fl.type === 'textarea'
          ? `<textarea rows="2" placeholder="${fl.placeholder || ''}" style="width:100%;padding:6px;border:1px solid #cbd5e1;border-radius:6px;"></textarea>`
          : `<input type="${fl.type}" placeholder="${fl.placeholder || ''}" style="width:100%;padding:6px;border:1px solid #cbd5e1;border-radius:6px;" />`
      }`;
      row.querySelectorAll('input,textarea').forEach((inp) => {
        inp.addEventListener('input', () => {
          if (block.sound?.enabled && block.sound.trigger === 'input') playSoundEffect(block.sound);
        });
      });
      frm.appendChild(row);
    });
    const sub = document.createElement('button');
    sub.type = 'button';
    sub.textContent = block.submitText || 'Enviar';
    sub.style.backgroundColor = s.accentColor || '#2563eb';
    sub.style.color = s.buttonTextColor || '#ffffff';
    sub.style.borderRadius = s.btnRadius || '6px';
    sub.style.border = `${s.btnBorderWidth || '0px'} ${s.btnBorderStyle || 'solid'} ${s.btnBorderColor || '#1d4ed8'}`;
    sub.style.padding = '8px 18px';
    frm.appendChild(sub);
    animWrap.appendChild(frm);
  } else if (block.type === 'gallery') {
    const s = block.styles || {};
    const items = block.items || (block.images || []).map((src, gi) => ({ id: `g_${gi}`, src, colSpan: 1, rowSpan: 1, posX: 50, posY: 50 }));
    const gal = document.createElement('div');
    gal.className = `wb-gal-eff-${block.hoverEffect || 'zoom'}`;
    const baseH = parseInt(block.itemHeight, 10) || 160;
    if (block.layoutType === 'masonry') {
      gal.style.columnCount = String(block.columns || 3);
      gal.style.columnGap = block.gap || '12px';
    } else {
      gal.style.display = 'grid';
      gal.style.gridTemplateColumns = `repeat(${block.columns || 3}, minmax(0, 1fr))`;
      gal.style.gap = block.gap || '12px';
      if (block.layoutType === 'spans') gal.style.gridAutoRows = `${baseH}px`;
    }
    items.forEach((it, idx) => {
      const cell = document.createElement('div');
      cell.className = 'wb-gal-item';
      cell.style.borderRadius = s.borderRadius || '10px';
      cell.style.border = `${s.borderWidth || '0px'} ${s.borderStyle || 'solid'} ${s.borderColor || '#cbd5e1'}`;
      if (block.layoutType === 'masonry') {
        cell.style.marginBottom = block.gap || '12px';
        cell.style.height = `${baseH + (idx % 2) * 55}px`;
      } else if (block.layoutType === 'spans') {
        cell.style.gridColumn = `span ${Math.min(block.columns || 3, it.colSpan || 1)}`;
        cell.style.gridRow = `span ${it.rowSpan || 1}`;
      } else {
        cell.style.height = `${baseH}px`;
      }
      const img = document.createElement('img');
      img.src = it.src;
      img.draggable = false;
      img.style.objectFit = block.objectFit || 'cover';
      img.style.objectPosition = `${it.posX ?? 50}% ${it.posY ?? 50}%`;
      cell.appendChild(img);
      gal.appendChild(cell);
    });
    animWrap.appendChild(gal);
  } else {
    const s = block.styles || {};
    const el = document.createElement(block.type === 'heading' ? 'h1' : block.type === 'section' ? 'section' : 'p');
    Object.assign(el.style, s);
    if (s.borderWidth && s.borderWidth !== '0px') {
      el.style.border = `${s.borderWidth} ${s.borderStyle || 'solid'} ${s.borderColor || '#cbd5e1'}`;
    }
    el.style.whiteSpace = 'pre-wrap';
    el.style.overflowWrap = 'anywhere';
    el.textContent = block.content;
    animWrap.appendChild(el);
  }

  wrapper.appendChild(animWrap);
}

// --- Guías magnéticas Canva en modo Libre ---
function computeSnap(sec, movingBlock, rawX, rawY, w, h, bodyEl) {
  if (!store.state.snapEnabled) return { x: rawX, y: rawY, vLines: [], hLines: [] };
  const threshold = 7;
  const bw = bodyEl.clientWidth || 960;
  const bh = bodyEl.clientHeight || 420;
  const targetXs = [0, bw / 2, bw];
  const targetYs = [0, bh / 2, bh];

  sec.blocks.forEach((other) => {
    if (other.id === movingBlock.id) return;
    const el = bodyEl.querySelector(`[data-id="${other.id}"]`);
    const ox = other.frame?.x || 0;
    const oy = other.frame?.y || 0;
    const ow = el?.offsetWidth || other.frame?.width || 200;
    const oh = el?.offsetHeight || 60;
    targetXs.push(ox, ox + ow / 2, ox + ow);
    targetYs.push(oy, oy + oh / 2, oy + oh);
  });

  let bestX = rawX;
  let bestY = rawY;
  const vLines = [];
  const hLines = [];

  for (const tx of targetXs) {
    if (Math.abs(rawX - tx) < threshold) { bestX = tx; vLines.push(tx); break; }
    if (Math.abs(rawX + w / 2 - tx) < threshold) { bestX = tx - w / 2; vLines.push(tx); break; }
    if (Math.abs(rawX + w - tx) < threshold) { bestX = tx - w; vLines.push(tx); break; }
  }
  for (const ty of targetYs) {
    if (Math.abs(rawY - ty) < threshold) { bestY = ty; hLines.push(ty); break; }
    if (Math.abs(rawY + h / 2 - ty) < threshold) { bestY = ty - h / 2; hLines.push(ty); break; }
    if (Math.abs(rawY + h - ty) < threshold) { bestY = ty - h; hLines.push(ty); break; }
  }
  return { x: Math.round(bestX), y: Math.round(bestY), vLines, hLines };
}

function createBlockElement(block, sec, state, bodyEl) {
  const isSelected = block.id === state.selectedId;
  const isFree = sec.layoutMode === 'free' && state.previewMode !== 'mobile';
  const wrapper = document.createElement('div');
  wrapper.className = `canvas-block ${isSelected ? 'is-selected' : ''} ${isFree ? 'is-free-item' : ''}`;
  wrapper.dataset.id = block.id;

  if (isFree) {
    wrapper.style.left = `${block.frame?.x || 0}px`;
    wrapper.style.top = `${block.frame?.y || 0}px`;
    wrapper.style.width = block.sizeMode === 'full' ? '100%' : `${block.frame?.width || 420}px`;
    if (block.frame?.height && block.frame.height !== 'auto') {
      const hVal = typeof block.frame.height === 'number' ? `${block.frame.height}px` : block.frame.height;
      if (block.type === 'interactiveCard' && block.imageMode === 'full') wrapper.style.height = hVal;
      else wrapper.style.minHeight = hVal;
    }
    wrapper.style.zIndex = String(block.frame?.zIndex || 1);
  } else {
    wrapper.style.width = '100%';
    wrapper.style.zIndex = String(block.frame?.zIndex || 1);
  }

  const toolbar = document.createElement('div');
  toolbar.className = 'block-toolbar';
  toolbar.innerHTML = `
    <span class="block-badge">${block.label}</span>
    <div class="block-actions">
      ${block.type === 'image' ? '<button type="button" data-action="crop" title="Recortar">✂</button>' : ''}
      <button type="button" data-action="front" title="Traer al frente">⤒</button>
      <button type="button" data-action="back" title="Enviar atrás">⤓</button>
      <button type="button" data-action="delete" title="Eliminar">✕</button>
    </div>
  `;
  toolbar.addEventListener('click', (e) => {
    const btn = e.target.closest('button');
    if (!btn) return;
    e.stopPropagation();
    const act = btn.dataset.action;
    if (act === 'crop') store.toggleCropMode(block.id);
    if (act === 'front') store.setBlockLayerOrder(block.id, 'front');
    if (act === 'back') store.setBlockLayerOrder(block.id, 'back');
    if (act === 'delete') store.deleteBlock(block.id);
  });

  wrapper.appendChild(toolbar);
  renderBlockInner(block, wrapper, isSelected, state);

  // Bloquear drag HTML5 nativo en enlaces/imágenes/multimedia para evitar el fantasma gris y congelamiento
  wrapper.querySelectorAll('a, img, video, audio').forEach((el) => {
    el.draggable = false;
    el.addEventListener('dragstart', (ev) => ev.preventDefault());
  });

  // 4 puntos universales de redimensionamiento (derecha, izquierda, arriba, abajo) para todos los elementos (Imagen ya tiene los suyos)
  if (isSelected && isFree && block.type !== 'image') {
    const sides = [
      { side: 'e', cls: 'handle-e', title: 'Ajustar ancho derecho (Alt: simétrico)' },
      { side: 'w', cls: 'handle-w', title: 'Ajustar ancho izquierdo (Alt: simétrico)' },
      { side: 's', cls: 'handle-s', title: 'Ajustar alto inferior (Alt: simétrico)' },
      { side: 'n', cls: 'handle-n', title: 'Ajustar alto superior (Alt: simétrico)' },
    ];
    sides.forEach(({ side, cls, title }) => {
      const h = document.createElement('div');
      h.className = `btn-handle ${cls}`;
      h.title = title;
      h.addEventListener('mousedown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        h.classList.add('is-active');
        const startX = e.clientX;
        const startY = e.clientY;
        const sc = (currentViewportScale || 1) * (block.frame?.scale ?? 1);
        const startW = wrapper.offsetWidth;
        const startH = wrapper.offsetHeight;
        const startXPos = block.frame?.x || 0;
        const startYPos = block.frame?.y || 0;
        const contentMinH = (side === 'n' || side === 's') ? measureBlockMinHeight(wrapper, block) : 40;
        const isFullImgCard = block.type === 'interactiveCard' && block.imageMode === 'full';
        const onMove = (ev) => {
          const dx = (ev.clientX - startX) / sc;
          const dy = (ev.clientY - startY) / sc;
          const isSym = Boolean(store.state.resizeSymmetric) !== Boolean(ev.altKey);
          const modeLabel = isSym ? 'centro' : 'lado';
          const box = computeResizeBox({ side, dx, dy, startW, startH, startX: startXPos, startY: startYPos, minW: 60, minH: contentMinH, symmetric: isSym });
          if (side === 'e' || side === 'w') {
            wrapper.style.width = `${box.width}px`;
            wrapper.style.left = `${box.x}px`;
            store.updateBlock(block.id, { sizeMode: 'partial', frame: { x: box.x, width: box.width } }, 'handle');
            const iw = document.getElementById('frm-w');
            const ix = document.getElementById('frm-x');
            if (iw) iw.value = String(box.width);
            if (ix) ix.value = String(box.x);
            handleTooltip.textContent = `Ancho (${modeLabel}): ${box.width}px`;
          } else {
            if (isFullImgCard) {
              wrapper.style.height = `${box.height}px`;
            } else {
              wrapper.style.height = 'auto';
              wrapper.style.minHeight = `${box.height}px`;
            }
            wrapper.style.top = `${box.y}px`;
            const innerCard = wrapper.querySelector('.wb-interactive-card, .wb-hero-callout');
            if (innerCard) {
              innerCard.style.display = 'flex';
              innerCard.style.flexDirection = 'column';
              if (isFullImgCard) innerCard.style.height = '100%';
            }
            store.updateBlock(block.id, { frame: { y: box.y, height: box.height } }, 'handle');
            const ih = document.getElementById('frm-h');
            const iy = document.getElementById('frm-y');
            if (ih) ih.value = String(box.height);
            if (iy) iy.value = String(box.y);
            handleTooltip.textContent = `Alto (${modeLabel}): ${box.height}px`;
          }
          handleTooltip.style.left = `${ev.clientX + 12}px`;
          handleTooltip.style.top = `${ev.clientY + 12}px`;
          handleTooltip.style.display = 'block';
        };
        const onUp = () => {
          h.classList.remove('is-active');
          handleTooltip.style.display = 'none';
          window.removeEventListener('mousemove', onMove);
          window.removeEventListener('mouseup', onUp);
          renderCanvas(store.state);
        };
        window.addEventListener('mousemove', onMove);
        window.addEventListener('mouseup', onUp);
      });
      wrapper.appendChild(h);
    });
  }

  wrapper.addEventListener('click', (e) => {
    e.stopPropagation();
    store.selectBlock(block.id);
  });

  // En modo Libre: arrastre libre fluido sin selección de texto ni fantasma HTML5
  if (isFree) {
    wrapper.addEventListener('mousedown', (e) => {
      if (e.button !== 0) return;
      if (e.target.closest('.btn-handle') || e.target.closest('.block-toolbar') || e.target.closest('input,textarea,button,select')) return;
      if (store.state.cropModeBlockId === block.id) return;
      e.preventDefault(); // Evita selección de texto e inicio de drag nativo de <a> / <img>

      const startX = e.clientX;
      const startY = e.clientY;
      const origX = block.frame?.x || 0;
      const origY = block.frame?.y || 0;
      const sc = currentViewportScale || 1;
      let moved = false;

      const clearSnapLines = () => bodyEl.querySelectorAll('.snap-line-v,.snap-line-h').forEach((n) => n.remove());

      const onMove = (ev) => {
        const dx = (ev.clientX - startX) / sc;
        const dy = (ev.clientY - startY) / sc;
        if (!moved && Math.abs(dx) + Math.abs(dy) < 3) return;
        moved = true;
        if (store.state.selectedId !== block.id) store.selectBlock(block.id);

        const snap = computeSnap(sec, block, origX + dx, origY + dy, wrapper.offsetWidth, wrapper.offsetHeight, bodyEl);
        wrapper.style.left = `${snap.x}px`;
        wrapper.style.top = `${snap.y}px`;
        store.updateBlock(block.id, { frame: { x: snap.x, y: snap.y } }, 'handle');

        const ix = document.getElementById('frm-x');
        const iy = document.getElementById('frm-y');
        if (ix) ix.value = String(snap.x);
        if (iy) iy.value = String(snap.y);

        clearSnapLines();
        snap.vLines.forEach((lx) => {
          const line = document.createElement('div');
          line.className = 'snap-line-v';
          line.style.left = `${lx}px`;
          bodyEl.appendChild(line);
        });
        snap.hLines.forEach((ly) => {
          const line = document.createElement('div');
          line.className = 'snap-line-h';
          line.style.top = `${ly}px`;
          bodyEl.appendChild(line);
        });
      };

      const onUp = (ev) => {
        clearSnapLines();
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
        if (moved) {
          // Si soltó fuera de esta sección sobre otra sección o dropzone, mover de sección
          const under = document.elementFromPoint(ev.clientX, ev.clientY);
          const dropZone = under?.closest('[data-create-sec-at]');
          const otherSec = under?.closest('[data-section-id]');
          if (dropZone) {
            store.moveBlockToSection(block.id, null, { createSectionAt: Number(dropZone.dataset.createSecAt), x: 80, y: 24 });
          } else if (otherSec && otherSec.dataset.sectionId !== sec.id) {
            const rect = otherSec.getBoundingClientRect();
            const nx = Math.max(0, Math.round((ev.clientX - rect.left) / sc - 100));
            const ny = Math.max(0, Math.round((ev.clientY - rect.top) / sc - 20));
            store.moveBlockToSection(block.id, otherSec.dataset.sectionId, { x: nx, y: ny });
          }
        }
      };

      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
    });
  } else {
    wrapper.draggable = true;
    wrapper.addEventListener('dragstart', (e) => e.dataTransfer.setData('application/x-move-block', block.id));
  }

  return wrapper;
}

function makeSectionDropZone(insertIndex) {
  const dz = document.createElement('div');
  dz.className = 'section-drop-zone';
  dz.dataset.createSecAt = String(insertIndex);
  dz.textContent = '+ Soltar aquí para crear nueva sección';
  dz.addEventListener('dragover', (e) => { e.preventDefault(); dz.classList.add('drag-over'); });
  dz.addEventListener('dragleave', () => dz.classList.remove('drag-over'));
  dz.addEventListener('drop', (e) => {
    e.preventDefault();
    e.stopPropagation();
    dz.classList.remove('drag-over');
    const newType = e.dataTransfer.getData('application/x-block-type');
    const moveId = e.dataTransfer.getData('application/x-move-block');
    if (newType) store.addBlock(newType, { createSectionAt: insertIndex, x: 180, y: 32 });
    else if (moveId) store.moveBlockToSection(moveId, null, { createSectionAt: insertIndex, x: 180, y: 32 });
  });
  return dz;
}

function getOrCreateSectionVideo(secId, url) {
  let entry = sectionVideoCache.get(secId);
  if (!entry || entry.url !== url) {
    if (entry?.el) {
      entry.el.pause();
      entry.el.removeAttribute('src');
    }
    if (entry?.fadeTimer) clearTimeout(entry.fadeTimer);
    const vid = document.createElement('video');
    vid.src = url;
    vid.autoplay = false;
    vid.loop = true;
    vid.muted = true;
    vid.playsInline = true;
    vid.preload = 'auto';
    entry = { url, el: vid, playing: false, status: 'loading', faded: false, fadeTimer: null, onStatusChange: null };
    vid.addEventListener('loadeddata', () => {
      entry.status = 'ready';
      if (!entry.fadeTimer && !entry.faded) {
        entry.fadeTimer = setTimeout(() => {
          entry.faded = true;
          entry.onStatusChange?.();
        }, 2500);
      }
      entry.onStatusChange?.();
    });
    vid.addEventListener('error', () => {
      if (entry.fadeTimer) clearTimeout(entry.fadeTimer);
      entry.fadeTimer = null;
      entry.status = 'error';
      entry.playing = false;
      entry.faded = false;
      entry.onStatusChange?.();
    });
    sectionVideoCache.set(secId, entry);
  }
  return entry;
}

function getOrCreateSectionImage(secId, url) {
  let entry = sectionImgCache.get(secId);
  if (!entry || entry.url !== url) {
    const img = document.createElement('img');
    img.src = url;
    entry = { url, el: img };
    sectionImgCache.set(secId, entry);
  }
  return entry.el;
}

function renderSections(state, page) {
  canvasEl.innerHTML = '';
  const sections = page?.sections || [];
  const activeSecIds = new Set(sections.map((s) => s.id));
  for (const [sid, entry] of sectionVideoCache.entries()) {
    if (!activeSecIds.has(sid)) {
      entry.el.pause();
      sectionVideoCache.delete(sid);
    }
  }
  for (const sid of sectionImgCache.keys()) {
    if (!activeSecIds.has(sid)) sectionImgCache.delete(sid);
  }
  canvasEl.appendChild(makeSectionDropZone(0));

  sections.forEach((sec, sIdx) => {
    const secEl = document.createElement('section');
    secEl.className = `canvas-section ${state.selectedId === `sec:${sec.id}` ? 'is-selected' : ''}`;
    secEl.dataset.sectionId = sec.id;
    secEl.style.minHeight = sec.height || '420px';
    secEl.style.padding = sec.padding || '24px 0';

    const bg = sec.background || {};
    const flt = sec.filters || {};
    const filterCss = `saturate(${flt.saturate ?? 100}%) brightness(${flt.brightness ?? 100}%) contrast(${flt.contrast ?? 100}%) hue-rotate(${flt.hueRotate ?? 0}deg)${bg.blur ? ` blur(${bg.blur}px)` : ''}`;

    const bgWrap = document.createElement('div');
    bgWrap.className = 'canvas-section-bg';
    bgWrap.style.filter = filterCss;
    let videoEntry = null;
    if (bg.type === 'gradient') {
      bgWrap.style.background = resolveGradientBackgroundCss(bg.gradientConfig, bg.gradient);
    } else if (bg.type === 'image' && bg.mediaUrl) {
      bgWrap.appendChild(getOrCreateSectionImage(sec.id, bg.mediaUrl));
    } else if (bg.type === 'video' && bg.mediaUrl) {
      videoEntry = getOrCreateSectionVideo(sec.id, bg.mediaUrl);
      bgWrap.appendChild(videoEntry.el);
      if (videoEntry.playing) {
        videoEntry.el.play().catch(() => {});
      } else {
        videoEntry.el.pause();
      }
    } else {
      bgWrap.style.backgroundColor = bg.color || '#ffffff';
    }
    if ((bg.type !== 'video' || !bg.mediaUrl) && sectionVideoCache.has(sec.id)) {
      sectionVideoCache.get(sec.id).el.pause();
      sectionVideoCache.delete(sec.id);
    }
    secEl.appendChild(bgWrap);

    if (videoEntry) {
      const ctrl = document.createElement('div');
      ctrl.className = 'canvas-section-media-ctrl';
      const dot = document.createElement('span');
      dot.className = 'media-status-dot';
      const statusTxt = document.createElement('span');
      const toggleBtn = document.createElement('button');
      toggleBtn.type = 'button';
      toggleBtn.className = 'canvas-section-media-btn';

      const syncCtrl = () => {
        const st = videoEntry.el.error ? 'error' : videoEntry.el.readyState >= 2 ? 'ready' : videoEntry.status;
        if (st === 'ready' && !videoEntry.fadeTimer && !videoEntry.faded) {
          videoEntry.fadeTimer = setTimeout(() => {
            videoEntry.faded = true;
            videoEntry.onStatusChange?.();
          }, 2500);
        }
        dot.className = `media-status-dot ${st === 'ready' ? 'is-ready' : st === 'error' ? 'is-error' : ''}`;
        ctrl.classList.toggle('is-sticky', st !== 'ready');
        ctrl.classList.toggle('is-faded', st === 'ready' && videoEntry.faded);

        if (st === 'error') {
          statusTxt.style.display = 'inline';
          statusTxt.textContent = 'No se pudo cargar el video';
          toggleBtn.style.display = 'inline-flex';
          toggleBtn.textContent = '↻';
          toggleBtn.title = 'Reintentar';
        } else if (st === 'loading') {
          statusTxt.style.display = 'inline';
          statusTxt.textContent = 'Cargando...';
          toggleBtn.style.display = 'none';
        } else {
          statusTxt.style.display = 'none';
          statusTxt.textContent = '';
          toggleBtn.style.display = 'inline-flex';
          toggleBtn.textContent = videoEntry.playing ? '⏸' : '▶';
          toggleBtn.title = videoEntry.playing ? 'Pausar video' : 'Reanudar video';
        }
      };

      videoEntry.onStatusChange = syncCtrl;
      syncCtrl();

      secEl.addEventListener('mousemove', (ev) => {
        if (!ctrl.classList.contains('is-faded')) return;
        const r = ctrl.getBoundingClientRect();
        const pad = 68;
        const near = ev.clientX >= r.left - pad && ev.clientX <= r.right + pad && ev.clientY >= r.top - pad && ev.clientY <= r.bottom + pad;
        ctrl.classList.toggle('is-near', near);
      });
      secEl.addEventListener('mouseleave', () => {
        ctrl.classList.remove('is-near');
      });

      toggleBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (videoEntry.el.error) {
          videoEntry.status = 'loading';
          videoEntry.faded = false;
          videoEntry.fadeTimer = null;
          videoEntry.el.load();
          syncCtrl();
          return;
        }
        videoEntry.playing = !videoEntry.playing;
        if (videoEntry.playing) {
          videoEntry.el.play().catch(() => {
            videoEntry.playing = false;
            syncCtrl();
          });
        } else {
          videoEntry.el.pause();
        }
        syncCtrl();
      });

      ctrl.addEventListener('mousedown', (e) => e.stopPropagation());
      ctrl.addEventListener('click', (e) => e.stopPropagation());
      ctrl.appendChild(dot);
      ctrl.appendChild(statusTxt);
      ctrl.appendChild(toggleBtn);
      secEl.appendChild(ctrl);
    }

    if (bg.overlayOpacity) {
      const ov = document.createElement('div');
      ov.className = 'canvas-section-overlay';
      ov.style.backgroundColor = bg.overlayColor || '#000000';
      ov.style.opacity = String(bg.overlayOpacity);
      secEl.appendChild(ov);
    }

    if (flt.shadow === 'soft') secEl.style.boxShadow = '0 10px 30px rgba(0,0,0,0.12)';
    else if (flt.shadow === 'deep') secEl.style.boxShadow = '0 20px 50px rgba(0,0,0,0.3)';
    else if (flt.shadow === 'inset') secEl.style.boxShadow = 'inset 0 0 80px rgba(0,0,0,0.45)';

    const badge = document.createElement('div');
    badge.className = 'canvas-section-badge';
    badge.innerHTML = `<span>${sec.name || `Sección ${sIdx + 1}`}</span>
      <button type="button" data-sa="up" title="Subir sección">↑</button>
      <button type="button" data-sa="down" title="Bajar sección">↓</button>
      <button type="button" data-sa="del" title="Eliminar sección">✕</button>`;
    badge.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      e.stopPropagation();
      if (b.dataset.sa === 'up') store.moveSection(sIdx, sIdx - 1);
      if (b.dataset.sa === 'down') store.moveSection(sIdx, sIdx + 1);
      if (b.dataset.sa === 'del') store.deleteSection(sec.id);
    });
    secEl.appendChild(badge);

    const bodyEl = document.createElement('div');
    const isCols = sec.layoutMode === 'columns' && state.previewMode !== 'mobile';
    bodyEl.className = `canvas-section-body ${isCols ? 'is-columns' : 'is-free'}`;

    if (isCols) {
      const cols = sec.columns || 2;
      bodyEl.style.gridTemplateColumns = `repeat(${cols}, minmax(0, 1fr))`;
      bodyEl.style.gap = sec.columnGap || '16px';
      const slotEls = Array.from({ length: cols }, (_, cIdx) => {
        const slot = document.createElement('div');
        slot.className = 'canvas-column-slot';
        slot.addEventListener('dragover', (e) => { e.preventDefault(); slot.classList.add('drag-over'); });
        slot.addEventListener('dragleave', () => slot.classList.remove('drag-over'));
        slot.addEventListener('drop', (e) => {
          e.preventDefault();
          e.stopPropagation();
          slot.classList.remove('drag-over');
          const newType = e.dataTransfer.getData('application/x-block-type');
          const moveId = e.dataTransfer.getData('application/x-move-block');
          if (newType) store.addBlock(newType, { sectionId: sec.id, columnIndex: cIdx });
          else if (moveId) store.moveBlockToSection(moveId, sec.id, { columnIndex: cIdx });
        });
        bodyEl.appendChild(slot);
        return slot;
      });
      sec.blocks.forEach((b) => {
        const colIdx = Math.min(cols - 1, Math.max(0, b.frame?.columnIndex || 0));
        slotEls[colIdx].appendChild(createBlockElement(b, sec, state, bodyEl));
      });
    } else {
      bodyEl.style.minHeight = sec.height || '420px';
      sec.blocks.forEach((b) => bodyEl.appendChild(createBlockElement(b, sec, state, bodyEl)));

      // Soltar desde paleta en posición exacta x,y
      secEl.addEventListener('dragover', (e) => e.preventDefault());
      secEl.addEventListener('drop', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const rect = bodyEl.getBoundingClientRect();
        const sc = currentViewportScale || 1;
        const x = Math.max(0, Math.round((e.clientX - rect.left) / sc - 120));
        const y = Math.max(0, Math.round((e.clientY - rect.top) / sc - 20));
        const newType = e.dataTransfer.getData('application/x-block-type');
        const moveId = e.dataTransfer.getData('application/x-move-block');
        if (newType) store.addBlock(newType, { sectionId: sec.id, x, y });
        else if (moveId) store.moveBlockToSection(moveId, sec.id, { x, y });
      });
    }

    secEl.appendChild(bodyEl);

    // Handle para cambiar altura de sección
    const resizeH = document.createElement('div');
    resizeH.className = 'section-resize-bottom';
    resizeH.title = 'Arrastra para ajustar altura de la sección';
    resizeH.addEventListener('mousedown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const startY = e.clientY;
      const startH = secEl.offsetHeight;
      const sc = currentViewportScale || 1;
      const onMove = (ev) => {
        const nextH = Math.max(180, Math.round(startH + (ev.clientY - startY) / sc));
        secEl.style.minHeight = `${nextH}px`;
        if (!isCols) bodyEl.style.minHeight = `${nextH}px`;
        store.updateSection(sec.id, { height: `${nextH}px` }, 'handle');
        updateViewportScale();
      };
      const onUp = () => { window.removeEventListener('mousemove', onMove); window.removeEventListener('mouseup', onUp); };
      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
    });
    secEl.appendChild(resizeH);

    secEl.addEventListener('click', (e) => {
      e.stopPropagation();
      store.selectSection(sec.id);
    });

    canvasEl.appendChild(secEl);
    canvasEl.appendChild(makeSectionDropZone(sIdx + 1));
  });
}

function renderGlobalAudioBar(state) {
  document.querySelectorAll('.wb-global-audio-bar').forEach((n) => n.remove());
  const ga = state.globalAudio;
  if (!ga?.enabled || ga.playerMode === 'hidden' || ga.showPlayer === false) return;

  const bar = document.createElement('div');
  const isLeft = ga.position === 'bottom-left';
  const mode = ga.playerMode || 'minimizable';
  const modeCls = mode === 'slide' ? 'mode-slide' : mode === 'toggle' ? 'mode-toggle' : '';
  const collapsedCls = globalAudioCollapsed ? (mode === 'toggle' ? 'is-hidden-window' : 'is-minimized') : '';
  bar.className = `wb-global-audio-bar ${isLeft ? 'pos-left' : ''} ${modeCls} ${collapsedCls}`;

  const getBtnText = (collapsed) => {
    if (collapsed) return '🎵';
    if (mode === 'slide') return isLeft ? '◀' : '▶';
    if (mode === 'toggle') return '✕';
    return '—';
  };

  const toggleBtn = document.createElement('button');
  toggleBtn.type = 'button';
  toggleBtn.className = 'wb-ga-toggle-btn';
  toggleBtn.textContent = getBtnText(globalAudioCollapsed);
  toggleBtn.title = globalAudioCollapsed ? 'Mostrar reproductor' : 'Minimizar / Ocultar';
  toggleBtn.addEventListener('click', () => {
    globalAudioCollapsed = !globalAudioCollapsed;
    bar.classList.toggle(mode === 'toggle' ? 'is-hidden-window' : 'is-minimized', globalAudioCollapsed);
    toggleBtn.textContent = getBtnText(globalAudioCollapsed);
  });

  const body = document.createElement('div');
  body.className = 'wb-ga-body';

  const cleanTitle = String(ga.title || '').replace(/🎵/g, '').trim();
  if (cleanTitle) {
    const titleSpan = document.createElement('span');
    titleSpan.textContent = cleanTitle;
    body.appendChild(titleSpan);
  }

  const aud = document.createElement('audio');
  aud.id = 'editor-global-audio-el';
  aud.src = ga.url || '';
  aud.controls = true;
  aud.loop = Boolean(ga.loop);
  aud.volume = Math.max(0, Math.min(1, ga.volume ?? 0.45));
  aud.style.height = '26px';
  aud.style.width = '180px';
  aud.style.flexShrink = '0';

  body.appendChild(aud);
  bar.appendChild(toggleBtn);
  bar.appendChild(body);
  document.body.appendChild(bar);
}

function renderCanvas(state) {
  const activePage = store.getActivePage();
  const isMobile = state.previewMode === 'mobile';
  siteFrameEl.classList.toggle('is-mobile', isMobile);
  siteFrameEl.style.backgroundColor = activePage?.background || '#ffffff';
  viewportGuidesEl.style.display = state.showGuides && !isMobile ? 'flex' : 'none';
  viewportShellEl.classList.toggle('no-rulers', !state.showRulers);
  pageBgInput.value = activePage?.background || '#ffffff';

  pageBarEl.innerHTML = `
    <span>Editando: <strong>${activePage?.title || 'Página'}</strong> ${activePage?.isHome ? '(Principal)' : ''}</span>
    <div style="display:flex;gap:6px;">
      <button type="button" id="quick-edit-nav">Navbar</button>
      ${activePage?.isHome ? '<button type="button" id="quick-edit-banner">Banner</button>' : ''}
    </div>
  `;
  document.getElementById('quick-edit-nav').addEventListener('click', (e) => { e.stopPropagation(); store.selectBlock('navbar'); });
  const qBan = document.getElementById('quick-edit-banner');
  if (qBan) qBan.addEventListener('click', (e) => { e.stopPropagation(); store.selectBlock('banner'); });

  renderNavbarPreview(state);
  renderBannerPreview(state);
  renderSections(state, activePage);
  renderGlobalAudioBar(state);
  updateViewportScale();
}

// --- Eventos globales ---
siteTitleInput.addEventListener('input', (e) => store.setSiteMeta({ siteTitle: e.target.value }));
pageBgInput.addEventListener('input', (e) => store.setSiteMeta({ pageBackground: e.target.value }));

document.querySelectorAll('[data-rail]').forEach((btn) => {
  btn.addEventListener('click', () => store.setLeftRailTab(btn.dataset.rail));
});

document.getElementById('rtab-style').addEventListener('click', () => store.setRightInspectorTab('style'));
document.getElementById('rtab-animator').addEventListener('click', () => store.setRightInspectorTab('animator'));
document.getElementById('rtab-sound').addEventListener('click', () => store.setRightInspectorTab('sound'));

document.getElementById('btn-desktop').addEventListener('click', () => store.setPreviewMode('desktop'));
document.getElementById('btn-mobile').addEventListener('click', () => store.setPreviewMode('mobile'));
document.getElementById('btn-guides').addEventListener('click', () => store.toggleGuides());
document.getElementById('btn-rulers').addEventListener('click', () => store.toggleRulers());
document.getElementById('btn-snap').addEventListener('click', () => store.toggleSnap());
document.getElementById('btn-resize-sym').addEventListener('click', () => store.toggleResizeSymmetric());
document.getElementById('btn-undo').addEventListener('click', () => store.undo());
document.getElementById('btn-redo').addEventListener('click', () => store.redo());

document.getElementById('animator-dock')?.addEventListener('mousedown', () => { animatorDockFocused = true; });
canvasAreaEl?.addEventListener('mousedown', () => { animatorDockFocused = false; });
inspectorEl?.addEventListener('mousedown', () => { animatorDockFocused = false; });

window.addEventListener('keydown', (e) => {
  const tag = e.target?.tagName;
  const inpType = e.target?.type;
  const isTextField = (tag === 'INPUT' && !['range', 'color', 'checkbox', 'radio', 'button', 'file'].includes(inpType)) || tag === 'TEXTAREA' || e.target?.isContentEditable;
  const isTyping = isTextField || tag === 'SELECT';
  const mod = e.ctrlKey || e.metaKey;
  const key = e.key.toLowerCase();

  if (mod && key === 'z' && !e.shiftKey && !isTextField) {
    e.preventDefault();
    store.undo();
    return;
  }
  if (mod && ((key === 'z' && e.shiftKey) || key === 'y') && !isTextField) {
    e.preventDefault();
    store.redo();
    return;
  }

  if (mod && key === 's') {
    e.preventDefault();
    document.getElementById('btn-save-project')?.click();
    return;
  }
  if (mod && key === 'e') {
    e.preventDefault();
    document.getElementById('btn-export')?.click();
    return;
  }
  if (mod && key === 'o') {
    e.preventDefault();
    document.getElementById('btn-open-project')?.click();
    return;
  }
  if (e.key === 'Escape') {
    const openModal = document.querySelector('.modal-backdrop:not(.hidden)');
    if (openModal) {
      openModal.classList.add('hidden');
    } else if (!isTyping) {
      store.selectBlock(null);
    }
    return;
  }
  if (isTyping) return;

  if (animatorDockFocused && handleAnimatorKeydown(e)) {
    return;
  }

  const sel = store.state.selectedId;
  const isBlock = sel && sel !== 'navbar' && sel !== 'banner' && !String(sel).startsWith('sec:');

  if (mod && key === 'c' && isBlock) {
    const blk = store.getSelectedBlock();
    if (blk) {
      e.preventDefault();
      blockClipboard = { block: structuredClone(blk), isCut: false };
      showToast('Elemento copiado.');
    }
    return;
  }
  if (mod && key === 'x' && isBlock) {
    const blk = store.getSelectedBlock();
    if (blk) {
      e.preventDefault();
      blockClipboard = { block: structuredClone(blk), isCut: true };
      store.deleteBlock(sel);
      showToast('Elemento cortado.');
    }
    return;
  }
  if (mod && key === 'v' && blockClipboard?.block) {
    e.preventDefault();
    store.pasteBlock(blockClipboard.block, blockClipboard.isCut ? 0 : 20);
    blockClipboard.isCut = false;
    showToast('Elemento pegado.');
    return;
  }
  if (mod && key === 'd' && isBlock) {
    e.preventDefault();
    store.duplicateBlock(sel);
    return;
  }
  if (e.key === 'Delete' && isBlock) {
    e.preventDefault();
    store.deleteBlock(sel);
    return;
  }
  if (isBlock && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
    const loc = store.findBlockLocation(sel);
    if (loc && loc.section.layoutMode === 'free') {
      e.preventDefault();
      const step = e.shiftKey ? 10 : 1;
      const fx = loc.block.frame?.x || 0;
      const fy = loc.block.frame?.y || 0;
      if (e.key === 'ArrowLeft') store.updateBlock(sel, { frame: { x: fx - step } });
      if (e.key === 'ArrowRight') store.updateBlock(sel, { frame: { x: fx + step } });
      if (e.key === 'ArrowUp') store.updateBlock(sel, { frame: { y: fy - step } });
      if (e.key === 'ArrowDown') store.updateBlock(sel, { frame: { y: fy + step } });
    }
  }
});
document.getElementById('btn-animator-dock').addEventListener('click', () => store.toggleAnimatorDock());

document.getElementById('btn-preview').addEventListener('click', () => {
  const { standaloneHtml } = generateSiteCode(store.state);
  const blob = new Blob([standaloneHtml], { type: 'text/html' });
  window.open(URL.createObjectURL(blob), '_blank');
});

document.getElementById('btn-export').addEventListener('click', () => {
  const { html, css } = generateSiteCode(store.state);
  exportHtmlPre.textContent = html;
  exportCssPre.textContent = css;
  exportModal.classList.add('is-open');
});
document.getElementById('btn-close-modal').addEventListener('click', () => exportModal.classList.remove('is-open'));

function downloadFile(filename, content, mime) {
  const blob = new Blob([content], { type: mime });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
}

document.getElementById('btn-download-html').addEventListener('click', () => downloadFile('index.html', generateSiteCode(store.state).html, 'text/html'));
document.getElementById('btn-download-css').addEventListener('click', () => downloadFile('styles.css', generateSiteCode(store.state).css, 'text/css'));

document.getElementById('btn-new-project').addEventListener('click', () => {
  if (confirm('¿Crear un proyecto nuevo? Se reemplazará el proyecto actual en pantalla.')) {
    clearFileAssociation();
    store.resetProject();
    setUnsaved(false);
  }
});

const importFileInput = document.getElementById('import-file-input');

document.getElementById('btn-open-project').addEventListener('click', () => {
  openExistingProject(
    (project, fname) => {
      globalAudioCollapsed = Boolean(project.globalAudio?.startCollapsed);
      store.loadProjectState(project, `Proyecto "${project.siteTitle || fname}" abierto correctamente.`);
      saveToLocalStorage(store.state);
      setUnsaved(false);
    },
    (err) => {
      showToast(err.message || 'No se pudo abrir el archivo.');
      alert(err.message || 'No se pudo abrir el archivo.');
    },
    importFileInput
  );
});

document.getElementById('btn-save-project').addEventListener('click', () => {
  triggerSmartSave(
    store.state,
    () => setUnsaved(false),
    (msg) => showToast(msg)
  );
});

document.getElementById('btn-import-project').addEventListener('click', () => { importFileInput.value = ''; importFileInput.click(); });
importFileInput.addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    clearFileAssociation();
    const project = parseImportedContent(file.name, await file.text());
    globalAudioCollapsed = Boolean(project.globalAudio?.startCollapsed);
    store.loadProjectState(project, `Proyecto "${project.siteTitle || file.name}" importado correctamente.`);
    saveToLocalStorage(store.state);
    setUnsaved(false);
  } catch (err) {
    showToast(err.message || 'No se pudo importar el archivo.');
    alert(err.message || 'No se pudo importar el archivo.');
  }
});

// Inicialización
if (!document.getElementById('wb-page-trans-styles')) {
  const st = document.createElement('style');
  st.id = 'wb-page-trans-styles';
  st.textContent = getPageTransitionCss();
  document.head.appendChild(st);
}

window.addEventListener('wb:preview-page-transition', (ev) => {
  const page = store.state.pages.find((p) => p.id === ev.detail?.pageId) || store.getActivePage();
  if (!page) return;
  const tr = page.transition || { affectMode: 'pageAndElements', enterEffect: 'fade', exitEffect: 'same', durationMs: 650 };
  const dur = Math.max(150, Number(tr.durationMs ?? 650));
  const enterEff = tr.enterEffect || 'fade';
  const exitEff = tr.exitEffect && tr.exitEffect !== 'same' ? tr.exitEffect : enterEff;
  const target = document.getElementById('canvas');
  const animateBlocks = (phase) => {
    if (tr.affectMode === 'pageOnly') return;
    document.querySelectorAll('.canvas-block').forEach((el) => {
      const blk = store.findBlockLocation(el.dataset.id)?.block;
      const a = blk?.animation;
      if (!a || a.mode !== 'presets') return;
      const trig = a.presetTrigger || 'onEnter';
      const shouldRun = phase === 'enter' ? (trig === 'onEnter' || trig === 'both') : (trig === 'onExit' || trig === 'both');
      if (!shouldRun) return;
      const effs = phase === 'exit' ? (a.exitEffects || ['fade']) : (a.enterEffects || ['fade']);
      const animEl = el.querySelector('.block-anim-layer') || el;
      const p = playElementPresetPreview(animEl, effs, phase, { durationMs: a.presetDurationMs ?? 650, delayMs: phase === 'enter' ? (a.enterDelayMs ?? 0) : 0, distance: a.slideDistance ?? 60, effectParams: a.effectParams || {} });
      if (p && phase === 'exit') p.onfinish = () => p.cancel();
    });
  };
  if (tr.affectMode === 'elementsOnly' || (enterEff === 'none' && exitEff === 'none')) {
    animateBlocks('exit');
    setTimeout(() => animateBlocks('enter'), Math.min(350, Math.round(dur * 0.45)));
    return;
  }
  animateBlocks('exit');
  if (target) {
    target.style.animation = exitEff !== 'none' ? `wbPgExit-${exitEff} ${Math.round(dur * 0.5)}ms ease forwards` : '';
    setTimeout(() => {
      target.style.animation = enterEff !== 'none' ? `wbPgEnter-${enterEff} ${dur}ms ease forwards` : '';
      animateBlocks('enter');
      setTimeout(() => { target.style.animation = ''; }, dur + 50);
    }, exitEff !== 'none' ? Math.round(dur * 0.5) : 30);
  }
});

ensureSvgPixelFilters();
setupSidebarResizers();
try {
  const savedLocal = loadFromLocalStorage();
  if (savedLocal) {
    globalAudioCollapsed = Boolean(savedLocal.globalAudio?.startCollapsed);
    store.loadProjectState(savedLocal);
  }
} catch (err) {
  console.error('Error al restaurar el autoguardado local:', err);
  try {
    localStorage.removeItem('webbuilder_studio_v2_autosave');
  } catch { /* ignore */ }
}
setUnsaved(false);

let editorSmoothRaf = 0;
function updateCanvasAnimPreviewInPlace(state, useSmooth = false) {
  const pageSpan = store.getActivePageScrollSpan();
  const smoothOn = useSmooth && state.scrollConfig?.smoothAnimation !== false;
  const fac = Math.max(0.05, Math.min(0.45, Number(state.scrollConfig?.smoothFactor ?? 0.14)));
  let needsMore = false;

  document.querySelectorAll('.canvas-block').forEach((wrapEl) => {
    const loc = store.findBlockLocation(wrapEl.dataset.id);
    const block = loc?.block;
    const animLayer = wrapEl.querySelector('.block-anim-layer');
    if (!block || !animLayer) return;
    const mode = block.animation?.mode;
    if (!state.animatorDockOpen || !['scrollProgress', 'loop', 'onEnter'].includes(mode)) return;

    const isSp = mode === 'scrollProgress';
    const progVal = isSp
      ? (state.animatorScrollPx ?? Math.round((state.animatorScrollPct / 100) * pageSpan))
      : (state.animatorScrollPct ?? 0);
    const target = interpolateKeyframes(block.animation.keyframes, progVal, isSp ? { isScrollPx: true, pageScrollSpan: pageSpan } : {});
    if (!smoothOn) {
      wrapEl._wbSm = { ...target };
      applyKeyframeToElement(animLayer, target, block.rotation || 0);
      return;
    }
    const cur = wrapEl._wbSm || { ...target };
    const keys = ['x', 'y', 'scale', 'rotate', 'opacity', 'blur'];
    keys.forEach((k) => {
      const def = k === 'scale' || k === 'opacity' ? 1 : 0;
      const tv = target[k] ?? def;
      const cv = cur[k] ?? def;
      const diff = tv - cv;
      if (Math.abs(diff) > 0.01) {
        cur[k] = cv + diff * fac;
        needsMore = true;
      } else {
        cur[k] = tv;
      }
    });
    wrapEl._wbSm = cur;
    applyKeyframeToElement(animLayer, cur, block.rotation || 0);
  });

  if (needsMore) {
    cancelAnimationFrame(editorSmoothRaf);
    editorSmoothRaf = requestAnimationFrame(() => updateCanvasAnimPreviewInPlace(store.state, true));
  }
}

let autoSaveTimer = null;
canvasAreaEl?.addEventListener('scroll', () => {
  const st = store.state;
  if (!st.animatorDockOpen) return;
  const blk = store.getSelectedBlock();
  if (blk?.animation?.mode !== 'scrollProgress') return;
  const pageSpan = store.getActivePageScrollSpan();
  const maxArea = Math.max(1, canvasAreaEl.scrollHeight - canvasAreaEl.clientHeight);
  const sc = currentViewportScale || 1;
  const realScrollPx = Math.min(pageSpan, Math.round(canvasAreaEl.scrollTop / sc));
  const ratio = pageSpan > 0 ? Math.max(0, Math.min(1, realScrollPx / pageSpan)) : (canvasAreaEl.scrollTop / maxArea);
  const nextPx = Math.round(ratio * pageSpan);
  st.animatorScrollPx = nextPx;
  st.animatorScrollPct = Math.round(ratio * 100);
  syncAnimatorPlayheadInPlace(ratio * 100, nextPx, 'px');
  updateCanvasAnimPreviewInPlace(st, true);
}, { passive: true });

store.subscribe((state, reason, payload) => {
  if (payload?.toast) showToast(payload.toast);
  if (siteTitleInput.value !== state.siteTitle) siteTitleInput.value = state.siteTitle;

  if (reason === 'audioVol') {
    const aud = document.getElementById('editor-global-audio-el');
    if (aud) aud.volume = Math.max(0, Math.min(1, state.globalAudio?.volume ?? 0.45));
  } else if (reason === 'animPreview') {
    updateCanvasAnimPreviewInPlace(state, false);
  } else if (reason !== 'handle') {
    renderCanvas(state);
  }
  if (reason === 'selection' || reason === 'structure' || reason === 'preset' || reason === 'tab' || reason === 'init' || reason === 'history') {
    renderLeftPanel(leftPanelEl, state);
    renderRightPanel(inspectorEl, state);
    renderAnimatorDock(animatorDockContentEl, state);
  }
  const uBtn = document.getElementById('btn-undo');
  const rBtn = document.getElementById('btn-redo');
  if (uBtn) uBtn.disabled = !store.canUndo();
  if (rBtn) rBtn.disabled = !store.canRedo();

  workspaceEl.classList.toggle('is-left-collapsed', !state.leftRailTab);
  document.querySelectorAll('[data-rail]').forEach((b) => b.classList.toggle('is-active', b.dataset.rail === state.leftRailTab));
  document.getElementById('rtab-style').classList.toggle('is-active', state.rightInspectorTab === 'style');
  document.getElementById('rtab-animator').classList.toggle('is-active', state.rightInspectorTab === 'animator');
  document.getElementById('rtab-sound').classList.toggle('is-active', state.rightInspectorTab === 'sound');
  document.getElementById('btn-desktop').classList.toggle('is-active', state.previewMode === 'desktop');
  document.getElementById('btn-mobile').classList.toggle('is-active', state.previewMode === 'mobile');
  document.getElementById('btn-guides').classList.toggle('is-active', state.showGuides);
  document.getElementById('btn-rulers').classList.toggle('is-active', state.showRulers);
  document.getElementById('btn-snap').classList.toggle('is-active', state.snapEnabled);
  document.getElementById('btn-resize-sym').classList.toggle('is-active', Boolean(state.resizeSymmetric));
  document.getElementById('btn-animator-dock').classList.toggle('is-active', state.animatorDockOpen);

  if (reason !== 'init' && reason !== 'view' && reason !== 'selection' && reason !== 'tab' && reason !== 'animPreview') {
    setUnsaved(true);
    clearTimeout(autoSaveTimer);
    autoSaveTimer = setTimeout(() => saveToLocalStorage(state), 300);
  }
});
store.notify('init');
