import {
  createBlock,
  createButtonItem,
  createDefaultBanner,
  createDefaultGlobalAudio,
  createDefaultNavbar,
  createDefaultScrollConfig,
  createPage,
  createSection,
  normalizePage,
  slugify,
} from './schema.js';

/**
 * Estado centralizado de WebBuilder Studio v2 (Secciones, Modo Libre/Columnas, Capas, Animator y Sonidos).
 */
class EditorStore {
  constructor() {
    const homePage = createPage({ title: 'Inicio', isHome: true, withDefaults: true });
    const aboutPage = createPage({ title: 'Sobre nosotros', parentId: null, isHome: false });
    const teamSubPage = createPage({ title: 'Equipo', parentId: aboutPage.id, isHome: false });

    this.state = {
      siteTitle: 'Mi Sitio Web',
      pages: [homePage, aboutPage, teamSubPage],
      activePageId: homePage.id,
      navbar: createDefaultNavbar(),
      banner: createDefaultBanner(),
      globalAudio: createDefaultGlobalAudio(),
      scrollConfig: createDefaultScrollConfig(),
      selectedId: null, // blockId | 'sec:<id>' | 'navbar' | 'banner' | null
      selectedSectionId: homePage.sections[0].id,
      selectedButtonIndex: 0,
      cropModeBlockId: null,
      leftRailTab: 'add', // 'add' | 'layers' | 'pages' | 'audio'
      rightInspectorTab: 'style', // 'style' | 'animator' | 'sound'
      animatorDockOpen: false,
      animatorScrollPct: 50,
      animatorScrollPx: 400,
      previewMode: 'desktop',
      showGuides: true,
      showRulers: true,
      snapEnabled: true,
      resizeSymmetric: false,
    };
    this.listeners = new Set();
    this.undoStack = [];
    this.redoStack = [];
    this._historyTimer = null;
    this._lastSnapshot = this.createSnapshot();
  }

  createSnapshot() {
    return JSON.stringify({
      siteTitle: this.state.siteTitle,
      pages: this.state.pages,
      activePageId: this.state.activePageId,
      navbar: this.state.navbar,
      banner: this.state.banner,
      globalAudio: this.state.globalAudio,
      scrollConfig: this.state.scrollConfig,
      selectedId: this.state.selectedId,
      selectedSectionId: this.state.selectedSectionId,
    });
  }

  _commitHistoryNow(notifyButtons = false) {
    if (this._historyTimer) {
      clearTimeout(this._historyTimer);
      this._historyTimer = null;
    }
    const cur = this.createSnapshot();
    if (cur !== this._lastSnapshot) {
      this.undoStack.push(this._lastSnapshot);
      if (this.undoStack.length > 60) this.undoStack.shift();
      this.redoStack = [];
      this._lastSnapshot = cur;
      if (notifyButtons) {
        for (const fn of this.listeners) fn(this.state, 'view', null);
      }
    }
  }

  _applySnapshot(snapStr) {
    const snap = JSON.parse(snapStr);
    this.state.siteTitle = snap.siteTitle || 'Mi Sitio Web';
    this.state.pages = (snap.pages || []).map(normalizePage);
    this.state.activePageId = this.state.pages.some((p) => p.id === snap.activePageId)
      ? snap.activePageId
      : this.state.pages[0]?.id;
    this.state.navbar = snap.navbar;
    this.state.banner = snap.banner;
    this.state.globalAudio = snap.globalAudio;
    this.state.scrollConfig = { ...createDefaultScrollConfig(), ...(snap.scrollConfig || {}) };
    this.state.selectedId = snap.selectedId ?? null;
    this.state.selectedSectionId = snap.selectedSectionId ?? this.state.pages[0]?.sections?.[0]?.id ?? null;
    this._lastSnapshot = snapStr;
  }

  canUndo() {
    return this.undoStack.length > 0 || this.createSnapshot() !== this._lastSnapshot;
  }

  canRedo() {
    return this.redoStack.length > 0;
  }

  undo() {
    this._commitHistoryNow(false);
    if (!this.undoStack.length) return false;
    const prev = this.undoStack.pop();
    this.redoStack.push(this.createSnapshot());
    this._applySnapshot(prev);
    this.notify('history', { toast: 'Deshecho (Ctrl+Z)' });
    return true;
  }

