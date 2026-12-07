// Tiny translation layer. Game code and logic stay in English; for any other language every text that
// reaches the screen (DOM text, title/aria-label, canvas text) is translated by exact match against the
// dictionary in i18n/keys.js, then by the dynamic patterns in i18n/patterns.js.
// Language packs (i18n/<code>.js) hold { d: [one string per key], p: [one template per pattern] }.
import KEYS from './i18n/keys.js';
import PATTERNS from './i18n/patterns.js';
import { store } from './util/safeStorage.js';

const KEY = 'overclocked.lang';
export const LANGS = [
  { id: 'en', label: 'English' },
  { id: 'ko', label: '한국어' },
  { id: 'ja', label: '日本語' },
  { id: 'zh', label: '中文 (简体)' },
  { id: 'es', label: 'Español' },
  { id: 'pt', label: 'Português' },
  { id: 'de', label: 'Deutsch' },
  { id: 'fr', label: 'Français' },
];
const LOADERS = {
  ko: () => import('./i18n/ko.js'),
  ja: () => import('./i18n/ja.js'),
  zh: () => import('./i18n/zh.js'),
  es: () => import('./i18n/es.js'),
  pt: () => import('./i18n/pt.js'),
  de: () => import('./i18n/de.js'),
  fr: () => import('./i18n/fr.js'),
};
const HTML_LANG = { zh: 'zh-CN' };

let lang = 'en';
let dict = null; // Map<english, translated>
let templates = null; // translated pattern templates
const cache = new Map();

export const getLang = () => lang;

const translating = () => dict !== null;

/** Translate one string (current language). Unknown strings are returned unchanged. */
export function tr(text) {
  if (!translating() || typeof text !== 'string' || !/[A-Za-z]/.test(text)) return text;
  const hit = cache.get(text);
  if (hit !== undefined) return hit;
  const out = translate(text);
  if (window.__i18nMiss) (out === text ? window.__i18nMiss : window.__i18nOut).add(out === text ? text : out); // test hook: collects untranslated strings
  if (cache.size > 3000) cache.clear();
  cache.set(text, out);
  return out;
}

function translate(text) {
  if (text.includes('\n')) return text.split('\n').map(translate).join('\n');
  const [, pre, core, post] = text.match(/^(\s*)([\s\S]*?)(\s*)$/);
  if (!core) return text;
  return pre + lookup(core) + post;
}

function expand(tpl, g, t) {
  return tpl.replace(/%(t?)(\d)/g, (_, tt, n) => (g[n] === undefined ? '' : tt ? t(g[n]) : g[n]));
}

function lookup(s) {
  const direct = dict.get(s);
  if (direct !== undefined) return direct;
  const prefix = s.match(/^(> |!! )([\s\S]+?)( !!)?$/);
  if (prefix) {
    const inner = lookup(prefix[2]);
    if (inner !== prefix[2]) return prefix[1] + inner + (prefix[3] || '');
  }
  // language-neutral wrappers
  const quoted = s.match(/^"(.*)"$/s);
  if (quoted) return `"${lookup(quoted[1])}"`;
  const unit = s.match(/^((?:UNIT-\d+)|LAB): (.+)$/);
  if (unit) return `${unit[1]}: ${lookup(unit[2])}`;
  for (let i = 0; i < PATTERNS.length; i += 1) {
    const g = s.match(PATTERNS[i][0]);
    if (g && templates[i]) return expand(templates[i], g, lookup);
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
  document.documentElement.lang = HTML_LANG[lang] || lang;
  if (translating()) startObserver();
  else stopObserver();
}

async function load(code) {
  if (!LOADERS[code]) {
    dict = null;
    templates = null;
    return 'en';
  }
  const pack = (await LOADERS[code]()).default;
  dict = new Map(KEYS.map((k, i) => [k.trim(), pack.d[i]]));
  templates = pack.p;
  return code;
}

export async function setLang(next) {
  lang = await load(LANGS.some((l) => l.id === next) ? next : 'en');
  store.set(KEY, lang);
  cache.clear();
  apply();
}

export async function initI18n() {
  const saved = store.get(KEY);
  lang = await load(LANGS.some((l) => l.id === saved) ? saved : 'en');
  cache.clear();
  apply();
}
