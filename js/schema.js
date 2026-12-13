import { createDefaultGradientConfig } from './gradientEditor.js';

/**
 * Modelo de datos escalable de WebBuilder Studio v2.
 * Soporta Secciones (Libre y Columnas 2-4), Capas, Máscaras, Animator, Sonidos y Degradados avanzados.
 */

export function createButtonItem(overrides = {}) {
  return {
    id: `btn_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    content: 'Haz clic aquí',
    href: '#',
    bgHex: '#2563eb',
    bgOpacity: 1,
    hoverEffect: 'none',
    activeEffect: 'none',
    styles: {
      fontSize: '16px',
      fontWeight: '600',
      color: '#ffffff',
      backgroundColor: 'rgba(37, 99, 235, 1)',
      width: 'auto',
      height: 'auto',
      padding: '12px 28px',
      borderRadius: '8px',
      borderWidth: '0px',
      borderStyle: 'solid',
      borderColor: '#1d4ed8',
    },
    ...overrides,
  };
}

export function createDefaultNavbar() {
  return {
    enabled: true,
    backgroundColor: '#0f172a',
    textColor: '#f8fafc',
    behavior: 'static',
    design: 'rect',
    animation: {
      type: 'none',
      speedMs: 300,
      sensitivity: 160,
      minOpacity: 0,
      maxOpacity: 1,
      opacityMode: 'top',
      reactiveMode: 'progressive',
    },
    logo: { text: 'Mi Sitio', imageUrl: '', slot: 'left' },
    menu: {
      type: 'bar',
      mode: 'grouped',
      slot: 'right',
      relativeToLogo: 'right',
      splitAroundCenter: false,
      splitDistribution: 'edges',
      foldTrigger: 'click',
      sectionDivider: 'none',
      subpageMarker: 'arrow',
      customOrder: [],
    },
    search: {
      enabled: true,
      style: 'input',
      placeholder: 'Buscar páginas o elementos...',
      slot: 'right',
    },
  };
}

export function createDefaultBanner() {
  return {
    enabled: true,
    mode: 'simple',
    sizePreset: 'medium',
    customHeight: '280px',
    showTitle: true,
    titleText: 'Bienvenido a Mi Sitio',
    titleColor: '#ffffff',
    backgroundColor: '#0f172a',
    overlayOpacity: 0.35,
    intervalSeconds: 4,
    imageAdjust: {
      sizeBehavior: 'cover',
      scale: 1,
      offsetX: 0,
      offsetY: 0,
      rotate: 0,
    },
    images: [
      'https://images.unsplash.com/photo-1519389950473-47ba0277781c?auto=format&fit=crop&w=1400&q=80',
      'https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=1400&q=80',
    ],
  };
}

export function createDefaultGlobalAudio() {
  return {
    enabled: false,
    url: '',
    title: 'Música de fondo',
    volume: 0.45,
    loop: true,
    autoplay: false,
    showPlayer: true,
    playerMode: 'minimizable', // 'minimizable' | 'slide' | 'toggle' | 'hidden'
    startCollapsed: false,
    position: 'bottom-right', // 'bottom-right' | 'bottom-left'
  };
}

export function createDefaultAnimation() {
  return {
    mode: 'none', // 'none' | 'presets' | 'loop' | 'scrollProgress' | 'onEnter'
    durationMs: 2200,
    presetDurationMs: 650,
    enterDelayMs: 0,
    slideDistance: 60,
    presetTrigger: 'onEnter', // 'onEnter' | 'onExit' | 'both' | 'loop'
    enterEffects: ['fade'],
    exitEffects: ['fade'],
    effectParams: {
      zoomFrom: 0.55,
      fadeFrom: 0,
      blurPx: 14,
      pixelSize: 12,
      rotateDeg: 140,
      flipAxis: 'Y',
      flipDeg: 90,
      swingDeg: 14,
      bounceHeight: 18,
      flickerCount: 3,
      flickerMinOp: 0.18,
      easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
      transformOrigin: 'center center',
    },
    direction: 'alternate', // 'normal' | 'alternate'
    keyframes: [
      {
        at: 25,
        scrollPx: 180,
        x: 0,
        y: 30,
        scale: 0.95,
        rotate: 0,
        opacity: 0.3,
        blur: 2,
        interp: 'bezier',
        easeType: 'easeInOut',
        handleType: 'autoClamped',
        hIn: { dx: -0.25, dy: 0 },
        hOut: { dx: 0.25, dy: 0 },
      },
      {
        at: 60,
        scrollPx: 450,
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
      },
    ],
  };
}

export function createDefaultTextAnimation() {
  return {
    enabled: false,
    granularity: 'word', // 'paragraph' | 'sentence' | 'line' | 'word' | 'char'
    effect: 'fade', // 'fade' | 'progressiveFade' | 'zoom' | 'typing' | 'militaryScramble' | 'flip' | 'bounce' | 'slideUp' | 'blurReveal' | 'glitch'
    scrambleCharset: 'alnum', // 'alnum' | 'symbols' | 'mixed'
    trigger: 'onEnter', // 'onEnter' | 'loop' | 'hover'
    durationMs: 1100,
    staggerMs: 45,
  };
}

export function createDefaultPageTransition() {
  return {
    affectMode: 'pageAndElements', // 'pageOnly' | 'pageAndElements' | 'elementsOnly'
    enterEffect: 'fade',
    exitEffect: 'same',
    durationMs: 650,
  };
}

export function createDefaultScrollConfig() {
  return {
    smoothScroll: true,
    smoothAnimation: true,
    smoothFactor: 0.14,
  };
}

export function createDefaultSound() {
  return {
    enabled: false,
    trigger: 'click', // 'click' | 'hover' | 'input' | 'scroll'
    preset: 'pop', // 'pop' | 'click' | 'blip' | 'whoosh' | 'key' | 'chime' | 'custom'
    customUrl: '',
    volume: 0.6,
    volumeVar: 0.05,
    pitch: 1.0,
    pitchVar: 0.1,
    sensitivity: 120,
  };
}

export const BLOCK_CATEGORIES = [
  { id: 'basic', label: 'Básicos' },
  { id: 'interactive', label: 'Interactivos' },
  { id: 'media', label: 'Multimedia' },
  { id: 'social', label: 'Navegación y Formularios' },
];

export const BLOCK_TEMPLATES = {
  heading: {
    type: 'heading',
    category: 'basic',
    label: 'Título',
    icon: 'H',
    content: 'Título principal de tu sitio',
    defaultSize: { width: 520, height: 'auto' },
    styles: {
      fontSize: '36px',
      fontWeight: '700',
      color: '#1e293b',
      textAlign: 'center',
      padding: '12px',
      backgroundColor: 'transparent',
      borderRadius: '0px',
    },
  },
  text: {
    type: 'text',
    category: 'basic',
    label: 'Párrafo',
    icon: '¶',
    content: 'Escribe aquí tu texto descriptivo. Puedes posicionarlo libremente o dentro de columnas.',
    defaultSize: { width: 480, height: 'auto' },
    styles: {
      fontSize: '16px',
      fontWeight: '400',
      color: '#475569',
      textAlign: 'left',
      padding: '10px 12px',
      backgroundColor: 'transparent',
      borderRadius: '0px',
    },
  },
  button: {
    type: 'button',
    category: 'basic',
    label: 'Botones',
    icon: '▢',
    defaultSize: { width: 320, height: 'auto' },
    layout: { direction: 'row', justify: 'center', gap: '12px' },
    items: [createButtonItem()],
  },
  image: {
    type: 'image',
    category: 'media',
    label: 'Imagen',
    icon: '🖼',
    src: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=900&q=80',
    alt: 'Imagen de ejemplo',
    sizeMode: 'partial', // 'partial' | 'full'
    aspectMode: 'cover',
    frameAlign: 'center',
    defaultSize: { width: 420, height: 260 },
    imageAdjust: { scale: 1, offsetX: 0, offsetY: 0, rotate: 0 },
    mask: {
      type: 'none', // 'none' | 'preset' | 'polygon' | 'image'
      preset: 'circle',
      points: [[50, 0], [100, 50], [50, 100], [0, 50]],
      imageUrl: '',
      showGrayscale: false,
    },
    styles: {
      width: '420px',
      height: '260px',
      maxWidth: '100%',
      padding: '0px',
      borderRadius: '12px',
      borderWidth: '0px',
      borderStyle: 'solid',
      borderColor: '#cbd5e1',
    },
  },
  divider: {
    type: 'divider',
    category: 'basic',
    label: 'Separación',
    icon: '—',
    mode: 'line',
    defaultSize: { width: 640, height: 'auto' },
    styles: {
      thickness: '2px',
      lineStyle: 'solid',
      color: '#cbd5e1',
      width: '100%',
      spacing: '20px',
    },
  },
  section: {
    type: 'section',
    category: 'basic',
    label: 'Tarjeta / Caja',
    icon: '▤',
    content: 'Caja de contenido — ideal para destacar texto sobre fondos o imágenes.',
    defaultSize: { width: 400, height: 'auto' },
    styles: {
      fontSize: '16px',
      fontWeight: '500',
      color: '#0f172a',
      textAlign: 'center',
      padding: '24px',
      backgroundColor: '#f1f5f9',
      borderRadius: '12px',
    },
  },
  accordion: {
    type: 'accordion',
    category: 'interactive',
    label: 'Desplegable / FAQ',
    icon: '▾',
    defaultSize: { width: 520, height: 'auto' },
    items: [
      { id: 'faq_1', title: '¿Cómo funciona este bloque?', body: 'Haz clic para desplegar u ocultar información detallada.' },
      { id: 'faq_2', title: '¿Puedo agregar más preguntas?', body: 'Sí, desde el Inspector derecho puedes añadir y editar cada ítem.' },
    ],
    styles: {
      backgroundColor: '#f8fafc',
      color: '#0f172a',
      accentColor: '#2563eb',
      headerBg: 'transparent',
      borderRadius: '10px',
      borderWidth: '1px',
      borderStyle: 'solid',
      borderColor: '#cbd5e1',
    },
  },
  bookmark: {
    type: 'bookmark',
    category: 'social',
    label: 'Marcador (Ícono)',
    icon: '🔖',
    defaultSize: { width: 220, height: 'auto' },
    iconChar: '★',
    iconUrl: '',
    iconSize: '22px',
    showBackground: true,
    showText: true,
    title: 'Recurso destacado',
    href: '#',
    styles: {
      backgroundColor: '#1e293b',
      color: '#f8fafc',
      accentColor: '#38bdf8',
      borderRadius: '10px',
      padding: '12px 16px',
      borderWidth: '0px',
      borderStyle: 'solid',
      borderColor: '#38bdf8',
    },
  },
  social: {
    type: 'social',
    category: 'social',
    label: 'Redes Sociales',
    icon: '🌐',
    defaultSize: { width: 320, height: 'auto' },
    maxPerRow: 4,
    iconSize: '42px',
    gap: '12px',
    shapeRadius: '50%',
    borderWidth: '0px',
    borderStyle: 'solid',
    borderColor: '#38bdf8',
    items: [
      { id: 'soc_1', label: 'YouTube', iconType: 'text', icon: '▶', imageUrl: '', href: 'https://youtube.com', bgColor: '#dc2626', transparentBg: false, color: '#ffffff' },
      { id: 'soc_2', label: 'Instagram', iconType: 'text', icon: '📷', imageUrl: '', href: 'https://instagram.com', bgColor: '#db2777', transparentBg: false, color: '#ffffff' },
      { id: 'soc_3', label: 'Discord', iconType: 'text', icon: '💬', imageUrl: '', href: 'https://discord.com', bgColor: '#4f46e5', transparentBg: false, color: '#ffffff' },
      { id: 'soc_4', label: 'X / Twitter', iconType: 'text', icon: '𝕏', imageUrl: '', href: 'https://x.com', bgColor: '#0f172a', transparentBg: false, color: '#ffffff' },
    ],
  },
  video: {
    type: 'video',
    category: 'media',
    label: 'Reproductor Video',
    icon: '🎬',
    defaultSize: { width: 520, height: 300 },
    src: 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4',
    controls: true,
    autoplay: false,
    loop: false,
    muted: false,
    styles: { borderRadius: '12px', borderWidth: '0px', borderStyle: 'solid', borderColor: '#334155' },
  },
  audio: {
    type: 'audio',
    category: 'media',
    label: 'Reproductor Audio',
    icon: '🎵',
    defaultSize: { width: 380, height: 'auto' },
    title: 'Pista de audio',
    src: '',
    volume: 0.7,
    autoplay: false,
    controls: true,
    loop: false,
    styles: { backgroundColor: '#1e293b', color: '#f8fafc', borderRadius: '10px', padding: '12px', borderWidth: '0px', borderStyle: 'solid', borderColor: '#334155' },
  },
  mediaCarousel: {
    type: 'mediaCarousel',
    category: 'media',
    label: 'Carrusel Multimedia',
    icon: '🎞',
    defaultSize: { width: 560, height: 320 },
    intervalSeconds: 4,
    allowManualNav: true,
    resumeDelaySeconds: 6,
    hoverBehavior: 'pause', // 'ignore' | 'pause' | 'reset'
    videoBehavior: 'waitEnd', // 'waitEnd' | 'strictTimer'
    slides: [
      { type: 'image', src: 'https://images.unsplash.com/photo-1519389950473-47ba0277781c?auto=format&fit=crop&w=1000&q=80', caption: 'Imagen destacada 1' },
      { type: 'image', src: 'https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=1000&q=80', caption: 'Imagen destacada 2' },
    ],
    styles: {
      borderRadius: '12px',
      borderWidth: '0px',
      borderStyle: 'solid',
      borderColor: '#334155',
      navBg: '#0f172a',
      navColor: '#ffffff',
    },
  },
  tabs: {
    type: 'tabs',
    category: 'interactive',
    label: 'Pestañas',
    icon: '🗂',
    defaultSize: { width: 540, height: 'auto' },
    items: [
      { id: 'tab_1', label: 'General', content: 'Información general visible dentro de esta pestaña sin cambiar de página.' },
      { id: 'tab_2', label: 'Detalles', content: 'Especificaciones, estadísticas o guías rápidas.' },
      { id: 'tab_3', label: 'Notas', content: 'Notas adicionales para el visitante.' },
    ],
    styles: {
      backgroundColor: '#ffffff',
      color: '#0f172a',
      accentColor: '#2563eb',
      tabBg: '#f1f5f9',
      tabTextColor: '#475569',
      activeTabBg: '#2563eb',
      activeTabTextColor: '#ffffff',
      borderRadius: '10px',
      borderWidth: '1px',
      borderStyle: 'solid',
      borderColor: '#cbd5e1',
    },
  },
  interactiveCard: {
    type: 'interactiveCard',
    category: 'interactive',
    label: 'Cuadro Interactivo',
    icon: '✨',
    defaultSize: { width: 340, height: 'auto' },
    title: 'Elemento reactivo al cursor',
    body: 'Pasa el cursor encima para ver el efecto interactivo.',
    secondaryText: 'Información extra revelada al interactuar.',
    imageUrl: '',
    imageMode: 'none', // 'none' | 'header' | 'full'
    imageHeight: '160px',
    imageFit: 'cover', // 'cover' | 'contain'
    showButton: false,
    buttonText: 'Ver más',
    buttonHref: '#',
    hoverEffect: 'liftGlow', // 'liftGlow' | 'zoom' | 'tilt3d' | 'spotlight' | 'pulseBorder' | 'blurReveal'
    effectConfig: {
      liftY: 6,
      glowColor: '#38bdf8',
      glowIntensity: 0.3,
      glowBlur: 30,
      zoomScale: 1.04,
      zoomSpeed: 220,
      tiltMaxDeg: 14,
      tiltPerspective: 600,
      tiltOuterRange: 0,
      tiltSpeed: 180,
      spotColor: '#38bdf8',
      spotIntensity: 0.3,
      spotRadius: 180,
      borderGlowColor: '#38bdf8',
      borderGlowWidth: 3,
      borderGlowBlur: 28,
      borderGlowIntensity: 0.35,
      blurAmount: 5,
      revealOpacity: 0.35,
      revealSpeed: 250,
    },
    styles: {
      backgroundColor: '#0f172a',
      color: '#f8fafc',
      accentColor: '#38bdf8',
      borderRadius: '14px',
      padding: '24px',
      borderWidth: '1px',
      borderStyle: 'solid',
      borderColor: '#1e293b',
    },
  },
  heroCallout: {
    type: 'heroCallout',
    category: 'interactive',
    label: 'Bienvenida / CTA',
    icon: '🚀',
    defaultSize: { width: 640, height: 'auto' },
    title: '¡Lleva tu proyecto al siguiente nivel!',
    subtitle: 'Un bloque de bienvenida y llamado a la acción listo para captar la atención.',
    buttonText: 'Comenzar ahora',
    buttonHref: '#',
    btnAlign: 'left',
    btnWidth: 'auto',
    btnHeight: 'auto',
    btnPadding: '10px 20px',
    styles: {
      backgroundColor: '#eff6ff',
      color: '#0f172a',
      accentColor: '#2563eb',
      buttonTextColor: '#ffffff',
      borderRadius: '14px',
      padding: '32px',
      borderWidth: '1px',
      borderStyle: 'solid',
      borderColor: '#bfdbfe',
      btnRadius: '8px',
      btnBorderWidth: '0px',
      btnBorderStyle: 'solid',
      btnBorderColor: '#1d4ed8',
    },
  },
  form: {
    type: 'form',
    category: 'social',
    label: 'Formulario',
    icon: '📝',
    defaultSize: { width: 460, height: 'auto' },
    title: 'Contáctanos',
    submitText: 'Enviar mensaje',
    fields: [
      { id: 'f_1', label: 'Nombre', type: 'text', placeholder: 'Tu nombre' },
      { id: 'f_2', label: 'Correo', type: 'email', placeholder: 'correo@ejemplo.com' },
      { id: 'f_3', label: 'Mensaje', type: 'textarea', placeholder: 'Escribe tu consulta...' },
    ],
    styles: {
      backgroundColor: '#f8fafc',
      color: '#0f172a',
      accentColor: '#2563eb',
      buttonTextColor: '#ffffff',
      inputBg: '#ffffff',
      inputBorderColor: '#cbd5e1',
      borderRadius: '12px',
      padding: '24px',
      borderWidth: '1px',
      borderStyle: 'solid',
      borderColor: '#cbd5e1',
      btnRadius: '6px',
      btnBorderWidth: '0px',
      btnBorderStyle: 'solid',
      btnBorderColor: '#1d4ed8',
    },
  },
  gallery: {
    type: 'gallery',
    category: 'media',
    label: 'Galería',
    icon: '🀫',
    defaultSize: { width: 680, height: 'auto' },
    layoutType: 'grid', // 'grid' | 'masonry' | 'spans'
    columns: 3,
    gap: '12px',
    itemHeight: '160px',
    objectFit: 'cover',
    hoverEffect: 'zoom', // 'none' | 'zoom' | 'lift' | 'grayscale'
    items: [
      { id: 'g_1', src: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=600&q=80', caption: '', colSpan: 1, rowSpan: 1, posX: 50, posY: 50 },
      { id: 'g_2', src: 'https://images.unsplash.com/photo-1519389950473-47ba0277781c?auto=format&fit=crop&w=600&q=80', caption: '', colSpan: 1, rowSpan: 1, posX: 50, posY: 50 },
      { id: 'g_3', src: 'https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=600&q=80', caption: '', colSpan: 1, rowSpan: 1, posX: 50, posY: 50 },
    ],
    styles: { borderRadius: '10px', borderWidth: '0px', borderStyle: 'solid', borderColor: '#cbd5e1' },
  },
};

export function createBlock(type, pos = {}) {
  const template = BLOCK_TEMPLATES[type];
  if (!template) throw new Error(`Tipo de bloque desconocido: ${type}`);
  const clone = structuredClone(template);
  if (type === 'button') {
    clone.items = [createButtonItem()];
  }
  const def = clone.defaultSize || { width: 420, height: 'auto' };
  delete clone.defaultSize;
  return {
    id: `blk_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    ...clone,
    rotation: 0,
    frame: {
      x: pos.x ?? 80,
      y: pos.y ?? 32,
      width: pos.width ?? def.width,
      height: pos.height ?? def.height,
      zIndex: pos.zIndex ?? 1,
      columnIndex: pos.columnIndex ?? 0,
    },
    animation: createDefaultAnimation(),
    textAnimation: createDefaultTextAnimation(),
    sound: createDefaultSound(),
  };
}

