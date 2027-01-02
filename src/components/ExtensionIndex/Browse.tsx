import React, {useEffect, useRef} from 'react';
import {translate} from '@docusaurus/Translate';
import {FiGrid, FiList, FiRotateCcw, FiSearch, FiSliders, FiX} from 'react-icons/fi';
import {TbArrowsSort} from 'react-icons/tb';
import type {Catalog, Extension} from './catalog';
import {ActiveFilters, FilterFields} from './Filters';
import {useDirectory, type Model} from './useDirectory';
import Dropdown from './Dropdown';
import Pagination from './Pagination';
import styles from './styles.module.css';
import filters from './browse.module.css';

export function ViewToggle({gallery, toggleView}: Pick<Model, 'gallery' | 'toggleView'>) {
  const list = translate({id: 'extensions.list', message: 'List view'});
  const grid = translate({id: 'extensions.gallery', message: 'Grid view'});
  return (
    <div className={filters.view}>
      <button type="button" aria-label={list} title={list} aria-pressed={!gallery}
              onClick={() => gallery && toggleView()}>
        <FiList aria-hidden="true" />
      </button>
      <button type="button" aria-label={grid} title={grid} aria-pressed={gallery}
              onClick={() => !gallery && toggleView()}>
        <FiGrid aria-hidden="true" />
      </button>
    </div>
  );
}

function Controls({model}: {model: Model}) {
  const sort = translate({id: 'extensions.sort', message: 'Sort by'});
  const sorts: [string, string][] = [
    ['newest', translate({id: 'extensions.newest', message: 'Newest'})],
    ['oldest', translate({id: 'extensions.oldest', message: 'Oldest'})],
    ['name', translate({id: 'extensions.nameSort', message: 'Name (A–Z)'})],
  ];
  const sizes = [10, 20, 50].map<[string, string]>(size => [
    String(size), translate({id: 'extensions.pageSizeOption', message: '{size} per page'}, {size}),
  ]);
  return (
    <div className={filters.controls}>
      <Dropdown label={sort} value={model.sort} options={sorts} icon={<TbArrowsSort aria-hidden="true" />}
                onChange={sort => model.change({sort: sort === 'newest' ? '' : sort})} />
      <Dropdown label={translate({id: 'extensions.pageSize', message: 'Projects per page'})}
                value={String(model.pageSize)} options={sizes}
                onChange={size => model.change({size: size === '10' ? '' : size})} />
      <ViewToggle gallery={model.gallery} toggleView={model.toggleView} />
    </div>
  );
}

interface Props {
  title: string;
  catalog?: Catalog;
  refresh: React.ReactNode;
  onStale: () => void;
  children: (entry: Extension) => React.ReactNode;
}

