/**
 * Motor de Keyframes, Presets combinables (hasta 3) y Transiciones de Página para Animator.
 */

export const PAGE_TRANSITION_OPTIONS = [
  { id: 'none', label: 'Ninguna (instantánea)' },
  { id: 'fade', label: 'Desvanecimiento' },
  { id: 'slideLeft', label: 'Deslizamiento (Izquierda)' },
  { id: 'slideRight', label: 'Deslizamiento (Derecha)' },
  { id: 'slideUp', label: 'Deslizamiento (Vertical)' },
  { id: 'cover', label: 'Superposición' },
  { id: 'slideCover', label: 'Deslizamiento + Superposición' },
  { id: 'blur', label: 'Difuminado / Blureado' },
  { id: 'pixelate', label: 'Pixeleado' },
  { id: 'pageFlip', label: 'Vuelta de página (Libro)' },
  { id: 'cube3d', label: '3D: Cubo giratorio' },
  { id: 'flip3d', label: '3D: Volteo de tarjeta' },
  { id: 'door3d', label: '3D: Puerta abatible' },
  { id: 'zoomDepth3d', label: '3D: Profundidad / Túnel' },
  { id: 'watercolor', label: 'Acuarela' },
  { id: 'curtain', label: 'Cortina reveladora' },
  { id: 'iris', label: 'Iris circular' },
];

export const ELEMENT_EFFECT_OPTIONS = [
  { id: 'fade', label: 'Desvanecimiento' },
  { id: 'slideUp', label: 'Deslizamiento desde arriba' },
  { id: 'slideDown', label: 'Deslizamiento desde abajo' },
  { id: 'slideLeft', label: 'Deslizamiento izquierda' },
  { id: 'slideRight', label: 'Deslizamiento derecha' },
  { id: 'zoom', label: 'Zoom' },
  { id: 'blur', label: 'Difuminado / Blureado' },
  { id: 'pixelate', label: 'Pixeleado' },
  { id: 'rotate', label: 'Rotación' },
  { id: 'flip', label: 'Vuelta 3D' },
  { id: 'flicker', label: 'Titileo' },
  { id: 'bounce', label: 'Rebote' },
  { id: 'swing', label: 'Balanceo' },
  { id: 'clipWipe', label: 'Barrido / Revelado' },
];

export const INTERP_TYPES = [
  { id: 'bezier', label: 'Bezier' },
  { id: 'linear', label: 'Lineal' },
  { id: 'constant', label: 'Constante (Paso)' },
  { id: 'sine', label: 'Sinusoidal' },
  { id: 'quad', label: 'Cuadrática' },
  { id: 'cubic', label: 'Cúbica' },
  { id: 'expo', label: 'Exponencial' },
  { id: 'back', label: 'Rebote suave (Back)' },
  { id: 'bounce', label: 'Rebote (Bounce)' },
  { id: 'elastic', label: 'Elástica' },
];

export const EASE_TYPES = [
  { id: 'easeInOut', label: 'Entrada y salida gradual' },
  { id: 'easeIn', label: 'Incorporación gradual (Ease In)' },
  { id: 'easeOut', label: 'Retirada gradual (Ease Out)' },
];

export const HANDLE_TYPES = [
  { id: 'autoClamped', label: 'Sujeción automática' },
  { id: 'auto', label: 'Automático' },
  { id: 'aligned', label: 'Alineado' },
  { id: 'vector', label: 'Vector' },
  { id: 'free', label: 'Libre' },
];

export const TEXT_GRANULARITIES = [
  { id: 'paragraph', label: 'Por párrafo' },
  { id: 'sentence', label: 'Por frase' },
  { id: 'line', label: 'Por línea' },
  { id: 'word', label: 'Por palabra' },
  { id: 'char', label: 'Por letra / carácter' },
];

export const TEXT_ANIM_EFFECTS = [
  { id: 'fade', label: 'Desvanecimiento' },
  { id: 'progressiveFade', label: 'Desvanecimiento progresivo' },
  { id: 'zoom', label: 'Zoom' },
  { id: 'typing', label: 'Escritura / Typing' },
  { id: 'militaryScramble', label: 'Aleatorio (Estilo Militar / COD)' },
  { id: 'flip', label: 'Vuelta 3D' },
  { id: 'bounce', label: 'Rebote' },
  { id: 'slideUp', label: 'Deslizamiento suave' },
  { id: 'blurReveal', label: 'Enfoque / Blur' },
  { id: 'glitch', label: 'Glitch digital' },
];

export function solveCubicBezierY(x, x1, y1, x2, y2) {
  const cx1 = Math.max(0.01, Math.min(0.99, x1));
  const cx2 = Math.max(0.01, Math.min(0.99, x2));
  const bez = (u, a, b) => 3 * u * (1 - u) * (1 - u) * a + 3 * u * u * (1 - u) * b + u * u * u;
  let lo = 0;
  let hi = 1;
  let u = x;
  for (let i = 0; i < 14; i++) {
    u = (lo + hi) * 0.5;
    if (bez(u, cx1, cx2) < x) lo = u;
    else hi = u;
  }
  return bez(u, y1, y2);
}

function easeBase(type, t) {
  const clamp = Math.max(0, Math.min(1, t));
  if (type === 'sine') return 1 - Math.cos((clamp * Math.PI) / 2);
  if (type === 'quad') return clamp * clamp;
  if (type === 'cubic') return clamp * clamp * clamp;
  if (type === 'expo') return clamp === 0 ? 0 : Math.pow(2, 10 * clamp - 10);
  if (type === 'back') {
    const s = 1.70158;
    return (s + 1) * clamp * clamp * clamp - s * clamp * clamp;
  }
  if (type === 'bounce') {
    const out = (x) => {
      const n1 = 7.5625;
      const d1 = 2.75;
      if (x < 1 / d1) return n1 * x * x;
      if (x < 2 / d1) return n1 * (x -= 1.5 / d1) * x + 0.75;
      if (x < 2.5 / d1) return n1 * (x -= 2.25 / d1) * x + 0.9375;
      return n1 * (x -= 2.625 / d1) * x + 0.984375;
    };
    return 1 - out(1 - clamp);
  }
  if (type === 'elastic') {
    if (clamp === 0 || clamp === 1) return clamp;
    return -Math.pow(2, 10 * clamp - 10) * Math.sin((clamp * 10 - 10.75) * ((2 * Math.PI) / 3));
  }
  return clamp;
}

