// Shared Chart.js styling so every chart in the portal looks the same.
// Colors are read from the CSS tokens so charts follow light / dark mode.

export const SERIES = ['#1D5C4F', '#8DB5A6', '#B5482E', '#C9A25A', '#5E6866', '#4E7FA0', '#9B6B9E', '#D08C6E'];

export function css(name, fallback) {
  if (typeof window === 'undefined') return fallback;
  const v = getComputedStyle(document.body).getPropertyValue(name).trim();
  return v || fallback;
}

export function palette() {
  return {
    accent: css('--accent', '#1D5C4F'),
    soft:   css('--accent-soft', '#E3EEEA'),
    ok:     css('--ok', '#2F7A4F'),
    warn:   css('--warn', '#A86A12'),
    bad:    css('--bad', '#B5482E'),
    ink:    css('--ink', '#18211F'),
    muted:  css('--muted', '#5E6866'),
    line:   css('--line-2', '#E8EBE9'),
    sage:   '#8DB5A6',
  };
}

export function applyDefaults(Chart) {
  const p = palette();
  Chart.defaults.font.family = "'IBM Plex Sans', system-ui, sans-serif";
  Chart.defaults.font.size = 12;
  Chart.defaults.color = p.muted;
  Chart.defaults.borderColor = p.line;
  Chart.defaults.plugins.legend.display = false;
  Chart.defaults.plugins.tooltip.backgroundColor = p.ink;
  Chart.defaults.plugins.tooltip.padding = 10;
  Chart.defaults.plugins.tooltip.cornerRadius = 6;
  Chart.defaults.plugins.tooltip.titleFont = { weight: '600', size: 12.5 };
  Chart.defaults.plugins.tooltip.bodyFont = { size: 12.5 };
  Chart.defaults.plugins.tooltip.boxPadding = 4;
  Chart.defaults.plugins.tooltip.usePointStyle = true;
  return p;
}

export const AXIS = {
  grid: { display: false },
  border: { display: false },
  ticks: { padding: 6 },
};
export function yAxis(extra = {}) {
  return { beginAtZero: true, border: { display: false }, grid: { color: css('--line-2', '#E8EBE9') }, ticks: { padding: 8, precision: 0 }, ...extra };
}
