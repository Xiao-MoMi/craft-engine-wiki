import {useCallback, useSyncExternalStore} from 'react';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import {fetchMedia, type Extension} from './catalog';

type Field = 'icon' | 'background';
interface Resource {
  controller: AbortController;
  listeners: Set<() => void>;
  asset?: Awaited<ReturnType<typeof fetchMedia>> | null;
}

const resources = new Map<string, Resource>();
const idleLimit = 48 * 1024 * 1024;
let idleBytes = 0;

function load(key: string, path: string, field: Field, locale: string) {
  const controller = new AbortController();
  const resource: Resource = {controller, listeners: new Set()};
  resources.set(key, resource);
  fetchMedia(path, field, controller.signal, locale).catch(() => null).then(asset => {
    if (controller.signal.aborted) {
      if (asset) URL.revokeObjectURL(asset.image.src);
      return;
    }
    resource.asset = asset;
    resource.listeners.forEach(notify => notify());
  });
  return resource;
}

// Only unused images count towards the budget. Keep the most recently viewed ones last.
function release(key: string, resource: Resource) {
  resources.delete(key);
  if (!resource.asset) {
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

export default function useMedia(entry: Extension, field: Field) {
  const {i18n: {currentLocale}} = useDocusaurusContext();
  const path = entry.display?.[field];
  const key = `${currentLocale}:${field}:${path}`;
  const subscribe = useCallback((notify: () => void) => {
    if (!path) return () => {};
    const resource = resources.get(key) ?? load(key, path, field, currentLocale);
    if (!resource.listeners.size && resource.asset) idleBytes -= resource.asset.size;
    resource.listeners.add(notify);
    return () => {
      resource.listeners.delete(notify);
      if (!resource.listeners.size) release(key, resource);
    };
  }, [key, path, field, currentLocale]);

  return useSyncExternalStore(subscribe, () => {
    const asset = resources.get(key)?.asset;
    return asset && asset.image.src;
  }, () => undefined);
}
