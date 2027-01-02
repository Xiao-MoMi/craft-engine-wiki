import {useEffect, useMemo, useState} from 'react';
import {useHistory, useLocation} from '@docusaurus/router';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import useIsBrowser from '@docusaurus/useIsBrowser';
import {translate} from '@docusaurus/Translate';
import {fetchDetails, fetchSearch, projectText, type Catalog, type Extension, type Summary} from './catalog';
import {typeLabel, untyped} from './TypeIcon';

const sources = ['github', 'external'] as const;
const hasType = (entry: Summary, key: string) =>
  key === untyped ? !entry.types.length : entry.types.includes(key);
const normalize = (text: string) => text.normalize('NFKC').toLowerCase();
const authorKey = (entry: Summary) => entry.author || entry.translations?.author?.en || entry.display?.author?.en ||
  entry.translations?.author?.['zh-Hans'] || entry.display?.author?.['zh-Hans'] || '';

interface Loaded {
  catalog: Catalog;
  details: Map<number, Extension>;
}

// Reuse decoded rows when returning to the same published catalog via Wiki navigation.
const cachedDetails = new WeakMap<Catalog, Map<number, Extension>>();

export function useDirectory(catalog: Catalog | undefined, refresh: () => void) {
  const {i18n: {currentLocale}} = useDocusaurusContext();
  const location = useLocation();
  const history = useHistory();
  const [authorQuery, setAuthorQuery] = useState('');
  const [showAllAuthors, setShowAllAuthors] = useState(false);
  // The prerendered page has no query string. Apply shared filters after hydration.
  const isBrowser = useIsBrowser();
  const params = new URLSearchParams(isBrowser ? location.search : '');
  const collator = useMemo(() => new Intl.Collator(currentLocale, {numeric: true, sensitivity: 'base'}), [currentLocale]);
  const [loaded, setLoaded] = useState<Loaded>();
  const [prepare, setPrepare] = useState<Catalog>();
  const details = catalog && (loaded?.catalog === catalog ? loaded.details : cachedDetails.get(catalog) ?? catalog.inline);
  const allDetails = details?.size === catalog?.entries.length ? details : undefined;
  const query = params.get('q') ?? '';
  const searching = !!(query.trim() && catalog && !allDetails);
  const lookup = useMemo(() => {
    const authors = new Map<string, {key: string; label: string; aliases: string}>();
    const keywords = new Map<Summary, string>();
    const names = new Map<Summary, string>();
    for (const entry of catalog?.entries ?? []) {
      const key = authorKey(entry);
      const en = projectText(entry, 'en');
      const zh = projectText(entry, 'zh-Hans');
      const {name, author: label} = currentLocale === 'zh-Hans' ? zh : en;
      names.set(entry, name);
      if (key && (!authors.has(key) || (label && label !== key))) {
        authors.set(key, {key, label: label || key, aliases: normalize([key, en.author, zh.author].join(' '))});
      }
      const full = allDetails?.get(entry.issue);
      if (full) {
        const fields = [full.name, full.description, full.author, full.url,
          ...Object.values(projectText(full, 'en')), ...Object.values(projectText(full, 'zh-Hans'))];
        keywords.set(entry, normalize(fields.join(' ')));
      }
    }
    return {authors, keywords, names};
  }, [catalog, currentLocale, allDetails]);
  const pageSize = [10, 20, 50].find(n => String(n) === params.get('size')) ?? 10;
  const gallery = params.get('view') === 'gallery';
  const requestedPage = Number(params.get('page'));
  // Navigating between pages or views only changes the visible slice.
  for (const key of ['page', 'size', 'view']) params.delete(key);
  const criteria = params.toString();
  const {selectedTypes, selectedSources, excludedTypes, excludedSources, all, sort, author,
    selectedAuthor, authorOptions, results, typeOptions, sourceOptions} = useMemo(() => {
    const params = new URLSearchParams(criteria);
    const {authors, keywords, names} = lookup;
    const entries = catalog?.entries ?? [];
    const types = catalog?.types ?? {};
    const typeKeys = Object.keys(types);
    if (entries.some(entry => !entry.types.length)) typeKeys.push(untyped);
    const {selected: selectedTypes, excluded: excludedTypes} = facet(typeKeys, 'type', 'exclude');
    const {selected: selectedSources, excluded: excludedSources} = facet(sources, 'source', 'excludeSource');
    const all = params.get('match') === 'all';
    const sort = ['name', 'oldest'].find(key => key === params.get('sort')) ?? 'newest';
    const selectedAuthor = authors.get(params.get('author') ?? '');
    const author = selectedAuthor?.key ?? '';
    const words = normalize(query.trim()).split(/\s+/);
    const matchesQuery = !words[0] || searching ? entries : entries.filter(entry => {
      const text = keywords.get(entry) ?? '';
      return words.every(word => text.includes(word));
    });
    const matchesAuthor = (entry: Summary) => !author || authorKey(entry) === author;
    const matchesSource = (entry: Summary) => !excludedSources.includes(entry.source) &&
      (!selectedSources.length || selectedSources.includes(entry.source));
    const matchesType = (entry: Summary) => !excludedTypes.some(key => hasType(entry, key)) &&
      (!selectedTypes.length || (all
        ? selectedTypes.every(key => hasType(entry, key))
        : selectedTypes.some(key => hasType(entry, key))));
    const byType = matchesQuery.filter(matchesType);
    const bySource = matchesQuery.filter(matchesAuthor).filter(matchesSource);
    const byTypeAndSource = byType.filter(matchesSource);
    const authorCounts = new Map<string, number>();
    for (const entry of byTypeAndSource) {
      const key = authorKey(entry);
      authorCounts.set(key, (authorCounts.get(key) ?? 0) + 1);
    }
    const authorOptions = Array.from(authors.values(), item => ({...item, count: authorCounts.get(item.key) ?? 0}))
      .sort((a, b) => b.count - a.count || collator.compare(a.label, b.label));
    const results = byTypeAndSource.filter(matchesAuthor).sort((left, right) => {
      if (sort === 'newest') return right.issue - left.issue;
      if (sort === 'oldest') return left.issue - right.issue;
      return collator.compare(names.get(left)!, names.get(right)!);
    });

    function facet(keys: readonly string[], includeParam: string, excludeParam: string) {
      const include = new Set(params.getAll(includeParam));
      const exclude = new Set(params.getAll(excludeParam));
      const selected = keys.filter(key => include.has(key) && !exclude.has(key));
      const excluded = keys.filter(key => exclude.has(key));
      return {selected, excluded};
    }

    return {
      selectedTypes, selectedSources, excludedTypes, excludedSources, all, sort, author,
      selectedAuthor, authorOptions, results,
      typeOptions: typeKeys.map(key => {
        const narrow = all && !selectedTypes.includes(key) && !excludedTypes.includes(key);
        return {
          key,
          label: typeLabel(key, types, currentLocale),
          count: (narrow ? results : bySource).filter(entry => hasType(entry, key)).length,
        };
      }),
      sourceOptions: sources.map(key => ({
        key,
        label: key === 'github' ? 'GitHub' : translate({id: 'extensions.external', message: 'Third-party'}),
        count: byType.filter(entry => matchesAuthor(entry) && entry.source === key).length,
      })),
    };
  }, [catalog, criteria, currentLocale, lookup, collator, query, searching]);
  const last = Math.max(1, Math.ceil(results.length / pageSize));
  const page = Math.min(last, Math.max(1, Math.floor(requestedPage) || 1));

  const visible = results.slice((page - 1) * pageSize, page * pageSize);
  const hashes = new Set<string>();
  for (const entry of visible) {
    const hash = catalog?.chunks.get(entry.issue);
    if (hash && !details?.has(entry.issue)) hashes.add(hash);
  }
  // A single search file covers every non-inline card, including its links and media paths.
  // Use it for scattered results that would otherwise need multiple rounds of requests.
  const aggregate = searching || hashes.size > 4 || (catalog && hashes.has(catalog.searchHash));
  const warm = !!catalog && prepare === catalog && !allDetails && !hashes.size;
  const request = aggregate || warm ? 'search' : [...hashes].sort().join(',');
  const [failed, setFailed] = useState<{catalog: Catalog; request: string}>();
  const error = !!catalog && failed?.catalog === catalog && failed.request === request;
  useEffect(() => {
    if (!catalog || !request || error) return;
    const controller = new AbortController();
    const {signal} = controller;
    const load = async () => {
      const isSearch = request === 'search';
      const rows = isSearch
        ? await fetchSearch(catalog, signal, currentLocale)
        : await fetchDetails(catalog, request.split(','), signal, currentLocale);
      if (signal.aborted) return;
      const base = cachedDetails.get(catalog) ?? catalog.inline;
      const details = new Map([...base, ...rows]);
      cachedDetails.set(catalog, details);
      setLoaded({catalog, details});
    };
    load().catch(() => {
      if (signal.aborted) return;
      setPrepare(undefined);
      setFailed({catalog, request});
      // A publication may have retired a chunk since this tab loaded the manifest.
      refresh();
    });
    return () => controller.abort();
  }, [catalog, currentLocale, request, error, refresh]);

  useEffect(() => {
    if (!error) {
      setFailed(undefined);
      return;
    }
    const retry = () => setFailed(undefined);
    window.addEventListener('online', retry);
    return () => window.removeEventListener('online', retry);
  }, [error]);

  function change(values: Record<string, string | string[]>, push = false) {
    const next = new URLSearchParams(location.search);
    next.delete('page');
    for (const [key, value] of Object.entries(values)) {
      next.delete(key);
      for (const item of Array.isArray(value) ? value : [value]) {
        if (item) next.append(key, item);
      }
    }
    const target = {pathname: location.pathname, search: next.toString(), hash: location.hash};
    if (push) history.push(target);
    else history.replace(target);
  }

  function facetToggle(selected: string[], excluded: string[], includeParam: string, excludeParam: string) {
    return (key: string, negative = false) => {
      const update = (list: string[], active: boolean) =>
        active && !list.includes(key) ? [...list, key] : list.filter(item => item !== key);
      change({[includeParam]: update(selected, !negative), [excludeParam]: update(excluded, negative)});
    };
  }

  function clear(keepQuery = false) {
    setAuthorQuery('');
    setShowAllAuthors(false);
    change({q: keepQuery ? query : '', type: [], exclude: [], source: [], excludeSource: [], match: '', author: ''});
  }

  return {
    query, selectedTypes, selectedSources, excludedTypes, excludedSources,
    toggleType: facetToggle(selectedTypes, excludedTypes, 'type', 'exclude'),
    toggleSource: facetToggle(selectedSources, excludedSources, 'source', 'excludeSource'),
    all, sort, author, authorOptions, pageSize, page, change, gallery,
    authorQuery, setAuthorQuery, showAllAuthors, setShowAllAuthors, authorLabel: selectedAuthor?.label, clear,
    toggleView: () => change({view: gallery ? '' : 'gallery', page: page > 1 ? String(page) : ''}),
    total: results.length, rows: visible.map(entry => details?.get(entry.issue)),
    prepareSearch: () => setPrepare(catalog),
    loading: (searching || !!hashes.size) && !error, searching, error, retry: () => setFailed(undefined),
    activeCount: selectedTypes.length + excludedTypes.length + selectedSources.length + excludedSources.length + Number(!!author),
    typeOptions, sourceOptions,
  };
}

export type Model = ReturnType<typeof useDirectory>;