export function evalSegmentFactor(t, prevKf, nextKf) {
  const interp = prevKf?.interp || 'linear';
  const easeType = prevKf?.easeType || 'easeInOut';
  if (interp === 'constant') return t >= 1 ? 1 : 0;
  if (interp === 'linear') return t;
  if (interp === 'bezier') {
    const hOut = prevKf?.hOut || { dx: 0.25, dy: 0 };
    const hIn = nextKf?.hIn || { dx: -0.25, dy: 0 };
    const x1 = Math.max(0.02, Math.min(0.95, hOut.dx ?? 0.25));
    const y1 = hOut.dy ?? 0;
    const x2 = Math.max(0.05, Math.min(0.98, 1 + (hIn.dx ?? -0.25)));
    const y2 = 1 + (hIn.dy ?? 0);
    return solveCubicBezierY(t, x1, y1, x2, y2);
  }
  if (easeType === 'easeIn') return easeBase(interp, t);
  if (easeType === 'easeOut') return 1 - easeBase(interp, 1 - t);
  return t < 0.5 ? 0.5 * easeBase(interp, t * 2) : 1 - 0.5 * easeBase(interp, (1 - t) * 2);
}

export function getKfPos(kf, isScrollPx = false, pageScrollSpan = 1000) {
  if (!kf) return 0;
  if (!isScrollPx) return kf.at ?? 0;
  if (kf.scrollPx !== undefined && kf.scrollPx !== null) return Number(kf.scrollPx);
  return ((kf.at ?? 0) / 100) * Math.max(200, pageScrollSpan);
}

export function interpolateKeyframes(keyframes = [], progress = 0, opts = {}) {
  if (!keyframes.length) {
    return { x: 0, y: 0, scale: 1, rotate: 0, opacity: 1, blur: 0 };
  }
  const isScrollPx = Boolean(opts.isScrollPx);
  const spanTotal = Math.max(200, Number(opts.pageScrollSpan || 1000));
  const posOf = (k) => getKfPos(k, isScrollPx, spanTotal);
  const sorted = [...keyframes].sort((a, b) => posOf(a) - posOf(b));
  const p = isScrollPx ? Math.max(0, progress) : Math.max(0, Math.min(100, progress));

  if (p <= posOf(sorted[0])) return { ...sorted[0] };
  if (p >= posOf(sorted[sorted.length - 1])) return { ...sorted[sorted.length - 1] };

  let prev = sorted[0];
  let next = sorted[sorted.length - 1];
  for (let i = 0; i < sorted.length - 1; i++) {
    if (p >= posOf(sorted[i]) && p <= posOf(sorted[i + 1])) {
      prev = sorted[i];
      next = sorted[i + 1];
      break;
    }
  }

  const segSpan = Math.max(0.0001, posOf(next) - posOf(prev));
  const rawT = (p - posOf(prev)) / segSpan;
  const f = evalSegmentFactor(rawT, prev, next);
  const lerp = (a, b) => a + (b - a) * f;

  return {
    x: lerp(prev.x ?? 0, next.x ?? 0),
    y: lerp(prev.y ?? 0, next.y ?? 0),
    scale: lerp(prev.scale ?? 1, next.scale ?? 1),
    rotate: lerp(prev.rotate ?? 0, next.rotate ?? 0),
    opacity: lerp(prev.opacity ?? 1, next.opacity ?? 1),
    blur: lerp(prev.blur ?? 0, next.blur ?? 0),
  };
}

export function applyKeyframeToElement(el, kf, baseRotation = 0) {
  if (!el || !kf) return;
  const rot = (baseRotation || 0) + (kf.rotate || 0);
  el.style.transform = `translate(${kf.x || 0}px, ${kf.y || 0}px) scale(${kf.scale ?? 1}) rotate(${rot}deg)`;
  el.style.opacity = String(Math.max(0, Math.min(1, kf.opacity ?? 1)));
  el.style.filter = kf.blur ? `blur(${kf.blur}px)` : '';
}

