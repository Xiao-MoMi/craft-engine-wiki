import type {Catalog, Summary} from './catalog';

const decoder = new TextDecoder('utf-8', {fatal: true, ignoreBOM: true});

function invalid(): never {
  throw new Error('Invalid compressed extension directory');
}

export async function readBytes(stream: ReadableStream<Uint8Array>, maxBytes: number) {
  let size = 0;
  const bounded = stream.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, controller) {
      size += chunk.byteLength;
      if (size > maxBytes) throw new Error('Extension data exceeds the size limit');
      controller.enqueue(chunk);
    },
  }));
  return new Response(bounded).arrayBuffer();
}

// The directory uses only unsigned integers, UTF-8 strings and arrays from BJSON 0.4.
function reader(buffer: ArrayBuffer) {
  const data = new DataView(buffer);
  let offset = 0;

  function value(kind: number) {
    const tag = data.getUint8(offset++);
    if (tag === 2 && kind === 16) return 0;
    if ((tag & ~3) !== kind) invalid();
    const width = 1 << (tag & 3);
    const n = width === 1 ? data.getUint8(offset)
      : width === 2 ? data.getUint16(offset, true)
      : width === 4 ? data.getUint32(offset, true)
      : Number(data.getBigUint64(offset, true));
    if (!Number.isSafeInteger(n)) invalid();
    offset += width;
    return n;
  }

  function text() {
    const size = value(16);
    const start = offset;
    offset += size;
    return decoder.decode(new Uint8Array(buffer, start, size));
  }

  function array<T>(read: () => T): T[] {
    const size = value(32);
    const end = offset + size;
    if (end > buffer.byteLength) invalid();
    const result: T[] = [];
    while (offset < end) result.push(read());
    if (offset !== end) invalid();
    return result;
  }

  function root() {
    const size = value(32);
    if (offset + size !== buffer.byteLength) invalid();
  }

  function tuple<T>(read: () => T) {
    const size = value(32);
    const end = offset + size;
    const row = read();
    if (offset !== end) invalid();
    return row;
  }

  return {root, text, array, tuple, integer: () => value(4), done: () => offset === buffer.byteLength};
}

type Reader = ReturnType<typeof reader>;

function names(columns: string[][], row: number) {
  const result: NonNullable<Summary['translations']> = {};
  for (const [i, key] of (['name', 'author'] as const).entries()) {
    const en = columns[2 * i][row];
    const zh = columns[2 * i + 1][row];
    if (en || zh) result[key] = {...(en && {en}), ...(zh && {'zh-Hans': zh})};
  }
  return result;
}

function descriptions({text}: Reader) {
  return {displayDescription: {en: text(), 'zh-Hans': text()}, manualDescription: {en: text(), 'zh-Hans': text()}};
}

function details(r: Reader) {
  const {tuple, integer, text} = r;
  return tuple(() => ({
    issue: integer(), revision: integer(), url: text(), description: text(), discord: text(), qq: text(),
    icon: text(), background: text(), accent: text(), displayDiscord: text(), displayQQ: text(),
    ...descriptions(r),
  }));
}

export type DetailRow = ReturnType<typeof details>;
const digest = /^[0-9a-f]{64}$/;

async function open(response: Response, hash?: string) {
  if (!response.body) invalid();
  let stream = response.body;
  if (hash) {
    const bytes = await readBytes(stream, 16 * 1024 * 1024);
    const sha = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
    if (Array.from(sha, byte => byte.toString(16).padStart(2, '0')).join('') !== hash) invalid();
    stream = new Blob([bytes]).stream();
  }
  const r = reader(await readBytes(stream.pipeThrough(new DecompressionStream('deflate')), 16 * 1024 * 1024));
  r.root();
  if (r.integer() !== 2) invalid();
  return r;
}

export async function readTransport(response: Response) {
  const r = await open(response);
  const {integer, text, array, tuple} = r;
  const updatedAt = new Date(integer()).toISOString();
  const types: Catalog['types'] = Object.create(null);
  const ids = array(() => tuple(() => {
    const id = text();
    if (Object.hasOwn(types, id)) invalid();
    types[id] = {en: text(), 'zh-Hans': text()};
    return id;
  }));
  const issues = array(integer);
  const revisions = array(integer);
  const typeLists = array(() => array(() => ids[integer()] ?? invalid()));
  const count = issues.length;
  if (revisions.length !== count || typeLists.length !== count || new Set(issues).size !== count) invalid();

  function columns(width: number) {
    const values = array(text);
    if (values.length !== width) invalid();
    return values.map(column => {
      if (!column) return [];
      const rows = column.split('\x1f', count + 1);
      if (rows.length !== count) invalid();
      return rows;
    });
  }
  const [sources, titles, authors] = columns(3);
  const displayNames = columns(4);
  const manualNames = columns(4);
  const entries = issues.map((issue, i): Summary => {
    const source = sources[i];
    if (!issue || !revisions[i] || (source !== 'github' && source !== 'external')) invalid();
    return {
      issue, revision: revisions[i], source, name: titles[i], author: authors[i] ?? '', types: typeLists[i],
      display: names(displayNames, i), translations: names(manualNames, i),
    };
  });

  // Every project is covered exactly once. A stale or incomplete manifest must
  // never leave a page waiting for a chunk that does not exist.
  const newest = new Set([...issues].sort((a, b) => b - a).slice(0, 10));
  const inline = array(() => details(r));
  for (const row of inline) if (!newest.delete(row.issue)) invalid();
  if (newest.size) invalid();
  const chunks = new Map<number, string>();
  const remaining = new Set(issues);
  for (const row of inline) remaining.delete(row.issue);
  array(() => tuple(() => {
    const hash = text();
    const group = array(integer);
    if (!digest.test(hash) || !group.length || group.length > 100) invalid();
    for (const issue of group) {
      if (!remaining.delete(issue)) invalid();
      chunks.set(issue, hash);
    }
  }));
  const searchHash = text();
  if (!r.done() || remaining.size || (chunks.size ? !digest.test(searchHash) : searchHash !== '')) invalid();
  return {updatedAt, types, entries, inline, chunks, searchHash};
}

export async function readDetails(response: Response, hash: string, expected: number) {
  const r = await open(response, hash);
  const rows = r.array(() => details(r));
  if (!r.done() || !rows.length || rows.length !== expected) invalid();
  return rows;
}
