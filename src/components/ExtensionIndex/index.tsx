import React, {useCallback, useEffect, useRef, useState} from 'react';
import {useDoc} from '@docusaurus/plugin-content-docs/client';
import {translate} from '@docusaurus/Translate';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import {FaDiscord, FaGithub, FaQq} from 'react-icons/fa';
import {FiArrowUpRight, FiBox, FiCheck, FiCloudOff, FiCopy, FiEdit3, FiGlobe, FiTrash2, FiUser, FiX} from 'react-icons/fi';
import {TbReload} from 'react-icons/tb';
import {communityFor, editLink, fetchCatalog, fetchMedia, projectText, removalLink,
  type Catalog, type Extension} from './catalog';
import Browse from './Browse';
import TypeIcon, {typeLabel, untyped} from './TypeIcon';
import styles from './styles.module.css';

const refreshInterval = 5 * 60 * 1000;
const refreshCooldown = 5000;
const cachedCatalogs = new Map<string, Catalog>();

function useMedia(entry: Extension, field: 'icon' | 'background') {
  const {i18n: {currentLocale}} = useDocusaurusContext();
  const path = entry.display?.[field];
  const [image, setImage] = useState<{path: string; url: string | null}>();
  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    let loaded: string | undefined;
    fetchMedia(path, field, controller.signal, currentLocale).then(url => {
      if (controller.signal.aborted) return URL.revokeObjectURL(url);
      loaded = url;
      setImage({path, url});
    }).catch(() => {
      if (!controller.signal.aborted) setImage({path, url: null});
    });
    return () => {
      controller.abort();
      if (loaded) URL.revokeObjectURL(loaded);
    };
  }, [path, field, currentLocale]);
  return image?.path === path ? image?.url : undefined;
}

function ProjectIcon({entry}: {entry: Extension}) {
  const image = useMedia(entry, 'icon');
  if (image) return <img className={styles.icon} src={image} alt="" />;
  const pending = entry.display?.icon && image === undefined;
  return <span className={styles.icon} data-default={pending ? undefined : ''} aria-hidden="true" />;
}

function useProjectStyle(entry: Extension) {
  const background = useMedia(entry, 'background');
  const style = {
    '--project-accent': entry.display?.accent,
    '--project-art': background && `url("${background}")`,
  } as React.CSSProperties;
  return {style, hasArt: !!entry.display?.background && background !== null};
}

interface ProjectProps {
  entry: Extension;
  label: (type: string) => string;
}

function Tags({entry, label}: ProjectProps) {
  const types = entry.types.length ? entry.types : [untyped];
  return (
    <span className={styles.tags}>
      {types.map(key => (
        <span key={key} data-type={key}><TypeIcon type={key} /><bdi>{label(key)}</bdi></span>
      ))}
    </span>
  );
}

type Destination = {kind: Extension['source'] | 'discord' | 'qq'; href: string};

function CommunityLinks({entry, onVisit}: {entry: Extension; onVisit: (target: Destination) => void}) {
  const {discord, qq, number} = communityFor(entry);
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);

  async function copyNumber() {
    if (!number) return;
    try {
      await navigator.clipboard.writeText(number);
      setCopied(true);
    } catch {
      setFailed(true);
    }
  }

  if (!discord && !qq && !number) return null;
  return (
    <div className={styles.community}>
      {discord && (
        <button type="button" aria-haspopup="dialog" title={discord} onClick={() => onVisit({kind: 'discord', href: discord})}>
          <FaDiscord aria-hidden="true" />Discord
        </button>
      )}
      {qq && (
        <button type="button" aria-haspopup="dialog" title={qq} onClick={() => onVisit({kind: 'qq', href: qq})}>
          <FaQq aria-hidden="true" />QQ
        </button>
      )}
      {number && (failed ? <span>QQ · {number}</span> : (
        <button type="button" onClick={copyNumber}
                title={translate({id: 'extensions.copyQQ', message: 'Copy QQ group number'})}>
          <FaQq aria-hidden="true" />QQ · {number}
          {copied ? <FiCheck aria-hidden="true" /> : <FiCopy aria-hidden="true" />}
        </button>
      ))}
    </div>
  );
}

