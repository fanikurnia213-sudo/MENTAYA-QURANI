// Klien Firebase lewat REST API resmi (port dari Firebase.kt) — tanpa SDK.
import { FIREBASE } from './config.js';

export class CloudError extends Error {
  constructor(code, status, message) { super(message); this.code = code; this.status = status || ''; }
  get offline() { return this.code === 0; }
  get denied() { return this.code === 403 || this.status === 'PERMISSION_DENIED'; }
  get notFound() { return this.code === 404 || this.status === 'NOT_FOUND'; }
  get unauthenticated() { return this.code === 401 || this.status === 'UNAUTHENTICATED'; }
  get exists() { return this.status === 'ALREADY_EXISTS' || this.status === 'FAILED_PRECONDITION'; }
}

/** Penanda nilai waktu untuk Firestore. */
export class Ts { constructor(ms) { this.ms = ms; } }

const docRoot = `projects/${FIREBASE.projectId}/databases/(default)/documents`;
const docsBase = `https://firestore.googleapis.com/v1/${docRoot}`;
export const docName = path => `${docRoot}/${path}`;

async function http(method, url, body, token, form = false) {
  let res;
  try {
    const headers = { 'Content-Type': form ? 'application/x-www-form-urlencoded' : 'application/json; charset=utf-8' };
    if (token) headers.Authorization = 'Bearer ' + token;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 30000);
    res = await fetch(url, { method, headers, body: body == null ? undefined : body, signal: ctrl.signal });
    clearTimeout(timer);
  } catch (e) {
    throw new CloudError(0, 'OFFLINE', 'Tidak ada koneksi internet');
  }
  const text = await res.text();
  if (!res.ok) {
    let status = '', msg = text;
    try {
      const e = JSON.parse(text);
      const err = Array.isArray(e) ? e[0]?.error : e.error;
      if (err && typeof err === 'object') { status = err.status || ''; msg = err.message || msg; }
      else if (typeof err === 'string') { status = err; msg = e.error_description || err; }
    } catch (_) { /* biarkan */ }
    throw new CloudError(res.status, status, msg);
  }
  if (!text.trim()) return {};
  return JSON.parse(text);
}

// ---------------- AUTH ----------------
function tokens(o, emailFallback) {
  const expires = (parseInt(o.expiresIn ?? o.expires_in ?? '3600', 10) || 3600) * 1000;
  return {
    idToken: o.idToken ?? o.id_token, refreshToken: o.refreshToken ?? o.refresh_token,
    uid: o.localId ?? o.user_id, expiresAt: Date.now() + expires - 60000, email: o.email || emailFallback || ''
  };
}
const idt = path => `https://identitytoolkit.googleapis.com/v1/accounts:${path}?key=${FIREBASE.apiKey}`;
export const signInAnonymously = async () => tokens(await http('POST', idt('signUp'), JSON.stringify({ returnSecureToken: true })));
export const signIn = async (email, password) => tokens(await http('POST', idt('signInWithPassword'), JSON.stringify({ email, password, returnSecureToken: true })), email);
export const signUp = async (email, password) => tokens(await http('POST', idt('signUp'), JSON.stringify({ email, password, returnSecureToken: true })), email);
export const refresh = async (rt, email) => tokens(await http('POST', `https://securetoken.googleapis.com/v1/token?key=${FIREBASE.apiKey}`,
  'grant_type=refresh_token&refresh_token=' + encodeURIComponent(rt), null, true), email);
export const changePassword = (idToken, password) => http('POST', idt('update'), JSON.stringify({ idToken, password, returnSecureToken: true }));

// ---------------- FIRESTORE ----------------
export async function get(token, path) {
  try { return decodeFields((await http('GET', `${docsBase}/${path}`, null, token)).fields); }
  catch (e) { if (e.notFound) return null; throw e; }
}
export async function set(token, path, data, merge = false) {
  let url = `${docsBase}/${path}`;
  const keys = Object.keys(data);
  if (merge && keys.length) url += '?' + keys.map(k => 'updateMask.fieldPaths=' + encodeURIComponent(k)).join('&');
  return http('PATCH', url, JSON.stringify({ fields: encodeFields(data) }), token);
}
export async function del(token, path) {
  try { await http('DELETE', `${docsBase}/${path}`, null, token); } catch (e) { if (!e.notFound) throw e; }
}
export const commit = (token, writes) => http('POST', `${docsBase}:commit`, JSON.stringify({ writes }), token);

/** Query sederhana: filter kesamaan opsional, urutan opsional, limit. */
export async function query(token, collection, { parent = '', where = [], orderBy = null, descending = true, limit = 0 } = {}) {
  const sq = { from: [{ collectionId: collection }] };
  if (where.length) {
    const f = where.map(([field, op, v]) => ({ fieldFilter: { field: { fieldPath: field }, op, value: encode(v) } }));
    sq.where = f.length === 1 ? f[0] : { compositeFilter: { op: 'AND', filters: f } };
  }
  if (orderBy) sq.orderBy = [{ field: { fieldPath: orderBy }, direction: descending ? 'DESCENDING' : 'ASCENDING' }];
  if (limit > 0) sq.limit = limit;
  const url = parent ? `${docsBase}/${parent}:runQuery` : `${docsBase}:runQuery`;
  const res = await http('POST', url, JSON.stringify({ structuredQuery: sq }), token);
  return (Array.isArray(res) ? res : []).filter(r => r.document).map(r => {
    const name = r.document.name;
    return { id: name.slice(name.lastIndexOf('/') + 1), path: name.slice(docRoot.length + 1), data: decodeFields(r.document.fields) || {} };
  });
}

// ---------------- encode / decode ----------------
export function encode(v) {
  if (v === null || v === undefined) return { nullValue: null };
  if (v instanceof Ts) return { timestampValue: new Date(v.ms).toISOString() };
  if (typeof v === 'string') return { stringValue: v };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(encode) } };
  if (typeof v === 'object') return { mapValue: { fields: encodeFields(v) } };
  return { stringValue: String(v) };
}
/** Nilai pecahan selalu sebagai double (mis. skor 100.0 tetap double seperti di Android). */
export const dbl = v => (v === null || v === undefined) ? { nullValue: null } : { doubleValue: Number(v) };
export function encodeFields(m) { const o = {}; for (const k in m) o[k] = (m[k] && m[k].__raw) ? m[k].__raw : encode(m[k]); return o; }
export const raw = encoded => ({ __raw: encoded });

export function decode(v) {
  if (!v) return null;
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return parseInt(v.integerValue, 10) || 0;
  if ('doubleValue' in v) return Number(v.doubleValue);
  if ('booleanValue' in v) return v.booleanValue;
  if ('timestampValue' in v) return Date.parse(v.timestampValue) || 0;
  if ('bytesValue' in v) return { bytes: v.bytesValue };
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(decode);
  if ('mapValue' in v) return decodeFields(v.mapValue.fields) || {};
  return null;
}
export function decodeFields(f) { const m = {}; if (!f) return m; for (const k in f) m[k] = decode(f[k]); return m; }

// ---------------- util ----------------
const ALPHA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
export function autoId() { const a = new Uint32Array(20); crypto.getRandomValues(a); return [...a].map(x => ALPHA[x % ALPHA.length]).join(''); }
export async function sha256(s) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}
/** Bukti PIN siswa (sama persis dengan aplikasi Android). */
export const pinHash = (nis, pin) => sha256(`menta-qu:${nis.trim()}:${pin.trim()}`);
