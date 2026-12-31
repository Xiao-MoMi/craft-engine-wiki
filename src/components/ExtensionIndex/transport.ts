import type {Catalog, Extension} from './catalog';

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
    // Oversized IDs can be rejected per row. Byte lengths must always be exact.
    if (kind !== 4 && !Number.isSafeInteger(n)) invalid();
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

  return {root, text, array, integer: () => value(4), done: () => offset === buffer.byteLength};
}

function translations(columns: string[][], row: number) {
  const result: NonNullable<Extension['translations']> = {};
  for (const [i, key] of (['name', 'author', 'description'] as const).entries()) {
    const en = columns[2 * i][row];
    const zh = columns[2 * i + 1][row];
    if (en || zh) result[key] = {...(en && {en}), ...(zh && {'zh-Hans': zh})};
  }
  return result;
}

function unpack(buffer: ArrayBuffer): Catalog {
  const {root, integer, text, array, done} = reader(buffer);
  root();
  const version = integer();
  if (version !== 1) invalid();
  const updatedAt = new Date(integer()).toISOString();
  const types: Catalog['types'] = Object.create(null);
  const ids = array(() => {
    const labels = array(text);
    const [id, en, zh] = labels;
    if (labels.length !== 3 || Object.hasOwn(types, id)) invalid();
    types[id] = {en, 'zh-Hans': zh};
    return id;
  });
  const issues = array(integer);
  const revisions = array(integer);
  const typeLists = array(() => array(() => ids[integer()]).filter(id => id !== undefined));
  const count = issues.length;
  if (revisions.length !== count || typeLists.length !== count) invalid();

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
  const [sources, urls, names, authors, descriptions, discords, qqs] = columns(7);
  const [icons, backgrounds, accents, discordLinks, qqLinks] = columns(5);
  const displayText = columns(6);
  const manualText = columns(6);
  if (!done()) invalid();

  // Skip invalid sources only after all columns have been checked against the original row count.
  const entries: Extension[] = [];
  for (const [i, issue] of issues.entries()) {
    const source = sources[i];
    if (source !== 'github' && source !== 'external') continue;
    const display = {
      ...translations(displayText, i),
      ...(icons[i] && {icon: icons[i]}),
      ...(backgrounds[i] && {background: backgrounds[i]}),
      ...(accents[i] && {accent: accents[i]}),
      ...(discordLinks[i] && {discord: discordLinks[i]}),
      ...(qqLinks[i] && {qq: qqLinks[i]}),
    };
    const manual = translations(manualText, i);
    entries.push({
      issue, revision: revisions[i], source, url: urls[i], name: names[i],
      author: authors[i] ?? '', description: descriptions[i] ?? '', types: typeLists[i],
      ...(discords[i] && {discord: discords[i]}),
      ...(qqs[i] && {qq: qqs[i]}),
      ...(Object.keys(display).length && {display}),
      ...(Object.keys(manual).length && {translations: manual}),
    });
  }
  if (count && !entries.length) invalid();
  return {version, updatedAt, types, entries};
}

export async function readTransport(response: Response) {
  if (!response.body) invalid();
  const stream = response.body.pipeThrough(new DecompressionStream('deflate'));
  return unpack(await readBytes(stream, 16 * 1024 * 1024));
}