function ExternalNotice({destination, onClose}: {destination: Destination; onClose: () => void}) {
  const notice = useRef<HTMLDialogElement>(null);
  const url = new URL(destination.href);
  const Source = {github: FaGithub, external: FiGlobe, discord: FaDiscord, qq: FaQq}[destination.kind];
  const community = destination.kind === 'discord' || destination.kind === 'qq';

  useEffect(() => {
    const node = notice.current!;
    node.showModal();
    return () => node.close();
  }, []);

  return (
    <dialog className={styles.externalNotice} ref={notice} aria-labelledby="external-heading"
            aria-describedby="external-disclaimer" onClose={event => { if (!event.currentTarget.open) onClose(); }}
            onClick={event => { if (event.target === event.currentTarget) event.currentTarget.close(); }}>
      <div className={styles.panel}>
        <h2 id="external-heading">{translate({id: 'extensions.externalTitle', message: 'You’re leaving the CraftEngine Wiki'})}</h2>
        <div className={styles.destination}>
          <strong><Source aria-hidden="true" /> <bdi dir="ltr">{url.host}</bdi></strong>
          <bdi dir="ltr">{url.href}</bdi>
        </div>
        <p id="external-disclaimer">{community ? translate({
          id: 'extensions.inviteDisclaimer',
          message: 'This community is run by a third party. Check the invitation before joining.',
        }) : translate({
          id: 'extensions.disclaimer',
          message: 'This site is run by a third party. Make sure you trust the source before downloading files.',
        })}</p>
        <div className={styles.confirmActions}>
          <button type="button" onClick={() => notice.current?.close()}>
            {translate({id: 'extensions.cancel', message: 'Cancel'})}
          </button>
          <a className={styles.primary} href={url.href} target="_blank" rel="noopener noreferrer"
             onClick={() => notice.current?.close()}>
            {translate({id: 'extensions.continue', message: 'Continue'})}
            <FiArrowUpRight aria-hidden="true" />
          </a>
        </div>
      </div>
    </dialog>
  );
}

function NoDescription() {
  return (
    <span className={styles.missingDescription}>
      {translate({id: 'extensions.noDescription', message: 'No description provided'})}
    </span>
  );
}

