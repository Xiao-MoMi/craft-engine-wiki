import React, {useEffect, useId, useRef, useState} from 'react';
import {translate} from '@docusaurus/Translate';
import useBaseUrl from '@docusaurus/useBaseUrl';
import {FiAlertCircle, FiImage, FiPlus, FiRotateCcw, FiX} from 'react-icons/fi';
import {ViewToggle} from './Browse';
import {ProjectCard, ProjectDetails} from './ProjectCard';
import {readPreviewFile, type ImageField, type PreviewFile} from './previewFile';
import styles from './styles.module.css';
import filters from './browse.module.css';
import preview from './preview.module.css';

interface PickerProps {
  field: ImageField;
  value?: PreviewFile;
  onChange: (file?: PreviewFile) => void;
}

function ImagePicker({field, value, onChange}: PickerProps) {
  const input = useRef<HTMLInputElement>(null);
  const sequence = useRef(0);
  const errorId = useId();
  const [error, setError] = useState('');
  const [dragging, setDragging] = useState(false);
  const icon = field === 'icon';
  const choose = icon ? translate({id: 'extensions.preview.icon', message: 'Choose icon'})
    : translate({id: 'extensions.preview.background', message: 'Choose background'});
  const remove = icon ? translate({id: 'extensions.preview.removeIcon', message: 'Remove icon'})
    : translate({id: 'extensions.preview.removeBackground', message: 'Remove background'});

  useEffect(() => () => { sequence.current++; }, []);
  useEffect(() => () => { if (value) URL.revokeObjectURL(value.url); }, [value]);

  async function select(file?: File) {
    const request = ++sequence.current;
    setError('');
    if (!file) {
      onChange(undefined);
      return;
    }
    try {
      const image = await readPreviewFile(file, field);
      if (request === sequence.current) onChange(image);
      else URL.revokeObjectURL(image.url);
    } catch (reason) {
      if (request === sequence.current) setError((reason as Error).message);
    }
  }

  return (
    <div>
      <div className={preview.picker} data-dragging={dragging || undefined} data-error={!!error || undefined}
           onDragOver={event => { event.preventDefault(); setDragging(true); }}
           onDragLeave={() => setDragging(false)}
           onDrop={event => {
             event.preventDefault();
             setDragging(false);
             const files = event.dataTransfer.files;
             if (files.length === 1) void select(files[0]);
             else {
               sequence.current++;
               setError(translate({id: 'extensions.preview.single', message: 'Drop one image at a time.'}));
             }
           }}>
        <input type="file" ref={input} hidden accept=".png,.jpg,.jpeg,.webp" aria-label={choose}
               onChange={event => {
                 const file = event.currentTarget.files?.[0];
                 event.currentTarget.value = '';
                 if (file) void select(file);
               }} />
        <button type="button" className={preview.choose} aria-label={choose} title={value?.name ?? choose}
                aria-describedby={error ? errorId : undefined} onClick={() => input.current?.click()}>
          {value ? <img src={value.url} alt="" /> : <FiImage aria-hidden="true" />}
          <span>
            <strong>{value?.name ?? choose}</strong>
            <small>{value
              ? value.width + ' × ' + value.height + ' px · ' + Math.ceil(value.size / 1024) + ' KiB'
              : icon ? '256 × 256 px' : '2100 × 600 px'}</small>
          </span>
          {!value && <FiPlus aria-hidden="true" />}
        </button>
        {value && <button type="button" className={preview.remove} title={remove} aria-label={remove}
                          onClick={() => void select()}><FiX aria-hidden="true" /></button>}
      </div>
      {error && <div className={preview.error} id={errorId} role="alert">
        <FiAlertCircle aria-hidden="true" />{error}
      </div>}
    </div>
  );
}

