import _ from 'lodash';
import { Category, matchString, loadClasses } from './classes';
import Color from 'color';
import * as d3 from 'd3';
import { IEvent, IBucket } from './interfaces';

// See here for examples:
//   https://bl.ocks.org/pstuffa/3393ff2711a53975040077b7453781a9
//

const COLOR_UNCAT_CLASSIC = '#CCC';
const COLOR_UNCAT_VIBRANT = '#D69E36'; // Amber: signals "needs categorization", not an error

const classicScale = d3.scaleOrdinal(['#90CAF9', '#FFE082', '#EF9A9A', '#A5D6A7']);
const vibrantScale = d3.scaleOrdinal([
  '#4285F4', // Blue
  '#D97757', // Warm coral
  '#A78BFA', // Violet
  '#10A37F', // Emerald
  '#38A6F2', // Sky blue
  '#F28C28', // Orange
  '#34B88A', // Mint green
  '#7779E8', // Indigo
  '#35BFC5', // Cyan
  '#F07856', // Red-orange
  '#D69E36', // Amber
  '#8B9AAF', // Cool silver-blue
]);

// Needed to prewarm the color tables
const prewarmDomain =
  '0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20'.split(/, /);
classicScale.domain(prewarmDomain);
vibrantScale.domain(prewarmDomain);

export function isVibrantStyle(): boolean {
  if (typeof localStorage !== 'undefined') {
    const stored = localStorage.getItem('colorStyle');
    if (stored === 'classic') {
      return false;
    }
  }
  return true;
}

export function getUncategorizedColor(): string {
  return isVibrantStyle() ? COLOR_UNCAT_VIBRANT : COLOR_UNCAT_CLASSIC;
}

// Consistent application identity colours across Top Applications, Timeline, and Window Titles
const appIdentityColors: Record<string, string> = {
  // Core apps
  chrome: '#4285F4',
  'google-chrome': '#4285F4',
  'google chrome': '#4285F4',
  chromium: '#4285F4',
  claude: '#D97757',
  antigravity: '#A78BFA',
  unity: '#8B9AAF',
  'unity hub': '#8B9AAF',
  unityhub: '#8B9AAF',
  chatgpt: '#10A37F',
  code: '#38A6F2',
  vscode: '#38A6F2',
  'visual studio code': '#38A6F2',
  devenv: '#7779E8',
  blender: '#F28C28',
  spotify: '#1DB954',

  // Additional common apps
  cursor: '#7779E8',
  firefox: '#F97316',
  msedge: '#0EA5E9',
  brave: '#FB542B',
  discord: '#5865F2',
  slack: '#E01E5A',
  steam: '#66C0F4',
  steamwebhelper: '#66C0F4',
  unrealeditor: '#64748B',
  godot: '#478CBF',
  figma: '#F24E1E',
  notion: '#94A3B8',
  obsidian: '#8B5CF6',
  windowsterminal: '#2DD4BF',
  powershell: '#38A6F2',
  pwsh: '#38A6F2',
  alacritty: '#F59E0B',
  explorer: '#D69E36',
};

const customColors: Record<string, string> = {
  afk: '#64748B',
  'not-afk': '#34B88A',
  hibernating: '#D69E36',

  vue: '#34B88A',
  python: '#38A6F2',
  javascript: '#F59E0B',
  typescript: '#4285F4',
  rust: '#D97757',
  csharp: '#A78BFA',

  // Developer domains
  localhost: '#8B9AAF',
  'github.com': '#A78BFA',
  'stackoverflow.com': '#F28C28',
  'google.com': '#4285F4',
  'google.se': '#4285F4',
  'claude.ai': '#D97757',
  'chatgpt.com': '#10A37F',
  'youtube.com': '#F07856',

  // Social media sites
  'messenger.com': '#38A6F2',
  'facebook.com': '#4285F4',

  // Categories
  uncategorized: COLOR_UNCAT_VIBRANT,
};

function normalizeAppKey(appname: string): string {
  return (appname || '')
    .trim()
    .toLowerCase()
    .replace(/\.exe$/i, '')
    .replace(/\.app$/i, '');
}

function hashcode(str: string): number {
  let hash = 0;
  if (str.length === 0) {
    return hash;
  }
  for (let i = 0; i < str.length; i++) {
    const character = str.charCodeAt(i);
    hash = (hash << 5) - hash + character;
    hash = hash & hash; // Convert to 32bit integer
  }
  return hash;
}