export function getSvgPixelFiltersHtml() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0" style="position:absolute;width:0;height:0;overflow:hidden;pointer-events:none;" aria-hidden="true">
    <defs>
      <filter id="wb-pix-4"><feFlood x="1" y="1" width="2" height="2"/><feComposite width="4" height="4"/><feTile result="t"/><feComposite in="SourceGraphic" in2="t" operator="in"/><feMorphology operator="dilate" radius="1"/></filter>
      <filter id="wb-pix-8"><feFlood x="3" y="3" width="2" height="2"/><feComposite width="8" height="8"/><feTile result="t"/><feComposite in="SourceGraphic" in2="t" operator="in"/><feMorphology operator="dilate" radius="3"/></filter>
      <filter id="wb-pix-12"><feFlood x="5" y="5" width="2" height="2"/><feComposite width="12" height="12"/><feTile result="t"/><feComposite in="SourceGraphic" in2="t" operator="in"/><feMorphology operator="dilate" radius="5"/></filter>
      <filter id="wb-pix-16"><feFlood x="7" y="7" width="2" height="2"/><feComposite width="16" height="16"/><feTile result="t"/><feComposite in="SourceGraphic" in2="t" operator="in"/><feMorphology operator="dilate" radius="7"/></filter>
    </defs>
  </svg>`;
}

export function ensureSvgPixelFilters() {
  if (typeof document === 'undefined' || document.getElementById('wb-pix-8')) return;
  const wrap = document.createElement('div');
  wrap.innerHTML = getSvgPixelFiltersHtml();
  if (wrap.firstElementChild) document.body.appendChild(wrap.firstElementChild);
}

export function buildComposedEffectKeyframes(effects = [], phase = 'enter', opts = {}) {
  const list = (effects || []).filter(Boolean).slice(0, 3);
  if (!list.length) return null;
  const ep = opts.effectParams || {};
  const dist = Number(opts.distance ?? 60);
  const baseRot = Number(opts.baseRotation ?? 0);
  const baseScale = Number(opts.baseScale ?? 1);
  const zoomFrom = Number(ep.zoomFrom ?? 0.55);
  const fadeFrom = Number(ep.fadeFrom ?? 0);
  const blurPx = Number(ep.blurPx ?? 14);
  const pixSize = Math.max(4, Number(ep.pixelSize ?? 12));
  const pixId = pixSize >= 14 ? 'wb-pix-16' : pixSize >= 10 ? 'wb-pix-12' : pixSize >= 6 ? 'wb-pix-8' : 'wb-pix-4';
  const rotateDeg = Number(ep.rotateDeg ?? 140);
  const flipDeg = Number(ep.flipDeg ?? 90);
  const flipAxis = ep.flipAxis === 'X' ? 'X' : 'Y';
  const swingDeg = Number(ep.swingDeg ?? 14);
  const bounceH = Number(ep.bounceHeight ?? 18);
  const flickerCount = Math.max(1, Math.min(6, Math.round(Number(ep.flickerCount ?? 3))));
  const flickerMin = Math.max(0, Math.min(0.8, Number(ep.flickerMinOp ?? 0.18)));
  const has = (id) => list.includes(id);

  let tx = 0;
  let ty = 0;
  let sc = baseScale;
  let rot = baseRot;
  let rotFlip = 0;
  let op = 1;
  let blur = 0;
  let usePix = false;
  let clip0 = '';

  const sign = phase === 'exit' ? -1 : 1;
  if (has('slideLeft')) tx -= dist * sign;
  if (has('slideRight')) tx += dist * sign;
  if (has('slideUp')) ty -= dist * sign;
  if (has('slideDown')) ty += dist * sign;
  if (has('fade')) op = fadeFrom;
  if (has('zoom')) sc *= zoomFrom;
  if (has('blur')) blur += blurPx;
  if (has('pixelate')) usePix = true;
  if (has('rotate')) rot += phase === 'exit' ? rotateDeg : -rotateDeg;
  if (has('flip')) rotFlip = phase === 'exit' ? -flipDeg : flipDeg;
  if (has('clipWipe')) clip0 = 'inset(0 100% 0 0)';

  const makeState = (kTx, kTy, kSc, kRot, kFlip, kOp, kBlur, pixRef, kClip) => {
    const parts = [];
    if (kFlip) parts.push('perspective(900px)');
    if (kTx || kTy) parts.push(`translate(${kTx}px, ${kTy}px)`);
    if (kSc !== 1) parts.push(`scale(${kSc})`);
    if (kRot) parts.push(`rotate(${kRot}deg)`);
    if (kFlip) parts.push(`rotate${flipAxis}(${kFlip}deg)`);
    const st = {
      transform: parts.length ? parts.join(' ') : 'none',
      opacity: kOp,
    };
    const flts = [];
    if (kBlur > 0) flts.push(`blur(${kBlur}px)`);
    if (pixRef) flts.push(`url(#${pixRef})`);
    st.filter = flts.length ? flts.join(' ') : 'none';
    if (kClip) st.clipPath = kClip;
    return st;
  };

  const extPix = usePix ? pixId : '';
  const extState = makeState(tx, ty, sc, rot, rotFlip, op, blur, extPix, clip0);
  const restState = makeState(0, 0, baseScale, baseRot, 0, 1, 0, '', clip0 ? 'inset(0 0 0 0)' : '');

  if (phase === 'loop') {
    if (has('swing')) {
      return [
        makeState(0, 0, baseScale, baseRot, 0, 1, 0, '', ''),
        makeState(tx * 0.5, ty * 0.5, has('zoom') ? baseScale * zoomFrom : baseScale, baseRot + swingDeg, rotFlip * 0.5, has('fade') ? fadeFrom : 1, blur * 0.5, extPix, ''),
        makeState(0, 0, baseScale, baseRot, 0, 1, 0, '', ''),
        makeState(-tx * 0.5, -ty * 0.5, baseScale, baseRot - swingDeg, -rotFlip * 0.5, 1, 0, '', ''),
        makeState(0, 0, baseScale, baseRot, 0, 1, 0, '', ''),
      ];
    }
    if (has('bounce')) {
      return [
        restState,
        makeState(tx * 0.5, -bounceH, has('zoom') ? baseScale * 1.08 : sc, rot * 0.25, rotFlip * 0.5, Math.max(0.25, op), blur * 0.5, extPix, ''),
        restState,
      ];
    }
    const mid = makeState(tx, ty, has('zoom') ? baseScale * zoomFrom : sc, rot, rotFlip, has('flicker') ? flickerMin : Math.max(0.2, op), blur, extPix, clip0);
    return [restState, mid, restState];
  }

  const frames = phase === 'exit' ? [restState] : [extState];
  if (has('flicker')) {
    for (let f = 0; f < flickerCount; f++) {
      const kOp = f % 2 === 0 ? flickerMin : 0.96;
      const ratio = 1 - (f + 1) / (flickerCount + 1);
      frames.push(makeState(tx * ratio, ty * ratio, baseScale + (sc - baseScale) * ratio, baseRot + (rot - baseRot) * ratio, rotFlip * ratio, kOp, blur * ratio, ratio > 0.4 ? extPix : '', ''));
    }
  } else if (has('swing')) {
    frames.push(makeState(tx * 0.4, ty * 0.4, baseScale, baseRot + swingDeg, 0, Math.max(0.7, op), blur * 0.3, '', ''));
    frames.push(makeState(tx * 0.15, ty * 0.15, baseScale, baseRot - Math.round(swingDeg * 0.65), 0, 1, 0, '', ''));
    frames.push(makeState(0, 0, baseScale, baseRot + Math.round(swingDeg * 0.3), 0, 1, 0, '', ''));
  } else if (has('bounce')) {
    frames.push(makeState(0, -bounceH, baseScale * 1.06, baseRot, 0, 1, 0, '', ''));
    frames.push(makeState(0, Math.round(bounceH * 0.25), baseScale * 0.98, baseRot, 0, 1, 0, '', ''));
  } else if (usePix) {
    frames.push(makeState(tx * 0.5, ty * 0.5, baseScale * 0.98, baseRot, 0, Math.max(0.65, op), blur * 0.4, 'wb-pix-8', ''));
    frames.push(makeState(tx * 0.15, ty * 0.15, baseScale, baseRot, 0, 1, 0, 'wb-pix-4', ''));
  }
  frames.push(phase === 'exit' ? extState : restState);
  return frames;
}

export function playElementPresetPreview(el, effects = [], phase = 'enter', opts = {}) {
  if (!el || typeof el.animate !== 'function') return null;
  ensureSvgPixelFilters();
  const ep = opts.effectParams || {};
  if (ep.transformOrigin) el.style.transformOrigin = ep.transformOrigin;
  const frames = buildComposedEffectKeyframes(effects, phase, opts);
  if (!frames) return null;
  const isLoop = phase === 'loop';
  return el.animate(frames, {
    duration: Math.max(150, Number(opts.durationMs ?? 650)),
    delay: Math.max(0, Number(opts.delayMs ?? 0)),
    easing: ep.easing || (isLoop ? 'ease-in-out' : 'cubic-bezier(0.22, 1, 0.36, 1)'),
    iterations: isLoop ? Infinity : 1,
    fill: isLoop ? 'none' : 'both',
  });
}

