/**
 * theme.js — 可配置主色的 Material 浅色主题。
 * 用 JS 混合颜色，避免依赖 color-mix()，兼容更多手机浏览器。
 */

export const COLOR_PRESETS = Object.freeze([
  { name: '松绿', value: '#417661' },
  { name: '靛蓝', value: '#4b5fa8' },
  { name: '青蓝', value: '#2f6f7e' },
  { name: '琥珀', value: '#8a5a1f' },
  { name: '玫瑰', value: '#9a4a5c' },
  { name: '石墨', value: '#4f5b62' },
]);

function clamp(value) {
  return Math.max(0, Math.min(255, Math.round(value)));
}

function parseHex(hex) {
  const value = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!value) return { r: 65, g: 118, b: 97 };
  const number = parseInt(value[1], 16);
  return {
    r: (number >> 16) & 255,
    g: (number >> 8) & 255,
    b: number & 255,
  };
}

function toHex({ r, g, b }) {
  return `#${[r, g, b].map((part) => clamp(part).toString(16).padStart(2, '0')).join('')}`;
}

function mix(from, to, amount) {
  return toHex({
    r: from.r + (to.r - from.r) * amount,
    g: from.g + (to.g - from.g) * amount,
    b: from.b + (to.b - from.b) * amount,
  });
}

function channelLuminance(value) {
  const channel = value / 255;
  return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
}

function luminance({ r, g, b }) {
  return 0.2126 * channelLuminance(r) + 0.7152 * channelLuminance(g) + 0.0722 * channelLuminance(b);
}

function contrastRatio(a, b) {
  const light = Math.max(a, b);
  const dark = Math.min(a, b);
  return (light + 0.05) / (dark + 0.05);
}

export function applyTheme(hex) {
  const seed = parseHex(hex);
  const white = { r: 255, g: 255, b: 255 };
  const black = { r: 0, g: 0, b: 0 };
  // Keep the chosen hue for tinted surfaces. Darken only unsafe accents.
  const primary = {...seed};
  for (let i=1; contrastRatio(luminance(primary),1)<5 && i<=100; i++) {
    Object.assign(primary,parseHex(mix(seed,black,i/100)));
  }
  const onPrimary = '#ffffff';
  const primaryHex = toHex(primary);
  const container = mix(seed, white, 0.86);
  const containerText = primaryHex==='#417661' ? '#295547' : mix(primary, black, 0.7);
  const soft = mix(seed, white, 0.93);
  const outline = mix(primary, white, 0.58);
  const strong = mix(primary, black, 0.18);

  const root = document.documentElement;
  root.style.setProperty('--treble', primaryHex==='#417661'?'#3c735e':primaryHex);
  root.style.setProperty('--primary', primaryHex);
  root.style.setProperty('--on-primary', onPrimary);
  root.style.setProperty('--primary-container', container);
  root.style.setProperty('--on-primary-container', containerText);
  root.style.setProperty('--primary-soft', soft);
  root.style.setProperty('--primary-outline', outline);
  root.style.setProperty('--primary-strong', strong);
  root.style.setProperty('--primary-rgb', `${primary.r}, ${primary.g}, ${primary.b}`);

  const themeColor = document.querySelector('meta[name="theme-color"]');
  if (themeColor) themeColor.setAttribute('content', primaryHex);

  return { primary: primaryHex, onPrimary, container, containerText, soft, outline, strong };
}
