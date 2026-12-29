// Настройките се пазят в браузъра на играча.
const KEY = 'duel-settings-v1';
export const DEF = { name: '', sens: 0.8, adsSens: 1, fov: 100, fps: 0, quality: 'high', volume: 0.7, dot: 5, dotColor: '#39ff88', adsToggle: false, showFps: true, hour: 11, target: 10, bot: 1 };
export const S = { ...DEF };
try { const o = JSON.parse(localStorage.getItem(KEY) || '{}'); for (const k in DEF) if (typeof o[k] === typeof DEF[k]) S[k] = o[k]; } catch { /* няма достъп до хранилището */ }
export function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* пак работи, само не се запомня */ } }

export const FIELDS = [
  { t: 'Управление' },
  { k: 'sens', l: 'Чувствителност', min: .05, max: 4, step: .05, f: v => v.toFixed(2) },
  { k: 'adsSens', l: 'Чувствителност в scope', min: .2, max: 2, step: .05, f: v => v.toFixed(2) + '×' },
  { k: 'adsToggle', l: 'Scope с десен бутон', opts: [[false, 'Задържане'], [true, 'Натискане']] },
  { t: 'Картина' },
  { k: 'fps', l: 'Лимит на FPS', opts: [[30, '30'], [60, '60'], [120, '120'], [144, '144'], [240, '240'], [0, 'Без']] },
  { k: 'showFps', l: 'Показвай FPS', opts: [[true, 'Да'], [false, 'Не']] },
  { k: 'quality', l: 'Качество', opts: [['low', 'Ниско'], ['mid', 'Средно'], ['high', 'Високо']] },
  { k: 'fov', l: 'Зрително поле', min: 80, max: 115, step: 1, f: v => v + '°' },
  { t: 'Мерник' },
  { k: 'dot', l: 'Размер на точката', min: 2, max: 8, step: 1, f: v => v + ' px' },
  { k: 'dotColor', l: 'Цвят', opts: [['#ffffff', 'Бял'], ['#39ff88', 'Зелен'], ['#28e7ff', 'Циан'], ['#ffe135', 'Жълт'], ['#ff4fd8', 'Розов']], sw: true },
  { t: 'Звук' },
  { k: 'volume', l: 'Сила на звука', min: 0, max: 1, step: .05, f: v => Math.round(v * 100) + '%' },
];
