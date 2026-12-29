// Настройките се пазят в браузъра на играча.
const KEY = 'duel-settings-v1';
export const DEF = { name: '', sens: 0.8, adsSens: 1, fov: 100, fps: 0, vsync: true, quality: 'high', volume: 0.7, music: 0.5, musicIn: 'all', dot: 5, cross: 16, crossW: 2, dotColor: '#39ff88', adsToggle: false, showFps: true, hour: 11, target: 10, bot: 1, skin: 0 };
export const S = { ...DEF };
try { const o = JSON.parse(localStorage.getItem(KEY) || '{}'); for (const k in DEF) if (typeof o[k] === typeof DEF[k]) S[k] = o[k]; } catch { /* няма достъп до хранилището */ }
export function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* пак работи, само не се запомня */ } }

export const FIELDS = [
  { t: 'Controls' },
  { k: 'sens', l: 'Sensitivity', min: .05, max: 4, step: .05, f: v => v.toFixed(2) },
  { k: 'adsSens', l: 'Scoped sensitivity', min: .2, max: 2, step: .05, f: v => v.toFixed(2) + '×' },
  { k: 'adsToggle', l: 'Right-click scope', opts: [[false, 'Hold'], [true, 'Toggle']] },
  { t: 'Sound' },
  { k: 'volume', l: 'Game sounds', min: 0, max: 1, step: .05, f: v => Math.round(v * 100) + '%' },
  { k: 'music', l: 'Music', min: 0, max: 1, step: .05, f: v => Math.round(v * 100) + '%' },
  { k: 'musicIn', l: 'Play music', opts: [['all', 'Always'], ['menu', 'Menu only'], ['off', 'Off']] },
  { t: 'Video' },
  { k: 'vsync', l: 'V-Sync', opts: [[true, 'On'], [false, 'Off']] },
  { k: 'fps', l: 'FPS limit', opts: [[30, '30'], [60, '60'], [120, '120'], [144, '144'], [240, '240'], [0, 'None']] },
  { k: 'showFps', l: 'Show FPS', opts: [[true, 'On'], [false, 'Off']] },
  { k: 'quality', l: 'Quality', opts: [['low', 'Low'], ['mid', 'Medium'], ['high', 'High']] },
  { k: 'fov', l: 'Field of view', min: 80, max: 115, step: 1, f: v => v + '°' },
  { t: 'Crosshair' },
  { k: 'cross', l: 'Crosshair size', min: 6, max: 40, step: 2, f: v => v + ' px' },
  { k: 'crossW', l: 'Thickness', min: 1, max: 6, step: 1, f: v => v + ' px' },
  { k: 'dot', l: 'Scope dot size', min: 2, max: 8, step: 1, f: v => v + ' px' },
  { k: 'dotColor', l: 'Color', opts: [['#ffffff', 'White'], ['#39ff88', 'Green'], ['#28e7ff', 'Cyan'], ['#ffe135', 'Yellow'], ['#ff4fd8', 'Pink']], sw: true },
];