export default function Browse({title, catalog, children, refresh, onStale}: Props) {
  const model = useDirectory(catalog, onStale);
  const {query, change, total, page, pageSize, activeCount} = model;
  const canReset = !!(activeCount || model.all || model.authorQuery || model.showAllAuthors);
  const mobile = useRef<HTMLDialogElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const composing = useRef(false);
  const committedQuery = useRef(query);
  const panel = useRef<HTMLDivElement>(null);
  const search = translate({id: 'extensions.search', message: 'Search projects…'});
  const filter = translate({id: 'extensions.filter', message: 'Filters'});

  // The router updates asynchronously. Let the browser own the live text so
  // rendering the previous query can't interrupt an IME composition.
  useEffect(() => {
    committedQuery.current = query;
    const input = searchInput.current;
    if (input && !composing.current && input.value !== query) input.value = query;
  }, [query]);

  function commitSearch(q: string) {
    // A final input event can follow compositionend before the route updates.
    if (q === committedQuery.current) return;
    committedQuery.current = q;
    change({q});
  }

  function navigate(next: number) {
    change({page: next === 1 ? '' : String(next)}, true);
    panel.current?.focus({preventScroll: true});
    panel.current?.scrollIntoView({block: 'start', behavior: 'instant'});
  }
  const pager = !model.searching && <Pagination page={page} pageSize={pageSize} total={total} onPage={navigate} />;

  return (
    <div className={filters.layout} ref={panel} tabIndex={-1}>
      <div className={filters.results} aria-busy={!catalog || model.loading}>
        <div className={filters.header}>
          <div className={styles.titleGroup}>
            <h1>{title}</h1>
            {refresh}
          </div>
          {pager}
        </div>
        <div className={filters.toolbar}>
          <label className={filters.search}>
            <FiSearch aria-hidden="true" />
            <input ref={searchInput} type="search" placeholder={search} aria-label={search}
                   defaultValue={query} onFocus={model.prepareSearch}
                   onCompositionStart={() => { composing.current = true; }}
                   onCompositionEnd={event => {
                     composing.current = false;
                     commitSearch(event.currentTarget.value);
                   }}
                   onInput={event => {
                     if (!composing.current && !(event.nativeEvent as InputEvent).isComposing) {
                       commitSearch(event.currentTarget.value);
                     }
                   }} />
          </label>
          <button type="button" className={filters.open} aria-haspopup="dialog"
                  disabled={!catalog} onClick={() => mobile.current?.showModal()}>
            <FiSliders aria-hidden="true" />{filter}{activeCount > 0 && <strong>{activeCount}</strong>}
          </button>
          <Controls model={model} />
        </div>
        <ActiveFilters model={model} />
        {model.error ? (
          <div role="alert" className={styles.notice}>
            {translate({id: 'extensions.loadPageError', message: 'Couldn’t load these projects.'})}
            <button type="button" onClick={model.retry}>
              {translate({id: 'extensions.retryPage', message: 'Try again'})}
            </button>
          </div>
        ) : !catalog || total || model.searching ? (
          <ul className={styles.list} data-view={model.gallery ? 'gallery' : 'list'}>
            {(catalog && !model.searching ? model.rows : Array<Extension | undefined>(pageSize).fill(undefined))
              .map((entry, i) => entry ? <li key={entry.issue}>{children(entry)}</li> : (
                <li key={'loading-' + i} aria-hidden="true">
                  <div className={styles.card} data-loading="">
                    <span className={styles.icon} />
                    <span className={styles.summary}>
                      <span className={styles.title}>
                        <span className={styles.name} />
                        <span className={styles.credit} />
                      </span>
                      <span className={styles.description} />
                      <span className={styles.tags}><span /><span /></span>
                    </span>
                    <span className={styles.origin} />
                  </div>
                </li>
              ))}
          </ul>
        ) : (
          <div className={styles.notice}>
            {translate({id: 'extensions.noMatches', message: 'No projects match your search and filters.'})}
            <button type="button" onClick={() => { model.clear(); searchInput.current?.focus(); }}>
              {translate({id: 'extensions.reset', message: 'Clear search and filters'})}
            </button>
          </div>
        )}
        {total > pageSize && <div className={filters.bottom}>{pager}</div>}
      </div>
      <aside className={filters.sidebar} aria-label={filter} aria-busy={!catalog}>
        <div className={filters.heading}>
          <strong><FiSliders aria-hidden="true" />{filter}</strong>
          {canReset && (
            <button type="button" className={filters.clear} onClick={() => model.clear(true)}>
              <FiRotateCcw aria-hidden="true" />{translate({id: 'extensions.clear', message: 'Reset'})}
            </button>
          )}
        </div>
        <FilterFields model={model} loading={!catalog || model.searching} />
      </aside>
      <dialog ref={mobile} className={filters.drawer} aria-label={filter}
              onClick={event => { if (event.target === event.currentTarget) event.currentTarget.close(); }}>
        <div>
          <div className={filters.heading}>
            <strong><FiSliders aria-hidden="true" />{filter}</strong>
            <button type="button" onClick={() => mobile.current?.close()}
                    aria-label={translate({id: 'extensions.close', message: 'Close'})}><FiX aria-hidden="true" /></button>
          </div>
          {catalog && <FilterFields model={model} />}
          <div className={filters.footer}>
            <button type="button" className={filters.clear} onClick={() => model.clear(true)} disabled={!canReset}>
              {translate({id: 'extensions.clear', message: 'Reset'})}
            </button>
            <button type="button" className={filters.apply} onClick={() => mobile.current?.close()}>
              {translate({id: 'extensions.viewResults', message: 'Show results'})}
            </button>
          </div>
        </div>
      </dialog>
    </div>
  );
}
