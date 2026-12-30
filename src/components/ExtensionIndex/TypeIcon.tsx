import React from 'react';
import {translate} from '@docusaurus/Translate';
import {TbCoins, TbCube, TbPuzzle, TbStack2, TbTag, TbTagOff, TbTool} from 'react-icons/tb';
import type {Catalog} from './catalog';

export const untyped = '_none';

const typeIcons = new Map([
  ['plugin', TbPuzzle],
  ['resourcepack', TbStack2],
  ['craftengine-pack', TbCube],
  ['tool', TbTool],
  ['paid', TbCoins],
  [untyped, TbTagOff],
]);

export function typeLabel(key: string, types: Catalog['types'], locale: string) {
  if (key === untyped) return translate({id: 'extensions.uncategorized', message: 'Uncategorized'});
  return types[key]?.[locale] || types[key]?.en || key;
}

export default function TypeIcon({type}: {type: string}) {
  const Icon = typeIcons.get(type) ?? TbTag;
  return <Icon aria-hidden="true" />;
}