  redo() {
    if (!this.redoStack.length) return false;
    const next = this.redoStack.pop();
    this.undoStack.push(this.createSnapshot());
    this._applySnapshot(next);
    this.notify('history', { toast: 'Rehecho' });
    return true;
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  notify(reason = 'update', payload = null) {
    if (reason === 'structure' || reason === 'preset' || reason === 'pageMeta') {
      this._commitHistoryNow(false);
    } else if (!['init', 'view', 'selection', 'tab', 'history'].includes(reason)) {
      if (this._historyTimer) clearTimeout(this._historyTimer);
      this._historyTimer = setTimeout(() => this._commitHistoryNow(true), 350);
    }
    for (const fn of this.listeners) fn(this.state, reason, payload);
  }

  getActivePage() {
    return this.state.pages.find((p) => p.id === this.state.activePageId) || this.state.pages[0];
  }

  findBlockLocation(blockId) {
    const page = this.getActivePage();
    if (!page) return null;
    for (let sIdx = 0; sIdx < page.sections.length; sIdx++) {
      const sec = page.sections[sIdx];
      const bIdx = sec.blocks.findIndex((b) => b.id === blockId);
      if (bIdx !== -1) {
        return { page, section: sec, sectionIndex: sIdx, block: sec.blocks[bIdx], blockIndex: bIdx };
      }
    }
    return null;
  }

  getSelectedBlock() {
    if (!this.state.selectedId) return null;
    return this.findBlockLocation(this.state.selectedId)?.block || null;
  }

  getSelectedSection() {
    const page = this.getActivePage();
    if (!page) return null;
    if (this.state.selectedId?.startsWith('sec:')) {
      const id = this.state.selectedId.slice(4);
      return page.sections.find((s) => s.id === id) || null;
    }
    if (this.state.selectedSectionId) {
      return page.sections.find((s) => s.id === this.state.selectedSectionId) || page.sections[0] || null;
    }
    return page.sections[0] || null;
  }

  setLeftRailTab(tab) {
    this.state.leftRailTab = this.state.leftRailTab === tab ? null : tab;
    this.notify('tab');
  }

  setRightInspectorTab(tab) {
    this.state.rightInspectorTab = tab;
    this.notify('tab');
  }

  toggleAnimatorDock(force = null) {
    this.state.animatorDockOpen = typeof force === 'boolean' ? force : !this.state.animatorDockOpen;
    this.notify('tab');
  }

  setAnimatorScrollPct(pct) {
    this.state.animatorScrollPct = Math.max(0, Math.min(100, Number(pct) || 0));
    this.notify('animPreview');
  }

  selectBlock(id, buttonIndex = 0) {
    this.state.selectedId = id;
    this.state.selectedButtonIndex = buttonIndex;
    if (id && !id.startsWith('sec:') && id !== 'navbar' && id !== 'banner') {
      const loc = this.findBlockLocation(id);
      if (loc) this.state.selectedSectionId = loc.section.id;
    } else if (id?.startsWith('sec:')) {
      this.state.selectedSectionId = id.slice(4);
    }
    if (this.state.cropModeBlockId && this.state.cropModeBlockId !== id) {
      this.state.cropModeBlockId = null;
    }
    this.notify('selection');
  }

  selectSection(sectionId) {
    this.state.selectedSectionId = sectionId;
    this.state.selectedId = `sec:${sectionId}`;
    this.state.cropModeBlockId = null;
    this.notify('selection');
  }

  selectButtonInBlock(buttonIndex) {
    this.state.selectedButtonIndex = buttonIndex;
    this.notify('selection');
  }

  toggleCropMode(blockId) {
    this.state.cropModeBlockId = this.state.cropModeBlockId === blockId ? null : blockId;
    if (this.state.cropModeBlockId) {
      this.state.selectedId = blockId;
    }
    this.notify('selection');
  }

  // --- Páginas y Subpáginas ---
  setActivePage(pageId) {
    if (!this.state.pages.some((p) => p.id === pageId)) return;
    this.state.activePageId = pageId;
    const page = this.getActivePage();
    this.state.selectedSectionId = page?.sections?.[0]?.id || null;
    this.state.selectedId = null;
    this.state.selectedButtonIndex = 0;
    this.notify('structure');
  }

  addPage(parentId = null, title = null) {
    const count = this.state.pages.length + 1;
    const page = createPage({
      title: title || (parentId ? `Subpágina ${count}` : `Página ${count}`),
      parentId,
      isHome: false,
    });
    this.state.pages.push(page);
    this.state.activePageId = page.id;
    this.state.selectedSectionId = page.sections[0].id;
    this.state.selectedId = null;
    this.notify('structure');
    return page;
  }

  renamePage(pageId, title) {
    const page = this.state.pages.find((p) => p.id === pageId);
    if (!page) return;
    page.title = title;
    if (!page.isHome) page.slug = `${slugify(title)}-${page.id.slice(-4)}`;
    this.notify('pageMeta');
  }

  updatePageTransition(pageId, patch, reason = 'prop') {
    const page = this.state.pages.find((p) => p.id === pageId);
    if (!page) return;
    page.transition = { ...(page.transition || {}), ...patch };
    this.notify(reason);
  }

  setHomePage(pageId) {
    const target = this.state.pages.find((p) => p.id === pageId);
    if (!target) return;
    this.state.pages.forEach((p) => {
      p.isHome = p.id === pageId;
      if (p.isHome) {
        p.parentId = null;
        p.slug = 'index';
      } else if (p.slug === 'index') {
        p.slug = `${slugify(p.title)}-${p.id.slice(-4)}`;
      }
    });
    this.notify('structure');
  }

  isDescendant(potentialChildId, ancestorId) {
    let curr = this.state.pages.find((p) => p.id === potentialChildId);
    while (curr && curr.parentId) {
      if (curr.parentId === ancestorId) return true;
      curr = this.state.pages.find((p) => p.id === curr.parentId);
    }
    return false;
  }

  movePage(pageId, newParentId) {
    const page = this.state.pages.find((p) => p.id === pageId);
    if (!page || page.id === newParentId) return false;
    if (newParentId && this.isDescendant(newParentId, pageId)) return false;
    if (page.isHome && newParentId !== null) return false;
    if (page.parentId === newParentId) return false;

    const hadParent = Boolean(page.parentId);
    page.parentId = newParentId;
    const msg = newParentId
      ? 'Subpágina movida: se actualizó su ubicación en el menú desplegable. Revisa los enlaces si cambiaste la jerarquía.'
      : hadParent
        ? 'Página separada al nivel principal: aparecerá como sección independiente.'
        : 'Jerarquía de página actualizada.';
    this.notify('structure', { toast: msg });
    return true;
  }

  deletePage(pageId) {
    if (this.state.pages.length <= 1) return;
    const target = this.state.pages.find((p) => p.id === pageId);
    if (!target) return;
    this.state.pages.forEach((p) => {
      if (p.parentId === pageId) p.parentId = target.parentId;
    });
    this.state.pages = this.state.pages.filter((p) => p.id !== pageId);
    if (target.isHome && this.state.pages.length > 0) {
      this.state.pages[0].isHome = true;
      this.state.pages[0].parentId = null;
      this.state.pages[0].slug = 'index';
    }
    if (this.state.activePageId === pageId) {
      this.state.activePageId = this.state.pages[0].id;
      this.state.selectedId = null;
    }
    this.notify('structure');
  }

  // --- Secciones ---
  addSection(insertIndex = null, options = {}) {
    const page = this.getActivePage();
    if (!page) return null;
    const sec = createSection({
      name: options.name || `Sección ${page.sections.length + 1}`,
      layoutMode: options.layoutMode || 'free',
      columns: options.columns || 2,
      blocks: options.blocks || [],
    });
    if (insertIndex === null || insertIndex < 0 || insertIndex > page.sections.length) {
      page.sections.push(sec);
    } else {
      page.sections.splice(insertIndex, 0, sec);
    }
    this.state.selectedSectionId = sec.id;
    this.state.selectedId = `sec:${sec.id}`;
    this.notify('structure');
    return sec;
  }

  updateSection(sectionId, patch, reason = 'prop') {
    const page = this.getActivePage();
    const sec = page?.sections.find((s) => s.id === sectionId);
    if (!sec) return;
    if (patch.background) {
      sec.background = { ...sec.background, ...patch.background };
      delete patch.background;
    }
    if (patch.filters) {
      sec.filters = { ...sec.filters, ...patch.filters };
      delete patch.filters;
    }
    Object.assign(sec, patch);
    this.notify(reason);
  }

  moveSection(fromIdx, toIdx) {
    const page = this.getActivePage();
    if (!page) return;
    if (fromIdx < 0 || toIdx < 0 || fromIdx >= page.sections.length || toIdx >= page.sections.length || fromIdx === toIdx) return;
    const [moved] = page.sections.splice(fromIdx, 1);
    page.sections.splice(toIdx, 0, moved);
    this.notify('structure');
  }

  deleteSection(sectionId) {
    const page = this.getActivePage();
    if (!page) return;
    page.sections = page.sections.filter((s) => s.id !== sectionId);
    if (page.sections.length === 0) {
      page.sections.push(createSection({ name: 'Sección 1' }));
    }
    if (this.state.selectedSectionId === sectionId) {
      this.state.selectedSectionId = page.sections[0].id;
      this.state.selectedId = null;
    }
    this.notify('structure');
  }

  // --- Bloques dentro de secciones ---
  addBlock(type, target = {}) {
    const page = this.getActivePage();
    if (!page) return null;

    let sec = null;
    if (target.createSectionAt !== undefined && target.createSectionAt !== null) {
      sec = createSection({
        name: `Sección ${page.sections.length + 1}`,
        layoutMode: 'free',
        columns: 2,
      });
      page.sections.splice(target.createSectionAt, 0, sec);
    } else if (target.sectionId) {
      sec = page.sections.find((s) => s.id === target.sectionId);
    }
    if (!sec) {
      sec = this.getSelectedSection() || page.sections[0] || this.addSection();
    }

    const maxZ = sec.blocks.reduce((m, b) => Math.max(m, b.frame?.zIndex || 1), 0);
    const block = createBlock(type, {
      x: target.x ?? 80 + (sec.blocks.length % 4) * 28,
      y: target.y ?? 28 + sec.blocks.length * 24,
      zIndex: maxZ + 1,
      columnIndex: target.columnIndex ?? 0,
    });
    sec.blocks.push(block);
    this.state.selectedSectionId = sec.id;
    this.state.selectedId = block.id;
    this.state.selectedButtonIndex = 0;
    this.notify('structure');
    return block;
  }

  updateBlock(id, patch, reason = 'prop') {
    const loc = this.findBlockLocation(id);
    if (!loc) return;
    const block = loc.block;
    if (patch.styles) {
      block.styles = { ...block.styles, ...patch.styles };
      delete patch.styles;
    }
    if (patch.layout) {
      block.layout = { ...block.layout, ...patch.layout };
      delete patch.layout;
    }
    if (patch.frame) {
      block.frame = { ...block.frame, ...patch.frame };
      delete patch.frame;
    }
    if (patch.imageAdjust) {
      block.imageAdjust = { ...(block.imageAdjust || {}), ...patch.imageAdjust };
      delete patch.imageAdjust;
    }
    if (patch.mask) {
      block.mask = { ...(block.mask || {}), ...patch.mask };
      delete patch.mask;
    }
    if (patch.animation) {
      const mergedEp = patch.animation.effectParams
        ? { ...(block.animation?.effectParams || {}), ...patch.animation.effectParams }
        : block.animation?.effectParams;
      block.animation = { ...(block.animation || {}), ...patch.animation };
      if (mergedEp) block.animation.effectParams = mergedEp;
      delete patch.animation;
    }
    if (patch.textAnimation) {
      block.textAnimation = { ...(block.textAnimation || {}), ...patch.textAnimation };
      delete patch.textAnimation;
    }
    if (patch.sound) {
      block.sound = { ...(block.sound || {}), ...patch.sound };
      delete patch.sound;
    }
    if (patch.effectConfig) {
      block.effectConfig = { ...(block.effectConfig || {}), ...patch.effectConfig };
      delete patch.effectConfig;
    }
    Object.assign(block, patch);
    this.notify(reason);
  }

  moveBlockToSection(blockId, targetSectionId, pos = {}) {
    const loc = this.findBlockLocation(blockId);
    const page = this.getActivePage();
    if (!loc || !page) return;

    let targetSec = null;
    if (pos.createSectionAt !== undefined && pos.createSectionAt !== null) {
      targetSec = createSection({ name: `Sección ${page.sections.length + 1}` });
      page.sections.splice(pos.createSectionAt, 0, targetSec);
    } else {
      targetSec = page.sections.find((s) => s.id === targetSectionId);
    }
    if (!targetSec) return;

    loc.section.blocks.splice(loc.blockIndex, 1);
    const maxZ = targetSec.blocks.reduce((m, b) => Math.max(m, b.frame?.zIndex || 1), 0);
    loc.block.frame = {
      ...loc.block.frame,
      x: pos.x ?? loc.block.frame.x,
      y: pos.y ?? loc.block.frame.y,
      columnIndex: pos.columnIndex ?? loc.block.frame.columnIndex ?? 0,
      zIndex: loc.section.id === targetSec.id ? loc.block.frame.zIndex : maxZ + 1,
    };
    targetSec.blocks.push(loc.block);
    this.state.selectedSectionId = targetSec.id;
    this.state.selectedId = loc.block.id;
    this.notify('structure');
  }

  setBlockLayerOrder(blockId, action) {
    const loc = this.findBlockLocation(blockId);
    if (!loc) return;
    const blocks = loc.section.blocks;
    const zVals = blocks.map((b) => b.frame?.zIndex || 1);
    const curr = loc.block.frame?.zIndex || 1;
    if (action === 'front') loc.block.frame.zIndex = Math.max(...zVals, 1) + 1;
    else if (action === 'back') loc.block.frame.zIndex = Math.max(1, Math.min(...zVals, 1) - 1);
    else if (action === 'up') loc.block.frame.zIndex = curr + 1;
    else if (action === 'down') loc.block.frame.zIndex = Math.max(1, curr - 1);
    this.notify('structure');
  }

  deleteBlock(id) {
    const loc = this.findBlockLocation(id);
    if (!loc) return;
    loc.section.blocks.splice(loc.blockIndex, 1);
    if (this.state.selectedId === id) {
      this.state.selectedId = null;
      this.state.selectedButtonIndex = 0;
    }
    this.notify('structure');
  }

  duplicateBlock(id) {
    const loc = this.findBlockLocation(id);
    if (!loc) return;
    const copy = structuredClone(loc.block);
    copy.id = `blk_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    if (copy.frame) {
      copy.frame.x = (copy.frame.x || 0) + 24;
      copy.frame.y = (copy.frame.y || 0) + 24;
      copy.frame.zIndex = (copy.frame.zIndex || 1) + 1;
    }
    loc.section.blocks.splice(loc.blockIndex + 1, 0, copy);
    this.state.selectedId = copy.id;
    this.notify('structure');
  }

  pasteBlock(templateBlock, offset = 20) {
    if (!templateBlock) return null;
    const page = this.getActivePage();
    if (!page || !page.sections?.length) return null;
    const sec = page.sections.find((s) => s.id === this.state.selectedSectionId) || page.sections[0];
    const copy = structuredClone(templateBlock);
    copy.id = `blk_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const maxZ = sec.blocks.reduce((m, b) => Math.max(m, b.frame?.zIndex || 1), 0);
    if (copy.frame) {
      copy.frame.x = (copy.frame.x || 0) + offset;
      copy.frame.y = (copy.frame.y || 0) + offset;
      copy.frame.zIndex = maxZ + 1;
    }
    sec.blocks.push(copy);
    this.state.selectedSectionId = sec.id;
    this.state.selectedId = copy.id;
    this.notify('structure');
    return copy;
  }

  getActivePageScrollSpan() {
    const page = this.getActivePage();
    if (!page) return 1000;
    const banHeightPreset = (b) => {
      if (!b?.enabled) return 0;
      if (b.sizePreset === 'nameOnly') return 110;
      if (b.sizePreset === 'narrow') return 160;
      if (b.sizePreset === 'large') return 460;
      if (b.sizePreset === 'custom') return parseInt(b.customHeight, 10) || 280;
      return 300;
    };
    let navH = this.state.navbar?.enabled ? 58 : 0;
    let banH = page.isHome ? banHeightPreset(this.state.banner) : 0;
    let secH = 0;
    const navDom = typeof document !== 'undefined' ? document.getElementById('navbar-host') : null;
    const banDom = typeof document !== 'undefined' ? document.getElementById('banner-host') : null;
    const secDoms = typeof document !== 'undefined' ? document.querySelectorAll('.canvas-section') : [];
    if (navDom) navH = navDom.offsetHeight;
    if (banDom) banH = banDom.offsetHeight;
    if (secDoms.length) {
      secDoms.forEach((el) => { secH += el.offsetHeight; });
    } else {
      secH = (page.sections || []).reduce((acc, s) => acc + Math.max(200, parseInt(s.height, 10) || 420), 0);
    }
    const totalH = navH + banH + secH;
    const areaDom = typeof document !== 'undefined' ? document.getElementById('canvas-area') : null;
    const frameDom = typeof document !== 'undefined' ? document.getElementById('site-frame') : null;
    const scale = (frameDom && frameDom.offsetWidth) ? (frameDom.getBoundingClientRect().width / frameDom.offsetWidth) : 1;
    const vpH = areaDom ? Math.round((areaDom.clientHeight || 720) / Math.max(0.25, scale)) : 720;
    return Math.max(400, totalH - vpH);
  }

  setAnimatorScrollPx(px) {
    const span = this.getActivePageScrollSpan();
    const clamped = Math.max(0, Math.min(span, Math.round(px)));
    this.state.animatorScrollPx = clamped;
    this.state.animatorScrollPct = Math.round((clamped / span) * 100);
    this.notify('animPreview');
  }

  toggleResizeSymmetric() {
    this.state.resizeSymmetric = !this.state.resizeSymmetric;
    this.notify('view');
  }

  addButtonToBlock(blockId) {
    const loc = this.findBlockLocation(blockId);
    if (!loc || loc.block.type !== 'button') return;
    const nextNum = loc.block.items.length + 1;
    loc.block.items.push(createButtonItem({ content: `Botón ${nextNum}` }));
    this.state.selectedButtonIndex = loc.block.items.length - 1;
    this.notify('structure');
  }

  updateButtonItem(blockId, btnIndex, patch, reason = 'prop') {
    const loc = this.findBlockLocation(blockId);
    if (!loc || loc.block.type !== 'button' || !loc.block.items[btnIndex]) return;
    const item = loc.block.items[btnIndex];
    if (patch.styles) {
      item.styles = { ...item.styles, ...patch.styles };
      delete patch.styles;
    }
    Object.assign(item, patch);
    this.notify(reason);
  }

  removeButtonFromBlock(blockId, btnIndex) {
    const loc = this.findBlockLocation(blockId);
    if (!loc || loc.block.type !== 'button' || loc.block.items.length <= 1) return;
    loc.block.items.splice(btnIndex, 1);
    this.state.selectedButtonIndex = Math.max(0, Math.min(this.state.selectedButtonIndex, loc.block.items.length - 1));
    this.notify('structure');
  }

  // --- Navbar, Banner y Audio Global ---
  getOrderedTopPages() {
    const topPages = this.state.pages.filter((p) => !p.parentId);
    const order = this.state.navbar.menu.customOrder || [];
    if (!order.length) return topPages;
    const rank = new Map(order.map((id, i) => [id, i]));
    return [...topPages].sort((a, b) => (rank.has(a.id) ? rank.get(a.id) : 9999) - (rank.has(b.id) ? rank.get(b.id) : 9999));
  }

  moveMenuOrder(pageId, delta) {
    const ordered = this.getOrderedTopPages().map((p) => p.id);
    const idx = ordered.indexOf(pageId);
    const nextIdx = idx + delta;
    if (idx === -1 || nextIdx < 0 || nextIdx >= ordered.length) return;
    const [moved] = ordered.splice(idx, 1);
    ordered.splice(nextIdx, 0, moved);
    this.state.navbar.menu.customOrder = ordered;
    this.notify('structure');
  }

  updateNavbar(patch, reason = 'prop') {
    const nb = this.state.navbar;
    if (patch.logo) { nb.logo = { ...nb.logo, ...patch.logo }; delete patch.logo; }
    if (patch.menu) { nb.menu = { ...nb.menu, ...patch.menu }; delete patch.menu; }
    if (patch.search) { nb.search = { ...nb.search, ...patch.search }; delete patch.search; }
    if (patch.animation) { nb.animation = { ...nb.animation, ...patch.animation }; delete patch.animation; }
    Object.assign(nb, patch);
    this.notify(reason);
  }

  updateBanner(patch, reason = 'prop') {
    if (patch.imageAdjust) {
      this.state.banner.imageAdjust = { ...this.state.banner.imageAdjust, ...patch.imageAdjust };
      delete patch.imageAdjust;
    }
    Object.assign(this.state.banner, patch);
    this.notify(reason);
  }

  updateGlobalAudio(patch, reason = 'prop') {
    Object.assign(this.state.globalAudio, patch);
    this.notify(reason);
  }

  updateScrollConfig(patch, reason = 'prop') {
    this.state.scrollConfig = { ...(this.state.scrollConfig || createDefaultScrollConfig()), ...patch };
    this.notify(reason);
  }

  setPreviewMode(mode) { this.state.previewMode = mode; this.notify('view'); }
  toggleGuides() { this.state.showGuides = !this.state.showGuides; this.notify('view'); }
  toggleRulers() { this.state.showRulers = !this.state.showRulers; this.notify('view'); }
  toggleSnap() { this.state.snapEnabled = !this.state.snapEnabled; this.notify('view'); }

  setSiteMeta(patch) {
    if (patch.pageBackground !== undefined) {
      const page = this.getActivePage();
      if (page) page.background = patch.pageBackground;
      delete patch.pageBackground;
    }
    Object.assign(this.state, patch);
    this.notify('meta');
  }

  loadProjectState(project, toastMessage = null) {
    const defNav = createDefaultNavbar();
    const defBanner = createDefaultBanner();
    const defAudio = createDefaultGlobalAudio();
    this.state.siteTitle = project.siteTitle || 'Mi Sitio Web';
    this.state.pages = structuredClone(project.pages).map(normalizePage);
    this.state.activePageId = this.state.pages.some((p) => p.id === project.activePageId)
      ? project.activePageId
      : this.state.pages[0]?.id;
    const activePage = this.getActivePage();
    this.state.selectedSectionId = activePage?.sections?.[0]?.id || null;
    this.state.navbar = {
      ...defNav,
      ...project.navbar,
      logo: { ...defNav.logo, ...(project.navbar?.logo || {}) },
      menu: { ...defNav.menu, ...(project.navbar?.menu || {}) },
      search: { ...defNav.search, ...(project.navbar?.search || {}) },
      animation: { ...defNav.animation, ...(project.navbar?.animation || {}) },
    };
    this.state.banner = {
      ...defBanner,
      ...(project.banner || {}),
      imageAdjust: { ...defBanner.imageAdjust, ...(project.banner?.imageAdjust || {}) },
    };
    this.state.globalAudio = { ...defAudio, ...(project.globalAudio || {}) };
    this.state.scrollConfig = { ...createDefaultScrollConfig(), ...(project.scrollConfig || {}) };
    this.state.selectedId = null;
    this.state.selectedButtonIndex = 0;
    this.undoStack = [];
    this.redoStack = [];
    clearTimeout(this._historyTimer);
    this._historyTimer = null;
    this._lastSnapshot = this.createSnapshot();
    this.notify('structure', toastMessage ? { toast: toastMessage } : null);
  }

  resetProject() {
    const homePage = createPage({ title: 'Inicio', isHome: true, withDefaults: true });
    this.state.siteTitle = 'Mi Sitio Web';
    this.state.pages = [homePage];
    this.state.activePageId = homePage.id;
    this.state.selectedSectionId = homePage.sections[0].id;
    this.state.navbar = createDefaultNavbar();
    this.state.banner = createDefaultBanner();
    this.state.globalAudio = createDefaultGlobalAudio();
    this.state.scrollConfig = createDefaultScrollConfig();
    this.state.selectedId = null;
    this.state.selectedButtonIndex = 0;
    this.undoStack = [];
    this.redoStack = [];
    clearTimeout(this._historyTimer);
    this._historyTimer = null;
    this._lastSnapshot = this.createSnapshot();
    this.notify('structure', { toast: 'Nuevo proyecto creado.' });
  }
}

export const store = new EditorStore();