function PreviewLayout({gallery, toggleView, children}: {
  gallery: boolean;
  toggleView: () => void;
  children: React.ReactElement[];
}) {
  const area = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const drag = useRef<{x: number; width: number} | null>(null);
  const [width, setWidth] = useState<number>();
  const [size, setSize] = useState({current: 0, max: 0, columns: 1});
  const min = Math.min(240, size.max);
  const current = width === undefined ? size.current : Math.min(width, size.max);
  const reset = translate({id: 'extensions.preview.reset', message: 'Reset to directory width'});
  const resize = translate({id: 'extensions.preview.width', message: 'Preview width'});

  useEffect(() => {
    const container = area.current!;
    const content = list.current!;
    const observer = new ResizeObserver(() => {
      if (!container.clientWidth) return;
      const columns = getComputedStyle(content).gridTemplateColumns.split(' ').length;
      setSize({current: content.clientWidth, max: container.clientWidth, columns});
    });
    observer.observe(container);
    observer.observe(content);
    return () => observer.disconnect();
  }, []);

  return (
    <>
      <div className={preview.controls}>
        <ViewToggle gallery={gallery} toggleView={toggleView} />
        <div className={preview.width}>
          <input type="range" aria-label={resize} min={min} max={size.max} value={current}
                 onChange={event => setWidth(event.currentTarget.valueAsNumber)} />
          <output>{current || '–'} px</output>
          <button type="button" aria-label={reset} title={reset} disabled={width === undefined}
                  onClick={() => setWidth(undefined)}><FiRotateCcw aria-hidden="true" /></button>
        </div>
      </div>
      <div ref={area} className={filters.layout}>
        <div className={preview.frame}
             style={width === undefined ? undefined : {'--preview-width': width + 'px'} as React.CSSProperties}>
          <ul ref={list} className={styles.list} data-view={gallery ? 'gallery' : 'list'}>
            {children.slice(0, 2 * size.columns)}
          </ul>
          <span className={preview.grip} aria-hidden="true" title={resize}
                onPointerDown={event => {
                  if (event.button !== 0 || !event.isPrimary) return;
                  event.preventDefault();
                  event.currentTarget.setPointerCapture(event.pointerId);
                  drag.current = {x: event.clientX, width: list.current!.getBoundingClientRect().width};
                }}
                onPointerMove={event => {
                  if (!drag.current || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
                  const next = drag.current.width + 2 * (event.clientX - drag.current.x);
                  setWidth(Math.max(min, Math.min(size.max, Math.round(next))));
                }}
                onLostPointerCapture={() => { drag.current = null; }}
                onDoubleClick={() => setWidth(undefined)} />
        </div>
      </div>
    </>
  );
}

function useGridExamples() {
  const items = useBaseUrl('/img/mc/item/');
  return [
    {
      name: translate({id: 'extensions.preview.chests', message: 'Quick Stack'}),
      author: translate({id: 'extensions.preview.chestsAuthor', message: 'Oak Workshop'}),
      description: translate({id: 'extensions.preview.chestsDescription', message: 'Sort items into nearby chests with a single click.'}),
      source: 'github' as const, types: ['plugin'], icon: items + 'chest.png', background: null,
    },
    {
      name: translate({id: 'extensions.preview.palms', message: 'Palm Wood'}),
      author: translate({id: 'extensions.preview.palmsAuthor', message: 'South Island'}),
      description: translate({id: 'extensions.preview.palmsDescription', message: 'Build with palm planks, stairs and fences.'}),
      source: 'external' as const, types: ['craftengine-pack'], icon: items + 'palm_log.png', background: null,
    },
    {
      name: translate({id: 'extensions.preview.ores', message: 'Topaz Veins'}),
      author: translate({id: 'extensions.preview.oresAuthor', message: 'Deep Rock'}),
      description: translate({id: 'extensions.preview.oresDescription', message: 'New textures for topaz ore in stone and deepslate.'}),
      source: 'github' as const, types: ['resourcepack'], icon: items + 'deepslate_topaz_ore.png', background: null,
    },
    {
      name: translate({id: 'extensions.preview.bricks', message: 'Kiln Bricks'}),
      author: translate({id: 'extensions.preview.bricksAuthor', message: 'Red Clay'}),
      description: translate({id: 'extensions.preview.bricksDescription', message: 'Fire clay into six shades of brick for walls and rooftops.'}),
      source: 'github' as const, types: ['craftengine-pack', 'resourcepack'], icon: items + 'bricks.png', background: null,
    },
    {
      name: translate({id: 'extensions.preview.leaves', message: 'Seasonal Leaves'}),
      author: translate({id: 'extensions.preview.leavesAuthor', message: 'Woodland Studio'}),
      description: translate({id: 'extensions.preview.leavesDescription', message: 'Oak leaves turn gold in autumn and grow back in spring.'}),
      source: 'github' as const, types: ['plugin', 'resourcepack'], icon: items + 'oak_leaves.png', background: null,
    },
  ];
}

export default function ImagePreview() {
  const [icon, setIcon] = useState<PreviewFile>();
  const [background, setBackground] = useState<PreviewFile>();
  const [gallery, setGallery] = useState(false);
  const [selected, setSelected] = useState<number>();
  const examples = useGridExamples();
  const labels: Record<string, string> = {
    plugin: translate({id: 'extensions.preview.plugin', message: 'Plugin'}),
    resourcepack: translate({id: 'extensions.preview.resourcePack', message: 'Resource Pack'}),
    'craftengine-pack': translate({id: 'extensions.preview.cePack', message: 'CE Pack'}),
  };
  const entry = {
    source: 'github' as const,
    name: translate({id: 'extensions.preview.name', message: 'Paper Lanterns'}),
    author: translate({id: 'extensions.preview.author', message: 'Starlight Studio'}),
    description: translate({
      id: 'extensions.preview.description', message: 'Adds eight craftable lanterns that light up at dusk.',
    }),
    types: ['resourcepack', 'craftengine-pack'],
    accent: '#E78C32',
    icon: icon?.url ?? null,
    background: background?.url ?? null,
  };
  const cards = gallery ? [entry, ...examples] : [entry];
  const label = (key: string) => labels[key];

  return (
    <div className={styles.directory + ' extension-preview'}>
      <strong className={preview.header}>{translate({id: 'extensions.preview.title', message: 'Local preview'})}</strong>
      <div className={preview.fields}>
        <ImagePicker field="icon" value={icon} onChange={setIcon} />
        <ImagePicker field="background" value={background} onChange={setBackground} />
      </div>
      <PreviewLayout gallery={gallery} toggleView={() => setGallery(!gallery)}>
        {cards.map((card, index) => (
          <li key={index}>
            <ProjectCard entry={card} label={label} onOpen={() => setSelected(index)} />
          </li>
        ))}
      </PreviewLayout>
      {selected !== undefined && <ProjectDetails entry={cards[selected]} label={label} onClose={() => setSelected(undefined)} />}
    </div>
  );
}
