import {useCallback, useSyncExternalStore} from 'react';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import {fetchMedia, type Extension} from './catalog';

type Field = 'icon' | 'background';
interface Resource {
  path: string;
  field: Field;
  locale: string;
  controller: AbortController;
  listeners: Set<() => void>;
  asset?: Awaited<ReturnType<typeof fetchMedia>> | null;
}

const resources = new Map<string, Resource>();
const queued = new Set<Resource>();
const concurrency = 6;
let active = 0;
const idleLimit = 48 * 1024 * 1024;
let idleBytes = 0;

function loadNext() {
  if (active >= concurrency) return;
  const [resource] = queued;
  if (!resource) return;
  queued.delete(resource);
  active++;
  const {path, field, controller, locale} = resource;
  fetchMedia(path, field, controller.signal, locale).catch(() => null).then(asset => {
    active--;
    loadNext();
    if (controller.signal.aborted) {
      if (asset) URL.revokeObjectURL(asset.image.src);
      return;
    }
    resource.asset = asset;
    resource.listeners.forEach(notify => notify());
  });
}

function load(key: string, path: string, field: Field, locale: string) {
  const resource: Resource = {path, field, locale, controller: new AbortController(), listeners: new Set()};
  resources.set(key, resource);
  queued.add(resource);
  loadNext();
  return resource;
}

function retry(resource: Resource) {
  if (resource.asset !== null || !resource.listeners.size) return;
  resource.asset = undefined;
  queued.add(resource);
  loadNext();
  resource.listeners.forEach(notify => notify());
}

export function retryFailedMedia() {
  resources.forEach(retry);
}

// Only unused images count towards the budget. Keep the most recently viewed ones last.
function release(key: string, resource: Resource) {
  resources.delete(key);
  if (!resource.asset) {
    queued.delete(resource);
    resource.controller.abort();
    return;
  }
  resources.set(key, resource);
  idleBytes += resource.asset.size;
  for (const [id, item] of resources) {
    if (idleBytes <= idleLimit) break;
    if (item.listeners.size || !item.asset) continue;
    resources.delete(id);
    idleBytes -= item.asset.size;
    URL.revokeObjectURL(item.asset.image.src);
  }
}

export default function useMedia(entry: Extension, field: Field, enabled: boolean) {
  const {i18n: {currentLocale}} = useDocusaurusContext();
  // Always expose decoded images on the first render. Only a cache miss needs
  // to wait for the viewport observer before starting a download.
  const path = entry.display?.[field];
  const key = `${currentLocale}:${field}:${path}`;
  const subscribe = useCallback((notify: () => void) => {
    const cached = resources.get(key);
    if (!path || (!enabled && !cached?.asset)) return () => {};
    const resource = cached ?? load(key, path, field, currentLocale);
    if (!resource.listeners.size && resource.asset) idleBytes -= resource.asset.size;
    // Opening details can recover an image that failed while the card was visible.
    if (resource.asset === null) retry(resource);
    resource.listeners.add(notify);
    return () => {
      resource.listeners.delete(notify);
      if (!resource.listeners.size) release(key, resource);
    };
  }, [key, path, field, currentLocale, enabled]);

  return useSyncExternalStore(subscribe, () => {
    const asset = resources.get(key)?.asset;
    return asset && asset.image.src;
  }, () => undefined);
}
