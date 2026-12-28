// src/theme/DocSidebar/Desktop/index.js
//
// Redesigned Dual-Pane Scoped Sidebar:
//   • Left slim icon rail (54px): switches between top-level wiki domains with
//     minimalist monochrome icons, instant tooltips, current-doc indicator dot,
//     expand/collapse toggle, and theme-color / eye-care palette popover.
//   • Right scoped tree pane: shows only the selected domain's navigation with
//     clean vertical typography (leading decorative emojis stripped for razor-
//     sharp alignment), delicate 1px guide lines, active accent bar, and an
//     instant cross-domain filter input.

import React, {useState, useEffect, useMemo, useRef, useCallback} from 'react';
import Link from '@docusaurus/Link';
import clsx from 'clsx';
import {translate} from '@docusaurus/Translate';
import {useThemeConfig} from '@docusaurus/theme-common';
import Logo from '@theme/Logo';
import CollapseButton from '@theme/DocSidebar/Desktop/CollapseButton';
import styles from './styles.module.css';

// ---------------------------------------------------------------------------
// Helpers: path normalization, label cleanup, tree traversal
// ---------------------------------------------------------------------------

function normalizePath(p) {
  if (!p) return '';
  const cleaned = p.replace(/\/+$/, '');
  return cleaned || '/';
}

function isSamePath(a, b) {
  if (!a || !b) return false;
  return normalizePath(a) === normalizePath(b);
}

// Strip leading decorative emoji(s) + variation selectors / ZWJ / spaces so
// sidebar labels align cleanly on a single crisp vertical axis.
const LEADING_EMOJI_RE =
  /^(?:[\p{Extended_Pictographic}\p{Emoji_Presentation}\uFE0F\u200D\u20E3\u{1F3FB}-\u{1F3FF}]+\s*)+/u;

function cleanLabel(label) {
  if (!label || typeof label !== 'string') return '';
  const stripped = label.replace(LEADING_EMOJI_RE, '').trim();
  return stripped || label;
}

function itemContainsPath(item, activePath) {
  if (!item) return false;
  if (item.href && isSamePath(item.href, activePath)) return true;
  if (item.type === 'category' && Array.isArray(item.items)) {
    return item.items.some((child) => itemContainsPath(child, activePath));
  }
  return false;
}

function countPages(items) {
  if (!Array.isArray(items)) return 0;
  let total = 0;
  for (const item of items) {
    if (item.type === 'link') {
      total += 1;
    } else if (item.type === 'category') {
      if (item.href) total += 1;
      total += countPages(item.items);
    }
  }
  return total;
}

function getCategoryKey(item, parentKey, idx) {
  return item.href || `${parentKey}/${item.label || idx}`;
}

function collectAncestorKeys(items, activePath, parentKey = '') {
  const keys = [];
  if (!Array.isArray(items)) return keys;
  items.forEach((item, idx) => {
    if (item.type === 'category') {
      const key = getCategoryKey(item, parentKey, idx);
      if (itemContainsPath(item, activePath)) {
        keys.push(key);
        keys.push(...collectAncestorKeys(item.items, activePath, key));
      }
    }
  });
  return keys;
}

function collectAllCategoryKeys(items, parentKey = '') {
  const keys = [];
  if (!Array.isArray(items)) return keys;
  items.forEach((item, idx) => {
    if (item.type === 'category') {
      const key = getCategoryKey(item, parentKey, idx);
      keys.push(key);
      keys.push(...collectAllCategoryKeys(item.items, key));
    }
  });
  return keys;
}

