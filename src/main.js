import './style.css';
import { initI18n } from './i18n.js';
import { clear } from './util/dom.js';
import { mountTitle } from './ui/title.js';
import { mountDesign } from './ui/design.js';
import { mountProduction } from './ui/production.js';
import { mountReport } from './ui/report.js';
import { mountResult } from './ui/result.js';
import { mountShop } from './ui/shop.js';
import { mountInvestigate } from './ui/investigate.js';
import { mountCaseResult } from './ui/caseResult.js';

const root = document.getElementById('app');

const screens = {
  title: mountTitle,
  design: mountDesign,
  production: mountProduction,
  report: mountReport,
  result: mountResult,
  shop: mountShop,
  case: mountInvestigate,
  caseResult: mountCaseResult,
};

// Shared state that every screen can read: the current match and chosen difficulty.
const app = {
  match: null, // arcade mode
  case: null, // investigation mode
  diffId: 'normal',
  forceEvent: new URLSearchParams(location.search).get('event'), // testing: ?event=inspector
  go(name) {
    clear(root);
    root.className = `screen-${name}`;
    window.scrollTo(0, 0);
    screens[name](root, app);
  },
};

initI18n().finally(() => app.go('title'));
