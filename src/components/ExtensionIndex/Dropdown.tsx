import React, {useEffect, useId, useRef, useState} from 'react';
import {FiCheck, FiChevronDown} from 'react-icons/fi';
import styles from './browse.module.css';

interface Props {
  label: string;
  value: string;
  options: [value: string, label: string][];
  icon?: React.ReactNode;
  onChange: (value: string) => void;
}

export default function Dropdown({label, value, options, icon, onChange}: Props) {
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const selected = options.findIndex(([key]) => key === value);
  const [active, setActive] = useState<number | null>(null);
  const open = active !== null;

  useEffect(() => {
    if (!open) return;
    function dismiss(event: PointerEvent) {
      if (!root.current?.contains(event.target as Node)) setActive(null);
    }
    document.addEventListener('pointerdown', dismiss, true);
    return () => document.removeEventListener('pointerdown', dismiss, true);
  }, [open]);

  function choose(index: number) {
    setActive(null);
    if (index !== selected) onChange(options[index][0]);
  }

  function handleKey(event: React.KeyboardEvent<HTMLButtonElement>) {
    switch (event.key) {
      case 'ArrowDown':
        setActive(open ? Math.min(active + 1, options.length - 1) : selected);
        break;
      case 'ArrowUp':
        setActive(open ? Math.max(active - 1, 0) : selected);
        break;
      case 'Home':
        setActive(0);
        break;
      case 'End':
        setActive(options.length - 1);
        break;
      case 'Enter':
      case ' ':
        if (!open) return;
        choose(active);
        break;
      case 'Escape':
        if (!open) return;
        setActive(null);
        break;
      case 'Tab':
        setActive(null);
        return;
      default:
        return;
    }
    event.preventDefault();
  }

  return (
    <div className={styles.picker} ref={root}>
      <button type="button" role="combobox" className={styles.dropdown} aria-label={label}
              aria-expanded={open} aria-controls={id} aria-activedescendant={open ? `${id}-${active}` : undefined}
              onKeyDown={handleKey} onBlur={() => setActive(null)}
              onClick={event => {
                event.currentTarget.focus({preventScroll: true});
                setActive(open ? null : selected);
              }}>
        {icon}
        <strong>{options[selected][1]}</strong>
        <FiChevronDown aria-hidden="true" />
      </button>
      <div id={id} role="listbox" aria-label={label} className={styles.menu} hidden={!open}
           onMouseDown={event => event.preventDefault()}>
        {options.map(([key, text], index) => (
          <div key={key} id={`${id}-${index}`} role="option" aria-selected={index === selected}
               data-active={index === active} onMouseMove={() => setActive(index)} onClick={() => choose(index)}>
            {text}
            {index === selected && <FiCheck aria-hidden="true" />}
          </div>
        ))}
      </div>
    </div>
  );
}
