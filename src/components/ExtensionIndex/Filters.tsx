import React from 'react';
import {translate} from '@docusaurus/Translate';
import {FaGithub} from 'react-icons/fa';
import {FiCheck, FiChevronDown, FiChevronUp, FiGlobe, FiSearch, FiSlash, FiX} from 'react-icons/fi';
import TypeIcon from './TypeIcon';
import type {Model} from './useDirectory';
import styles from './browse.module.css';

type Facet = {
  options: Model['typeOptions'];
  included: string[];
  excluded: string[];
  toggle: (key: string, exclude?: boolean) => void;
  icon: (key: string) => React.ReactNode;
};

function facets(model: Model): Facet[] {
  return [
    {
      options: model.typeOptions, included: model.selectedTypes, excluded: model.excludedTypes,
      toggle: model.toggleType, icon: key => <TypeIcon type={key} />,
    },
    {
      options: model.sourceOptions, included: model.selectedSources, excluded: model.excludedSources,
      toggle: model.toggleSource, icon: key => key === 'github' ? <FaGithub aria-hidden="true" /> : <FiGlobe aria-hidden="true" />,
    },
  ];
}

function Choices({options, included, excluded, toggle, icon}: Facet) {
  return (
    <div className={styles.choices}>
      {options.map(({key, label, count}) => {
        const selected = included.includes(key);
        const blocked = excluded.includes(key);
        const exclude = translate({id: 'extensions.exclude', message: 'Exclude {label}'}, {label});
        return (
          <div key={key} className={styles.choice} data-included={selected} data-excluded={blocked}>
            <button type="button" className={styles.include} aria-pressed={selected} title={label} onClick={() => toggle(key)}>
              {selected ? <FiCheck aria-hidden="true" /> : icon(key)}
              <span className={styles.choiceLabel}>{label}</span>
              <span className={styles.number}>{count}</span>
            </button>
            <button type="button" className={styles.exclude} aria-pressed={blocked} aria-label={exclude}
                    title={exclude} onClick={() => toggle(key, true)}><FiSlash aria-hidden="true" /></button>
          </div>
        );
      })}
    </div>
  );
}

function PendingRows({count, authors = false}: {count: number; authors?: boolean}) {
  return (
    <div className={authors ? styles.authors : styles.choices} aria-hidden="true">
      {Array.from({length: count}, (_, i) => (
        <div key={i} className={styles.pendingRow}>
          {!authors && <span />}
          <span className={styles.pendingLabel} />
          <span className={styles.pendingCount} />
          {!authors && <span />}
        </div>
      ))}
    </div>
  );
}

function Authors({model, loading}: {model: Model; loading: boolean}) {
  const {authorQuery: search, setAuthorQuery, showAllAuthors: expanded, setShowAllAuthors} = model;
  const placeholder = translate({id: 'extensions.searchAuthors', message: 'Search authors…'});
  const term = search.trim().normalize('NFKC').toLowerCase();
  const matches = model.authorOptions.filter(({aliases}) => aliases.includes(term));
  const visible = expanded || term ? matches : matches.slice(0, 5);
  return (
    <section className={styles.group}>
      <strong>{translate({id: 'extensions.author', message: 'Author'})}</strong>
      <div className={styles.search}>
        <FiSearch aria-hidden="true" />
        <input type="search" disabled={loading} value={search} placeholder={placeholder} aria-label={placeholder}
               onChange={event => setAuthorQuery(event.target.value)} />
      </div>
      {loading ? <PendingRows count={5} authors /> : <div className={styles.authors}>
        {visible.map(({key, label, count}) => (
          <button type="button" key={key} aria-pressed={model.author === key} title={label}
                  onClick={() => model.change({author: model.author === key ? '' : key})}>
            {model.author === key && <FiCheck aria-hidden="true" />}
            <bdi>{label}</bdi>
            <span className={styles.number}>{count}</span>
          </button>
        ))}
        {!visible.length && <span>{translate({id: 'extensions.noAuthors', message: 'No matching authors'})}</span>}
      </div>}
      {!term && matches.length > 5 && (
        <button type="button" className={styles.more} aria-expanded={expanded} onClick={() => setShowAllAuthors(!expanded)}>
          {expanded ? <FiChevronUp aria-hidden="true" /> : <FiChevronDown aria-hidden="true" />}
          {expanded ? translate({id: 'extensions.less', message: 'Show less'})
            : translate({id: 'extensions.more', message: 'Show {count} more'}, {count: matches.length - 5})}
        </button>
      )}
    </section>
  );
}

export function FilterFields({model, loading = false}: {model: Model; loading?: boolean}) {
  const [types, sources] = facets(model);
  return (
    <>
      <section className={styles.group}>
        <div className={styles.groupTitle}>
          <strong>{translate({id: 'extensions.types', message: 'Type'})}</strong>
          <div className={styles.mode} role="group"
               aria-label={translate({id: 'extensions.match', message: 'Match selected types'})}>
            <button type="button" disabled={loading} aria-pressed={!model.all} onClick={() => model.change({match: ''})}>
              {translate({id: 'extensions.any', message: 'Any'})}
            </button>
            <button type="button" disabled={loading} aria-pressed={model.all} onClick={() => model.change({match: 'all'})}>
              {translate({id: 'extensions.every', message: 'All'})}
            </button>
          </div>
        </div>
        {loading ? <PendingRows count={5} /> : <Choices {...types} />}
      </section>
      <section className={styles.group}>
        <strong>{translate({id: 'extensions.source', message: 'Source'})}</strong>
        {loading ? <PendingRows count={2} /> : <Choices {...sources} />}
      </section>
      {(loading || !!model.authorOptions.length) && <Authors model={model} loading={loading} />}
    </>
  );
}

export function ActiveFilters({model}: {model: Model}) {
  if (!model.activeCount) return null;
  return (
    <div className={styles.active}>
      {facets(model).map(({options, included, excluded, toggle, icon}, i) =>
        options.filter(({key}) => included.includes(key) || excluded.includes(key)).map(({key, label}) => {
          const blocked = excluded.includes(key);
          return (
            <button key={i + key} type="button" data-excluded={blocked} onClick={() => toggle(key, blocked)}>
              {blocked ? <FiSlash aria-hidden="true" /> : icon(key)}
              <span>{blocked ? translate({id: 'extensions.exclude', message: 'Exclude {label}'}, {label}) : label}</span>
              <FiX aria-hidden="true" />
            </button>
          );
        }))}
      {model.author && (
        <button type="button" onClick={() => model.change({author: ''})}>
          <bdi>{model.authorLabel}</bdi><FiX aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