export function getPageTransitionCss() {
  return `
    .wb-pages-stage { position: relative; width: 100%; overflow-x: hidden; perspective: 1400px; transform-style: preserve-3d; }
    .wb-page { display: none; min-height: 70vh; width: 100%; transform-style: preserve-3d; backface-visibility: hidden; }
    .wb-page.is-active { display: block; position: relative; z-index: 2; }
    .wb-page.is-exiting { display: block; position: absolute; inset: 0; z-index: 1; pointer-events: none; }
    .wb-page.is-exiting.is-top { z-index: 3; }

    @keyframes wbPgEnter-fade { from { opacity: 0; } to { opacity: 1; } }
    @keyframes wbPgExit-fade { from { opacity: 1; } to { opacity: 0; } }

    @keyframes wbPgEnter-slideLeft { from { transform: translateX(100%); } to { transform: translateX(0); } }
    @keyframes wbPgExit-slideLeft { from { transform: translateX(0); } to { transform: translateX(-100%); } }

    @keyframes wbPgEnter-slideRight { from { transform: translateX(-100%); } to { transform: translateX(0); } }
    @keyframes wbPgExit-slideRight { from { transform: translateX(0); } to { transform: translateX(100%); } }

    @keyframes wbPgEnter-slideUp { from { transform: translateY(60px); opacity: 0; } to { transform: translateY(0); opacity: 1; } }
    @keyframes wbPgExit-slideUp { from { transform: translateY(0); opacity: 1; } to { transform: translateY(-60px); opacity: 0; } }

    @keyframes wbPgEnter-cover { from { transform: scale(1.06); opacity: 0; box-shadow: 0 24px 60px rgba(0,0,0,0.45); } to { transform: scale(1); opacity: 1; } }
    @keyframes wbPgExit-cover { from { transform: scale(1); filter: brightness(1); } to { transform: scale(0.94); filter: brightness(0.65); } }

    @keyframes wbPgEnter-slideCover { from { transform: translateX(100%); box-shadow: -20px 0 50px rgba(0,0,0,0.45); } to { transform: translateX(0); } }
    @keyframes wbPgExit-slideCover { from { transform: translateX(0); filter: brightness(1); } to { transform: translateX(-25%); filter: brightness(0.7); } }

    @keyframes wbPgEnter-blur { from { filter: blur(22px); opacity: 0; transform: scale(1.03); } to { filter: blur(0); opacity: 1; transform: scale(1); } }
    @keyframes wbPgExit-blur { from { filter: blur(0); opacity: 1; } to { filter: blur(22px); opacity: 0; } }

    @keyframes wbPgEnter-pixelate {
      0% { filter: url(#wb-pix-16); opacity: 0.25; }
      40% { filter: url(#wb-pix-8); opacity: 0.85; }
      75% { filter: url(#wb-pix-4); opacity: 0.96; }
      100% { filter: none; opacity: 1; }
    }
    @keyframes wbPgExit-pixelate {
      0% { filter: none; opacity: 1; }
      45% { filter: url(#wb-pix-8); opacity: 0.7; }
      100% { filter: url(#wb-pix-16); opacity: 0; }
    }

    @keyframes wbPgEnter-pageFlip { from { transform-origin: left center; transform: rotateY(-95deg); opacity: 0.4; } to { transform-origin: left center; transform: rotateY(0deg); opacity: 1; } }
    @keyframes wbPgExit-pageFlip { from { transform-origin: left center; transform: rotateY(0deg); opacity: 1; } to { transform-origin: left center; transform: rotateY(-105deg); opacity: 0; } }

    @keyframes wbPgEnter-cube3d { from { transform-origin: left center; transform: translateX(100%) rotateY(75deg); opacity: 0.6; } to { transform-origin: left center; transform: translateX(0) rotateY(0deg); opacity: 1; } }
    @keyframes wbPgExit-cube3d { from { transform-origin: right center; transform: translateX(0) rotateY(0deg); opacity: 1; } to { transform-origin: right center; transform: translateX(-100%) rotateY(-75deg); opacity: 0.5; } }

    @keyframes wbPgEnter-flip3d { from { transform: rotateY(180deg); opacity: 0; } to { transform: rotateY(0deg); opacity: 1; } }
    @keyframes wbPgExit-flip3d { from { transform: rotateY(0deg); opacity: 1; } to { transform: rotateY(-180deg); opacity: 0; } }

    @keyframes wbPgEnter-door3d { from { transform-origin: right center; transform: rotateY(-70deg) scale(0.9); opacity: 0; } to { transform-origin: right center; transform: rotateY(0deg) scale(1); opacity: 1; } }
    @keyframes wbPgExit-door3d { from { transform-origin: left center; transform: rotateY(0deg) scale(1); opacity: 1; } to { transform-origin: left center; transform: rotateY(70deg) scale(0.9); opacity: 0; } }

    @keyframes wbPgEnter-zoomDepth3d { from { transform: translateZ(-500px) scale(0.72); opacity: 0; filter: blur(6px); } to { transform: translateZ(0) scale(1); opacity: 1; filter: none; } }
    @keyframes wbPgExit-zoomDepth3d { from { transform: translateZ(0) scale(1); opacity: 1; } to { transform: translateZ(360px) scale(1.28); opacity: 0; filter: blur(6px); } }

    @keyframes wbPgEnter-watercolor {
      0% { clip-path: circle(8% at 50% 45%); filter: blur(16px) saturate(220%) contrast(130%); opacity: 0; }
      55% { clip-path: circle(72% at 50% 45%); filter: blur(6px) saturate(150%); opacity: 0.88; }
      100% { clip-path: circle(150% at 50% 45%); filter: none; opacity: 1; }
    }
    @keyframes wbPgExit-watercolor {
      0% { clip-path: circle(150% at 50% 50%); filter: none; opacity: 1; }
      100% { clip-path: circle(20% at 50% 50%); filter: blur(18px) saturate(240%); opacity: 0; }
    }

    @keyframes wbPgEnter-curtain { from { clip-path: inset(0 50% 0 50%); opacity: 0.7; } to { clip-path: inset(0 0 0 0); opacity: 1; } }
    @keyframes wbPgExit-curtain { from { clip-path: inset(0 0 0 0); opacity: 1; } to { clip-path: inset(0 50% 0 50%); opacity: 0; } }

    @keyframes wbPgEnter-iris { from { clip-path: circle(0% at 50% 50%); opacity: 0.5; } to { clip-path: circle(150% at 50% 50%); opacity: 1; } }
    @keyframes wbPgExit-iris { from { clip-path: circle(150% at 50% 50%); opacity: 1; } to { clip-path: circle(0% at 50% 50%); opacity: 0; } }
  `;
}

