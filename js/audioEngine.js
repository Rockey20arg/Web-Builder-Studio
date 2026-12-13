/**
 * Motor de Audio procedural (Web Audio API) + soporte de URLs externas.
 * Permite variar volumen y tono dentro de rangos configurables.
 */

let audioCtx = null;

function getCtx() {
  if (!audioCtx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (Ctx) audioCtx = new Ctx();
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function randRange(base, variance) {
  if (!variance) return base;
  return base + (Math.random() * 2 - 1) * variance;
}

export function playSoundEffect(soundCfg) {
  if (!soundCfg || !soundCfg.enabled) return;

  const vol = Math.max(0, Math.min(1, randRange(soundCfg.volume ?? 0.6, soundCfg.volumeVar ?? 0)));
  const pitch = Math.max(0.25, Math.min(3, randRange(soundCfg.pitch ?? 1.0, soundCfg.pitchVar ?? 0)));

  if (soundCfg.preset === 'custom' && soundCfg.customUrl) {
    try {
      const audio = new Audio(soundCfg.customUrl);
      audio.volume = vol;
      audio.playbackRate = pitch;
      audio.play().catch(() => {});
    } catch {
      // Silenciar si el navegador bloquea autoplay
    }
    return;
  }

  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const gain = ctx.createGain();
  gain.connect(ctx.destination);

  const osc = ctx.createOscillator();
  osc.connect(gain);

  switch (soundCfg.preset) {
    case 'click': {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(620 * pitch, now);
      osc.frequency.exponentialRampToValueAtTime(180 * pitch, now + 0.045);
      gain.gain.setValueAtTime(vol * 0.4, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
      osc.start(now);
      osc.stop(now + 0.055);
      break;
    }
    case 'blip': {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520 * pitch, now);
      osc.frequency.linearRampToValueAtTime(880 * pitch, now + 0.09);
      gain.gain.setValueAtTime(vol * 0.35, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      osc.start(now);
      osc.stop(now + 0.12);
      break;
    }
    case 'whoosh': {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(140 * pitch, now);
      osc.frequency.exponentialRampToValueAtTime(420 * pitch, now + 0.14);
      gain.gain.setValueAtTime(vol * 0.15, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.start(now);
      osc.stop(now + 0.17);
      break;
    }
    case 'key': {
      osc.type = 'square';
      osc.frequency.setValueAtTime(340 * pitch, now);
      osc.frequency.exponentialRampToValueAtTime(120 * pitch, now + 0.028);
      gain.gain.setValueAtTime(vol * 0.2, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.032);
      osc.start(now);
      osc.stop(now + 0.035);
      break;
    }
    case 'chime': {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(784 * pitch, now);
      osc.frequency.setValueAtTime(1046.5 * pitch, now + 0.08);
      gain.gain.setValueAtTime(vol * 0.35, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
      osc.start(now);
      osc.stop(now + 0.36);
      break;
    }
    case 'pop':
    default: {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(280 * pitch, now);
      osc.frequency.exponentialRampToValueAtTime(580 * pitch, now + 0.06);
      gain.gain.setValueAtTime(vol * 0.4, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
      osc.start(now);
      osc.stop(now + 0.08);
      break;
    }
  }
}

export function getAudioEngineScript() {
  return `
    var wbAudioCtx = null;
    function wbPlaySound(cfg) {
      if (!cfg || !cfg.enabled) return;
      var vol = Math.max(0, Math.min(1, (cfg.volume || 0.6) + (Math.random() * 2 - 1) * (cfg.volumeVar || 0)));
      var pitch = Math.max(0.25, Math.min(3, (cfg.pitch || 1) + (Math.random() * 2 - 1) * (cfg.pitchVar || 0)));
      if (cfg.preset === 'custom' && cfg.customUrl) {
        try { var a = new Audio(cfg.customUrl); a.volume = vol; a.playbackRate = pitch; a.play().catch(function(){}); } catch(e) {}
        return;
      }
      var Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      if (!wbAudioCtx) wbAudioCtx = new Ctx();
      if (wbAudioCtx.state === 'suspended') wbAudioCtx.resume().catch(function(){});
      var now = wbAudioCtx.currentTime;
      var gain = wbAudioCtx.createGain();
      var osc = wbAudioCtx.createOscillator();
      osc.connect(gain); gain.connect(wbAudioCtx.destination);
      if (cfg.preset === 'click') {
        osc.type = 'triangle'; osc.frequency.setValueAtTime(620*pitch, now); osc.frequency.exponentialRampToValueAtTime(180*pitch, now+0.045);
        gain.gain.setValueAtTime(vol*0.4, now); gain.gain.exponentialRampToValueAtTime(0.001, now+0.05);
        osc.start(now); osc.stop(now+0.055);
      } else if (cfg.preset === 'blip') {
        osc.type = 'sine'; osc.frequency.setValueAtTime(520*pitch, now); osc.frequency.linearRampToValueAtTime(880*pitch, now+0.09);
        gain.gain.setValueAtTime(vol*0.35, now); gain.gain.exponentialRampToValueAtTime(0.001, now+0.11);
        osc.start(now); osc.stop(now+0.12);
      } else if (cfg.preset === 'whoosh') {
        osc.type = 'sawtooth'; osc.frequency.setValueAtTime(140*pitch, now); osc.frequency.exponentialRampToValueAtTime(420*pitch, now+0.14);
        gain.gain.setValueAtTime(vol*0.15, now); gain.gain.exponentialRampToValueAtTime(0.001, now+0.16);
        osc.start(now); osc.stop(now+0.17);
      } else if (cfg.preset === 'key') {
        osc.type = 'square'; osc.frequency.setValueAtTime(340*pitch, now); osc.frequency.exponentialRampToValueAtTime(120*pitch, now+0.028);
        gain.gain.setValueAtTime(vol*0.2, now); gain.gain.exponentialRampToValueAtTime(0.001, now+0.032);
        osc.start(now); osc.stop(now+0.035);
      } else if (cfg.preset === 'chime') {
        osc.type = 'sine'; osc.frequency.setValueAtTime(784*pitch, now); osc.frequency.setValueAtTime(1046.5*pitch, now+0.08);
        gain.gain.setValueAtTime(vol*0.35, now); gain.gain.exponentialRampToValueAtTime(0.001, now+0.35);
        osc.start(now); osc.stop(now+0.36);
      } else {
        osc.type = 'sine'; osc.frequency.setValueAtTime(280*pitch, now); osc.frequency.exponentialRampToValueAtTime(580*pitch, now+0.06);
        gain.gain.setValueAtTime(vol*0.4, now); gain.gain.exponentialRampToValueAtTime(0.001, now+0.075);
        osc.start(now); osc.stop(now+0.08);
      }
    }
  `;
}