export function getColorFromString(appname: string): string {
  const raw = (appname || '').trim().toLowerCase();
  const normalized = normalizeAppKey(appname);

  if (raw === 'uncategorized') {
    return getUncategorizedColor();
  }

  if (isVibrantStyle()) {
    if (appIdentityColors[normalized]) {
      return appIdentityColors[normalized];
    }
    if (customColors[raw]) {
      return customColors[raw];
    }
    if (customColors[normalized]) {
      return customColors[normalized];
    }
    return vibrantScale(Math.abs(hashcode(normalized) % 12).toString());
  }

  return customColors[raw] || classicScale(Math.abs(hashcode(raw) % 20).toString());
}

/**
 * Returns a consistent identity color for an application name across
 * Top Applications, Timeline, Window Titles, and breakdowns.
 */
export function getAppColor(appname: string): string {
  return getColorFromString(appname);
}

// TODO: Move into vuex?
export function getColorFromCategory(c: Category, allCats: Category[]): string {
  if (!c) {
    return getUncategorizedColor();
  }
  // Always use Amber for Uncategorized in Vibrant mode (even if saved settings had old #CCC)
  if (
    c.name &&
    c.name.length === 1 &&
    c.name[0].toLowerCase() === 'uncategorized' &&
    isVibrantStyle()
  ) {
    if (!c.data?.color || c.data.color.toUpperCase() === '#CCC' || c.data.color.toUpperCase() === '#CCCCCC') {
      return COLOR_UNCAT_VIBRANT;
    }
  }

  // Returns the color for a certain category, falling back to shaded parent if none set
  if (c.data && c.data.color) {
    return c.data.color;
  } else if (c.name && c.name.slice(0, -1).length > 0) {
    const parent = c.name.slice(0, -1);
    const parentCat = allCats.find(cc => _.isEqual(cc.name, parent));
    if (parentCat === undefined) {
      return getUncategorizedColor();
    }
    const baseColor = getColorFromCategory(parentCat, allCats);
    return baseColor;
  } else {
    return getUncategorizedColor();
  }
}

// TODO: Move into vuex?
export function getCategoryColorFromString(str: string): string {
  // TODO: Don't load classes on every call
  const allCats = loadClasses();
  const c = matchString(str, allCats);
  if (c !== null) {
    return getColorFromCategory(c, allCats);
  } else {
    return fallbackColor(str);
  }
}

function fallbackColor(str: string): string {
  if (isVibrantStyle()) {
    return getColorFromString(str);
  }
  const useColorFallback =
    typeof localStorage !== 'undefined' ? localStorage.useColorFallback === 'true' : true;
  if (useColorFallback) {
    return getColorFromString(str);
  } else {
    return COLOR_UNCAT_CLASSIC;
  }
}

export function getTitleAttr(bucket: { type?: string }, e: IEvent) {
  if (bucket.type == 'currentwindow') {
    return e.data.app;
  } else if (bucket.type == 'web.tab.current') {
    const domainRegex = /^.+:\/\/(?:www.)?([^/]+)/;
    const match = e.data.url.match(domainRegex);
    return match ? match[1] : e.data.url;
  } else if (bucket.type == 'afkstatus') {
    return e.data.status;
  } else if (bucket.type?.startsWith('app.editor')) {
    return _.last(e.data.file.split('/'));
  } else if (bucket.type?.startsWith('general.stopwatch')) {
    return e.data.label;
  } else {
    const title = e.data.title;
    if (title && typeof title === 'string') {
      return title;
    }

    const keys = Object.keys(e.data);
    if (keys.length === 1) {
      const val = e.data[keys[0]];
      if (typeof val === 'string') {
        return val.length > 50 ? val.slice(0, 50) : val;
      }
    }

    return '';
  }
}

export function getCategorizationStringFromEvent(bucket: IBucket, e: IEvent): string | null {
  if (bucket.type == 'currentwindow') {
    // using linebreak and "m" regex flag to make `$` and `^` work
    return e.data.app + '\n' + e.data.title;
  } else if (bucket.type == 'web.tab.current') {
    // same as above
    return e.data.title + '\n' + e.data.url;
  } else if (bucket.type?.startsWith('app.editor')) {
    return e.data.file;
  } else if (bucket.type?.startsWith('general.stopwatch')) {
    return e.data.label;
  }

  return null;
}

export function getCategoryColorFromEvent(bucket: IBucket, e: IEvent) {
  const categorizationString = getCategorizationStringFromEvent(bucket, e);
  if (categorizationString !== null) {
    return getCategoryColorFromString(categorizationString);
  }

  if (bucket.type == 'afkstatus') {
    return getColorFromString(e.data.status);
  }

  return getColorFromString(getTitleAttr(bucket, e));
}
