import React, {useCallback, useEffect, useRef, useState} from 'react';
import Head from '@docusaurus/Head';
import {useDoc} from '@docusaurus/plugin-content-docs/client';
import {translate} from '@docusaurus/Translate';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import {FaDiscord, FaGithub, FaQq} from 'react-icons/fa';
import {FiArrowUpRight, FiCheck, FiCopy, FiEdit3, FiGlobe, FiTrash2} from 'react-icons/fi';
import {catalogUrl, communityFor, editLink, fetchCatalog, projectText, removalLink,
  type Catalog, type Extension} from './catalog';
import useNearViewport from '../../utils/useNearViewport';
import useMedia, {retryFailedMedia} from './useMedia';
import Browse from './Browse';
import {typeLabel} from './TypeIcon';
import {ProjectCard, ProjectDetails} from './ProjectCard';
import {crossStroke, drawRefresh, failureDuration, finishDuration, refreshTurn} from './refreshMotion';
import OfflineIcon from './OfflineIcon';
import EmptyIcon from './EmptyIcon';
import styles from './styles.module.css';

const refreshInterval = 5 * 60 * 1000;
const refreshCooldown = 5000;
const cachedCatalogs = new Map<string, Catalog>();

interface ProjectProps {
  entry: Extension;
  label: (type: string) => string;
}

function useProject(entry: Extension, loadMedia = true) {
  const {i18n: {currentLocale}} = useDocusaurusContext();
  const icon = useMedia(entry, 'icon', loadMedia);
  const background = useMedia(entry, 'background', loadMedia);
  return {
    ...projectText(entry, currentLocale),
    source: entry.source,
    types: entry.types,
    accent: entry.display?.accent,
    icon: entry.display?.icon ? icon : null,
    background: entry.display?.background ? background : null,
  };
}