function flattenMatches(domains, query) {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const groups = [];

  for (const domain of domains) {
    const hits = [];
    const domainTitle = cleanLabel(domain.label);

    const walk = (items, trail) => {
      if (!Array.isArray(items)) return;
      for (const item of items) {
        if (item.type === 'link') {
          const text = cleanLabel(item.label);
          if (
            text.toLowerCase().includes(q) ||
            (item.href && item.href.toLowerCase().includes(q))
          ) {
            hits.push({
              label: text,
              href: item.href,
              trail,
            });
          }
        } else if (item.type === 'category') {
          const text = cleanLabel(item.label);
          if (
            item.href &&
            (text.toLowerCase().includes(q) ||
              item.href.toLowerCase().includes(q))
          ) {
            hits.push({
              label: text,
              href: item.href,
              trail,
            });
          }
          walk(item.items, [...trail, text]);
        }
      }
    };

    if (
      domain.href &&
      (domainTitle.toLowerCase().includes(q) ||
        domain.href.toLowerCase().includes(q))
    ) {
      hits.push({
        label: domainTitle,
        href: domain.href,
        trail: [],
      });
    }
    walk(domain.items, []);

    if (hits.length > 0) {
      groups.push({
        domainKey: domain.key,
        domainLabel: domainTitle,
        hits,
      });
    }
  }
  return groups;
}

// ---------------------------------------------------------------------------
// Minimalist monochrome SVG icons (Lucide-style, 1.7px stroke)
// ---------------------------------------------------------------------------

function getDomainIconKind(item) {
  const href = (item.href || '').toLowerCase();
  const label = (item.label || '').toLowerCase();
  const seg = normalizePath(href).split('/').pop() || '';

  if (seg === 'getting_start' || label.includes('getting') || label.includes('入门'))
    return 'compass';
  if (seg === 'advanced' || label.includes('advanced') || label.includes('进阶'))
    return 'layers';
  if (seg === 'configuration' || label.includes('config') || label.includes('配置'))
    return 'sliders';
  if (seg === 'reference' || label.includes('reference') || label.includes('参考'))
    return 'bookMarked';
  if (seg === 'compatibility' || label.includes('compat') || label.includes('兼容'))
    return 'plug';
  if (seg === 'addon' || label.includes('addon') || label.includes('附加'))
    return 'blocks';
  if (seg === 'api' || label.includes('api') || label.includes('接口'))
    return 'terminal';
  return 'bookOpen';
}

function DomainIcon({kind}) {
  const common = {
    width: 18,
    height: 18,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.75,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': true,
  };

  switch (kind) {
    case 'compass':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="9.5" />
          <polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76" />
        </svg>
      );
    case 'layers':
      return (
        <svg {...common}>
          <polygon points="12 2 2 7 12 12 22 7 12 2" />
          <polyline points="2 12 12 17 22 12" />
          <polyline points="2 17 12 22 22 17" />
        </svg>
      );
    case 'sliders':
      return (
        <svg {...common}>
          <line x1="4" y1="21" x2="4" y2="14" />
          <line x1="4" y1="10" x2="4" y2="3" />
          <line x1="12" y1="21" x2="12" y2="12" />
          <line x1="12" y1="8" x2="12" y2="3" />
          <line x1="20" y1="21" x2="20" y2="16" />
          <line x1="20" y1="12" x2="20" y2="3" />
          <line x1="1" y1="14" x2="7" y2="14" />
          <line x1="9" y1="8" x2="15" y2="8" />
          <line x1="17" y1="16" x2="23" y2="16" />
        </svg>
      );
    case 'bookMarked':
      return (
        <svg {...common}>
          <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />
          <polyline points="10 2 10 10 13 7 16 10 16 2" />
        </svg>
      );
    case 'plug':
      return (
        <svg {...common}>
          <path d="M12 22v-5" />
          <path d="M9 8V2" />
          <path d="M15 8V2" />
          <path d="M18 8v5a4 4 0 0 1-4 4h-4a4 4 0 0 1-4-4V8Z" />
        </svg>
      );
    case 'blocks':
      return (
        <svg {...common}>
          <rect x="14" y="3" width="7" height="7" rx="1.2" />
          <path d="M10 21V8a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1v12a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-5a1 1 0 0 0-1-1H3" />
        </svg>
      );
    case 'terminal':
      return (
        <svg {...common}>
          <polyline points="4 17 10 11 4 5" />
          <line x1="12" y1="19" x2="20" y2="19" />
        </svg>
      );
    case 'bookOpen':
    default:
      return (
        <svg {...common}>
          <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
          <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
        </svg>
      );
  }
}