export function playTextAnimation(el, cfg = {}) {
  if (!el || !cfg?.enabled) return null;
  const orig = el.dataset.wbOrigText !== undefined ? el.dataset.wbOrigText : (el.textContent || '');
  el.dataset.wbOrigText = orig;
  const effect = cfg.effect || 'fade';
  const gran = cfg.granularity || 'word';
  const dur = Math.max(200, Number(cfg.durationMs ?? 1100));
  const stagger = Math.max(10, Number(cfg.staggerMs ?? 45));
  const charsetMode = cfg.scrambleCharset || 'alnum';

  let rafId = 0;
  let anims = [];
  let loopTimer = null;
  let cancelled = false;

  const restore = () => {
    cancelled = true;
    if (rafId) cancelAnimationFrame(rafId);
    if (loopTimer) clearTimeout(loopTimer);
    anims.forEach((a) => { try { a.cancel(); } catch { /* ignore */ } });
    anims = [];
    el.textContent = orig;
  };

  if (effect === 'typing' || effect === 'militaryScramble') {
    const charset = charsetMode === 'symbols'
      ? '!@#$%&*?<>[]{}+=/\\'
      : charsetMode === 'mixed'
        ? 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%&*?<>[]+='
        : 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

    const splitTokens = (str, g) => {
      if (g === 'paragraph') return str.match(/[^\n]+\n*/g) || [str];
      if (g === 'sentence') return str.match(/[^.!?]+[.!?]*\s*/g) || [str];
      if (g === 'line') return str.match(/[^\n]*(\n|$)/g)?.filter(Boolean) || [str];
      if (g === 'word') return str.match(/\S+|\s+/g) || [str];
      return Array.from(str);
    };

    const runCycle = () => {
      if (cancelled) return;
      const start = performance.now();
      const tokens = effect === 'typing' ? splitTokens(orig, gran) : Array.from(orig);
      const total = Math.max(1, tokens.length);
      const step = (now) => {
        if (cancelled) return;
        const p = Math.min(1, (now - start) / dur);
        if (effect === 'typing') {
          const count = Math.max(0, Math.round(p * total));
          el.textContent = tokens.slice(0, count).join('') + (p < 1 ? '|' : '');
        } else {
          const revealed = Math.floor(p * orig.length);
          let out = '';
          for (let i = 0; i < orig.length; i++) {
            const ch = orig[i];
            if (i < revealed || /\s/.test(ch)) {
              out += ch;
            } else {
              out += charset[(Math.floor((now / 36) + i * 7) % charset.length)];
            }
          }
          el.textContent = out;
        }
        if (p < 1) {
          rafId = requestAnimationFrame(step);
        } else {
          el.textContent = orig;
          if (cfg.trigger === 'loop') {
            loopTimer = setTimeout(runCycle, 900);
          }
        }
      };
      rafId = requestAnimationFrame(step);
    };
    runCycle();
    return { cancel: restore };
  }

  const splitUnits = (str, g) => {
    if (g === 'paragraph') return str.match(/[^\n]+|\n+/g) || [str];
    if (g === 'sentence') return str.match(/[^.!?]+[.!?]*|\s+/g) || [str];
    if (g === 'line') return str.split(/(\n)/);
    if (g === 'word') return str.match(/\S+|\s+/g) || [str];
    return Array.from(str);
  };

  const units = splitUnits(orig, gran);
  el.textContent = '';
  const unitSpans = [];
  units.forEach((u) => {
    if (u === '\n') {
      el.appendChild(document.createTextNode('\n'));
      return;
    }
    if (/^\s+$/.test(u)) {
      el.appendChild(document.createTextNode(u));
      return;
    }
    const sp = document.createElement('span');
    sp.className = 'wb-text-unit';
    sp.style.display = (gran === 'paragraph' || gran === 'line') ? 'block' : 'inline-block';
    sp.style.whiteSpace = 'pre-wrap';
    sp.textContent = u;
    el.appendChild(sp);
    unitSpans.push(sp);
  });

  const makeFrames = (eff) => {
    if (eff === 'progressiveFade') return [{ opacity: 0.06, filter: 'blur(4px)' }, { opacity: 1, filter: 'none' }];
    if (eff === 'zoom') return [{ opacity: 0, transform: 'scale(0.3)' }, { opacity: 1, transform: 'scale(1)' }];
    if (eff === 'flip') return [{ opacity: 0, transform: 'perspective(500px) rotateX(85deg)' }, { opacity: 1, transform: 'perspective(500px) rotateX(0deg)' }];
    if (eff === 'bounce') return [{ opacity: 0, transform: 'translateY(18px)' }, { opacity: 1, transform: 'translateY(-6px)' }, { opacity: 1, transform: 'translateY(0)' }];
    if (eff === 'slideUp') return [{ opacity: 0, transform: 'translateY(20px)' }, { opacity: 1, transform: 'translateY(0)' }];
    if (eff === 'blurReveal') return [{ opacity: 0, filter: 'blur(10px)' }, { opacity: 1, filter: 'none' }];
    if (eff === 'glitch') return [{ opacity: 0, transform: 'translateX(-6px) skewX(12deg)' }, { opacity: 0.85, transform: 'translateX(5px) skewX(-8deg)' }, { opacity: 0.35, transform: 'translateX(-3px)' }, { opacity: 1, transform: 'none' }];
    return [{ opacity: 0 }, { opacity: 1 }];
  };

  const frames = makeFrames(effect);
  const unitDur = Math.max(220, Math.round(dur * 0.65));
  const isLoop = cfg.trigger === 'loop';
  unitSpans.forEach((sp, idx) => {
    if (typeof sp.animate === 'function') {
      const a = sp.animate(frames, {
        duration: unitDur,
        delay: idx * stagger,
        easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
        iterations: isLoop ? Infinity : 1,
        direction: isLoop ? 'alternate' : 'normal',
        fill: 'both',
      });
      anims.push(a);
    }
  });
  return { cancel: restore };
}

export function renderGlobalScrollSection(sc = {}, prefix = 'gsc') {
  const s = { smoothScroll: true, smoothAnimation: true, smoothFactor: 0.14, ...(sc || {}) };
  return `
    <div style="border:1px solid #334155;border-radius:8px;padding:8px;margin-top:10px;background:#0f172a;">
      <label style="display:block;color:#38bdf8;font-weight:600;margin-bottom:6px;">Scroll y Suavizado Global (Todas las páginas)</label>
      <div class="inspector-group">
        <label class="toggle-inline"><input type="checkbox" id="${prefix}-sscroll" ${s.smoothScroll !== false ? 'checked' : ''} /> Scroll suavizado de página</label>
      </div>
      <div class="inspector-group">
        <label class="toggle-inline"><input type="checkbox" id="${prefix}-sanim" ${s.smoothAnimation !== false ? 'checked' : ''} /> Suavizado en tiempo real de animaciones</label>
      </div>
      <div class="inspector-group">
        <label>Factor de suavidad (0.04 suave - 0.4 rápido)</label>
        <div class="range-row">
          <input type="range" id="${prefix}-fac-r" min="0.04" max="0.4" step="0.02" value="${s.smoothFactor ?? 0.14}" />
          <input type="text" id="${prefix}-fac" data-scrub="float" value="${s.smoothFactor ?? 0.14}" />
        </div>
      </div>
    </div>
  `;
}

export function bindGlobalScrollSection(container, prefix, store) {
  const g = (id) => container.querySelector(`#${prefix}-${id}`);
  g('sscroll')?.addEventListener('change', (e) => store.updateScrollConfig({ smoothScroll: e.target.checked }));
  g('sanim')?.addEventListener('change', (e) => store.updateScrollConfig({ smoothAnimation: e.target.checked }));
  g('fac-r')?.addEventListener('input', (e) => {
    const val = Math.max(0.04, Math.min(0.45, parseFloat(e.target.value) || 0.14));
    const txt = g('fac');
    if (txt) txt.value = String(val);
    store.updateScrollConfig({ smoothFactor: val });
  });
  g('fac')?.addEventListener('input', (e) => {
    const val = Math.max(0.04, Math.min(0.45, parseFloat(e.target.value) || 0.14));
    const rng = g('fac-r');
    if (rng) rng.value = String(val);
    store.updateScrollConfig({ smoothFactor: val });
  });
}

