import {readBytes, readTransport} from './transport';

const repository = 'CraftEngine-Community/craftengine-extension-indexes';
const issueUrl = `https://github.com/${repository}/issues/new`;

const githubBase = `https://raw.githubusercontent.com/${repository}/data`;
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

export interface Extension extends Community {
  issue: number;
  revision: number;
  source: 'github' | 'external';
  url: string;
  name: string;
  author: string;
  description: string;
  types: string[];
  translations?: Translations;
  display?: Display;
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

export function projectText(entry: Extension, locale: string) {
  const language = locale === 'zh-Hans' ? 'zh-Hans' : 'en';
  const text = (field: keyof Translations) => {
    const manual = entry.translations?.[field];
    const repository = entry.display?.[field];
    return manual?.[language] || repository?.[language] || manual?.en || repository?.en || entry[field];
  };
  return {name: text('name'), author: text('author'), description: text('description')};
}

export interface Catalog {
  version: 1;
  updatedAt: string;
  types: Record<string, Record<string, string>>;
  entries: Extension[];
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

const limits = {name: 120, author: 100, description: 500};
const graphemes = typeof Intl.Segmenter === 'function'
  ? new Intl.Segmenter(undefined, {granularity: 'grapheme'}) : undefined;

function cleanText(value: unknown, max = Infinity) {
  return typeof value === 'string' && value.length <= max && !/[\x00-\x1f\x7f]/.test(value)
    ? value.trim() : '';
}

const wide = /[\p{Ideographic}\p{Script=Hangul}\p{Script=Hiragana}\p{Script=Katakana}\p{Emoji_Presentation}\u3000-\u303f\uff01-\uff60\uffe0-\uffe6\ufe0f\u20e3]/u;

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
  for (const key of ['name', 'author', 'description'] as const) {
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
    if (parsed.href !== url || parsed.username || parsed.password || /(^|\.)github\.com\.?$/i.test(parsed.hostname)) return;
    parsed.pathname = parsed.pathname.replace(/\/+$/, '');
    return parsed.href;
  } catch {
    return;
  }
}

function parseCatalog(data: Catalog): Catalog {
  if (data?.version !== 1 || !Number.isFinite(Date.parse(data.updatedAt)) ||
      !Array.isArray(data.entries) || !data.types || typeof data.types !== 'object' || Array.isArray(data.types) ||
      !Object.keys(data.types).length || !Object.entries(data.types).every(([key, labels]) =>
        key !== 'craftengine-extension' && /^[a-z0-9][a-z0-9-]{0,49}$/.test(key) &&
        cleanText(labels?.en, 80) && cleanText(labels?.['zh-Hans'], 80))) {
    throw new Error('Invalid extension index');
  }
  const ids = new Set<number>();
  const projects = new Set<string>();
  const entries: Extension[] = [];
  for (const entry of data.entries) {
    if (!entry || !Number.isSafeInteger(entry.issue) || entry.issue < 1 || ids.has(entry.issue) ||
        !Number.isSafeInteger(entry.revision) || entry.revision < 1) continue;
    const name = listingText(entry.name, limits.name);
    const key = projectKey(entry);
    if (!name || !key || projects.has(key)) continue;
    ids.add(entry.issue);
    projects.add(key);

    const types = Array.isArray(entry.types)
      ? entry.types.filter(type => typeof type === 'string' && Object.hasOwn(data.types, type)) : [];
    const translations = cleanTranslations(entry.translations);
    const display = entry.source === 'github' && entry.display ? cleanDisplay(entry.display) : {};
    entries.push({
      issue: entry.issue, revision: entry.revision, source: entry.source, url: entry.url, name,
      author: listingText(entry.author, limits.author),
      description: listingText(entry.description, limits.description),
      types: [...new Set(types)],
      ...cleanCommunity(entry),
      ...(Object.keys(translations).length && {translations}),
      ...(Object.keys(display).length && {display}),
    });
  }
  if (data.entries.length && !entries.length) throw new Error('No valid extension entries');
  return {...data, entries};
}

async function loadStatic<T>(path: string, locale: string, signal: AbortSignal, decode: (response: Response) => Promise<T>) {
  const read = async (base: string) => {
    signal.throwIfAborted();
    const response = await fetch(`${base}/${path}`, {
      cache: path === 'index.bjson' ? 'no-cache' : 'default',
      credentials: 'omit',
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
  return read(githubBase);
}

export async function fetchCatalog(signal: AbortSignal, locale: string, current?: Catalog): Promise<Catalog> {
  if (typeof DecompressionStream === 'undefined') throw new Error('Decompression is unavailable');
  const result = await loadStatic('index.bjson', locale, signal, async response => parseCatalog(await readTransport(response)));
  if (current && Date.parse(current.updatedAt) >= Date.parse(result.updatedAt)) return current;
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
