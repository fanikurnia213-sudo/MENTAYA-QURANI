// Komponen tampilan bersama.
import { html, render, useState, useEffect } from './vendor/preact-htm.js';
export { html };
export const go = path => { location.hash = '#' + path; };
export const back = () => { if (history.length > 1) history.back(); else go('/'); };

export function Page({ title, onBack = back, actions, children, noBack }) {
  return html`<div>
    <div class="topbar">
      ${!noBack && html`<button class="iconbtn" aria-label="Kembali" onClick=${onBack}>←</button>`}
      <h1>${title}</h1>${actions}
    </div>
    <div class="page">${children}</div>
  </div>`;
}
export const Card = ({ gold, onClick, children, style, cls = '' }) =>
  html`<div class=${`card ${gold ? 'gold' : ''} ${onClick ? 'click' : ''} ${cls}`} style=${style} onClick=${onClick}>${children}</div>`;
export const Section = ({ children, action }) => html`<div class="section"><span class="grow">${children}</span>${action}</div>`;
export const Pill = ({ color = '#047857', children }) => html`<span class="pill" style=${`background:${color}22;color:${color}`}>${children}</span>`;
export const Bar = ({ value }) => html`<div class="bar"><div style=${`width:${Math.max(0, Math.min(100, value))}%`}></div></div>`;
export const Spinner = () => html`<div class="spinner"></div>`;
export const Ar = ({ text, size = 28, color, center, cls = '' }) =>
  html`<div class=${'ar ' + cls} style=${`font-size:${size}px;${color ? 'color:' + color + ';' : ''}${center ? 'text-align:center;' : ''}`}>${text}</div>`;
export function Ring({ score, size = 86, color = '#047857', label }) {
  const st = size * 0.1, r = (size - st) / 2, c = 2 * Math.PI * r;
  const v = score == null ? 0 : Math.max(0, Math.min(100, score));
  return html`<svg class="ring" width=${size} height=${size} viewBox=${`0 0 ${size} ${size}`}>
    <circle cx=${size / 2} cy=${size / 2} r=${r} fill="none" stroke="#F3F1EA" stroke-width=${st}/>
    <circle cx=${size / 2} cy=${size / 2} r=${r} fill="none" stroke=${color} stroke-width=${st} stroke-linecap="round"
      stroke-dasharray=${c} stroke-dashoffset=${c * (1 - v / 100)} transform=${`rotate(-90 ${size / 2} ${size / 2})`}/>
    <text x="50%" y=${label ? '47%' : '54%'} text-anchor="middle" font-weight="700" font-size=${size * 0.26} fill=${color}>${score == null ? '–' : fmt(score)}</text>
    ${label && html`<text x="50%" y="68%" text-anchor="middle" font-size=${size * 0.12} fill="#6B7280">${label}</text>`}
  </svg>`;
}
export const fmt = v => v == null ? '–' : (Math.round(v * 10) / 10).toString().replace('.', ',');
export const fmtDur = ms => { const s = Math.max(0, Math.round(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
export const fmtDate = ms => new Date(ms).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
export const fmtTime = ms => new Date(ms).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
export const catColor = c => c === 'Sangat Baik' ? '#059669' : c === 'Baik' ? '#2563EB' : c === 'Cukup' ? '#D97706' : c === 'Perlu Latihan' ? '#DC2626' : '#6B7280';
export const initials = n => (n || '?').trim().split(/\s+/).slice(0, 2).map(x => x[0].toUpperCase()).join('') || '?';

let toastTimer = null;
export function toast(msg) {
  let el = document.getElementById('toast');
  if (!el) { el = document.createElement('div'); el.id = 'toast'; document.body.appendChild(el); }
  el.className = 'toast'; el.textContent = msg; el.style.display = 'block';
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { el.style.display = 'none'; }, 3200);
}
export function Modal({ onClose, children }) {
  return html`<div class="modal-bg" onClick=${e => { if (e.target === e.currentTarget) onClose(); }}><div class="modal">${children}</div></div>`;
}
/** Memanggil fungsi async dan menampilkan status muat/galat. */
export function useAsync(fn, deps) {
  const [st, set] = useState({ loading: true, data: null, error: null });
  useEffect(() => {
    let live = true;
    set(s => ({ ...s, loading: true, error: null }));
    Promise.resolve().then(fn).then(d => live && set({ loading: false, data: d, error: null }))
      .catch(e => live && set({ loading: false, data: null, error: e.message || String(e) }));
    return () => { live = false; };
  }, deps);
  return st;
}
export { render };