export function renderPageTransitionSection(page, prefix = 'pgt') {
  const tr = page?.transition || { affectMode: 'pageAndElements', enterEffect: 'fade', exitEffect: 'same', durationMs: 650 };
  const optsHtml = (sel) =>
    PAGE_TRANSITION_OPTIONS.map((o) => `<option value="${o.id}" ${sel === o.id ? 'selected' : ''}>${o.label}</option>`).join('');
  return `
    <div style="border:1px solid #334155;border-radius:8px;padding:8px;margin-top:10px;background:#0f172a;">
      <div class="inspector-header-row" style="margin-bottom:6px;">
        <label style="color:#38bdf8;font-weight:600;">Transición: ${page?.title || 'Página'}</label>
        <button type="button" id="${prefix}-test" class="btn-mini btn-primary">▶ Probar</button>
      </div>
      <div class="inspector-group">
        <label>Alcance de animación</label>
        <select id="${prefix}-affect">
          <option value="pageAndElements" ${tr.affectMode === 'pageAndElements' ? 'selected' : ''}>Página + Elementos</option>
          <option value="pageOnly" ${tr.affectMode === 'pageOnly' ? 'selected' : ''}>Solo transición de página</option>
          <option value="elementsOnly" ${tr.affectMode === 'elementsOnly' ? 'selected' : ''}>Solo elementos (página fija)</option>
        </select>
      </div>
      <div class="inspector-group">
        <label>Transición de Entrada</label>
        <select id="${prefix}-enter">${optsHtml(tr.enterEffect || 'fade')}</select>
      </div>
      <div class="inspector-group">
        <label>Transición de Salida</label>
        <select id="${prefix}-exit">
          <option value="same" ${(tr.exitEffect || 'same') === 'same' ? 'selected' : ''}>Igual / Inversa a la entrada</option>
          ${optsHtml(tr.exitEffect)}
        </select>
      </div>
      <div class="inspector-group">
        <label>Duración transición (ms)</label>
        <input type="text" id="${prefix}-dur" data-scrub="int" value="${tr.durationMs ?? 650}" />
      </div>
    </div>
  `;
}

export function bindPageTransitionSection(container, page, prefix, store) {
  if (!page) return;
  const g = (id) => container.querySelector(`#${prefix}-${id}`);
  g('affect')?.addEventListener('change', (e) => store.updatePageTransition(page.id, { affectMode: e.target.value }));
  g('enter')?.addEventListener('change', (e) => store.updatePageTransition(page.id, { enterEffect: e.target.value }));
  g('exit')?.addEventListener('change', (e) => store.updatePageTransition(page.id, { exitEffect: e.target.value }));
  g('dur')?.addEventListener('input', (e) => store.updatePageTransition(page.id, { durationMs: Math.max(150, parseInt(e.target.value, 10) || 650) }));
  g('test')?.addEventListener('click', () => {
    window.dispatchEvent(new CustomEvent('wb:preview-page-transition', { detail: { pageId: page.id } }));
  });
}

