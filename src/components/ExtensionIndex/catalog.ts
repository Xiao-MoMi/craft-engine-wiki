import {readBytes, readDetails, readTransport, type DetailRow} from './transport';

const repository = 'CraftEngine-Community/craftengine-extension-indexes';
const issueUrl = `https://github.com/${repository}/issues/new`;

const r2Base = 'https://craftengine-extension-indexes.gtemc.net';
const mirrorBase = 'https://craftengine-extension-indexes.gtemc.cn';

type LocalizedText = Partial<Record<'en' | 'zh-Hans', string>>;

interface Community {
  discord?: string;
  qq?: string;
}

interface Translations {
  name?: LocalizedText;
  author?: LocalizedText;
  description?: LocalizedText;
}

interface Display extends Community, Translations {
  icon?: string;
  background?: string;
  accent?: string;
}

export interface Summary {
  issue: number;
  revision: number;
  source: 'github' | 'external';
  name: string;
  author: string;
  types: string[];
  translations?: Translations;
  display?: Display;
}

export interface Extension extends Summary, Community {
  url: string;
  description: string;
}

function isMediaPath(path: unknown): path is string {
  return typeof path === 'string' && /^media\/[a-f0-9]{64}\.(?:webp|avif)$/.test(path);
}

function isQQInvite(value: string) {
  if (/[\u0000-\u001f\u007f]/.test(value)) return false;
  const [address] = value.split(/[?#]/, 1);
  return /^https:\/\/(?:qm\.qq\.com\/(?:q\/[\w-]+|cgi-bin\/qm\/qr)|jq\.qq\.com|qun\.qq\.com\/universal-share\/share)\/?$/i.test(address);
}

const qqNumber = /^[1-9]\d{4,11}$/;

function cleanCommunity(input: Community) {
  const result: Community = {};
  const discord = typeof input.discord === 'string' ? input.discord.trim() : '';
  const qq = typeof input.qq === 'string' ? input.qq.trim() : '';
  if (/^https:\/\/(?:discord\.gg\/|discord\.com\/invite\/)[\w-]{1,64}\/?$/.test(discord)) {
    result.discord = discord.replace(/\/$/, '');
  }
  if (qqNumber.test(qq) || isQQInvite(qq)) result.qq = qq;
  return result;
}

export function communityFor(entry: Extension) {
  const {discord, qq} = {...cleanCommunity(entry.display ?? {}), ...cleanCommunity(entry)};
  const number = qq && qqNumber.test(qq) ? qq : undefined;
  return {discord, qq: number ? undefined : qq, number};
}

export function projectText(entry: Summary & {description?: string}, locale: string) {
  const language = locale === 'zh-Hans' ? 'zh-Hans' : 'en';
  const text = (field: keyof Translations) => {
    const manual = entry.translations?.[field];
    const repository = entry.display?.[field];
    return manual?.[language] || repository?.[language] || manual?.en || repository?.en || entry[field] || '';
  };
  return {name: text('name'), author: text('author'), description: text('description')};
}

export interface Catalog {
  updatedAt: string;
  types: Record<string, Record<string, string>>;
  entries: Summary[];
  inline: Map<number, Extension>;
  chunks: Map<number, string>;
  searchHash: string;
}

export function editLink(entry: Extension) {
  const query = new URLSearchParams({
    template: 'edit-extension.yml',
    title: `[Edit] ${entry.name}`,
    entry: `${entry.issue}@${entry.revision}`,
    platform: entry.source,
    source: entry.url,
    name: entry.name,
    types: entry.types.join(', '),
    author: entry.author,
    description: entry.description,
    discord: entry.discord ?? '',
    qq: entry.qq ?? '',
  });
  if (entry.translations) query.set('translations', JSON.stringify(entry.translations));
  // Long non-ASCII descriptions can exceed GitHub's URL limit after encoding.
  const omitted: Array<[string, string]> = [];
  if (query.toString().length > 7000) {
    query.set('title', `[Edit] #${entry.issue}`);
    const fields = ['Name', 'Source', 'Author', 'Description', 'Discord', 'QQ', 'Types', 'Translations']
      .map(label => ({label, value: query.get(label.toLowerCase()) || ''}))
      .sort((a, b) => encodeURIComponent(b.value).length - encodeURIComponent(a.value).length);
    for (const {label, value} of fields) {
      if (query.toString().length <= 7000) break;
      query.delete(label.toLowerCase());
      omitted.push([label, value]);
    }
  }
  return {href: `${issueUrl}?${query}`, omitted};
}

export function removalLink(entry: Extension) {
  const query = new URLSearchParams({
    template: 'remove-extension.yml',
    title: `[Remove] ${entry.name}`,
    entry: `${entry.issue}@${entry.revision}`,
    source: entry.url,
  });
  return `${issueUrl}?${query}`;
}

export const textFields = ['name', 'author', 'description'] as const;
export const limits = {name: 120, author: 100, description: 500};
const graphemes = typeof Intl.Segmenter === 'function'
  ? new Intl.Segmenter(undefined, {granularity: 'grapheme'}) : undefined;

function cleanText(value: unknown, max = Infinity) {
  return typeof value === 'string' && value.length <= max && !/[\x00-\x1f\x7f]/.test(value)
    ? value.trim() : '';
}

const wide = /[\p{Ideographic}\p{Script=Hangul}\p{Script=Hiragana}\p{Script=Katakana}\p{Emoji_Presentation}\u3000-\u303f\uff01-\uff60\uffe0-\uffe6\ufe0f\u20e3]/u;

export function textWidth(value: string) {
  if (!graphemes) return;
  let width = 0;
  for (const {segment} of graphemes.segment(value.trim())) width += wide.test(segment) ? 2 : 1;
  return width;
}

function listingText(value: unknown, max: number) {
  const text = cleanText(value);
  if (/[\p{Cc}\u2028-\u202e\u2066-\u2069]/u.test(text) || !/[^\s\p{M}\p{Cf}]/u.test(text)) return '';
  // The index already limits approved values. Cards fit the available pixels with CSS.
  if (text.length * 2 <= max && !/[\p{M}\p{Cf}]/u.test(text)) return text;
  if (!graphemes) return text.length <= max * 2 ? text : '';
  let width = 0, end = 0;
  for (const {segment, index} of graphemes.segment(text)) {
    if (segment.length > 32) return '';
    width += wide.test(segment) ? 2 : 1;
    if (width > max) return text.slice(0, end) + '…';
    if (width < max && segment.trim()) end = index + segment.length;
  }
  return text;
}

function cleanTranslations(fields?: Translations) {
  const result: Translations = {};
  for (const key of textFields) {
    const field = fields?.[key];
    if (!field) continue;
    const en = listingText(field.en, limits[key]);
    const zh = listingText(field['zh-Hans'], limits[key]);
    if (en || zh) result[key] = {...(en && {en}), ...(zh && {'zh-Hans': zh})};
  }
  return result;
}

function cleanDisplay(input: Display) {
  const result: Display = {...cleanTranslations(input), ...cleanCommunity(input)};
  if (isMediaPath(input.icon)) result.icon = input.icon;
  if (isMediaPath(input.background)) result.background = input.background;
  if (typeof input.accent === 'string' && /^#[\da-f]{6}$/i.test(input.accent)) {
    result.accent = input.accent.toLowerCase();
  }
  return result;
}

// Match the index's canonical URLs and duplicate detection.
function projectKey({source, url}: Extension) {
  if (!url || cleanText(url, 2048) !== url || !url.startsWith('https://')) return;
  if (source === 'github') {
    if (!/^https:\/\/github\.com\/[A-Za-z\d][A-Za-z\d-]{0,38}\/[\w.-]{1,100}$/.test(url) ||
        /(?:\/\.{1,2}|\.git)$/i.test(url)) return;
    return url.toLowerCase();
  }
  if (source !== 'external') return;
  try {
    const parsed = new URL(url);
    if (parsed.href !== url || parsed.username || parsed.password || /(^|\.)github\.com\.*$/i.test(parsed.hostname)) return;
    parsed.pathname = parsed.pathname.replace(/\/+$/, '');
    return parsed.href;
  } catch {
    return;
  }
}

// Issue forms replace the full listing. Keep the original revision and never
// turn repository display values into manual overrides.
export function prepareEdit(entry: Extension, draft: Extension) {
  const invalid = new Set<string>();
  const manual = cleanTranslations(draft.translations);
  const {discord, qq} = cleanCommunity(draft);
  const next: Extension = {
    ...entry, types: draft.types, discord, qq,
    translations: Object.keys(manual).length ? manual : undefined,
  };
  for (const field of ['discord', 'qq'] as const) {
    if (draft[field]?.trim() && !next[field]) invalid.add(field);
    if (!entry[field] && next[field] === entry.display?.[field]) next[field] = undefined;
  }
  if (entry.source === 'external') {
    const url = cleanText(draft.url.trim(), 2048);
    if (/^https:\/\/[^/\\\s]/i.test(url) && !url.includes('\\') && URL.canParse(url)) {
      next.url = new URL(url).href;
      if (!projectKey(next)) invalid.add('url');
    } else {
      invalid.add('url');
    }
  }
  for (const field of textFields) {
    const value = draft[field].trim();
    next[field] = value;
    if (listingText(value, limits[field]) !== value || /^(?:### |_No response_$|\*No response\*$)/.test(value)) {
      invalid.add(field);
    }
    for (const language of ['zh-Hans', 'en'] as const) {
      if ((draft.translations?.[field]?.[language]?.trim() || '') !== (manual[field]?.[language] || '')) {
        invalid.add(field + '.' + language);
      }
    }
  }
  if (!next.name) invalid.add('name');
  if (entry.source === 'github' && !next.author) next.author = new URL(entry.url).pathname.split('/')[1];
  return {next, invalid};
}

// The manifest is enough for facets and sorting. A card only receives a URL
// and clickable links once its own detail row has been checked.
function hydrate(summaries: Summary[], rows: DetailRow[]) {
  const byIssue = new Map(summaries.map(entry => [entry.issue, entry]));
  const result = new Map<number, Extension>();
  const projects = new Set<string>();
  for (const row of rows) {
    const base = byIssue.get(row.issue);
    if (!base || base.revision !== row.revision) throw new Error('Mismatched extension revision');
    byIssue.delete(row.issue);
    const translations = cleanTranslations({...base.translations, description: row.manualDescription});
    const display = base.source === 'github' ? cleanDisplay({
      ...base.display, description: row.displayDescription, icon: row.icon, background: row.background,
      accent: row.accent, discord: row.displayDiscord, qq: row.displayQQ,
    }) : {};
    const entry = {
      ...base, url: row.url, description: listingText(row.description, limits.description),
      ...cleanCommunity(row), translations: Object.keys(translations).length ? translations : undefined,
      display: Object.keys(display).length ? display : undefined,
    };
    const key = projectKey(entry);
    if (!key || projects.has(key)) throw new Error('Invalid extension URL');
    projects.add(key);
    result.set(entry.issue, entry);
  }
  if (byIssue.size) throw new Error('Incomplete extension data');
  return result;
}

function parseCatalog(data: Awaited<ReturnType<typeof readTransport>>): Catalog {
  const {types, chunks} = data;
  if (!Object.keys(types).length || !Object.entries(types).every(([key, labels]) =>
    key !== 'craftengine-extension' && /^[a-z0-9][a-z0-9-]{0,49}$/.test(key) &&
    cleanText(labels.en, 80) && cleanText(labels['zh-Hans'], 80))) {
    throw new Error('Invalid extension types');
  }
  const entries = data.entries.map(entry => {
    const name = listingText(entry.name, limits.name);
    if (!name) throw new Error('Invalid extension name');
    return {
      ...entry, name, author: listingText(entry.author, limits.author), types: [...new Set(entry.types)],
      translations: cleanTranslations(entry.translations),
      display: entry.source === 'github' ? cleanTranslations(entry.display) : undefined,
    };
  });
  const inline = hydrate(entries.filter(entry => !chunks.has(entry.issue)), data.inline);
  return {...data, entries, inline};
}

export function catalogUrl(locale: string) {
  return (locale === 'zh-Hans' ? mirrorBase : r2Base) + '/index.bjson';
}

async function loadStatic<T>(path: string, locale: string, signal: AbortSignal, decode: (response: Response) => Promise<T>) {
  const read = async (base: string) => {
    signal.throwIfAborted();
    const response = await fetch(`${base}/${path}`, {
      cache: path === 'index.bjson' ? 'no-cache' : 'default',
      credentials: path === 'index.bjson' ? 'same-origin' : 'omit',
      referrerPolicy: 'no-referrer',
      redirect: 'error',
      signal: AbortSignal.any([signal, AbortSignal.timeout(path === 'index.bjson' ? 4000 : 12000)]),
    });
    if (!response.ok) throw new Error('Extension data unavailable');
    return decode(response);
  };
  if (locale === 'zh-Hans') {
    try {
      return await read(mirrorBase);
    } catch {
      signal.throwIfAborted();
    }
  }
  return read(r2Base);
}

export async function fetchCatalog(signal: AbortSignal, locale: string, current?: Catalog): Promise<Catalog> {
  if (typeof DecompressionStream === 'undefined') throw new Error('Decompression is unavailable');
  const result = await loadStatic('index.bjson', locale, signal, async response => parseCatalog(await readTransport(response)));
  if (current && Date.parse(current.updatedAt) >= Date.parse(result.updatedAt)) return current;
  return result;
}

export function fetchSearch(catalog: Catalog, signal: AbortSignal, locale: string) {
  const hash = catalog.searchHash;
  const expected = catalog.entries.filter(entry => catalog.chunks.has(entry.issue));
  return loadStatic(`chunks/${hash}.bjson`, locale, signal, async response =>
    hydrate(expected, await readDetails(response, hash, expected.length)));
}

export async function fetchDetails(catalog: Catalog, hashes: string[], signal: AbortSignal, locale: string) {
  // Filters can put otherwise distant projects on the same page.
  const groups = new Map(hashes.map(hash => [hash, [] as Summary[]]));
  for (const entry of catalog.entries) groups.get(catalog.chunks.get(entry.issue) ?? '')?.push(entry);
  const queue = groups.entries();
  const result = new Map<number, Extension>();
  async function worker() {
    for (const [hash, expected] of queue) {
      if (!expected.length) throw new Error('Unknown extension chunk');
      const entries = await loadStatic(`chunks/${hash}.bjson`, locale, signal, async response =>
        hydrate(expected, await readDetails(response, hash, expected.length)));
      for (const [issue, entry] of entries) result.set(issue, entry);
    }
  }
  await Promise.all(Array.from({length: Math.min(4, groups.size)}, worker));
  return result;
}

export function validImageDimensions(field: 'icon' | 'background', width: number, height: number) {
  return field === 'icon'
    ? width === height && width >= 128 && width <= 1024
    : width >= 700 && width <= 2800 && height >= 200 && height <= 800 && width >= 3 * height && width <= 4 * height;
}

async function readMedia(response: Response, field: 'icon' | 'background', avif: boolean) {
  if (!response.body) throw new Error('Missing extension image');
  const bytes = await readBytes(response.body, (field === 'icon' ? 1 : 2) * 1024 * 1024);
  const header = new DataView(bytes);
  // Match the published format even if the mirror serves application/octet-stream.
  const valid = bytes.byteLength >= 12 && (avif
    ? header.getUint32(4) === 0x66747970 && header.getUint32(8) === 0x61766966 // ftypavif
    : header.getUint32(0) === 0x52494646 && header.getUint32(8) === 0x57454250); // RIFF…WEBP
  if (!valid) {
    throw new Error('Invalid extension image format');
  }
  const url = URL.createObjectURL(new Blob([bytes], {type: avif ? 'image/avif' : 'image/webp'}));
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const {naturalWidth: width, naturalHeight: height} = image;
    if (!validImageDimensions(field, width, height)) throw new Error('Invalid image dimensions');
    return {image, size: bytes.byteLength + width * height * 4};
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }
}

export async function fetchMedia(path: string, field: 'icon' | 'background', signal: AbortSignal, locale: string) {
  if (!isMediaPath(path)) throw new Error('Invalid extension image');
  return loadStatic(path, locale, signal, response => readMedia(response, field, path.endsWith('.avif')));
}