function Details({entry, label, onClose}: ProjectProps & {onClose: () => void}) {
  const {i18n: {currentLocale}} = useDocusaurusContext();
  const {name, description, author} = projectText(entry, currentLocale);
  const dialog = useRef<HTMLDialogElement>(null);
  const {style, hasArt} = useProjectStyle(entry);
  const {href, omitted} = editLink(entry);
  const [destination, setDestination] = useState<Destination | null>(null);
  const github = entry.source === 'github';
  const Source = github ? FaGithub : FiGlobe;

  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    return () => node.close();
  }, []);

  return (
    <dialog className={styles.details} ref={dialog} aria-labelledby="extension-name" style={style}
            onClose={event => { if (!event.currentTarget.open) onClose(); }}
            onClick={event => { if (event.target === event.currentTarget) event.currentTarget.close(); }}>
      {hasArt && <div className={styles.cover} aria-hidden="true" />}
      <div className={styles.panel}>
        <div className={styles.detailHeader}>
          <ProjectIcon entry={entry} />
          <div>
            <h2 id="extension-name"><bdi>{name}</bdi></h2>
            <div className={styles.meta}>
              {author && <bdi className={styles.author}>{author}</bdi>}
              <Tags entry={entry} label={label} />
            </div>
          </div>
          <button type="button" className={styles.close} onClick={() => dialog.current?.close()}
                  aria-label={translate({id: 'extensions.close', message: 'Close'})}>
            <FiX aria-hidden="true" />
          </button>
        </div>
        <p dir="auto">{description || <NoDescription />}</p>
        <CommunityLinks key={entry.qq ?? entry.display?.qq} entry={entry} onVisit={setDestination} />
        {omitted.length > 0 && (
          <details className={styles.editFields}>
            <summary>{translate({
              id: 'extensions.longForm',
              message: 'Copy these fields into the edit form',
            })}</summary>
            {omitted.map(([label, value]) => (
              <label key={label}>
                {label}
                <textarea readOnly rows={3} value={value} onFocus={event => event.currentTarget.select()} />
              </label>
            ))}
          </details>
        )}
        <div className={styles.actions}>
          <a href={href} target="_blank" rel="noopener noreferrer">
            <FiEdit3 aria-hidden="true" />{translate({id: 'extensions.edit', message: 'Edit'})}
          </a>
          <a className={styles.remove} href={removalLink(entry)} target="_blank" rel="noopener noreferrer">
            <FiTrash2 aria-hidden="true" />{translate({id: 'extensions.remove', message: 'Delete'})}
          </a>
          <button type="button" className={styles.primary} aria-haspopup="dialog" title={entry.url}
                  onClick={() => setDestination({kind: entry.source, href: entry.url})}>
            <Source aria-hidden="true" />
            {github ? 'GitHub' : translate({id: 'extensions.website', message: 'Project site'})}
            <FiArrowUpRight aria-hidden="true" />
          </button>
        </div>
      </div>
      {destination && <ExternalNotice destination={destination} onClose={() => setDestination(null)} />}
    </dialog>
  );
}

function ProjectRow({entry, label, onOpen}: ProjectProps & {onOpen: () => void}) {
  const {i18n: {currentLocale}} = useDocusaurusContext();
  const {style, hasArt} = useProjectStyle(entry);
  const {name, description, author} = projectText(entry, currentLocale);
  const github = entry.source === 'github';
  const source = github ? 'GitHub' : translate({id: 'extensions.external', message: 'Third-party'});
  return (
    <button type="button" className={styles.card} aria-haspopup="dialog" style={style}
            data-art={hasArt || undefined} onClick={onOpen}>
      <ProjectIcon entry={entry} />
      <span className={styles.summary}>
        <span className={styles.title}>
          <bdi className={styles.name}>{name}</bdi>
          {author && (
            <span className={styles.credit}>
              <span>{translate({id: 'extensions.by', message: 'by'})}</span>
              <FiUser aria-hidden="true" />
              <bdi>{author}</bdi>
            </span>
          )}
        </span>
        <span className={styles.description} dir="auto">{description || <NoDescription />}</span>
        <Tags entry={entry} label={label} />
      </span>
      <span className={styles.origin} title={source}>
        {github ? <FaGithub aria-hidden="true" /> : <FiGlobe aria-hidden="true" />}
        <span>{source}</span>
      </span>
    </button>
  );
}

function Directory({catalog, title, refresh}: {catalog?: Catalog; title: string; refresh: React.ReactNode}) {
  const {i18n: {currentLocale}} = useDocusaurusContext();
  const [activeIssue, setActiveIssue] = useState<number | null>(null);
  const active = activeIssue === null ? null : catalog?.entries.find(entry => entry.issue === activeIssue);
  const label = (key: string) => typeLabel(key, catalog?.types ?? {}, currentLocale);

  return (
    <>
      <Browse catalog={catalog} title={title} refresh={refresh}>
        {entry => (
          <ProjectRow entry={entry} label={label} onOpen={() => setActiveIssue(entry.issue)} />
        )}
      </Browse>
      {active && <Details entry={active} label={label} onClose={() => setActiveIssue(null)} />}
    </>
  );
}

export default function ExtensionIndex() {
  const {i18n: {currentLocale}} = useDocusaurusContext();
  return <LocalizedIndex key={currentLocale} locale={currentLocale} />;
}

