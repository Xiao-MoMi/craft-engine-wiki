import React, {useEffect, useRef, useState} from 'react';
import {translate} from '@docusaurus/Translate';
import {FaGithub} from 'react-icons/fa';
import {FiGlobe, FiUser, FiX} from 'react-icons/fi';
import type {Extension} from './catalog';
import TypeIcon, {untyped} from './TypeIcon';
import {createRollFrame, rollDuration} from './roll';
import styles from './styles.module.css';

type Project = Pick<Extension, 'name' | 'author' | 'description' | 'source' | 'types'> & {
  accent?: string;
  icon: string | null | undefined;
  background: string | null | undefined;
};

export function ProjectIcon({src}: {src: Project['icon']}) {
  if (src === null) return <span className={styles.icon} data-default="" aria-hidden="true" />;
  return (
    <span className={styles.icon} data-pending={!src || undefined} aria-hidden="true">
      <img src={src} alt="" />
    </span>
  );
}

function Background({src, cover = false}: {src: Project['background']; cover?: boolean}) {
  const [shown, setShown] = useState(src);
  const image = useRef<HTMLImageElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const element = canvas.current;
    const picture = image.current;
    if (!element || !picture || !src || shown === src) return;
    const finish = () => setShown(src);
    const bounds = element.getBoundingClientRect();
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
        bounds.bottom <= 0 || bounds.top >= window.innerHeight) {
      finish();
      return;
    }
    let cancelled = false;
    let frame = 0;
    const observer = new ResizeObserver(() => {
      const next = element.getBoundingClientRect();
      if (next.width === bounds.width && next.height === bounds.height) return;
      cancelled = true;
      cancelAnimationFrame(frame);
      finish();
    });
    observer.observe(element);
    picture.decode().then(() => {
      if (cancelled) return;
      const draw = createRollFrame(element, picture);
      if (!draw) return finish();
      let start: number | undefined;
      const animate = (now: number) => {
        start ??= now;
        const time = (now - start) / rollDuration;
        draw(time);
        if (time < 1) frame = requestAnimationFrame(animate);
        else finish();
      };
      frame = requestAnimationFrame(animate);
    }).catch(() => { if (!cancelled) finish(); });
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      element.parentElement?.style.removeProperty('--curl-light');
    };
  }, [src, shown]);

  if (src === null) return null;
  return (
    <span className={cover ? styles.cover : styles.art} data-pending={!src || undefined} aria-hidden="true">
      <img ref={image} src={src} alt="" />
      {src && shown !== src && <canvas ref={canvas} />}
    </span>
  );
}

interface ProjectProps {
  entry: Project;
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

function NoDescription() {
  return (
    <span className={styles.missingDescription}>
      {translate({id: 'extensions.noDescription', message: 'No description provided'})}
    </span>
  );
}

export function ProjectDetails({entry, label, onClose, children}: ProjectProps & {
  onClose: () => void;
  children?: React.ReactNode;
}) {
  const {name, description, author} = entry;
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    return () => node.close();
  }, []);

  return (
    <dialog className={styles.details} ref={dialog} aria-labelledby="extension-name"
            onClose={event => { if (!event.currentTarget.open) onClose(); }}
            onClick={event => { if (event.target === event.currentTarget) event.currentTarget.close(); }}>
      <Background src={entry.background} cover />
      <div className={styles.panel}>
        <div className={styles.detailHeader}>
          <ProjectIcon src={entry.icon} />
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
        {children}
      </div>
    </dialog>
  );
}

export function ProjectCard({entry, label, onOpen, ref}: ProjectProps & {
  onOpen: () => void;
  ref?: React.Ref<HTMLButtonElement>;
}) {
  const {background, name, description, author} = entry;
  const style = {'--project-accent': entry.accent} as React.CSSProperties;
  const github = entry.source === 'github';
  const source = github ? 'GitHub' : translate({id: 'extensions.external', message: 'Third-party'});
  return (
    <button ref={ref} type="button" className={styles.card} aria-haspopup="dialog" style={style}
            data-art={background !== null || undefined} onClick={onOpen}>
      <Background src={background} />
      <ProjectIcon src={entry.icon} />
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
