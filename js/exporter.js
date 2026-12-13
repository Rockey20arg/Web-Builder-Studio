import { EDITOR_GENERATOR, EDITOR_SIGNATURE, serializeProject } from './projectIO.js';
import { getMaskCssProps } from './maskEditor.js';
import { resolveGradientBackgroundCss } from './gradientEditor.js';
import { getAudioEngineScript } from './audioEngine.js';
import { getAnimatorRuntimeScript, getPageTransitionCss, getSvgPixelFiltersHtml } from './animatorEngine.js';
import { hexToRgba } from './uiUtils.js';

/**
 * Generador completo HTML5, CSS3 y JS interactivo para WebBuilder Studio 2.0.
 */

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function camelToKebab(str) {
  return str.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`);
}

function stylesToCssLines(styles = {}) {
  return Object.entries(styles)
    .filter(([, val]) => val !== undefined && val !== '')
    .map(([key, val]) => `  ${camelToKebab(key)}: ${val};`);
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

function blockToCssAndHtml(block, sec, pIdx, sIdx, bIdx) {
  const prefix = `p${pIdx}-s${sIdx}-b${bIdx + 1}`;
  const isFree = sec.layoutMode === 'free';
  const f = block.frame || { x: 0, y: 0, width: 420, zIndex: 1 };

  const wrapperCls = `wb-blk-${prefix}`;
  const isFullImgCard = block.type === 'interactiveCard' && block.imageMode === 'full';
  const heightCss = f.height && f.height !== 'auto'
    ? `${isFullImgCard ? 'height' : 'min-height'}: ${typeof f.height === 'number' ? `${f.height}px` : f.height};`
    : '';
  const posCss = isFree
    ? `position: absolute; left: ${f.x || 0}px; top: ${f.y || 0}px; width: ${block.sizeMode === 'full' ? '100%' : `${f.width || 420}px`}; ${heightCss} display: flex; flex-direction: column; z-index: ${f.zIndex || 1};`
    : `position: relative; width: 100%; ${heightCss} display: flex; flex-direction: column; z-index: ${f.zIndex || 1};`;

  const dataAttrs = [
    block.animation?.mode && block.animation.mode !== 'none' ? `data-wb-anim='${escapeHtml(JSON.stringify(block.animation))}'` : '',
    block.textAnimation?.enabled ? `data-wb-text-anim='${escapeHtml(JSON.stringify(block.textAnimation))}'` : '',
    `data-wb-rot="${Number(block.rotation || 0)}"`,
    `data-wb-scale="${Number(f.scale ?? 1)}"`,
    block.sound?.enabled ? `data-wb-sound='${escapeHtml(JSON.stringify(block.sound))}'` : '',
  ]
    .filter(Boolean)
    .join(' ');

  let innerCss = '';
  let innerHtml = '';

  if (block.type === 'button') {
    const groupClass = `wb-btns-${prefix}`;
    const layout = block.layout || { direction: 'row', justify: 'center', gap: '12px' };
    const isColumn = layout.direction === 'column';
    const alignItems = isColumn ? (layout.justify === 'flex-start' ? 'flex-start' : layout.justify === 'flex-end' ? 'flex-end' : 'center') : 'center';
    const cssParts = [
      `.${groupClass} { display: flex; flex-direction: ${layout.direction || 'row'}; flex-wrap: ${isColumn ? 'nowrap' : 'wrap'}; justify-content: ${layout.justify || 'center'}; align-items: ${alignItems}; gap: ${layout.gap || '12px'}; }`,
    ];
    const itemsHtml = (block.items || []).map((item, i) => {
      const btnClass = `wb-btn-${prefix}-${i + 1}`;
      const hoverCls = item.hoverEffect && item.hoverEffect !== 'none' ? `wb-btn-hover-${escapeHtml(item.hoverEffect)}` : '';
      const activeCls = item.activeEffect && item.activeEffect !== 'none' ? `wb-btn-active-${escapeHtml(item.activeEffect)}` : '';
      cssParts.push(`.${btnClass} {\n${stylesToCssLines(item.styles).join('\n')}\n  display: inline-flex; align-items: center; justify-content: center; text-align: center; text-decoration: none; cursor: pointer;\n}`);
      return `<a href="${escapeHtml(item.href || '#')}" class="${['wb-btn-eff', btnClass, hoverCls, activeCls].filter(Boolean).join(' ')}">${escapeHtml(item.content)}</a>`;
    });
    innerCss = cssParts.join('\n');
    innerHtml = `<div class="${groupClass}">${itemsHtml.join('')}</div>`;
  } else if (block.type === 'image') {
    const s = block.styles || {};
    const adj = block.imageAdjust || { scale: 1, offsetX: 0, offsetY: 0, rotate: 0 };
    const justify = block.frameAlign === 'left' ? 'flex-start' : block.frameAlign === 'right' ? 'flex-end' : 'center';
    const outerCls = `wb-img-outer-${prefix}`;
    const frameCls = `wb-img-frame-${prefix}`;
    const imgCls = `wb-img-in-${prefix}`;
    const frameW = block.sizeMode === 'full' ? '100%' : (s.width || '420px');
    const frameH = !s.height || s.height === 'auto' ? '260px' : s.height;
    const m = getMaskCssProps(block.mask);
    const maskCss = [
      m.clipPath ? `clip-path: ${m.clipPath};` : '',
      m.maskImage ? `-webkit-mask-image: ${m.maskImage}; mask-image: ${m.maskImage}; mask-mode: luminance; -webkit-mask-size: 100% 100%; mask-size: 100% 100%;` : '',
    ].join(' ');
    innerCss = `
      .${outerCls} { display: flex; justify-content: ${justify}; width: 100%; }
      .${frameCls} { position: relative; width: ${frameW}; height: ${frameH}; max-width: 100%; overflow: hidden; border-radius: ${s.borderRadius || '12px'}; border: ${s.borderWidth || '0px'} ${s.borderStyle || 'solid'} ${s.borderColor || '#cbd5e1'}; ${maskCss} }
      .${imgCls} { position: absolute; top: 50%; left: 50%; max-width: none; max-height: none; transform: translate(-50%,-50%) translate(${adj.offsetX || 0}px,${adj.offsetY || 0}px) scale(${adj.scale ?? 1}) rotate(${adj.rotate || 0}deg); ${m.filter ? `filter: ${m.filter};` : ''} }
    `;
    innerHtml = `<div class="${outerCls}"><div class="${frameCls}"><img src="${escapeHtml(block.src)}" alt="${escapeHtml(block.alt || '')}" class="${imgCls} wb-fit-img" data-aspect="${escapeHtml(block.aspectMode || 'cover')}" /></div></div>`;
  } else if (block.type === 'divider') {
    const s = block.styles || {};
    innerHtml = `<div style="padding:${escapeHtml(s.spacing || '20px')} 0;display:flex;justify-content:center;">${
      block.mode === 'line'
        ? `<hr style="border:none;border-top:${escapeHtml(s.thickness || '2px')} ${escapeHtml(s.lineStyle || 'solid')} ${escapeHtml(s.color || '#cbd5e1')};width:${escapeHtml(s.width || '100%')};" />`
        : ''
    }</div>`;
  } else if (block.type === 'accordion') {
    const s = block.styles || {};
    const bdr = `${escapeHtml(s.borderWidth || '1px')} ${escapeHtml(s.borderStyle || 'solid')} ${escapeHtml(s.borderColor || '#cbd5e1')}`;
    const items = (block.items || [])
      .map(
        (it, i) => `<div class="wb-acc-item"><button type="button" class="wb-acc-head"><span>${escapeHtml(it.title)}</span><span style="color:${escapeHtml(s.accentColor || '#2563eb')};">${i === 0 ? '▾' : '▸'}</span></button><div class="wb-acc-body" style="${i === 0 ? '' : 'display:none;'}">${escapeHtml(it.body)}</div></div>`
      )
      .join('');
    innerHtml = `<div class="wb-accordion" style="background:${escapeHtml(s.backgroundColor || '#f8fafc')};color:${escapeHtml(s.color || '#0f172a')};border-radius:${escapeHtml(s.borderRadius || '10px')};border:${bdr};padding:8px;">${items}</div>`;
  } else if (block.type === 'bookmark') {
    const s = block.styles || {};
    const bg = block.showBackground === false ? 'transparent' : escapeHtml(s.backgroundColor || '#1e293b');
    const pad = block.showBackground === false ? '4px' : escapeHtml(s.padding || '12px 16px');
    const bdr = `${escapeHtml(s.borderWidth || '0px')} ${escapeHtml(s.borderStyle || 'solid')} ${escapeHtml(s.borderColor || '#38bdf8')}`;
    const icoSz = escapeHtml(block.iconSize || '22px');
    const icoHtml = block.iconUrl
      ? `<img src="${escapeHtml(block.iconUrl)}" alt="" style="width:${icoSz};height:${icoSz};object-fit:contain;display:block;" />`
      : `<span style="font-size:${icoSz};line-height:1;">${escapeHtml(block.iconChar || '★')}</span>`;
    const txtHtml = block.showText === false ? '' : `<span style="font-weight:600;">${escapeHtml(block.title || 'Marcador')}</span>`;
    innerHtml = `<a href="${escapeHtml(block.href || '#')}" style="display:inline-flex;align-items:center;gap:10px;text-decoration:none;background:${bg};color:${escapeHtml(s.color || '#f8fafc')};border-radius:${escapeHtml(s.borderRadius || '10px')};border:${bdr};padding:${pad};">${icoHtml}${txtHtml}</a>`;
  } else if (block.type === 'social') {
    const bdr = `${escapeHtml(block.borderWidth || '0px')} ${escapeHtml(block.borderStyle || 'solid')} ${escapeHtml(block.borderColor || '#38bdf8')}`;
    const rad = escapeHtml(block.shapeRadius || '50%');
    const sz = escapeHtml(block.iconSize || '42px');
    const links = (block.items || [])
      .map((it) => {
        const bg = it.transparentBg ? 'transparent' : escapeHtml(it.bgColor || '#2563eb');
        const inner = it.imageUrl
          ? `<img src="${escapeHtml(it.imageUrl)}" alt="" style="width:70%;height:70%;object-fit:contain;" />`
          : escapeHtml(it.icon);
        return `<a href="${escapeHtml(it.href || '#')}" target="_blank" rel="noopener" title="${escapeHtml(it.label || '')}" style="width:${sz};height:${sz};border-radius:${rad};border:${bdr};overflow:hidden;display:inline-flex;align-items:center;justify-content:center;text-decoration:none;background:${bg};color:${escapeHtml(it.color || '#ffffff')};">${inner}</a>`;
      })
      .join('');
    innerHtml = `<div style="display:grid;grid-template-columns:repeat(${block.maxPerRow || 4}, ${sz});gap:${escapeHtml(block.gap || '12px')};">${links}</div>`;
  } else if (block.type === 'video') {
    const s = block.styles || {};
    const bdr = `${escapeHtml(s.borderWidth || '0px')} ${escapeHtml(s.borderStyle || 'solid')} ${escapeHtml(s.borderColor || '#334155')}`;
    innerHtml = `<video src="${escapeHtml(block.src || '')}" ${block.controls !== false ? 'controls' : ''} ${block.loop ? 'loop' : ''} ${block.autoplay ? 'autoplay muted playsinline' : ''} style="width:100%;border-radius:${escapeHtml(s.borderRadius || '12px')};border:${bdr};display:block;"></video>`;
  } else if (block.type === 'audio') {
    const s = block.styles || {};
    const bdr = `${escapeHtml(s.borderWidth || '0px')} ${escapeHtml(s.borderStyle || 'solid')} ${escapeHtml(s.borderColor || '#334155')}`;
    innerHtml = `<div style="background:${escapeHtml(s.backgroundColor || '#1e293b')};color:${escapeHtml(s.color || '#f8fafc')};border-radius:${escapeHtml(s.borderRadius || '10px')};border:${bdr};padding:${escapeHtml(s.padding || '12px')};"><div style="font-size:13px;font-weight:600;margin-bottom:6px;">🎵 ${escapeHtml(block.title || 'Audio')}</div><audio class="wb-audio-el" data-vol="${Number(block.volume ?? 0.7)}" data-autoplay="${block.autoplay ? '1' : '0'}" src="${escapeHtml(block.src || '')}" controls ${block.loop ? 'loop' : ''} ${block.autoplay ? 'autoplay' : ''} style="width:100%;"></audio></div>`;
  } else if (block.type === 'mediaCarousel') {
    const s = block.styles || {};
    const bdr = `${escapeHtml(s.borderWidth || '0px')} ${escapeHtml(s.borderStyle || 'solid')} ${escapeHtml(s.borderColor || '#334155')}`;
    innerHtml = `<div class="wb-mcarousel" data-interval="${Number(block.intervalSeconds) || 4}" data-resume="${Number(block.resumeDelaySeconds ?? 6)}" data-nav="${block.allowManualNav !== false ? '1' : '0'}" data-hover="${escapeHtml(block.hoverBehavior || 'pause')}" data-vidmode="${escapeHtml(block.videoBehavior || 'waitEnd')}" data-slides='${escapeHtml(JSON.stringify(block.slides || []))}' style="position:relative;height:260px;border-radius:${escapeHtml(s.borderRadius || '12px')};border:${bdr};overflow:hidden;background:#0f172a;"></div>`;
  } else if (block.type === 'tabs') {
    const s = block.styles || {};
    const bdr = `${escapeHtml(s.borderWidth || '1px')} ${escapeHtml(s.borderStyle || 'solid')} ${escapeHtml(s.borderColor || '#cbd5e1')}`;
    const tabBg = escapeHtml(s.tabBg || '#f1f5f9');
    const tabCol = escapeHtml(s.tabTextColor || '#475569');
    const actBg = escapeHtml(s.activeTabBg || s.accentColor || '#2563eb');
    const actCol = escapeHtml(s.activeTabTextColor || '#ffffff');
    const btns = (block.items || []).map((t, i) => `<button type="button" class="wb-tab-btn ${i === 0 ? 'is-active' : ''}" data-tidx="${i}" style="background:${i === 0 ? actBg : tabBg};color:${i === 0 ? actCol : tabCol};border-radius:6px 6px 0 0;padding:7px 12px;">${escapeHtml(t.label)}</button>`).join('');
    const panes = (block.items || []).map((t, i) => `<div class="wb-tab-pane" style="${i === 0 ? '' : 'display:none;'}">${escapeHtml(t.content)}</div>`).join('');
    innerHtml = `<div class="wb-tabs-box" data-tbg="${tabBg}" data-tcol="${tabCol}" data-abg="${actBg}" data-acol="${actCol}" style="background:${escapeHtml(s.backgroundColor || '#ffffff')};color:${escapeHtml(s.color || '#0f172a')};border-radius:${escapeHtml(s.borderRadius || '10px')};padding:14px;border:${bdr};"><div class="wb-tabs-bar">${btns}</div>${panes}</div>`;
  } else if (block.type === 'interactiveCard' || block.type === 'heroCallout') {
    const s = block.styles || {};
    const eff = block.hoverEffect || 'liftGlow';
    const ec = block.effectConfig || {};
    const bdr = `${escapeHtml(s.borderWidth || '1px')} ${escapeHtml(s.borderStyle || 'solid')} ${escapeHtml(s.borderColor || '#1e293b')}`;
    const btnBdr = `${escapeHtml(s.btnBorderWidth || '0px')} ${escapeHtml(s.btnBorderStyle || 'solid')} ${escapeHtml(s.btnBorderColor || '#1d4ed8')}`;
    const cls = block.type === 'interactiveCard' ? `wb-icard eff-${escapeHtml(eff)}` : '';
    const speedMs = eff === 'zoom' ? Number(ec.zoomSpeed ?? 220) : eff === 'blurReveal' ? Number(ec.revealSpeed ?? 250) : eff === 'tilt3d' ? Number(ec.tiltSpeed ?? 180) : 220;
    const effVars = block.type === 'interactiveCard'
      ? `--wb-lift-y:-${Math.abs(Number(ec.liftY ?? 6))}px;--wb-glow-blur:${Number(ec.glowBlur ?? 30)}px;--wb-glow-rgba:${hexToRgba(ec.glowColor || '#38bdf8', Number(ec.glowIntensity ?? 0.3))};--wb-zoom-scale:${Number(ec.zoomScale ?? 1.04)};--wb-eff-speed:${speedMs}ms;--wb-bdr-color:${escapeHtml(ec.borderGlowColor || '#38bdf8')};--wb-bdr-w:${Number(ec.borderGlowWidth ?? 3)}px;--wb-bdr-blur:${Number(ec.borderGlowBlur ?? 28)}px;--wb-bdr-rgba:${hexToRgba(ec.borderGlowColor || '#38bdf8', Number(ec.borderGlowIntensity ?? 0.35))};--wb-blur-px:${Number(ec.blurAmount ?? 5)}px;--wb-blur-op:${Number(ec.revealOpacity ?? 0.35)};`
      : '';
    const dataAttrs = block.type === 'interactiveCard'
      ? `data-eff="${escapeHtml(eff)}" data-tilt-deg="${Number(ec.tiltMaxDeg ?? 14)}" data-tilt-persp="${Number(ec.tiltPerspective ?? 600)}" data-tilt-outer="${Math.max(0, Number(ec.tiltOuterRange ?? 0))}" data-spot-col="${escapeHtml(hexToRgba(ec.spotColor || '#38bdf8', Number(ec.spotIntensity ?? 0.3)))}" data-spot-rad="${Number(ec.spotRadius ?? 180)}"`
      : '';
    const extra = block.type === 'interactiveCard' && eff === 'blurReveal' && block.secondaryText
      ? `<p class="wb-icard-extra" style="margin-top:10px;font-size:13px;color:${escapeHtml(s.accentColor || '#38bdf8')};">${escapeHtml(block.secondaryText)}</p>`
      : '';
    const ctaAlign = block.btnAlign === 'center' ? 'center' : block.btnAlign === 'right' ? 'flex-end' : 'flex-start';
    const cta = block.type === 'heroCallout'
      ? `<a href="${escapeHtml(block.buttonHref || '#')}" style="display:inline-flex;align-items:center;justify-content:center;text-align:center;align-self:${ctaAlign};width:${escapeHtml(block.btnWidth || 'auto')};height:${escapeHtml(block.btnHeight || 'auto')};margin-top:14px;padding:${escapeHtml(block.btnPadding || '10px 20px')};border-radius:${escapeHtml(s.btnRadius || '8px')};border:${btnBdr};background:${escapeHtml(s.accentColor || '#2563eb')};color:${escapeHtml(s.buttonTextColor || '#fff')};text-decoration:none;">${escapeHtml(block.buttonText || 'Comenzar')}</a>`
      : (block.type === 'interactiveCard' && block.showButton && block.imageMode !== 'full'
        ? `<a href="${escapeHtml(block.buttonHref || '#')}" style="display:inline-block;align-self:flex-start;margin-top:14px;padding:10px 20px;border-radius:${escapeHtml(s.btnRadius || '8px')};border:${btnBdr};background:${escapeHtml(s.accentColor || '#2563eb')};color:${escapeHtml(s.buttonTextColor || '#fff')};text-decoration:none;">${escapeHtml(block.buttonText || 'Comenzar')}</a>`
        : '');
    const isFullImg = block.type === 'interactiveCard' && block.imageMode === 'full' && ['liftGlow', 'zoom', 'tilt3d', 'pulseBorder'].includes(eff);
    const hasExplicitH = block.frame?.height && block.frame.height !== 'auto';
    const cardHStyle = (hasExplicitH || block.type === 'heroCallout' || block.type === 'interactiveCard') ? `${hasExplicitH && isFullImg ? 'height:100%;' : ''}flex:1;display:flex;flex-direction:column;` : '';
    const imgFallback = 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=800&q=80';
    if (isFullImg) {
      innerHtml = `<div class="${cls}" ${dataAttrs} style="${effVars}${cardHStyle}min-height:180px;background:${escapeHtml(s.backgroundColor || '#0f172a')};border-radius:${escapeHtml(s.borderRadius || '14px')};border:${bdr};padding:0;"><img src="${escapeHtml(block.imageUrl || imgFallback)}" alt="" style="width:100%;height:100%;object-fit:${escapeHtml(block.imageFit || 'cover')};display:block;flex:1;" /></div>`;
    } else {
      const headerImg = block.type === 'interactiveCard' && block.imageMode === 'header'
        ? `<img src="${escapeHtml(block.imageUrl || imgFallback)}" alt="" style="width:100%;height:${escapeHtml(block.imageHeight || '160px')};object-fit:${escapeHtml(block.imageFit || 'cover')};border-radius:8px;margin-bottom:12px;display:block;" />`
        : '';
      innerHtml = `<div class="${cls}" ${dataAttrs} style="${effVars}${cardHStyle}background:${escapeHtml(s.backgroundColor || '#0f172a')};color:${escapeHtml(s.color || '#f8fafc')};border-radius:${escapeHtml(s.borderRadius || '14px')};border:${bdr};padding:${escapeHtml(s.padding || '24px')};"><div class="wb-icard-spot"></div>${headerImg}<h3 style="margin-bottom:8px;font-size:20px;position:relative;">${escapeHtml(block.title || '')}</h3><p style="opacity:0.85;font-size:14px;position:relative;">${escapeHtml(block.body || block.subtitle || '')}</p>${extra}${cta}</div>`;
    }
  } else if (block.type === 'form') {
    const s = block.styles || {};
    const bdr = `${escapeHtml(s.borderWidth || '1px')} ${escapeHtml(s.borderStyle || 'solid')} ${escapeHtml(s.borderColor || '#cbd5e1')}`;
    const btnBdr = `${escapeHtml(s.btnBorderWidth || '0px')} ${escapeHtml(s.btnBorderStyle || 'solid')} ${escapeHtml(s.btnBorderColor || '#1d4ed8')}`;
    const fields = (block.fields || [])
      .map((fl) => `<div style="margin-bottom:8px;"><label style="display:block;font-size:12px;margin-bottom:3px;">${escapeHtml(fl.label)}</label>${fl.type === 'textarea' ? `<textarea rows="2" placeholder="${escapeHtml(fl.placeholder || '')}" style="width:100%;padding:6px;border:1px solid #cbd5e1;border-radius:6px;"></textarea>` : `<input type="${escapeHtml(fl.type)}" placeholder="${escapeHtml(fl.placeholder || '')}" style="width:100%;padding:6px;border:1px solid #cbd5e1;border-radius:6px;" />`}</div>`)
      .join('');
    innerHtml = `<form class="wb-visual-form" style="background:${escapeHtml(s.backgroundColor || '#f8fafc')};color:${escapeHtml(s.color || '#0f172a')};border-radius:${escapeHtml(s.borderRadius || '12px')};padding:${escapeHtml(s.padding || '20px')};border:${bdr};"><h3 style="margin-bottom:10px;font-size:18px;">${escapeHtml(block.title || 'Formulario')}</h3>${fields}<button type="submit" style="background:${escapeHtml(s.accentColor || '#2563eb')};color:${escapeHtml(s.buttonTextColor || '#fff')};border:${btnBdr};border-radius:${escapeHtml(s.btnRadius || '6px')};padding:8px 18px;cursor:pointer;">${escapeHtml(block.submitText || 'Enviar')}</button></form>`;
  } else if (block.type === 'gallery') {
    const s = block.styles || {};
    const bdr = `${escapeHtml(s.borderWidth || '0px')} ${escapeHtml(s.borderStyle || 'solid')} ${escapeHtml(s.borderColor || '#cbd5e1')}`;
    const items = block.items || (block.images || []).map((src, gi) => ({ id: `g_${gi}`, src, colSpan: 1, rowSpan: 1, posX: 50, posY: 50 }));
    const baseH = parseInt(block.itemHeight, 10) || 160;
    const isMasonry = block.layoutType === 'masonry';
    const isSpans = block.layoutType === 'spans';
    const galStyle = isMasonry
      ? `column-count:${block.columns || 3};column-gap:${escapeHtml(block.gap || '12px')};`
      : `display:grid;grid-template-columns:repeat(${block.columns || 3}, minmax(0, 1fr));gap:${escapeHtml(block.gap || '12px')};${isSpans ? `grid-auto-rows:${baseH}px;` : ''}`;
    const imgs = items
      .map((it, idx) => {
        const cellSt = isMasonry
          ? `margin-bottom:${escapeHtml(block.gap || '12px')};height:${baseH + (idx % 2) * 55}px;`
          : isSpans
            ? `grid-column:span ${Math.min(block.columns || 3, it.colSpan || 1)};grid-row:span ${it.rowSpan || 1};`
            : `height:${baseH}px;`;
        return `<div class="wb-gal-item" style="${cellSt}border-radius:${escapeHtml(s.borderRadius || '10px')};border:${bdr};"><img src="${escapeHtml(it.src)}" alt="" style="object-fit:${escapeHtml(block.objectFit || 'cover')};object-position:${it.posX ?? 50}% ${it.posY ?? 50}%;" /></div>`;
      })
      .join('');
    innerHtml = `<div class="wb-gal-eff-${escapeHtml(block.hoverEffect || 'zoom')}" style="${galStyle}">${imgs}</div>`;
  } else {
    const cls = `wb-el-${prefix}`;
    innerCss = `.${cls} {\n${stylesToCssLines(block.styles).join('\n')}\n  white-space: pre-wrap; overflow-wrap: anywhere;\n}`;
    const tag = block.type === 'heading' ? 'h1' : block.type === 'section' ? 'section' : 'p';
    innerHtml = `<${tag} class="${cls}">${escapeHtml(block.content)}</${tag}>`;
  }

  const elScale = f.scale ?? 1;
  const tfParts = [
    block.rotation ? `rotate(${block.rotation}deg)` : '',
    elScale !== 1 ? `scale(${elScale})` : '',
  ].filter(Boolean);
  const wrapCss = `.${wrapperCls} { ${posCss} ${tfParts.length ? `transform: ${tfParts.join(' ')}; transform-origin: center center;` : ''} }`;
  return {
    css: `${wrapCss}\n${innerCss}`,
    html: `<div class="wb-block ${isFree ? 'wb-free-block' : ''} ${wrapperCls}" ${dataAttrs}>${innerHtml}</div>`,
  };
}

function getSubpagePrefix(marker) {
  switch (marker) {
    case 'arrow': return '↳ ';
    case 'dot': return '• ';
    case 'dash': return '— ';
    case 'icon': return '📄 ';
    default: return '';
  }
}

function getOrderedTopPages(state) {
  const topPages = state.pages.filter((p) => !p.parentId);
  const order = state.navbar?.menu?.customOrder || [];
  if (!order.length) return topPages;
  const rank = new Map(order.map((id, i) => [id, i]));
  return [...topPages].sort((a, b) => (rank.has(a.id) ? rank.get(a.id) : 9999) - (rank.has(b.id) ? rank.get(b.id) : 9999));
}

function buildNavbarHtml(state) {
  const nb = state.navbar;
  if (!nb?.enabled) return '';
  const topPages = getOrderedTopPages(state);
  const getChildren = (id) => state.pages.filter((p) => p.parentId === id);

  const renderTreeLinks = (pages) =>
    pages
      .map((p) => {
        const kids = getChildren(p.id);
        if (nb.menu.mode === 'grouped' && kids.length > 0) {
          return `<div class="wb-nav-dropdown"><a href="#${escapeHtml(p.slug)}" data-nav-page="${escapeHtml(p.id)}" class="wb-nav-link">${escapeHtml(p.title)} ▾</a><div class="wb-nav-submenu">${kids.map((k) => `<a href="#${escapeHtml(k.slug)}" data-nav-page="${escapeHtml(k.id)}" class="wb-nav-sublink">${escapeHtml(k.title)}</a>`).join('')}</div></div>`;
        }
        return `<a href="#${escapeHtml(p.slug)}" data-nav-page="${escapeHtml(p.id)}" class="wb-nav-link">${escapeHtml(p.title)}</a>`;
      })
      .join('');

  const slots = { left: [], center: [], right: [] };
  const logoHtml = `<a href="#index" class="wb-logo" data-nav-home="1">${nb.logo.imageUrl ? `<img src="${escapeHtml(nb.logo.imageUrl)}" alt="${escapeHtml(nb.logo.text || 'Logo')}" />` : ''}${nb.logo.text ? `<span>${escapeHtml(nb.logo.text)}</span>` : ''}</a>`;
  let sidePanelHtml = '';
  const pushToSlot = (slotKey, html, isMenu = false) => {
    if (isMenu && nb.logo.slot === slotKey && nb.menu.relativeToLogo === 'left') slots[slotKey].unshift(html);
    else slots[slotKey].push(html);
  };

  if (nb.menu.type === 'dropdown' || nb.menu.type === 'panel') {
    slots[nb.logo.slot || 'left'].push(logoHtml);
    const prefix = getSubpagePrefix(nb.menu.subpageMarker);
    const foldMode = nb.menu.foldTrigger || 'click';
    const hasDiv = nb.menu.sectionDivider === 'line';
    const sectionsHtml = topPages
      .map((p, idx) => {
        const kids = getChildren(p.id);
        const divCls = hasDiv && idx < topPages.length - 1 ? 'has-divider' : '';
        const kidsHtml = kids.map((k) => `<a href="#${escapeHtml(k.slug)}" data-nav-page="${escapeHtml(k.id)}" class="wb-nav-sublink">${escapeHtml(prefix + k.title)}</a>`).join('');
        return `<div class="wb-drawer-sec ${divCls} ${foldMode === 'hover' ? 'fold-hover' : 'fold-click'}"><div class="wb-drawer-head"><a href="#${escapeHtml(p.slug)}" data-nav-page="${escapeHtml(p.id)}" class="wb-nav-sublink">${escapeHtml(p.title)}</a>${kids.length ? `<button type="button" class="wb-sec-toggle">▸</button>` : ''}</div>${kids.length ? `<div class="wb-drawer-sub">${kidsHtml}</div>` : ''}</div>`;
      })
      .join('');

    if (nb.menu.type === 'panel') {
      const side = nb.menu.slot === 'right' ? 'side-right' : 'side-left';
      pushToSlot(nb.menu.slot || 'left', `<button type="button" class="wb-menu-toggle" id="wb-panel-toggle">☰ Panel</button>`, true);
      sidePanelHtml = `<div class="wb-side-backdrop" id="wb-side-backdrop"></div><aside class="wb-side-panel ${side}" id="wb-panel-drawer"><div class="wb-side-header"><span>${escapeHtml(nb.logo.text || 'Menú')}</span><button type="button" class="wb-side-close" id="wb-side-close">✕</button></div>${sectionsHtml}</aside>`;
    } else {
      pushToSlot(nb.menu.slot || 'left', `<div class="wb-panel-wrap"><button type="button" class="wb-menu-toggle" id="wb-panel-toggle">☰ Menú</button><div class="wb-panel-drawer" id="wb-panel-drawer">${sectionsHtml}</div></div>`, true);
    }
  } else if (nb.menu.splitAroundCenter && nb.logo.slot === 'center') {
    const list = nb.menu.mode === 'individual' ? state.pages : topPages;
    const half = Math.ceil(list.length / 2);
    const leftLinks = `<div class="wb-nav-links">${renderTreeLinks(list.slice(0, half))}</div>`;
    const rightLinks = `<div class="wb-nav-links">${renderTreeLinks(list.slice(half))}</div>`;
    slots.center.push(logoHtml);
    if (nb.menu.splitDistribution === 'nearLogo') {
      slots.left.push(`<div class="wb-nav-near-left">${leftLinks}</div>`);
      slots.right.push(`<div class="wb-nav-near-right">${rightLinks}</div>`);
    } else {
      slots.left.push(leftLinks);
      slots.right.push(rightLinks);
    }
  } else {
    slots[nb.logo.slot || 'left'].push(logoHtml);
    const list = nb.menu.mode === 'individual' ? state.pages : topPages;
    pushToSlot(nb.menu.slot || 'right', `<div class="wb-nav-links">${renderTreeLinks(list)}</div>`, true);
  }

  if (nb.search.enabled) {
    const isIcon = nb.search.style === 'iconToggle';
    const searchSlot = nb.search.slot || 'right';
    const isNearLogo = nb.menu.type === 'bar' && nb.logo.slot === 'center' && nb.menu.splitAroundCenter && nb.menu.splitDistribution === 'nearLogo';
    const edgeClass = isNearLogo && searchSlot === 'right' ? 'wb-push-right' : isNearLogo && searchSlot === 'left' ? 'wb-push-left' : '';
    const searchHtml = `<div class="wb-search-wrap ${isIcon ? 'is-icon-mode' : ''} ${edgeClass}" id="wb-search-wrap">${isIcon ? `<button type="button" id="wb-search-toggle" class="wb-search-icon-btn">🔍</button>` : ''}<input type="search" id="wb-search-input" class="wb-search-input ${isIcon ? 'is-collapsed' : ''}" placeholder="${escapeHtml(nb.search.placeholder || 'Buscar...')}" /><div id="wb-search-results" class="wb-search-results"></div></div>`;
    if (isNearLogo && searchSlot === 'left') slots.left.unshift(searchHtml);
    else slots[searchSlot].push(searchHtml);
  }

  const anim = nb.animation || {};
  const isSticky = nb.behavior === 'floating' || nb.behavior === 'dynamicFloating';
  const wrapCls = ['wb-navbar-wrap', isSticky ? 'is-sticky' : '', nb.design === 'rounded' ? 'is-rounded' : ''].filter(Boolean).join(' ');
  return `<div class="${wrapCls}" id="wb-navbar-wrap" data-behavior="${escapeHtml(nb.behavior || 'static')}" data-design="${escapeHtml(nb.design || 'rect')}" data-anim-type="${escapeHtml(anim.type || 'none')}" data-speed="${Number(anim.speedMs ?? 300)}" data-sens="${Number(anim.sensitivity ?? 160)}" data-min-op="${Number(anim.minOpacity ?? 0)}" data-max-op="${Number(anim.maxOpacity ?? 1)}" data-op-mode="${escapeHtml(anim.opacityMode || 'top')}" data-react-mode="${escapeHtml(anim.reactiveMode || 'progressive')}"><header class="wb-navbar" id="wb-navbar" style="background:${escapeHtml(nb.backgroundColor)};color:${escapeHtml(nb.textColor)};"><div class="wb-nav-slot wb-slot-left">${slots.left.join('')}</div><div class="wb-nav-slot wb-slot-center">${slots.center.join('')}</div><div class="wb-nav-slot wb-slot-right">${slots.right.join('')}</div></header></div>${sidePanelHtml}`;
}

function buildBannerHtml(banner, homePage) {
  if (!banner?.enabled) return '';
  const imgs = banner.images || [];
  const h = getBannerHeight(banner);
  const adj = banner.imageAdjust || { sizeBehavior: 'cover', scale: 1, offsetX: 0, offsetY: 0, rotate: 0 };
  const isNameOnly = banner.sizePreset === 'nameOnly' || imgs.length === 0;
  const bgStyle = `background-color: ${escapeHtml(banner.backgroundColor || '#0f172a')};`;

  let imgSizeCss = 'width:100%;height:100%;max-width:none;object-fit:cover;';
  if (adj.sizeBehavior === 'lock') imgSizeCss = 'width:auto;height:auto;max-width:none;object-fit:contain;';
  else if (adj.sizeBehavior === 'viewport') imgSizeCss = 'width:100vw;height:auto;min-height:100%;max-width:none;object-fit:cover;';
  const transformCss = `transform:translate(-50%,-50%) translate(${adj.offsetX || 0}px,${adj.offsetY || 0}px) scale(${adj.scale ?? 1}) rotate(${adj.rotate || 0}deg);`;

  const imgHtml = isNameOnly ? '' : `<img id="wb-banner-img" class="wb-banner-img" src="${escapeHtml(imgs[0])}" alt="${escapeHtml(banner.titleText || 'Banner')}" style="${imgSizeCss}${transformCss}" />`;
  return `<section class="wb-banner" id="wb-home-banner" style="height:${escapeHtml(h)};${bgStyle}" data-mode="${escapeHtml(banner.mode)}" data-interval="${Number(banner.intervalSeconds) || 4}" data-images='${escapeHtml(JSON.stringify(imgs))}'>${imgHtml}<div class="wb-banner-overlay" style="background:rgba(0,0,0,${banner.overlayOpacity ?? 0.35});"></div>${banner.showTitle ? `<h2 class="wb-banner-title" style="color:${escapeHtml(banner.titleColor || '#ffffff')};">${escapeHtml(banner.titleText || homePage.title)}</h2>` : ''}</section>`;
}

export function generateSiteCode(state) {
  const orderedPages = [...state.pages].sort((a, b) => (a.isHome === b.isHome ? 0 : a.isHome ? -1 : 1));
  const homePage = orderedPages[0];

  const cssRules = [
    `* { box-sizing: border-box; margin: 0; padding: 0; }`,
    `body { font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; }`,
    `.wb-navbar-wrap { position: relative; z-index: 40; } .wb-navbar-wrap.is-sticky { position: sticky; top: 0; } .wb-navbar-wrap.is-rounded { padding: 10px 16px 0; } .wb-navbar-wrap.is-rounded .wb-navbar { border-radius: 14px; box-shadow: 0 8px 24px rgba(0,0,0,0.28); }`,
    `.wb-navbar { display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr); align-items: center; gap: 12px; padding: 12px 24px; }`,
    `.wb-nav-slot { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; min-width: 0; } .wb-slot-left { justify-content: flex-start; } .wb-slot-center { justify-content: center; } .wb-slot-right { justify-content: flex-end; } .wb-slot-left:has(.wb-nav-near-left) { justify-content: flex-end; } .wb-slot-right:has(.wb-nav-near-right) { justify-content: flex-start; } .wb-push-right { margin-left: auto; } .wb-push-left { margin-right: auto; }`,
    `.wb-logo { display: inline-flex; align-items: center; gap: 8px; font-weight: 700; font-size: 18px; color: inherit; text-decoration: none; } .wb-logo img { height: 30px; width: auto; border-radius: 4px; }`,
    `.wb-nav-links { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; } .wb-nav-link, .wb-menu-toggle { color: inherit; text-decoration: none; font-size: 14px; padding: 6px 10px; border-radius: 6px; background: transparent; border: none; cursor: pointer; } .wb-nav-link:hover, .wb-menu-toggle:hover { background: rgba(255,255,255,0.14); }`,
    `.wb-nav-dropdown { position: relative; display: inline-block; } .wb-nav-submenu { display: none; position: absolute; top: 100%; left: 0; min-width: 180px; background: #1e293b; color: #f8fafc; border-radius: 6px; padding: 6px; box-shadow: 0 10px 25px rgba(0,0,0,0.3); z-index: 50; } .wb-nav-dropdown:hover .wb-nav-submenu { display: flex; flex-direction: column; } .wb-nav-sublink { color: inherit; text-decoration: none; padding: 6px 10px; font-size: 13px; border-radius: 4px; }`,
    `.wb-panel-wrap { position: relative; } .wb-panel-drawer { display: none; position: absolute; top: 100%; left: 0; min-width: 230px; background: #1e293b; color: #f8fafc; border-radius: 8px; padding: 8px; box-shadow: 0 12px 28px rgba(0,0,0,0.35); z-index: 60; flex-direction: column; gap: 4px; } .wb-panel-drawer.is-open { display: flex; }`,
    `.wb-side-backdrop { display: none; position: fixed; inset: 0; background: rgba(2,6,23,0.45); z-index: 75; } .wb-side-backdrop.is-open { display: block; } .wb-side-panel { position: fixed; top: 0; bottom: 0; height: 100vh; width: 270px; background: #1e293b; color: #f8fafc; padding: 16px 14px; z-index: 80; display: flex; flex-direction: column; gap: 6px; overflow-y: auto; transition: transform 0.25s ease; } .wb-side-panel.side-left { left: 0; transform: translateX(-105%); } .wb-side-panel.side-right { right: 0; transform: translateX(105%); } .wb-side-panel.is-open { transform: translateX(0); } .wb-side-header { display: flex; align-items: center; justify-content: space-between; padding-bottom: 10px; border-bottom: 1px solid rgba(255,255,255,0.14); font-weight: 700; } .wb-side-close { background: transparent; border: none; color: inherit; cursor: pointer; font-size: 16px; }`,
    `.wb-drawer-sec { display: flex; flex-direction: column; gap: 2px; } .wb-drawer-sec.has-divider { border-bottom: 1px solid rgba(255,255,255,0.15); padding-bottom: 6px; margin-bottom: 4px; } .wb-drawer-head { display: flex; align-items: center; justify-content: space-between; } .wb-sec-toggle { background: transparent; border: none; color: inherit; cursor: pointer; padding: 4px 8px; } .wb-drawer-sub { display: none; flex-direction: column; padding-left: 12px; gap: 2px; } .wb-drawer-sec.fold-hover:hover .wb-drawer-sub, .wb-drawer-sec.is-expanded .wb-drawer-sub { display: flex; }`,
    `.wb-search-wrap { position: relative; display: inline-flex; align-items: center; gap: 6px; } .wb-search-icon-btn { background: rgba(255,255,255,0.14); border: 1px solid rgba(255,255,255,0.25); color: inherit; padding: 5px 9px; border-radius: 6px; cursor: pointer; } .wb-search-input { background: rgba(255,255,255,0.14); border: 1px solid rgba(255,255,255,0.25); color: inherit; padding: 6px 10px; border-radius: 6px; font-size: 13px; min-width: 180px; } .wb-search-input.is-collapsed { display: none; } .wb-search-results { display: none; position: absolute; top: 110%; right: 0; width: 240px; background: #fff; color: #0f172a; border-radius: 6px; box-shadow: 0 10px 25px rgba(0,0,0,0.25); z-index: 60; } .wb-search-results a { display: block; padding: 8px 12px; color: #0f172a; text-decoration: none; font-size: 13px; border-bottom: 1px solid #e2e8f0; }`,
    `.wb-banner { position: relative; width: 100%; display: flex; align-items: center; justify-content: center; overflow: hidden; } .wb-banner-img { position: absolute; top: 50%; left: 50%; pointer-events: none; transform-origin: center center; } .wb-banner-overlay { position: absolute; inset: 0; } .wb-banner-title { position: relative; z-index: 2; font-size: 36px; font-weight: 800; text-align: center; padding: 16px; }`,
    getPageTransitionCss(),
    `.wb-section { position: relative; width: 100%; overflow: hidden; } .wb-block > * { flex: 1 1 auto; } .wb-block h1, .wb-block p, .wb-block section, .wb-icard h3, .wb-icard p, .wb-acc-body, .wb-tabs-box { white-space: pre-wrap; overflow-wrap: anywhere; } .wb-section-bg { position: absolute; inset: 0; pointer-events: none; z-index: 0; } .wb-section-bg img, .wb-section-bg video { width: 100%; height: 100%; object-fit: cover; } .wb-section-overlay { position: absolute; inset: 0; pointer-events: none; z-index: 1; } .wb-section-inner { position: relative; z-index: 2; max-width: 960px; margin: 0 auto; height: 100%; } .wb-section-inner.is-columns { display: grid; align-items: start; } .wb-col-slot { display: flex; flex-direction: column; gap: 12px; }`,
    `.wb-acc-item { border: 1px solid rgba(148,163,184,0.3); border-radius: 8px; margin-bottom: 6px; overflow: hidden; } .wb-acc-head { width: 100%; text-align: left; background: transparent; border: none; color: inherit; padding: 10px 12px; font-weight: 600; display: flex; justify-content: space-between; cursor: pointer; } .wb-acc-body { padding: 0 12px 10px; font-size: 14px; }`,
    `.wb-tabs-bar { display: flex; gap: 4px; border-bottom: 1px solid rgba(148,163,184,0.35); margin-bottom: 10px; } .wb-tab-btn { background: transparent; border: none; color: inherit; padding: 7px 12px; cursor: pointer; opacity: 0.7; } .wb-tab-btn.is-active { opacity: 1; font-weight: 700; border-bottom: 2px solid currentColor; }`,
    `.wb-icard { position: relative; overflow: hidden; transition: transform var(--wb-eff-speed, 0.25s) ease, box-shadow var(--wb-eff-speed, 0.25s) ease; } .wb-icard.eff-liftGlow:hover { transform: translateY(var(--wb-lift-y, -6px)); box-shadow: 0 14px var(--wb-glow-blur, 30px) var(--wb-glow-rgba, rgba(56,189,248,0.28)); } .wb-icard.eff-zoom:hover { transform: scale(var(--wb-zoom-scale, 1.03)); } .wb-icard.eff-pulseBorder:hover { box-shadow: 0 0 0 var(--wb-bdr-w, 3px) var(--wb-bdr-color, #38bdf8), 0 12px var(--wb-bdr-blur, 28px) var(--wb-bdr-rgba, rgba(56,189,248,0.35)); } .wb-icard .wb-icard-extra { transition: filter var(--wb-eff-speed, 0.25s) ease, opacity var(--wb-eff-speed, 0.25s) ease; } .wb-icard.eff-blurReveal .wb-icard-extra { filter: blur(var(--wb-blur-px, 5px)); opacity: var(--wb-blur-op, 0.35); } .wb-icard.eff-blurReveal:hover .wb-icard-extra { filter: blur(0); opacity: 1; } .wb-icard-spot { position: absolute; inset: 0; pointer-events: none; opacity: 0; transition: opacity 0.2s; } .wb-icard.eff-spotlight:hover .wb-icard-spot { opacity: 1; }`,
    `.wb-btn-eff { transition: transform 0.16s ease, box-shadow 0.16s ease, filter 0.16s ease, opacity 0.16s ease; } .wb-btn-hover-lift:hover { transform: translateY(-3px); box-shadow: 0 8px 18px rgba(0,0,0,0.24); } .wb-btn-hover-grow:hover { transform: scale(1.06); } .wb-btn-hover-glow:hover { box-shadow: 0 0 18px rgba(56,189,248,0.65); } .wb-btn-hover-brightness:hover { filter: brightness(1.18); } .wb-btn-hover-slide:hover { transform: translateX(4px); } .wb-btn-active-pressDown:active { transform: translateY(2px) scale(0.98); } .wb-btn-active-shrink:active { transform: scale(0.92); } .wb-btn-active-rippleGlow:active { filter: brightness(1.25); box-shadow: 0 0 24px rgba(255,255,255,0.6); }`,
    `.wb-gal-item { overflow: hidden; position: relative; transition: transform 0.22s ease, filter 0.22s ease; } .wb-gal-item img { width: 100%; height: 100%; display: block; transition: transform 0.28s ease, filter 0.28s ease; } .wb-gal-eff-zoom .wb-gal-item:hover img { transform: scale(1.08); } .wb-gal-eff-lift .wb-gal-item:hover { transform: translateY(-5px); } .wb-gal-eff-grayscale .wb-gal-item img { filter: grayscale(100%); } .wb-gal-eff-grayscale .wb-gal-item:hover img { filter: grayscale(0%); }`,
    `.wb-global-audio { position: fixed; bottom: 16px; right: 16px; z-index: 90; background: #0f172a; color: #f8fafc; border: 1px solid #38bdf8; border-radius: 999px; padding: 5px 8px; display: flex; align-items: center; gap: 0; font-size: 12px; box-shadow: 0 8px 20px rgba(0,0,0,0.45); transition: transform 0.28s ease; } .wb-global-audio.pos-left { right: auto; left: 16px; } .wb-ga-toggle-btn { width: 28px; height: 28px; flex-shrink: 0; border-radius: 50%; border: none; background: #334155; color: #fff; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; } .wb-ga-body { display: flex; align-items: center; gap: 8px; overflow: hidden; max-width: 340px; margin-left: 8px; white-space: nowrap; transition: max-width 0.3s ease, margin-left 0.3s ease; } .wb-global-audio.is-minimized .wb-ga-body, .wb-global-audio.mode-toggle.is-hidden-window .wb-ga-body { max-width: 0; margin-left: 0; } .wb-global-audio.mode-slide.is-minimized { transform: translateX(calc(100% - 42px)); } .wb-global-audio.pos-left.mode-slide.is-minimized { transform: translateX(calc(-100% + 42px)); }`,
    `@media (max-width: 768px) { .wb-section-inner.is-free { height: auto !important; min-height: auto !important; display: flex; flex-direction: column; gap: 14px; } .wb-free-block { position: static !important; width: 100% !important; left: auto !important; top: auto !important; } .wb-section-inner.is-columns { grid-template-columns: 1fr !important; } }`,
  ];

  const pagesHtml = orderedPages.map((page, pIdx) => {
    const sections = page.sections || [];
    const sectionsHtml = sections.map((sec, sIdx) => {
      const bg = sec.background || {};
      const flt = sec.filters || {};
      const secCls = `wb-sec-p${pIdx}-s${sIdx}`;
      const filterCss = `saturate(${flt.saturate ?? 100}%) brightness(${flt.brightness ?? 100}%) contrast(${flt.contrast ?? 100}%) hue-rotate(${flt.hueRotate ?? 0}deg)${bg.blur ? ` blur(${bg.blur}px)` : ''}`;
      let bgHtml = '';
      let bgStyle = `filter:${filterCss};`;
      if (bg.type === 'gradient') bgStyle += `background:${resolveGradientBackgroundCss(bg.gradientConfig, bg.gradient)};`;
      else if (bg.type === 'image' && bg.mediaUrl) bgHtml = `<img src="${escapeHtml(bg.mediaUrl)}" alt="" />`;
      else if (bg.type === 'video' && bg.mediaUrl) bgHtml = `<video src="${escapeHtml(bg.mediaUrl)}" autoplay loop muted playsinline></video>`;
      else bgStyle += `background-color:${bg.color || '#ffffff'};`;

      let shadowCss = '';
      if (flt.shadow === 'soft') shadowCss = 'box-shadow: 0 10px 30px rgba(0,0,0,0.12);';
      else if (flt.shadow === 'deep') shadowCss = 'box-shadow: 0 20px 50px rgba(0,0,0,0.3);';
      else if (flt.shadow === 'inset') shadowCss = 'box-shadow: inset 0 0 80px rgba(0,0,0,0.45);';

      cssRules.push(`.${secCls} { min-height: ${sec.height || '420px'}; padding: ${sec.padding || '24px 0'}; ${shadowCss} }`);

      const isCols = sec.layoutMode === 'columns';
      let bodyHtml = '';
      if (isCols) {
        const cols = sec.columns || 2;
        const colBuckets = Array.from({ length: cols }, () => []);
        sec.blocks.forEach((b, bIdx) => {
          const { css, html } = blockToCssAndHtml(b, sec, pIdx, sIdx, bIdx);
          cssRules.push(css);
          colBuckets[Math.min(cols - 1, Math.max(0, b.frame?.columnIndex || 0))].push(html);
        });
        bodyHtml = `<div class="wb-section-inner is-columns" style="grid-template-columns:repeat(${cols},minmax(0,1fr));gap:${escapeHtml(sec.columnGap || '16px')};">${colBuckets.map((items) => `<div class="wb-col-slot">${items.join('')}</div>`).join('')}</div>`;
      } else {
        const itemsHtml = sec.blocks.map((b, bIdx) => {
          const { css, html } = blockToCssAndHtml(b, sec, pIdx, sIdx, bIdx);
          cssRules.push(css);
          return html;
        });
        bodyHtml = `<div class="wb-section-inner is-free" style="min-height:${escapeHtml(sec.height || '420px')};">${itemsHtml.join('')}</div>`;
      }

      return `<section class="wb-section ${secCls}"><div class="wb-section-bg" style="${escapeHtml(bgStyle)}">${bgHtml}</div>${bg.overlayOpacity ? `<div class="wb-section-overlay" style="background:${escapeHtml(bg.overlayColor || '#000')};opacity:${bg.overlayOpacity};"></div>` : ''}${bodyHtml}</section>`;
    });

    const bannerSection = page.isHome ? buildBannerHtml(state.banner, page) : '';
    const pgTransAttr = `data-pg-trans='${escapeHtml(JSON.stringify(page.transition || {}))}'`;
    return `<div class="wb-page ${pIdx === 0 ? 'is-active' : ''}" data-page-id="${escapeHtml(page.id)}" data-page-slug="${escapeHtml(page.slug)}" data-page-title="${escapeHtml(page.title)}" ${pgTransAttr} style="background:${escapeHtml(page.background || '#ffffff')};">${bannerSection}${sectionsHtml.join('')}</div>`;
  });

  const ga = state.globalAudio;
  const isGaHidden = ga?.playerMode === 'hidden' || ga?.showPlayer === false;
  const gaLeft = ga?.position === 'bottom-left';
  const gaMode = ga?.playerMode || 'minimizable';
  const gaModeCls = gaMode === 'slide' ? 'mode-slide' : gaMode === 'toggle' ? 'mode-toggle' : '';
  const gaInitMin = ga?.startCollapsed ? (gaMode === 'toggle' ? 'is-hidden-window' : 'is-minimized') : '';
  const gaBtnTxt = ga?.startCollapsed ? '🎵' : (gaMode === 'slide' ? (gaLeft ? '◀' : '▶') : gaMode === 'toggle' ? '✕' : '—');
  const cleanGaTitle = String(ga?.title || '').replace(/🎵/g, '').trim();
  const gaTitleHtml = cleanGaTitle ? `<span>${escapeHtml(cleanGaTitle)}</span>` : '';
  const globalAudioHtml = ga?.enabled
    ? `<div class="wb-global-audio ${gaLeft ? 'pos-left' : ''} ${gaModeCls} ${gaInitMin}" id="wb-global-audio-box" data-mode="${escapeHtml(gaMode)}" data-left="${gaLeft ? '1' : '0'}" style="${isGaHidden ? 'display:none;' : ''}"><button type="button" id="wb-ga-toggle" class="wb-ga-toggle-btn">${gaBtnTxt}</button><div class="wb-ga-body">${gaTitleHtml}<audio id="wb-global-audio-el" data-vol="${Number(ga.volume ?? 0.45)}" data-autoplay="${ga.autoplay ? '1' : '0'}" src="${escapeHtml(ga.url || '')}" ${ga.loop ? 'loop' : ''} ${ga.autoplay ? 'autoplay' : ''} controls style="height:26px;width:180px;flex-shrink:0;"></audio></div></div>`
    : '';

  const interactiveScript = `
  <script>
    (function() {
      ${getAudioEngineScript()}
      ${getAnimatorRuntimeScript()}

      var pages = Array.from(document.querySelectorAll('.wb-page'));
      var isTransitioning = false;
      function getPgTrans(pg) {
        try { return JSON.parse(pg.dataset.pgTrans || '{}'); } catch(e) { return {}; }
      }
      function runPageBlockAnims(pgEl, phase) {
        if (!pgEl) return;
        if (phase === 'enter') {
          pgEl.querySelectorAll('[data-wb-text-anim]').forEach(function(blkEl) {
            try {
              var ta = JSON.parse(blkEl.dataset.wbTextAnim);
              if (!ta.enabled) return;
              var targets = blkEl.querySelector('.wb-icard, .wb-hero-callout')
                ? Array.from(blkEl.querySelectorAll('h3, p'))
                : [blkEl.querySelector('h1, p, section')].filter(Boolean);
              if (ta.trigger === 'hover') {
                if (!blkEl.dataset.wbTextHoverBound) {
                  blkEl.dataset.wbTextHoverBound = '1';
                  blkEl.addEventListener('mouseenter', function() {
                    targets.forEach(function(t) { wbRunTextAnim(t, ta); });
                  });
                }
              } else {
                targets.forEach(function(t) { wbRunTextAnim(t, ta); });
              }
            } catch(err) {}
          });
        }
        pgEl.querySelectorAll('[data-wb-anim]').forEach(function(el) {
          try {
            var anim = JSON.parse(el.dataset.wbAnim);
            if (anim.mode !== 'presets') return;
            var trig = anim.presetTrigger || 'onEnter';
            if (trig === 'loop') {
              if (phase === 'enter') {
                wbRunElPreset(el, anim.enterEffects || ['fade'], 'loop', {
                  durationMs: anim.presetDurationMs || 1400,
                  distance: anim.slideDistance != null ? anim.slideDistance : 60,
                  baseRotation: parseFloat(el.dataset.wbRot || '0'),
                  baseScale: parseFloat(el.dataset.wbScale || '1'),
                  effectParams: anim.effectParams || {}
                });
              }
              return;
            }
            var match = phase === 'enter' ? (trig === 'onEnter' || trig === 'both') : (trig === 'onExit' || trig === 'both');
            if (!match) return;
            var effs = phase === 'exit' ? (anim.exitEffects || ['fade']) : (anim.enterEffects || ['fade']);
            wbRunElPreset(el, effs, phase, {
              durationMs: anim.presetDurationMs || 650,
              delayMs: phase === 'enter' ? (anim.enterDelayMs || 0) : 0,
              distance: anim.slideDistance != null ? anim.slideDistance : 60,
              baseRotation: parseFloat(el.dataset.wbRot || '0'),
              baseScale: parseFloat(el.dataset.wbScale || '1'),
              effectParams: anim.effectParams || {}
            });
          } catch(err) {}
        });
      }
      function showPage(id) {
        if (isTransitioning) return;
        var nextPg = pages.find(function(p) { return p.dataset.pageId === id; });
        var curPg = pages.find(function(p) { return p.classList.contains('is-active'); });
        if (!nextPg || curPg === nextPg) return;
        if (!curPg) {
          nextPg.classList.add('is-active');
          runPageBlockAnims(nextPg, 'enter');
          setTimeout(fitAllImages, 30);
          return;
        }
        var curTr = getPgTrans(curPg);
        var nextTr = getPgTrans(nextPg);
        var affect = nextTr.affectMode || 'pageAndElements';
        var dur = Math.max(150, Number(nextTr.durationMs || 650));
        var enterEff = nextTr.enterEffect || 'fade';
        var exitEff = (curTr.exitEffect && curTr.exitEffect !== 'same') ? curTr.exitEffect : ((curTr.enterEffect && curTr.enterEffect !== 'none') ? curTr.enterEffect : enterEff);

        if (affect !== 'pageOnly') runPageBlockAnims(curPg, 'exit');

        if (affect === 'elementsOnly' || (enterEff === 'none' && exitEff === 'none')) {
          var waitEl = affect === 'elementsOnly' ? Math.min(dur, 420) : 0;
          isTransitioning = true;
          setTimeout(function() {
            curPg.classList.remove('is-active');
            nextPg.classList.add('is-active');
            window.scrollTo(0, 0);
            setTimeout(fitAllImages, 30);
            if (affect !== 'pageOnly') runPageBlockAnims(nextPg, 'enter');
            isTransitioning = false;
          }, waitEl);
          return;
        }

        isTransitioning = true;
        curPg.classList.remove('is-active');
        curPg.classList.add('is-exiting');
        if (exitEff === 'cover' || exitEff === 'slideCover') curPg.classList.remove('is-top');
        nextPg.classList.add('is-active');
        window.scrollTo(0, 0);
        setTimeout(fitAllImages, 30);

        curPg.style.animation = exitEff !== 'none' ? ('wbPgExit-' + exitEff + ' ' + dur + 'ms cubic-bezier(0.22,1,0.36,1) forwards') : '';
        nextPg.style.animation = enterEff !== 'none' ? ('wbPgEnter-' + enterEff + ' ' + dur + 'ms cubic-bezier(0.22,1,0.36,1) forwards') : '';
        if (affect !== 'pageOnly') runPageBlockAnims(nextPg, 'enter');

        setTimeout(function() {
          curPg.classList.remove('is-exiting', 'is-top');
          curPg.style.animation = '';
          nextPg.style.animation = '';
          isTransitioning = false;
        }, dur + 40);
      }
      if (pages[0]) {
        var initTr = getPgTrans(pages[0]);
        if ((initTr.affectMode || 'pageAndElements') !== 'pageOnly') runPageBlockAnims(pages[0], 'enter');
      }
      document.addEventListener('click', function(e) {
        var link = e.target.closest('[data-nav-page]');
        if (link) { e.preventDefault(); showPage(link.dataset.navPage); return; }
        var home = e.target.closest('[data-nav-home]');
        if (home && pages[0]) { e.preventDefault(); showPage(pages[0].dataset.pageId); return; }
        var anchor = e.target.closest('a[href]');
        if (anchor) {
          var rawHref = anchor.getAttribute('href') || '';
          if (rawHref.startsWith('#') || rawHref.startsWith('/')) {
            var targetSlug = rawHref.slice(1).trim();
            if (targetSlug) {
              var foundPg = pages.find(function(p) { return p.dataset.pageSlug === targetSlug; });
              if (foundPg) { e.preventDefault(); showPage(foundPg.dataset.pageId); }
            }
          }
        }
      });

      var banner = document.getElementById('wb-home-banner');
      var bannerImg = document.getElementById('wb-banner-img');
      if (banner && bannerImg && banner.dataset.mode === 'carousel') {
        var imgs = JSON.parse(banner.dataset.images || '[]');
        var idx = 0;
        var ms = (parseInt(banner.dataset.interval, 10) || 4) * 1000;
        if (imgs.length > 1) setInterval(function() { idx = (idx + 1) % imgs.length; bannerImg.src = imgs[idx]; }, ms);
      }

      document.querySelectorAll('.wb-acc-head').forEach(function(btn) {
        btn.addEventListener('click', function() {
          var body = btn.nextElementSibling;
          var open = body.style.display !== 'none';
          body.style.display = open ? 'none' : 'block';
          btn.lastElementChild.textContent = open ? '▸' : '▾';
        });
      });

      document.querySelectorAll('.wb-tabs-box').forEach(function(box) {
        var btns = box.querySelectorAll('.wb-tab-btn');
        var panes = box.querySelectorAll('.wb-tab-pane');
        var tbg = box.dataset.tbg || '#f1f5f9';
        var tcol = box.dataset.tcol || '#475569';
        var abg = box.dataset.abg || '#2563eb';
        var acol = box.dataset.acol || '#ffffff';
        btns.forEach(function(b) {
          b.addEventListener('click', function() {
            var t = parseInt(b.dataset.tidx, 10);
            btns.forEach(function(x, i) {
              var act = i === t;
              x.classList.toggle('is-active', act);
              x.style.background = act ? abg : tbg;
              x.style.color = act ? acol : tcol;
            });
            panes.forEach(function(p, i) { p.style.display = i === t ? 'block' : 'none'; });
          });
        });
      });

      document.querySelectorAll('.wb-mcarousel').forEach(function(mc) {
        var slides = JSON.parse(mc.dataset.slides || '[]');
        if (!slides.length) return;
        var si = 0;
        var baseMs = (parseInt(mc.dataset.interval, 10) || 4) * 1000;
        var resumeMs = (parseInt(mc.dataset.resume || '6', 10)) * 1000;
        var allowNav = mc.dataset.nav !== '0';
        var hoverMode = mc.dataset.hover || 'pause';
        var vidMode = mc.dataset.vidmode || 'waitEnd';
        var timer = null;
        var isHovered = false;
        var remainingMs = baseMs;
        var lastTick = Date.now();

        function scheduleNext(delay) {
          clearTimeout(timer);
          if (slides.length <= 1) return;
          var cur = slides[si];
          if (cur.type === 'video' && vidMode === 'waitEnd') return;
          remainingMs = delay;
          lastTick = Date.now();
          timer = setTimeout(function() {
            if (isHovered && hoverMode !== 'ignore') return;
            si = (si + 1) % slides.length;
            renderSlide(baseMs);
          }, delay);
        }

        function renderSlide(nextDelay) {
          var s = slides[si];
          var mediaHtml = s.type === 'video'
            ? '<video class="wb-mc-vid" src="' + s.src + '" autoplay muted playsinline controls style="width:100%;height:100%;object-fit:cover;"></video>'
            : '<img src="' + s.src + '" style="width:100%;height:100%;object-fit:cover;" />';
          var navHtml = allowNav && slides.length > 1
            ? '<button type="button" class="wb-mc-prev" style="position:absolute;top:50%;left:10px;transform:translateY(-50%);background:rgba(15,23,42,0.75);color:#fff;border:none;border-radius:50%;width:34px;height:34px;cursor:pointer;">‹</button><button type="button" class="wb-mc-next" style="position:absolute;top:50%;right:10px;transform:translateY(-50%);background:rgba(15,23,42,0.75);color:#fff;border:none;border-radius:50%;width:34px;height:34px;cursor:pointer;">›</button>'
            : '';
          mc.innerHTML = mediaHtml + navHtml;
          var vid = mc.querySelector('.wb-mc-vid');
          if (vid && vidMode === 'waitEnd') {
            clearTimeout(timer);
            vid.addEventListener('ended', function() {
              si = (si + 1) % slides.length;
              renderSlide(baseMs);
            });
          } else {
            scheduleNext(nextDelay || baseMs);
          }
          var pBtn = mc.querySelector('.wb-mc-prev');
          var nBtn = mc.querySelector('.wb-mc-next');
          if (pBtn) pBtn.addEventListener('click', function() { si = (si - 1 + slides.length) % slides.length; renderSlide(Math.max(baseMs, resumeMs)); });
          if (nBtn) nBtn.addEventListener('click', function() { si = (si + 1) % slides.length; renderSlide(Math.max(baseMs, resumeMs)); });
        }

        mc.addEventListener('mouseenter', function() {
          isHovered = true;
          if (hoverMode === 'pause') {
            clearTimeout(timer);
            remainingMs = Math.max(400, remainingMs - (Date.now() - lastTick));
          } else if (hoverMode === 'reset') {
            clearTimeout(timer);
            remainingMs = baseMs;
          }
        });
        mc.addEventListener('mouseleave', function() {
          isHovered = false;
          if (hoverMode === 'pause') scheduleNext(remainingMs);
          else if (hoverMode === 'reset') scheduleNext(baseMs);
        });

        renderSlide(baseMs);
      });

      // Inicializar volumen y autoplay de reproductores de audio locales y global
      function initAudioEl(aud) {
        if (!aud) return;
        var v = parseFloat(aud.dataset.vol);
        if (!isNaN(v)) aud.volume = Math.max(0, Math.min(1, v));
        if (aud.dataset.autoplay === '1') {
          aud.play().catch(function() {
            var unlock = function() { aud.play().catch(function(){}); document.removeEventListener('click', unlock); };
            document.addEventListener('click', unlock);
          });
        }
      }
      document.querySelectorAll('.wb-audio-el').forEach(initAudioEl);
      initAudioEl(document.getElementById('wb-global-audio-el'));

      var gaBox = document.getElementById('wb-global-audio-box');
      var gaToggle = document.getElementById('wb-ga-toggle');
      if (gaBox && gaToggle) {
        gaToggle.addEventListener('click', function() {
          var m = gaBox.dataset.mode || 'minimizable';
          var isL = gaBox.dataset.left === '1';
          var cls = m === 'toggle' ? 'is-hidden-window' : 'is-minimized';
          var min = gaBox.classList.toggle(cls);
          gaToggle.textContent = min ? '🎵' : (m === 'slide' ? (isL ? '◀' : '▶') : m === 'toggle' ? '✕' : '—');
        });
      }

      document.querySelectorAll('.wb-icard').forEach(function(card) {
        var eff = card.dataset.eff;
        if (eff === 'tilt3d') {
          var deg = Number(card.dataset.tiltDeg || 14);
          var persp = Number(card.dataset.tiltPersp || 600);
          var outer = Math.max(0, Number(card.dataset.tiltOuter || 0));
          var applyT = function(ev) {
            var r = card.getBoundingClientRect();
            if (!r.width || !r.height) return;
            var px = Math.max(0, Math.min(1, (ev.clientX - r.left + outer) / (r.width + outer * 2)));
            var py = Math.max(0, Math.min(1, (ev.clientY - r.top + outer) / (r.height + outer * 2)));
            card.style.transform = 'perspective(' + persp + 'px) rotateX(' + ((0.5 - py) * deg) + 'deg) rotateY(' + ((px - 0.5) * deg) + 'deg)';
          };
          if (outer > 0) {
            document.addEventListener('mousemove', function(ev) {
              var r = card.getBoundingClientRect();
              if (ev.clientX >= r.left - outer && ev.clientX <= r.right + outer && ev.clientY >= r.top - outer && ev.clientY <= r.bottom + outer) applyT(ev);
              else card.style.transform = '';
            });
          } else {
            card.addEventListener('mousemove', applyT);
            card.addEventListener('mouseleave', function() { card.style.transform = ''; });
          }
        } else if (eff === 'spotlight') {
          var spCol = card.dataset.spotCol || 'rgba(56,189,248,0.28)';
          var spRad = Number(card.dataset.spotRad || 180);
          card.addEventListener('mousemove', function(ev) {
            var r = card.getBoundingClientRect();
            var px = (ev.clientX - r.left) / r.width;
            var py = (ev.clientY - r.top) / r.height;
            var sp = card.querySelector('.wb-icard-spot');
            if (sp) sp.style.background = 'radial-gradient(' + spRad + 'px circle at ' + Math.round(px * 100) + '% ' + Math.round(py * 100) + '%, ' + spCol + ', transparent 70%)';
          });
        }
      });

      document.querySelectorAll('.wb-visual-form').forEach(function(f) {
        f.addEventListener('submit', function(e) { e.preventDefault(); alert('Formulario enviado (vista visual).'); });
      });

      var panelBtn = document.getElementById('wb-panel-toggle');
      var panelDrawer = document.getElementById('wb-panel-drawer');
      var sideBackdrop = document.getElementById('wb-side-backdrop');
      var sideClose = document.getElementById('wb-side-close');
      function togglePanel(force) {
        if (!panelDrawer) return;
        var next = typeof force === 'boolean' ? force : !panelDrawer.classList.contains('is-open');
        panelDrawer.classList.toggle('is-open', next);
        if (sideBackdrop) sideBackdrop.classList.toggle('is-open', next);
      }
      if (panelBtn && panelDrawer) panelBtn.addEventListener('click', function() { togglePanel(); });
      if (sideBackdrop) sideBackdrop.addEventListener('click', function() { togglePanel(false); });
      if (sideClose) sideClose.addEventListener('click', function() { togglePanel(false); });
      document.querySelectorAll('.wb-sec-toggle').forEach(function(btn) {
        btn.addEventListener('click', function(e) {
          e.stopPropagation();
          var sec = btn.closest('.wb-drawer-sec');
          if (sec) { sec.classList.toggle('is-expanded'); btn.textContent = sec.classList.contains('is-expanded') ? '▾' : '▸'; }
        });
      });

      var navWrap = document.getElementById('wb-navbar-wrap');
      var navEl = document.getElementById('wb-navbar');
      if (navWrap && navEl) {
        var behavior = navWrap.dataset.behavior || 'static';
        var design = navWrap.dataset.design || 'rect';
        var animType = navWrap.dataset.animType || 'none';
        var speed = parseInt(navWrap.dataset.speed, 10) || 300;
        var sens = Math.max(10, parseInt(navWrap.dataset.sens, 10) || 160);
        var minOp = parseFloat(navWrap.dataset.minOp || '0');
        var maxOp = parseFloat(navWrap.dataset.maxOp || '1');
        var opMode = navWrap.dataset.opMode || 'top';
        var reactMode = navWrap.dataset.reactMode || 'progressive';
        var lastY = window.scrollY;
        var hiddenByScroll = false;
        function updateNav(cursorY) {
          var y = window.scrollY;
          if (animType === 'shape' || design === 'both') {
            navWrap.style.transition = 'padding ' + speed + 'ms ease';
            navEl.style.transition = 'border-radius ' + speed + 'ms ease, transform ' + speed + 'ms ease, opacity ' + speed + 'ms ease';
            navWrap.classList.toggle('is-rounded', y > 12);
          } else {
            navEl.style.transition = animType === 'none' ? 'none' : 'transform ' + speed + 'ms ease, opacity ' + speed + 'ms ease';
          }
          var dy = y - lastY;
          if (dy > 3 && y > 60) hiddenByScroll = true;
          else if (dy < -3 || y <= 20) hiddenByScroll = false;
          lastY = y;
          if (behavior === 'dynamicFloating') {
            if (animType === 'slide') { navEl.style.transform = hiddenByScroll ? 'translateY(-130%)' : 'translateY(0)'; navEl.style.visibility = 'visible'; }
            else if (animType === 'none') { navEl.style.visibility = hiddenByScroll ? 'hidden' : 'visible'; navEl.style.opacity = hiddenByScroll ? '0' : '1'; }
          }
          if (animType === 'opacity') {
            var op = maxOp;
            if (opMode === 'top') op = maxOp - Math.min(1, Math.max(0, y / sens)) * (maxOp - minOp);
            else {
              op = hiddenByScroll ? minOp : maxOp;
              if (opMode === 'reactive' && cursorY !== null && hiddenByScroll) {
                var rect = navWrap.getBoundingClientRect();
                var dist = Math.max(0, cursorY - rect.bottom);
                if (reactMode === 'instant') { if (dist <= 60) op = maxOp; }
                else op = Math.max(op, minOp + Math.max(0, 1 - dist / Math.max(60, sens)) * (maxOp - minOp));
              }
            }
            navEl.style.opacity = String(Math.max(0, Math.min(1, op)));
          }
        }
        window.addEventListener('scroll', function() { updateNav(null); }, { passive: true });
        if (opMode === 'reactive') window.addEventListener('mousemove', function(ev) { updateNav(ev.clientY); });
        updateNav(null);
      }

      var searchToggle = document.getElementById('wb-search-toggle');
      var searchInput = document.getElementById('wb-search-input');
      var searchRes = document.getElementById('wb-search-results');
      if (searchToggle && searchInput) searchToggle.addEventListener('click', function() { searchInput.classList.toggle('is-collapsed'); });
      if (searchInput && searchRes) {
        searchInput.addEventListener('input', function() {
          var q = searchInput.value.trim().toLowerCase();
          if (!q) { searchRes.style.display = 'none'; return; }
          var matches = pages.filter(function(p) { return (p.dataset.pageTitle + ' ' + p.textContent).toLowerCase().includes(q); });
          searchRes.innerHTML = matches.length ? matches.map(function(p) { return '<a href="#" data-nav-page="' + p.dataset.pageId + '">' + p.dataset.pageTitle + '</a>'; }).join('') : '<div style="padding:8px 12px;font-size:12px;">Sin resultados</div>';
          searchRes.style.display = 'block';
        });
      }

      // Animator y Sonidos interactivos
      var scrollSoundBlocks = [];
      document.querySelectorAll('[data-wb-sound]').forEach(function(el) {
        var cfg = JSON.parse(el.dataset.wbSound);
        if (!cfg.enabled) return;
        if (cfg.trigger === 'click') el.addEventListener('click', function() { wbPlaySound(cfg); });
        else if (cfg.trigger === 'hover') el.addEventListener('mouseenter', function() { wbPlaySound(cfg); });
        else if (cfg.trigger === 'input') el.addEventListener('input', function() { wbPlaySound(cfg); });
        else if (cfg.trigger === 'scroll') scrollSoundBlocks.push({ cfg: cfg, lastY: 0 });
      });

      var scrollCfg = ${JSON.stringify(state.scrollConfig || { smoothScroll: true, smoothAnimation: true, smoothFactor: 0.14 })};
      var animEls = Array.from(document.querySelectorAll('[data-wb-anim]'));
      var loopStart = performance.now();
      function tickAnimations(now) {
        var hasLoop = false;
        animEls.forEach(function(el) {
          var anim = JSON.parse(el.dataset.wbAnim);
          var baseRot = parseFloat(el.dataset.wbRot || '0');
          var baseScale = parseFloat(el.dataset.wbScale || '1');
          if (anim.mode === 'loop') {
            hasLoop = true;
            var dur = Math.max(200, anim.durationMs || 2200);
            var raw = ((now - loopStart) % dur) / dur;
            var pct = anim.direction === 'alternate' ? (raw < 0.5 ? raw * 200 : (1 - raw) * 200) : raw * 100;
            wbApplyAnim(el, wbInterp(anim.keyframes, pct), baseRot, baseScale);
          }
        });
        if (hasLoop) requestAnimationFrame(tickAnimations);
      }
      requestAnimationFrame(tickAnimations);

      var smoothTargetY = window.scrollY;
      var smoothCurY = window.scrollY;
      var smoothRaf = 0;
      var isProgScroll = false;

      function applyScrollFrame() {
        var curPg = pages.find(function(p) { return p.classList.contains('is-active'); }) || document.documentElement;
        var navEl = document.getElementById('wb-navbar-wrap');
        var totalPgH = (curPg.scrollHeight || document.documentElement.scrollHeight) + (navEl ? navEl.offsetHeight : 0);
        var spanH = Math.max(400, totalPgH - window.innerHeight);
        var sy = window.scrollY;
        var fac = Math.max(0.04, Math.min(0.45, Number(scrollCfg.smoothFactor != null ? scrollCfg.smoothFactor : 0.14)));
        var needsMore = false;

        if (scrollCfg.smoothScroll) {
          var dy = smoothTargetY - smoothCurY;
          if (Math.abs(dy) > 0.35) {
            smoothCurY += dy * fac;
            isProgScroll = true;
            window.scrollTo(0, smoothCurY);
            sy = smoothCurY;
            needsMore = true;
          } else if (Math.abs(dy) > 0) {
            smoothCurY = smoothTargetY;
            isProgScroll = true;
            window.scrollTo(0, smoothCurY);
            sy = smoothCurY;
          }
        }

        animEls.forEach(function(el) {
          var anim = JSON.parse(el.dataset.wbAnim);
          if (anim.mode !== 'scrollProgress') return;
          var baseRot = parseFloat(el.dataset.wbRot || '0');
          var baseScale = parseFloat(el.dataset.wbScale || '1');
          var target = wbInterp(anim.keyframes, sy, { isScrollPx: true, pageScrollSpan: spanH });
          if (!scrollCfg.smoothAnimation) {
            wbApplyAnim(el, target, baseRot, baseScale);
            return;
          }
          var cur = el._wbSm || { x: target.x||0, y: target.y||0, scale: target.scale!=null?target.scale:1, rotate: target.rotate||0, opacity: target.opacity!=null?target.opacity:1, blur: target.blur||0 };
          ['x','y','scale','rotate','opacity','blur'].forEach(function(k) {
            var def = (k === 'scale' || k === 'opacity') ? 1 : 0;
            var tv = target[k] != null ? target[k] : def;
            var cv = cur[k] != null ? cur[k] : def;
            var diff = tv - cv;
            if (Math.abs(diff) > 0.01) { cur[k] = cv + diff * fac; needsMore = true; }
            else { cur[k] = tv; }
          });
          el._wbSm = cur;
          wbApplyAnim(el, cur, baseRot, baseScale);
        });

        scrollSoundBlocks.forEach(function(item) {
          var sens = Math.max(20, item.cfg.sensitivity || 120);
          if (Math.abs(sy - item.lastY) >= sens) {
            item.lastY = sy;
            wbPlaySound(item.cfg);
          }
        });

        if (needsMore) smoothRaf = requestAnimationFrame(applyScrollFrame);
        else smoothRaf = 0;
      }

      function kickSmoothLoop() {
        if (!smoothRaf) smoothRaf = requestAnimationFrame(applyScrollFrame);
      }

      if (scrollCfg.smoothScroll) {
        window.addEventListener('wheel', function(e) {
          if (e.ctrlKey || e.target.closest('.wb-side-panel, textarea, select')) return;
          e.preventDefault();
          var maxS = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
          smoothTargetY = Math.max(0, Math.min(maxS, smoothTargetY + e.deltaY));
          kickSmoothLoop();
        }, { passive: false });
      }

      window.addEventListener('scroll', function() {
        if (isProgScroll) { isProgScroll = false; }
        else { smoothTargetY = window.scrollY; smoothCurY = window.scrollY; }
        kickSmoothLoop();
      }, { passive: true });
      applyScrollFrame();

      function fitAllImages() {
        document.querySelectorAll('.wb-fit-img').forEach(function(img) {
          var frame = img.parentElement;
          if (!frame || !img.naturalWidth || !img.naturalHeight) return;
          var fw = frame.clientWidth, fh = frame.clientHeight;
          if (!fw || !fh) return;
          var natR = img.naturalWidth / img.naturalHeight, frmR = fw / fh;
          var mode = img.dataset.aspect || 'cover';
          if (mode === 'fill') { img.style.width = fw + 'px'; img.style.height = fh + 'px'; }
          else if (mode === 'contain') {
            if (natR >= frmR) { img.style.width = fw + 'px'; img.style.height = Math.round(fw / natR) + 'px'; }
            else { img.style.height = fh + 'px'; img.style.width = Math.round(fh * natR) + 'px'; }
          } else {
            if (natR >= frmR) { img.style.height = fh + 'px'; img.style.width = Math.round(fh * natR) + 'px'; }
            else { img.style.width = fw + 'px'; img.style.height = Math.round(fw / natR) + 'px'; }
          }
        });
      }
      document.querySelectorAll('.wb-fit-img').forEach(function(img) {
        if (img.complete) fitAllImages(); else img.addEventListener('load', fitAllImages);
      });
      window.addEventListener('resize', fitAllImages);
    })();
  </script>`;

  const css = cssRules.join('\n\n');
  const navbarHtml = buildNavbarHtml(state);
  const safeProjectJson = JSON.stringify(serializeProject(state)).replace(/<\/script/gi, '<\\/script');
  const html = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="generator" content="${EDITOR_GENERATOR}" />
  <meta name="webbuilder-signature" content="${EDITOR_SIGNATURE}" />
  <title>${escapeHtml(state.siteTitle || homePage?.title || 'Mi Sitio Web')}</title>
  <link rel="stylesheet" href="styles.css" />
</head>
<body>
${getSvgPixelFiltersHtml()}
${navbarHtml}
<div class="wb-pages-stage" id="wb-pages-stage">
${pagesHtml.join('\n')}
</div>
${globalAudioHtml}
  <script type="application/json" id="wb-studio-project-data" data-wb-signature="${EDITOR_SIGNATURE}">${safeProjectJson}</script>
${interactiveScript}
</body>
</html>
`;
  const standaloneHtml = html.replace('  <link rel="stylesheet" href="styles.css" />', `  <style>\n${css}\n  </style>`);
  return { html, css, standaloneHtml };
}