export function getAnimatorRuntimeScript() {
  return `
    function wbEaseBase(type, t) {
      var c = Math.max(0, Math.min(1, t));
      if (type === 'sine') return 1 - Math.cos((c * Math.PI) / 2);
      if (type === 'quad') return c * c;
      if (type === 'cubic') return c * c * c;
      if (type === 'expo') return c === 0 ? 0 : Math.pow(2, 10 * c - 10);
      if (type === 'back') { var s = 1.70158; return (s + 1) * c * c * c - s * c * c; }
      if (type === 'bounce') {
        function outB(x) {
          var n1 = 7.5625, d1 = 2.75;
          if (x < 1/d1) return n1*x*x;
          if (x < 2/d1) return n1*(x-=1.5/d1)*x+0.75;
          if (x < 2.5/d1) return n1*(x-=2.25/d1)*x+0.9375;
          return n1*(x-=2.625/d1)*x+0.984375;
        }
        return 1 - outB(1 - c);
      }
      if (type === 'elastic') {
        if (c === 0 || c === 1) return c;
        return -Math.pow(2, 10*c - 10) * Math.sin((c*10 - 10.75) * ((2*Math.PI)/3));
      }
      return c;
    }
    function wbBezY(x, x1, y1, x2, y2) {
      var cx1 = Math.max(0.01, Math.min(0.99, x1)), cx2 = Math.max(0.01, Math.min(0.99, x2));
      function b(u, p1, p2) { return 3*u*(1-u)*(1-u)*p1 + 3*u*u*(1-u)*p2 + u*u*u; }
      var lo = 0, hi = 1, u = x;
      for (var i=0; i<14; i++) { u = (lo+hi)*0.5; if (b(u, cx1, cx2) < x) lo = u; else hi = u; }
      return b(u, y1, y2);
    }
    function wbEvalSeg(t, a, b) {
      var interp = (a && a.interp) || 'linear';
      var ease = (a && a.easeType) || 'easeInOut';
      if (interp === 'constant') return t >= 1 ? 1 : 0;
      if (interp === 'linear') return t;
      if (interp === 'bezier') {
        var ho = (a && a.hOut) || { dx: 0.25, dy: 0 };
        var hi = (b && b.hIn) || { dx: -0.25, dy: 0 };
        return wbBezY(t, Math.max(0.02, Math.min(0.95, ho.dx!=null?ho.dx:0.25)), ho.dy||0, Math.max(0.05, Math.min(0.98, 1+(hi.dx!=null?hi.dx:-0.25))), 1+(hi.dy||0));
      }
      if (ease === 'easeIn') return wbEaseBase(interp, t);
      if (ease === 'easeOut') return 1 - wbEaseBase(interp, 1 - t);
      return t < 0.5 ? 0.5 * wbEaseBase(interp, t * 2) : 1 - 0.5 * wbEaseBase(interp, (1 - t) * 2);
    }
    function wbKfPos(k, isPx, spanTotal) {
      if (!isPx) return k.at || 0;
      if (k.scrollPx != null) return Number(k.scrollPx);
      return ((k.at || 0) / 100) * Math.max(200, spanTotal || 1000);
    }
    function wbInterp(kfs, progress, opts) {
      if (!kfs || !kfs.length) return { x:0, y:0, scale:1, rotate:0, opacity:1, blur:0 };
      var isPx = !!(opts && opts.isScrollPx);
      var spanT = Math.max(200, Number((opts && opts.pageScrollSpan) || 1000));
      var posOf = function(k) { return wbKfPos(k, isPx, spanT); };
      var s = kfs.slice().sort(function(a,b){ return posOf(a) - posOf(b); });
      var p = isPx ? Math.max(0, progress) : Math.max(0, Math.min(100, progress));
      if (p <= posOf(s[0])) return s[0];
      if (p >= posOf(s[s.length-1])) return s[s.length-1];
      var a = s[0], b = s[s.length-1];
      for (var i=0; i<s.length-1; i++) {
        if (p >= posOf(s[i]) && p <= posOf(s[i+1])) { a = s[i]; b = s[i+1]; break; }
      }
      var rawT = (p - posOf(a)) / Math.max(0.0001, posOf(b) - posOf(a));
      var f = wbEvalSeg(rawT, a, b);
      return {
        x: (a.x||0) + ((b.x||0)-(a.x||0))*f,
        y: (a.y||0) + ((b.y||0)-(a.y||0))*f,
        scale: (a.scale!=null?a.scale:1) + ((b.scale!=null?b.scale:1)-(a.scale!=null?a.scale:1))*f,
        rotate: (a.rotate||0) + ((b.rotate||0)-(a.rotate||0))*f,
        opacity: (a.opacity!=null?a.opacity:1) + ((b.opacity!=null?b.opacity:1)-(a.opacity!=null?a.opacity:1))*f,
        blur: (a.blur||0) + ((b.blur||0)-(a.blur||0))*f
      };
    }
    function wbApplyAnim(el, kf, baseRot, baseScale) {
      var sc = (kf.scale!=null?kf.scale:1) * (baseScale!=null?baseScale:1);
      el.style.transform = 'translate(' + (kf.x||0) + 'px,' + (kf.y||0) + 'px) scale(' + sc + ') rotate(' + ((baseRot||0)+(kf.rotate||0)) + 'deg)';
      el.style.opacity = String(Math.max(0, Math.min(1, kf.opacity!=null?kf.opacity:1)));
      el.style.filter = kf.blur ? 'blur(' + kf.blur + 'px)' : '';
    }
    function wbRunTextAnim(el, cfg) {
      if (!el || !cfg || !cfg.enabled) return;
      var orig = el.dataset.wbOrigText != null ? el.dataset.wbOrigText : (el.textContent || '');
      el.dataset.wbOrigText = orig;
      var effect = cfg.effect || 'fade';
      var gran = cfg.granularity || 'word';
      var dur = Math.max(200, Number(cfg.durationMs != null ? cfg.durationMs : 1100));
      var stagger = Math.max(10, Number(cfg.staggerMs != null ? cfg.staggerMs : 45));
      var mode = cfg.scrambleCharset || 'alnum';
      if (effect === 'typing' || effect === 'militaryScramble') {
        var cs = mode === 'symbols' ? '!@#$%&*?<>[]{}+=/\\\\' : mode === 'mixed' ? 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%&*?<>[]+=' : 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
        var toks = gran === 'paragraph' ? (orig.match(/[^\\n]+\\n*/g)||[orig]) : gran === 'sentence' ? (orig.match(/[^.!?]+[.!?]*\\s*/g)||[orig]) : gran === 'word' ? (orig.match(/\\S+|\\s+/g)||[orig]) : Array.from(orig);
        if (effect === 'militaryScramble') toks = Array.from(orig);
        function runC() {
          var st = performance.now();
          function step(now) {
            var p = Math.min(1, (now - st) / dur);
            if (effect === 'typing') {
              el.textContent = toks.slice(0, Math.round(p * toks.length)).join('') + (p < 1 ? '|' : '');
            } else {
              var rev = Math.floor(p * orig.length), out = '';
              for (var i=0; i<orig.length; i++) {
                var ch = orig[i];
                out += (i < rev || /\\s/.test(ch)) ? ch : cs[(Math.floor((now/36)+i*7)) % cs.length];
              }
              el.textContent = out;
            }
            if (p < 1) requestAnimationFrame(step);
            else {
              el.textContent = orig;
              if (cfg.trigger === 'loop') setTimeout(runC, 900);
            }
          }
          requestAnimationFrame(step);
        }
        runC();
        return;
      }
      var units = gran === 'paragraph' ? (orig.match(/[^\\n]+|\\n+/g)||[orig]) : gran === 'sentence' ? (orig.match(/[^.!?]+[.!?]*|\\s+/g)||[orig]) : gran === 'line' ? orig.split(/(\\n)/) : gran === 'word' ? (orig.match(/\\S+|\\s+/g)||[orig]) : Array.from(orig);
      el.textContent = '';
      var spans = [];
      units.forEach(function(u) {
        if (u === '\\n') { el.appendChild(document.createTextNode('\\n')); return; }
        if (/^\\s+$/.test(u)) { el.appendChild(document.createTextNode(u)); return; }
        var sp = document.createElement('span');
        sp.style.display = (gran === 'paragraph' || gran === 'line') ? 'block' : 'inline-block';
        sp.style.whiteSpace = 'pre-wrap';
        sp.textContent = u;
        el.appendChild(sp);
        spans.push(sp);
      });
      var fr = effect === 'progressiveFade' ? [{opacity:0.06,filter:'blur(4px)'},{opacity:1,filter:'none'}]
        : effect === 'zoom' ? [{opacity:0,transform:'scale(0.3)'},{opacity:1,transform:'scale(1)'}]
        : effect === 'flip' ? [{opacity:0,transform:'perspective(500px) rotateX(85deg)'},{opacity:1,transform:'perspective(500px) rotateX(0deg)'}]
        : effect === 'bounce' ? [{opacity:0,transform:'translateY(18px)'},{opacity:1,transform:'translateY(-6px)'},{opacity:1,transform:'translateY(0)'}]
        : effect === 'slideUp' ? [{opacity:0,transform:'translateY(20px)'},{opacity:1,transform:'translateY(0)'}]
        : effect === 'blurReveal' ? [{opacity:0,filter:'blur(10px)'},{opacity:1,filter:'none'}]
        : effect === 'glitch' ? [{opacity:0,transform:'translateX(-6px) skewX(12deg)'},{opacity:0.85,transform:'translateX(5px) skewX(-8deg)'},{opacity:0.35,transform:'translateX(-3px)'},{opacity:1,transform:'none'}]
        : [{opacity:0},{opacity:1}];
      var uDur = Math.max(220, Math.round(dur * 0.65));
      var isL = cfg.trigger === 'loop';
      spans.forEach(function(sp, idx) {
        if (sp.animate) sp.animate(fr, { duration: uDur, delay: idx * stagger, easing: 'cubic-bezier(0.22,1,0.36,1)', iterations: isL ? Infinity : 1, direction: isL ? 'alternate' : 'normal', fill: 'both' });
      });
    }
    function wbBuildEffectFrames(effects, phase, opts) {
      var list = (effects || []).filter(Boolean).slice(0, 3);
      if (!list.length) return null;
      opts = opts || {};
      var ep = opts.effectParams || {};
      var dist = Number(opts.distance != null ? opts.distance : 60);
      var baseRot = Number(opts.baseRotation || 0);
      var baseScale = Number(opts.baseScale != null ? opts.baseScale : 1);
      var zoomFrom = Number(ep.zoomFrom != null ? ep.zoomFrom : 0.55);
      var fadeFrom = Number(ep.fadeFrom != null ? ep.fadeFrom : 0);
      var blurPx = Number(ep.blurPx != null ? ep.blurPx : 14);
      var pixSize = Math.max(4, Number(ep.pixelSize != null ? ep.pixelSize : 12));
      var pixId = pixSize >= 14 ? 'wb-pix-16' : pixSize >= 10 ? 'wb-pix-12' : pixSize >= 6 ? 'wb-pix-8' : 'wb-pix-4';
      var rotDeg = Number(ep.rotateDeg != null ? ep.rotateDeg : 140);
      var flipDeg = Number(ep.flipDeg != null ? ep.flipDeg : 90);
      var flipAxis = ep.flipAxis === 'X' ? 'X' : 'Y';
      var swingDeg = Number(ep.swingDeg != null ? ep.swingDeg : 14);
      var bounceH = Number(ep.bounceHeight != null ? ep.bounceHeight : 18);
      var flickerCount = Math.max(1, Math.min(6, Math.round(Number(ep.flickerCount != null ? ep.flickerCount : 3))));
      var flickerMin = Math.max(0, Math.min(0.8, Number(ep.flickerMinOp != null ? ep.flickerMinOp : 0.18)));
      var has = function(id) { return list.indexOf(id) !== -1; };
      var sign = phase === 'exit' ? -1 : 1;
      var tx = 0, ty = 0, sc = baseScale, rot = baseRot, rotFlip = 0, op = 1, blur = 0, usePix = false, clip0 = '';
      if (has('slideLeft')) tx -= dist * sign;
      if (has('slideRight')) tx += dist * sign;
      if (has('slideUp')) ty -= dist * sign;
      if (has('slideDown')) ty += dist * sign;
      if (has('fade')) op = fadeFrom;
      if (has('zoom')) sc *= zoomFrom;
      if (has('blur')) blur += blurPx;
      if (has('pixelate')) usePix = true;
      if (has('rotate')) rot += phase === 'exit' ? rotDeg : -rotDeg;
      if (has('flip')) rotFlip = phase === 'exit' ? -flipDeg : flipDeg;
      if (has('clipWipe')) clip0 = 'inset(0 100% 0 0)';
      function mk(kx, ky, ksc, kr, kfl, kop, kb, pRef, kcl) {
        var ps = [];
        if (kfl) ps.push('perspective(900px)');
        if (kx || ky) ps.push('translate(' + kx + 'px,' + ky + 'px)');
        if (ksc !== 1) ps.push('scale(' + ksc + ')');
        if (kr) ps.push('rotate(' + kr + 'deg)');
        if (kfl) ps.push('rotate' + flipAxis + '(' + kfl + 'deg)');
        var fs = [];
        if (kb > 0) fs.push('blur(' + kb + 'px)');
        if (pRef) fs.push('url(#' + pRef + ')');
        var o = { transform: ps.length ? ps.join(' ') : 'none', opacity: kop, filter: fs.length ? fs.join(' ') : 'none' };
        if (kcl) o.clipPath = kcl;
        return o;
      }
      var extPix = usePix ? pixId : '';
      var ext = mk(tx, ty, sc, rot, rotFlip, op, blur, extPix, clip0);
      var rest = mk(0, 0, baseScale, baseRot, 0, 1, 0, '', clip0 ? 'inset(0 0 0 0)' : '');
      if (phase === 'loop') {
        if (has('swing')) {
          return [
            mk(0, 0, baseScale, baseRot, 0, 1, 0, '', ''),
            mk(tx*0.5, ty*0.5, has('zoom') ? baseScale*zoomFrom : baseScale, baseRot + swingDeg, rotFlip*0.5, has('fade') ? fadeFrom : 1, blur*0.5, extPix, ''),
            mk(0, 0, baseScale, baseRot, 0, 1, 0, '', ''),
            mk(-tx*0.5, -ty*0.5, baseScale, baseRot - swingDeg, -rotFlip*0.5, 1, 0, '', ''),
            mk(0, 0, baseScale, baseRot, 0, 1, 0, '', '')
          ];
        }
        if (has('bounce')) {
          return [rest, mk(tx*0.5, -bounceH, has('zoom') ? baseScale*1.08 : sc, rot*0.25, rotFlip*0.5, Math.max(0.25, op), blur*0.5, extPix, ''), rest];
        }
        return [rest, mk(tx, ty, has('zoom') ? baseScale*zoomFrom : sc, rot, rotFlip, has('flicker') ? flickerMin : Math.max(0.2, op), blur, extPix, clip0), rest];
      }
      var frames = phase === 'exit' ? [rest] : [ext];
      if (has('flicker')) {
        for (var fi=0; fi<flickerCount; fi++) {
          var kop = fi % 2 === 0 ? flickerMin : 0.96;
          var r = 1 - (fi + 1) / (flickerCount + 1);
          frames.push(mk(tx*r, ty*r, baseScale+(sc-baseScale)*r, baseRot+(rot-baseRot)*r, rotFlip*r, kop, blur*r, r>0.4 ? extPix : '', ''));
        }
      } else if (has('swing')) {
        frames.push(mk(tx*0.4, ty*0.4, baseScale, baseRot + swingDeg, 0, Math.max(0.7, op), blur*0.3, '', ''));
        frames.push(mk(tx*0.15, ty*0.15, baseScale, baseRot - Math.round(swingDeg*0.65), 0, 1, 0, '', ''));
        frames.push(mk(0, 0, baseScale, baseRot + Math.round(swingDeg*0.3), 0, 1, 0, '', ''));
      } else if (has('bounce')) {
        frames.push(mk(0, -bounceH, baseScale*1.06, baseRot, 0, 1, 0, '', ''));
        frames.push(mk(0, Math.round(bounceH*0.25), baseScale*0.98, baseRot, 0, 1, 0, '', ''));
      } else if (usePix) {
        frames.push(mk(tx*0.5, ty*0.5, baseScale*0.98, baseRot, 0, Math.max(0.65, op), blur*0.4, 'wb-pix-8', ''));
        frames.push(mk(tx*0.15, ty*0.15, baseScale, baseRot, 0, 1, 0, 'wb-pix-4', ''));
      }
      frames.push(phase === 'exit' ? ext : rest);
      return frames;
    }
    function wbRunElPreset(el, effects, phase, opts) {
      if (!el || !el.animate) return null;
      var ep = (opts && opts.effectParams) || {};
      if (ep.transformOrigin) el.style.transformOrigin = ep.transformOrigin;
      var frames = wbBuildEffectFrames(effects, phase, opts);
      if (!frames) return null;
      var isLoop = phase === 'loop';
      return el.animate(frames, {
        duration: Math.max(150, Number(opts && opts.durationMs != null ? opts.durationMs : 650)),
        delay: Math.max(0, Number(opts && opts.delayMs != null ? opts.delayMs : 0)),
        easing: ep.easing || (isLoop ? 'ease-in-out' : 'cubic-bezier(0.22, 1, 0.36, 1)'),
        iterations: isLoop ? Infinity : 1,
        fill: isLoop ? 'none' : 'forwards'
      });
    }
  `;
}
