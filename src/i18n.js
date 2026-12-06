// Tiny translation layer. Game code and logic stay in English; when the language is Korean,
// every text that reaches the screen (DOM text, title/aria-label, canvas text) is translated
// through the dictionary in i18n/ko.js. Exact matches first, then patterns for dynamic strings.
import { KO, PATTERNS } from './i18n/ko.js';
import { store } from './util/safeStorage.js';

const KEY = 'overclocked.lang';
export const LANGS = [
  { id: 'en', label: 'English' },
  { id: 'ko', label: '한국어' },
];

let lang = store.get(KEY) === 'ko' ? 'ko' : 'en';
const cache = new Map();

export const getLang = () => lang;

/** Translate one string (current language). Unknown strings are returned unchanged. */
export function tr(text) {
  if (lang !== 'ko' || typeof text !== 'string' || !/[A-Za-z]/.test(text)) return text;
  const hit = cache.get(text);
  if (hit !== undefined) return hit;
  const out = translate(text);
  if (cache.size > 3000) cache.clear();
  cache.set(text, out);
  return out;
}

function translate(text) {
  if (text.includes('\n')) return text.split('\n').map(translate).join('\n');
  const m = text.match(/^(\s*)([\s\S]*?)(\s*)$/);
  const [, pre, core, post] = m;
  if (!core) return text;
  return pre + lookup(core) + post;
}

function lookup(s) {
  if (KO[s] !== undefined) return KO[s];
  const prefix = s.match(/^(> |!! )([\s\S]+?)( !!)?$/);
  if (prefix) {
    const inner = lookup(prefix[2]);
    if (inner !== prefix[2]) return prefix[1] + inner + (prefix[3] || '');
  }
  for (const [re, fn] of PATTERNS) {
    if (!fn) continue;
    const g = s.match(re);
    if (g) {
      const out = fn(g, lookup);
      if (out) return out;
    }
  }
  return s;
}

// ---------------------------------------------------------------- DOM + canvas hooks
const ATTRS = ['title', 'aria-label'];
let observer = null;

function walk(node) {
  if (node.nodeType === 3) {
    const v = tr(node.nodeValue);
    if (v !== node.nodeValue) node.nodeValue = v;
    return;
  }
  if (node.nodeType !== 1) return;
  for (const a of ATTRS) {
    const v = node.getAttribute(a);
    if (v) {
      const t = tr(v);
      if (t !== v) node.setAttribute(a, t);
    }
  }
  node.childNodes.forEach(walk);
}

function startObserver() {
  if (observer || typeof MutationObserver === 'undefined') return;
  observer = new MutationObserver((records) => {
    for (const r of records) {
      if (r.type === 'characterData') walk(r.target);
      else if (r.type === 'attributes') walk(r.target.nodeType === 1 ? r.target : r.target.parentNode);
      else r.addedNodes.forEach(walk);
    }
  });
  observer.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  walk(document.body);
}

function stopObserver() {
  observer?.disconnect();
  observer = null;
}

// canvas text (labels, speech bubbles) goes through the same dictionary
const nativeFillText = CanvasRenderingContext2D.prototype.fillText;
CanvasRenderingContext2D.prototype.fillText = function fillText(text, ...rest) {
  return nativeFillText.call(this, tr(String(text)), ...rest);
};

function apply() {
  document.documentElement.lang = lang;
  if (lang === 'ko') startObserver();
  else stopObserver();
}

export function setLang(next) {
  lang = next === 'ko' ? 'ko' : 'en';
  store.set(KEY, lang);
  cache.clear();
  apply();
}

export function initI18n() {
  apply();
}