function ProjectRow({entry, label, onOpen}: ProjectProps & {onOpen: () => void}) {
  const [ref, near] = useNearViewport({once: false});
  const project = useProject(entry, near);
  return <ProjectCard ref={ref} entry={project} label={label} onOpen={onOpen} />;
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

function Details({entry, label, onClose}: ProjectProps & {onClose: () => void}) {
  const project = useProject(entry);
  const {href, omitted} = editLink(entry);
  const [destination, setDestination] = useState<Destination | null>(null);
  const github = entry.source === 'github';
  const Source = github ? FaGithub : FiGlobe;

  return (
    <>
      <ProjectDetails entry={project} label={label} onClose={onClose}>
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
      </ProjectDetails>
      {destination && <ExternalNotice destination={destination} onClose={() => setDestination(null)} />}
    </>
  );
}

function Directory({catalog, title, refresh, onStale}: {
  catalog?: Catalog; title: string; refresh: React.ReactNode; onStale: () => void;
}) {
  const {i18n: {currentLocale}} = useDocusaurusContext();
  const [active, setActive] = useState<{entry: Extension; catalog?: Catalog} | null>(null);
  const label = (key: string) => typeLabel(key, catalog?.types ?? {}, currentLocale);

  return (
    <>
      <Browse catalog={catalog} title={title} refresh={refresh} onStale={onStale}>
        {entry => (
          <ProjectRow entry={entry} label={label} onOpen={() => setActive({entry, catalog})} />
        )}
      </Browse>
      {active && active.catalog === catalog && <Details entry={active.entry} label={label} onClose={() => setActive(null)} />}
    </>
  );
}

export default function ExtensionIndex() {
  const {i18n: {currentLocale}} = useDocusaurusContext();
  return (
    <>
      <Head>
        <link rel="preload" as="fetch" href={catalogUrl(currentLocale)} crossOrigin="anonymous" referrerPolicy="no-referrer" />
      </Head>
      <LocalizedIndex key={currentLocale} locale={currentLocale} />
    </>
  );
}

function LocalizedIndex({locale}: {locale: string}) {
  const {metadata} = useDoc();
  const [catalog, setCatalog] = useState(() => cachedCatalogs.get(locale));
  const [status, setStatus] = useState<'idle' | 'loading' | 'updated' | 'failed'>(catalog ? 'idle' : 'loading');
  const [feedback, setFeedback] = useState<'idle' | 'spinning' | 'error'>('idle');
  const animating = feedback !== 'idle';
  const icon = useRef<SVGSVGElement>(null);
  const spin = useRef<{failed: boolean} | null>(null);
  const pending = useRef<AbortController | null>(null);
  const nextRefresh = useRef(0);

  const refresh = useCallback(async (manual = false) => {
    if (manual) retryFailedMedia();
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
      if (controller.signal.aborted) return;
      setStatus('failed');
      if (manual || current) {
        if (spin.current) spin.current.failed = true;
        else setFeedback('error');
      }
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
    window.addEventListener('online', retryFailedMedia);
    return () => {
      pending.current?.abort();
      pending.current = null;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', update);
      window.removeEventListener('online', update);
      window.removeEventListener('online', retryFailedMedia);
    };
  }, [refresh]);

  useEffect(() => {
    if (status !== 'updated') return;
    const timer = window.setTimeout(() => setStatus('idle'), 2000);
    return () => window.clearTimeout(timer);
  }, [status]);

  useEffect(() => {
    if (!animating) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const current = spin.current;
    const start = performance.now();
    let stop = current ? Infinity : 0;
    let frame: number;

    function animate(now: number) {
      const elapsed = Math.max(0, now - start);
      if (stop === Infinity && !pending.current) stop = Math.max(refreshTurn, elapsed);
      const failed = !current || current.failed;
      const end = stop + (failed ? failureDuration : finishDuration);
      if (elapsed >= end) {
        if (icon.current) drawRefresh(icon.current, 0, 0, false);
        spin.current = null;
        setFeedback('idle');
        return;
      }
      if (failed && elapsed >= stop && spin.current) {
        spin.current = null;
        setFeedback('error');
      }
      if (icon.current) {
        if (!reduced) drawRefresh(icon.current, Math.min(elapsed, stop), Math.max(0, elapsed - stop), failed);
        else if (failed && elapsed >= stop) drawRefresh(icon.current, 0, failureDuration / 2, true);
      }
      frame = requestAnimationFrame(animate);
    }

    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  }, [animating]);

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
              disabled={animating || status === 'loading'} aria-busy={feedback === 'spinning'}
              data-error={feedback === 'error' || undefined}
              onClick={() => {
                spin.current = {failed: false};
                setFeedback('spinning');
                void refresh(true);
              }}>
        <svg ref={icon} aria-hidden="true" width="1em" height="1em" viewBox="0 0 24 24" fill="none"
             stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <g>
            <circle cx="12" cy="12" r="8.25" pathLength="360" strokeDasharray="360" strokeDashoffset="37" transform="rotate(14.5 12 12)" />
            <path d="M0 -4.75V0H-4.75" transform="translate(19.62 8.84)" />
          </g>
          <path d={crossStroke} pathLength="100" opacity="0" />
          <path d={crossStroke} pathLength="100" opacity="0" transform="rotate(90 12 12)" />
        </svg>
      </button>
      <span className={styles.live} role="status">{statusText}</span>
    </>
  );
  return (
    <div className={styles.directory}>
      {(failed || empty) && <div className={styles.titleGroup}><h1>{metadata.title}</h1>{control}</div>}
      {failed || empty ? (
        <div className={styles.directoryState} role={failed ? 'alert' : 'status'}>
          {failed ? <OfflineIcon /> : <EmptyIcon />}
          <h2>{failed ? translate({id: 'extensions.unavailable', message: 'Could not load community extensions'})
            : translate({id: 'extensions.empty', message: 'No projects have been published yet'})}</h2>
          {failed && typeof DecompressionStream === 'undefined' && (
            <p>{translate({id: 'extensions.unsupported', message: 'Please update your browser to view extensions.'})}</p>
          )}
        </div>
      ) : <Directory catalog={catalog} title={metadata.title} refresh={control} onStale={refresh} />}
    </div>
  );
}