export function createSection({ name = 'Sección', layoutMode = 'free', columns = 2, blocks = [] } = {}) {
  return {
    id: `sec_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name,
    layoutMode, // 'free' | 'columns'
    columns, // 2 | 3 | 4
    columnGap: '16px',
    height: '420px',
    padding: '24px',
    background: {
      type: 'color', // 'color' | 'gradient' | 'image' | 'video'
      color: '#ffffff',
      gradient: 'linear-gradient(135deg, #0f172a, #1e293b)',
      gradientConfig: createDefaultGradientConfig(),
      mediaUrl: '',
      blur: 0,
      overlayColor: '#000000',
      overlayOpacity: 0,
    },
    filters: {
      saturate: 100,
      brightness: 100,
      contrast: 100,
      hueRotate: 0,
      shadow: 'none',
    },
    blocks,
  };
}

export function slugify(text) {
  return (
    String(text || 'pagina')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'pagina'
  );
}

export function normalizePage(page) {
  if (!page.sections) {
    // Migrar páginas antiguas con lista plana page.blocks hacia secciones
    const legacyBlocks = (page.blocks || []).map((b, i) => ({
      ...b,
      rotation: b.rotation ?? 0,
      frame: b.frame || { x: 180, y: 30 + i * 95, width: 600, height: 'auto', zIndex: i + 1, columnIndex: 0 },
      animation: b.animation || createDefaultAnimation(),
      sound: b.sound || createDefaultSound(),
    }));
    page.sections = [
      createSection({
        name: 'Sección Principal',
        layoutMode: 'columns',
        columns: 1,
        blocks: legacyBlocks,
      }),
    ];
    page.sections[0].layoutMode = 'free';
    page.sections[0].columns = 2;
    delete page.blocks;
  }
  page.sections.forEach((sec) => {
    if (sec.background && !sec.background.gradientConfig) {
      sec.background.gradientConfig = createDefaultGradientConfig();
    }
    sec.blocks = (sec.blocks || []).map((b, i) => {
      // Migrar galería antigua (array simple de URLs) a items estructurados
      if (b.type === 'gallery' && !b.items && Array.isArray(b.images)) {
        b.items = b.images.map((src, gi) => ({ id: `g_${gi}`, src, caption: '', colSpan: 1, rowSpan: 1, posX: 50, posY: 50 }));
      }
      return {
        ...b,
        sizeMode: b.sizeMode || 'partial',
        rotation: b.rotation ?? 0,
        frame: b.frame || { x: 80, y: 30 + i * 80, width: 420, height: 'auto', zIndex: i + 1, columnIndex: 0 },
        animation: { ...createDefaultAnimation(), ...(b.animation || {}) },
        textAnimation: { ...createDefaultTextAnimation(), ...(b.textAnimation || {}) },
        sound: { ...createDefaultSound(), ...(b.sound || {}) },
      };
    });
  });
  return {
    ...page,
    transition: { ...createDefaultPageTransition(), ...(page.transition || {}) },
  };
}

export function createPage({ title = 'Nueva página', parentId = null, isHome = false, withDefaults = false } = {}) {
  const id = `page_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const initialBlocks = withDefaults
    ? [
        createBlock('heading', { x: 220, y: 36, width: 520, zIndex: 1 }),
        createBlock('text', { x: 240, y: 124, width: 480, zIndex: 2 }),
        createBlock('button', { x: 320, y: 220, width: 320, zIndex: 3 }),
      ]
    : [createBlock('heading', { x: 220, y: 40, width: 520, zIndex: 1 })];

  return {
    id,
    title,
    slug: isHome ? 'index' : `${slugify(title)}-${id.slice(-4)}`,
    parentId,
    isHome,
    background: '#ffffff',
    transition: createDefaultPageTransition(),
    sections: [
      createSection({
        name: 'Sección 1',
        layoutMode: 'free',
        columns: 2,
        blocks: initialBlocks,
      }),
    ],
  };
}
