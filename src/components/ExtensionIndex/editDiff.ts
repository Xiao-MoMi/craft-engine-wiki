import {projectText, textFields, type Extension} from './catalog';

export const languages = ['default', 'zh-Hans', 'en'] as const;
export type Language = typeof languages[number];
export type TextField = typeof textFields[number];
export type Change =
  | {field: TextField | 'url' | 'discord' | 'qq'; language?: Language; before: string; after: string; fallback?: string}
  | {field: 'types'; language?: never; before: string[]; after: string[]};

export function textValue(entry: Extension, field: TextField, language: Language) {
  return language === 'default' ? entry[field] : entry.translations?.[field]?.[language] ?? '';
}

export function listingChanges(entry: Extension, next: Extension) {
  const changes: Change[] = [];
  for (const language of languages) {
    for (const field of textFields) {
      const before = textValue(entry, field, language);
      const after = textValue(next, field, language);
      if (before === after) continue;
      const fallback = !after && language !== 'default' ? projectText(next, language)[field] : undefined;
      changes.push({field, language, before, after, fallback});
    }
  }
  if (entry.types.length !== next.types.length || entry.types.some(type => !next.types.includes(type))) {
    changes.push({field: 'types', before: entry.types, after: next.types});
  }
  for (const field of ['url', 'discord', 'qq'] as const) {
    const before = entry[field] ?? '';
    const after = next[field] ?? '';
    if (before === after) continue;
    const inherited = field === 'url' ? undefined : entry.display?.[field];
    changes.push({field, before: before || inherited || '', after, fallback: after ? undefined : inherited});
  }
  return changes;
}

// Keep words and joined emoji intact. Only run the comparison on the review screen.
const words = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter('zh-Hans', {granularity: 'word'}) : null;
type Part = {text: string; changed: boolean};

export function diffText(before: string, after: string): [Part[], Part[]] {
  if (!words || !before || !after || before.length + after.length > 8192) {
    return [[{text: before, changed: before !== after}], [{text: after, changed: before !== after}]];
  }
  const a = Array.from(words.segment(before), item => item.segment);
  const b = Array.from(words.segment(after), item => item.segment);
  let start = 0, endA = a.length, endB = b.length;
  while (start < endA && a[start] === b[start]) start++;
  while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) {
    endA--;
    endB--;
  }

  const oldParts: Part[] = [], newParts: Part[] = [];
  function push(parts: Part[], text: string, changed: boolean) {
    if (!text) return;
    const last = parts.at(-1);
    if (last?.changed === changed) last.text += text;
    else parts.push({text, changed});
  }
  function shared(text: string) {
    push(oldParts, text, false);
    push(newParts, text, false);
  }
  shared(a.slice(0, start).join(''));
  // Bound the longest-common-subsequence table for pasted links.
  const rows = endA - start, cols = endB - start;
  if (!rows || !cols || rows * cols > 250000) {
    push(oldParts, a.slice(start, endA).join(''), true);
    push(newParts, b.slice(start, endB).join(''), true);
  } else {
    const lengths = Array.from({length: rows + 1}, () => new Uint16Array(cols + 1));
    for (let i = rows - 1; i >= 0; i--) {
      for (let j = cols - 1; j >= 0; j--) {
        lengths[i][j] = a[start + i] === b[start + j]
          ? lengths[i + 1][j + 1] + 1 : Math.max(lengths[i + 1][j], lengths[i][j + 1]);
      }
    }
    let i = 0, j = 0;
    while (i < rows || j < cols) {
      if (i < rows && j < cols && a[start + i] === b[start + j]) {
        shared(a[start + i]);
        i++;
        j++;
      } else if (j === cols || (i < rows && lengths[i + 1][j] >= lengths[i][j + 1])) {
        push(oldParts, a[start + i++], true);
      } else {
        push(newParts, b[start + j++], true);
      }
    }
  }
  shared(a.slice(endA).join(''));
  return [oldParts, newParts];
}