function ChevronIcon({open}) {
  return (
    <svg
      className={clsx(styles.chevron, open && styles.chevronOpen)}
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true">
      <polyline points="9 18 15 12 9 6" />
    </svg>
  );
}

function SearchMiniIcon() {
  return (
    <svg
      className={styles.filterIcon}
      width="13"
      height="13"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true">
      <circle cx="11" cy="11" r="8" />
      <line x1="21" y1="21" x2="16.65" y2="16.65" />
    </svg>
  );
}

function ExpandToggleIcon({allExpanded}) {
  return allExpanded ? (
    <svg
      width="17"
      height="17"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true">
      <polyline points="7 20 12 15 17 20" />
      <polyline points="7 4 12 9 17 4" />
    </svg>
  ) : (
    <svg
      width="17"
      height="17"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true">
      <polyline points="7 15 12 20 17 15" />
      <polyline points="7 9 12 4 17 9" />
    </svg>
  );
}

function PaletteIcon() {
  return (
    <svg
      width="17"
      height="17"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true">
      <path d="M12 2a10 10 0 1 0 0 20 2.5 2.5 0 0 0 2.5-2.5c0-.66-.26-1.26-.68-1.7-.4-.43-.65-.99-.65-1.6A2.3 2.3 0 0 1 15.5 13H17a5 5 0 0 0 5-5c0-3.3-3.6-6-10-6z" />
      <circle cx="7.5" cy="10.5" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="12" cy="7.5" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="16.5" cy="10.5" r="1.2" fill="currentColor" stroke="none" />
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Theme Color + Eye-Care Popover (React native, synced with localStorage)
// ---------------------------------------------------------------------------

const COLORS = [
  {id: 'blue', label: 'Blue'},
  {id: 'cyan', label: 'Cyan'},
  {id: 'orange', label: 'Orange'},
  {id: 'purple', label: 'Purple'},
  {id: 'green', label: 'Green'},
];

const BACKGROUNDS = [
  {id: 'none', label: 'Default'},
  {id: 'warm', label: 'Warm yellow'},
  {id: 'green', label: 'Eye-care green'},
  {id: 'sepia', label: 'Sepia'},
  {id: 'mist', label: 'Mist blue'},
];

function SwatchCheck() {
  return (
    <svg
      className="theme-color-check"
      width="13"
      height="13"
      viewBox="0 0 18 18"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true">
      <path d="M4 9l3 3 7-7" />
    </svg>
  );
}

function RailPaletteButton() {
  const [open, setOpen] = useState(false);
  const [activeColor, setActiveColor] = useState('blue');
  const [activeBg, setActiveBg] = useState('none');
  const slotRef = useRef(null);

  useEffect(() => {
    setActiveColor(
      document.documentElement.getAttribute('data-theme-color') || 'blue',
    );
    setActiveBg(
      document.documentElement.getAttribute('data-eyecare') || 'none',
    );
  }, []);

  useEffect(() => {
    if (!open) return;
    const onOutsideClick = (e) => {
      if (slotRef.current && !slotRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onOutsideClick);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onOutsideClick);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const pickColor = (id) => {
    document.documentElement.setAttribute('data-theme-color', id);
    try {
      localStorage.setItem('theme-color', id);
    } catch (_) {}
    setActiveColor(id);
  };

  const pickBg = (id) => {
    if (id === 'none') {
      document.documentElement.removeAttribute('data-eyecare');
      try {
        localStorage.removeItem('eyecare');
      } catch (_) {}
    } else {
      document.documentElement.setAttribute('data-eyecare', id);
      try {
        localStorage.setItem('eyecare', id);
      } catch (_) {}
    }
    setActiveBg(id);
  };

  const colorLabel = translate({
    id: 'theme.sidebarToolbar.color',
    message: 'Theme color',
  });
  const bgLabel = translate({
    id: 'theme.sidebarToolbar.eyecare',
    message: 'Background',
  });

  return (
    <div className={styles.paletteSlot} ref={slotRef}>
      <button
        type="button"
        className={clsx(styles.railUtilBtn, open && styles.railUtilBtnActive)}
        onClick={() => setOpen((v) => !v)}
        aria-label={colorLabel}
        aria-haspopup="true"
        aria-expanded={open}
        data-tooltip={colorLabel}>
        <PaletteIcon />
      </button>

      {open && (
        <div className={styles.palettePopover} role="dialog" aria-label={colorLabel}>
          <div className={styles.paletteSection}>
            <div className={styles.paletteSectionLabel}>{colorLabel}</div>
            <div className={styles.paletteRow} role="group" aria-label={colorLabel}>
              {COLORS.map((c) => {
                const label = translate({
                  id: `theme.sidebarToolbar.color.${c.id}`,
                  message: c.label,
                });
                const isActive = activeColor === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    className={clsx(
                      styles.swatch,
                      `theme-color-swatch--${c.id}`,
                      isActive && 'theme-color-swatch--active',
                      isActive && styles.swatchActive,
                    )}
                    onClick={() => pickColor(c.id)}
                    title={label}
                    aria-label={label}
                    aria-pressed={isActive}>
                    {isActive && <SwatchCheck />}
                  </button>
                );
              })}
            </div>
          </div>

          <div className={clsx(styles.paletteSection, styles.paletteSectionBg)}>
            <div className={styles.paletteSectionLabel}>{bgLabel}</div>
            <div className={styles.paletteRow} role="group" aria-label={bgLabel}>
              {BACKGROUNDS.map((b) => {
                const label = translate({
                  id: `theme.sidebarToolbar.eyecare.${b.id}`,
                  message: b.label,
                });
                const isActive = activeBg === b.id;
                return (
                  <button
                    key={b.id}
                    type="button"
                    className={clsx(
                      styles.swatch,
                      `bg-swatch--${b.id}`,
                      isActive && 'theme-color-swatch--active',
                      isActive && styles.swatchActive,
                    )}
                    onClick={() => pickBg(b.id)}
                    title={label}
                    aria-label={label}
                    aria-pressed={isActive}>
                    {isActive && <SwatchCheck />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Scoped Tree Renderer
// ---------------------------------------------------------------------------

function HighlightedText({text, query}) {
  if (!query) return text;
  const lower = text.toLowerCase();
  const q = query.trim().toLowerCase();
  const idx = lower.indexOf(q);
  if (idx === -1) return text;
  return (
    <>
      {text.slice(0, idx)}
      <mark className={styles.filterMark}>{text.slice(idx, idx + q.length)}</mark>
      {text.slice(idx + q.length)}
    </>
  );
}

function SidebarNode({
  item,
  activePath,
  depth,
  parentKey,
  index,
  expandedMap,
  onToggleCategory,
}) {
  if (item.type === 'html') {
    return (
      <li
        className={styles.htmlItem}
        dangerouslySetInnerHTML={{__html: item.value}}
      />
    );
  }

  if (item.type === 'link') {
    const active = isSamePath(item.href, activePath);
    const label = cleanLabel(item.label);
    return (
      <li className={styles.treeLi}>
        <Link
          to={item.href}
          className={clsx(
            styles.treeLink,
            depth === 0 && styles.treeLinkTop,
            active && styles.treeLinkActive,
          )}
          aria-current={active ? 'page' : undefined}
          data-active-item={active ? 'true' : undefined}>
          <span className={styles.treeLabel}>{label}</span>
        </Link>
      </li>
    );
  }

  if (item.type === 'category') {
    const key = getCategoryKey(item, parentKey, index);
    const isExpanded = !!expandedMap[key];
    const isSelfActive = item.href ? isSamePath(item.href, activePath) : false;
    const hasActiveChild =
      !isSelfActive && itemContainsPath(item, activePath);
    const label = cleanLabel(item.label);

    return (
      <li className={styles.treeLi}>
        <div
          className={clsx(
            styles.categoryRow,
            depth === 0 && styles.categoryRowTop,
            isSelfActive && styles.categoryRowActive,
            hasActiveChild && styles.categoryRowAncestor,
          )}
          data-active-item={isSelfActive ? 'true' : undefined}>
          {item.href ? (
            <>
              <Link
                to={item.href}
                className={styles.categoryLink}
                aria-current={isSelfActive ? 'page' : undefined}
                onClick={() => {
                  if (!isExpanded) onToggleCategory(key, true);
                }}>
                <span className={styles.treeLabel}>{label}</span>
              </Link>
              <button
                type="button"
                className={styles.caretBtn}
                onClick={() => onToggleCategory(key)}
                aria-expanded={isExpanded}
                aria-label={label}>
                <ChevronIcon open={isExpanded} />
              </button>
            </>
          ) : (
            <button
              type="button"
              className={styles.categoryBtn}
              onClick={() => onToggleCategory(key)}
              aria-expanded={isExpanded}>
              <span className={styles.treeLabel}>{label}</span>
              <ChevronIcon open={isExpanded} />
            </button>
          )}
        </div>

        {isExpanded && Array.isArray(item.items) && item.items.length > 0 && (
          <ul
            className={clsx(
              styles.subList,
              (isSelfActive || hasActiveChild) && styles.subListActive,
            )}>
            {item.items.map((child, childIdx) => (
              <SidebarNode
                key={child.href || `${key}-${childIdx}`}
                item={child}
                activePath={activePath}
                depth={depth + 1}
                parentKey={key}
                index={childIdx}
                expandedMap={expandedMap}
                onToggleCategory={onToggleCategory}
              />
            ))}
          </ul>
        )}
      </li>
    );
  }

  return null;
}

// ---------------------------------------------------------------------------
// Main Dual-Pane Desktop Sidebar
// ---------------------------------------------------------------------------

function DocSidebarDesktop({path, sidebar, onCollapse, isHidden}) {
  const {
    navbar: {hideOnScroll},
    docs: {
      sidebar: {hideable},
    },
  } = useThemeConfig();

  // Normalize top-level sidebar items into domains for the left icon rail.
  const domains = useMemo(() => {
    if (!Array.isArray(sidebar)) return [];
    return sidebar.map((item, idx) => ({
      ...item,
      key: item.href || `domain-${idx}`,
      cleanTitle: cleanLabel(item.label),
      iconKind: getDomainIconKind(item),
      pageCount: item.type === 'category' ? countPages(item.items) + (item.href ? 1 : 0) : 1,
    }));
  }, [sidebar]);

  // Which domain owns the currently open document?
  const currentDocDomainKey = useMemo(() => {
    const found = domains.find((d) => itemContainsPath(d, path));
    return found ? found.key : domains[0]?.key || '';
  }, [domains, path]);

  // Which domain is currently displayed in the right tree pane?
  const [selectedDomainKey, setSelectedDomainKey] = useState(currentDocDomainKey);
  const [filterQuery, setFilterQuery] = useState('');
  const [expandedMap, setExpandedMap] = useState(() => {
    const initial = {};
    const activeDomain = domains.find((d) => d.key === currentDocDomainKey);
    if (activeDomain && activeDomain.type === 'category') {
      const ancestors = collectAncestorKeys(
        activeDomain.items,
        path,
        activeDomain.key,
      );
      ancestors.forEach((k) => {
        initial[k] = true;
      });
    }
    return initial;
  });

  const treeScrollRef = useRef(null);
  const filterInputRef = useRef(null);

  // Sync selected domain & auto-expand active ancestors whenever route changes.
  useEffect(() => {
    setSelectedDomainKey(currentDocDomainKey);
    const activeDomain = domains.find((d) => d.key === currentDocDomainKey);
    if (activeDomain && activeDomain.type === 'category') {
      const ancestors = collectAncestorKeys(
        activeDomain.items,
        path,
        activeDomain.key,
      );
      if (ancestors.length > 0) {
        setExpandedMap((prev) => {
          let changed = false;
          const next = {...prev};
          for (const k of ancestors) {
            if (!next[k]) {
              next[k] = true;
              changed = true;
            }
          }
          return changed ? next : prev;
        });
      }
    }
  }, [path, currentDocDomainKey, domains]);

  // Gently scroll active item into view on route changes.
  useEffect(() => {
    const container = treeScrollRef.current;
    if (!container) return;
    const raf = requestAnimationFrame(() => {
      const activeEl = container.querySelector('[data-active-item="true"]');
      if (activeEl && typeof activeEl.scrollIntoView === 'function') {
        activeEl.scrollIntoView({block: 'nearest', behavior: 'smooth'});
      }
    });
    return () => cancelAnimationFrame(raf);
  }, [path, selectedDomainKey]);

  const activeDomain = useMemo(
    () => domains.find((d) => d.key === selectedDomainKey) || domains[0],
    [domains, selectedDomainKey],
  );

  const domainCategoryKeys = useMemo(() => {
    if (!activeDomain || activeDomain.type !== 'category') return [];
    return collectAllCategoryKeys(activeDomain.items, activeDomain.key);
  }, [activeDomain]);

  const allExpanded = useMemo(() => {
    if (domainCategoryKeys.length === 0) return false;
    return domainCategoryKeys.every((k) => !!expandedMap[k]);
  }, [domainCategoryKeys, expandedMap]);

  const handleToggleCategory = useCallback((key, forceState) => {
    setExpandedMap((prev) => ({
      ...prev,
      [key]: typeof forceState === 'boolean' ? forceState : !prev[key],
    }));
  }, []);

  const handleToggleExpandAll = useCallback(() => {
    if (domainCategoryKeys.length === 0) return;
    setExpandedMap((prev) => {
      const next = {...prev};
      const target = !allExpanded;
      for (const k of domainCategoryKeys) {
        next[k] = target;
      }
      return next;
    });
  }, [domainCategoryKeys, allExpanded]);

  const filterGroups = useMemo(
    () => flattenMatches(domains, filterQuery),
    [domains, filterQuery],
  );

  const isFiltering = filterQuery.trim().length > 0;
  const isOnDomainOverview =
    activeDomain?.href && isSamePath(activeDomain.href, path);

  const expandLabel = allExpanded
    ? translate({id: 'theme.sidebarToolbar.collapse', message: 'Collapse all'})
    : translate({id: 'theme.sidebarToolbar.expand', message: 'Expand all'});
  const filterPlaceholder = translate({
    id: 'theme.sidebar.filterPlaceholder',
    message: 'Filter pages…',
  });
  const noMatchesLabel = translate({
    id: 'theme.sidebar.noMatches',
    message: 'No matching pages',
  });
  const overviewLabel = translate({
    id: 'theme.sidebar.overview',
    message: 'Overview',
  });
  const navAriaLabel = translate({
    id: 'theme.docs.sidebar.navAriaLabel',
    message: 'Docs sidebar',
  });

  return (
    <div
      className={clsx(
        'ce-sidebar-shell',
        styles.shell,
        hideOnScroll && styles.shellHideOnScroll,
        isHidden && styles.shellHidden,
      )}>
      {hideOnScroll && <Logo tabIndex={-1} className={styles.sidebarLogo} />}

      <div className={styles.panes}>
        {/* Left Slim Domain Icon Rail */}
        <div
          className={styles.rail}
          role="tablist"
          aria-orientation="vertical"
          aria-label="Documentation sections">
          <div className={styles.railTop}>
            {domains.map((domain) => {
              const isSelected = activeDomain && domain.key === activeDomain.key;
              const isDocOwner = domain.key === currentDocDomainKey;
              return (
                <button
                  key={domain.key}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  aria-label={domain.cleanTitle}
                  data-tooltip={domain.cleanTitle}
                  className={clsx(
                    styles.railBtn,
                    isSelected && styles.railBtnSelected,
                  )}
                  onClick={() => {
                    setSelectedDomainKey(domain.key);
                    setFilterQuery('');
                    if (treeScrollRef.current) {
                      treeScrollRef.current.scrollTop = 0;
                    }
                  }}>
                  <DomainIcon kind={domain.iconKind} />
                  {isDocOwner && !isSelected && (
                    <span className={styles.railOwnerDot} aria-hidden="true" />
                  )}
                </button>
              );
            })}
          </div>

          <div className={styles.railBottom}>
            {domainCategoryKeys.length > 0 && (
              <button
                type="button"
                className={styles.railUtilBtn}
                onClick={handleToggleExpandAll}
                aria-label={expandLabel}
                data-tooltip={expandLabel}>
                <ExpandToggleIcon allExpanded={allExpanded} />
              </button>
            )}
            <RailPaletteButton />
          </div>
        </div>

        {/* Right Scoped Navigation Pane */}
        <div className={styles.pane}>
          {/* Domain Header */}
          {activeDomain && (
            <div className={styles.paneHeader}>
              {activeDomain.href ? (
                <Link
                  to={activeDomain.href}
                  className={clsx(
                    styles.domainTitleLink,
                    isOnDomainOverview && styles.domainTitleLinkActive,
                  )}
                  title={`${activeDomain.cleanTitle} — ${overviewLabel}`}>
                  <span className={styles.domainTitleText}>
                    {activeDomain.cleanTitle}
                  </span>
                  <span className={styles.domainCount}>
                    {activeDomain.pageCount}
                  </span>
                </Link>
              ) : (
                <div className={styles.domainTitleStatic}>
                  <span className={styles.domainTitleText}>
                    {activeDomain.cleanTitle}
                  </span>
                  <span className={styles.domainCount}>
                    {activeDomain.pageCount}
                  </span>
                </div>
              )}

              {/* Instant Filter Input */}
              <div className={styles.filterBox}>
                <SearchMiniIcon />
                <input
                  ref={filterInputRef}
                  type="text"
                  value={filterQuery}
                  onChange={(e) => setFilterQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      setFilterQuery('');
                      filterInputRef.current?.blur();
                    }
                  }}
                  placeholder={filterPlaceholder}
                  aria-label={filterPlaceholder}
                  className={styles.filterInput}
                />
                {isFiltering && (
                  <button
                    type="button"
                    className={styles.filterClear}
                    onClick={() => {
                      setFilterQuery('');
                      filterInputRef.current?.focus();
                    }}
                    aria-label="Clear filter">
                    ×
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Scrollable Tree or Cross-Domain Filter Results */}
          <nav
            ref={treeScrollRef}
            aria-label={navAriaLabel}
            className={styles.treeScroll}>
            {isFiltering ? (
              filterGroups.length > 0 ? (
                <div className={styles.filterResults}>
                  {filterGroups.map((group) => (
                    <div key={group.domainKey} className={styles.filterGroup}>
                      <div className={styles.filterGroupTitle}>
                        {group.domainLabel}
                      </div>
                      <ul className={styles.treeList}>
                        {group.hits.map((hit, i) => {
                          const active = isSamePath(hit.href, path);
                          return (
                            <li key={`${hit.href}-${i}`} className={styles.treeLi}>
                              <Link
                                to={hit.href}
                                className={clsx(
                                  styles.filterHitLink,
                                  active && styles.treeLinkActive,
                                )}
                                onClick={() => setFilterQuery('')}>
                                <span className={styles.filterHitLabel}>
                                  <HighlightedText
                                    text={hit.label}
                                    query={filterQuery}
                                  />
                                </span>
                                {hit.trail.length > 0 && (
                                  <span className={styles.filterHitTrail}>
                                    {hit.trail.join(' › ')}
                                  </span>
                                )}
                              </Link>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  ))}
                </div>
              ) : (
                <div className={styles.filterEmpty}>{noMatchesLabel}</div>
              )
            ) : activeDomain?.type === 'category' ? (
              <ul className={styles.treeList}>
                {activeDomain.items.map((item, idx) => (
                  <SidebarNode
                    key={item.href || `${activeDomain.key}-${idx}`}
                    item={item}
                    activePath={path}
                    depth={0}
                    parentKey={activeDomain.key}
                    index={idx}
                    expandedMap={expandedMap}
                    onToggleCategory={handleToggleCategory}
                  />
                ))}
              </ul>
            ) : activeDomain?.type === 'link' ? (
              <ul className={styles.treeList}>
                <SidebarNode
                  item={activeDomain}
                  activePath={path}
                  depth={0}
                  parentKey="root"
                  index={0}
                  expandedMap={expandedMap}
                  onToggleCategory={handleToggleCategory}
                />
              </ul>
            ) : null}
          </nav>
        </div>
      </div>

      {hideable && <CollapseButton onClick={onCollapse} />}
    </div>
  );
}

export default React.memo(DocSidebarDesktop);