function LocalizedIndex({locale}: {locale: string}) {
  const {metadata} = useDoc();
  const [catalog, setCatalog] = useState(() => cachedCatalogs.get(locale));
  const [status, setStatus] = useState<'idle' | 'loading' | 'updated' | 'failed'>(catalog ? 'idle' : 'loading');
  const [spinning, setSpinning] = useState(false);
  const pending = useRef<AbortController | null>(null);
  const nextRefresh = useRef(0);

  const refresh = useCallback(async (manual = false) => {
    if (pending.current || performance.now() < nextRefresh.current || (!manual && document.hidden)) return;
    const controller = new AbortController();
    pending.current = controller;
    const current = cachedCatalogs.get(locale);
    if (manual && current) setStatus('loading');
    try {
      const result = await fetchCatalog(controller.signal, locale, current);
      if (controller.signal.aborted) return;
      cachedCatalogs.set(locale, result);
      setCatalog(result);
      setStatus(manual ? 'updated' : 'idle');
    } catch {
      if (!controller.signal.aborted) setStatus('failed');
    } finally {
      if (pending.current === controller) {
        if (manual) nextRefresh.current = performance.now() + refreshCooldown;
        pending.current = null;
      }
    }
  }, [locale]);

  useEffect(() => {
    const update = () => void refresh();
    update();
    const timer = window.setInterval(update, refreshInterval);
    document.addEventListener('visibilitychange', update);
    window.addEventListener('online', update);
    return () => {
      pending.current?.abort();
      pending.current = null;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', update);
      window.removeEventListener('online', update);
    };
  }, [refresh]);

  useEffect(() => {
    if (status !== 'updated') return;
    const timer = window.setTimeout(() => setStatus('idle'), 2000);
    return () => window.clearTimeout(timer);
  }, [status]);

  const failed = !catalog && status === 'failed';
  const empty = catalog?.entries.length === 0;
  const label = translate({id: 'extensions.refresh', message: 'Refresh extensions'});
  const statusText = status === 'updated' ? translate({id: 'extensions.refreshed', message: 'Extensions refreshed'})
    : status === 'loading' ? translate({id: 'extensions.loading', message: 'Loading extensions…'})
    : status === 'failed' && catalog ? translate({id: 'extensions.stale', message: 'Refresh failed. Showing the previous results.'})
    : '';
  const control = (
    <>
      <button type="button" aria-label={label} className={styles.refresh}
              title={status === 'failed' && catalog ? statusText : label}
              disabled={spinning || status === 'loading'} aria-busy={spinning}
              onClick={() => { setSpinning(true); void refresh(true); }}
              onAnimationIteration={() => { if (!pending.current) setSpinning(false); }}>
        <TbReload aria-hidden="true" />
      </button>
      <span className={styles.live} role="status">{statusText}</span>
    </>
  );
  return (
    <div className={styles.directory}>
      {(failed || empty) && <div className={styles.titleGroup}><h1>{metadata.title}</h1>{control}</div>}
      {failed ? (
        <div className={styles.unavailable} role="alert">
          <FiCloudOff aria-hidden="true" />
          <h2>{translate({id: 'extensions.unavailable', message: 'The extension directory is unavailable'})}</h2>
          <p>{typeof DecompressionStream === 'undefined'
            ? translate({id: 'extensions.unsupported', message: 'Please update your browser to open the compressed directory.'})
            : translate({id: 'extensions.unreachable', message: 'Could not load extension data from any source.'})}</p>
        </div>
      ) : empty ? (
        <div className={styles.notice} role="status">
          <FiBox aria-hidden="true" />
          {translate({id: 'extensions.empty', message: 'No projects have been published yet.'})}
        </div>
      ) : <Directory catalog={catalog} title={metadata.title} refresh={control} />}
    </div>
  );
}
