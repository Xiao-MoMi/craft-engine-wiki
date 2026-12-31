import React from 'react';
import {translate} from '@docusaurus/Translate';
import {FiChevronLeft, FiChevronRight} from 'react-icons/fi';
import styles from './pagination.module.css';

interface PaginationProps {
  page: number;
  pageSize: number;
  total: number;
  onPage: (next: number) => void;
}

function pageNumbers(page: number, last: number) {
  const start = page <= 4 ? 1 : page - 1;
  const end = page >= last - 3 ? last : page + 1;
  const pages: (number | string)[] = Array.from({length: end - start + 1}, (_, i) => start + i);
  if (start > 1) pages.unshift(1, 'before');
  if (end < last) pages.push('after', last);
  return pages;
}

export default function Pagination({page, pageSize, total, onPage}: PaginationProps) {
  const last = Math.ceil(total / pageSize);
  if (last < 2) return null;

  return (
    <nav className={styles.pagination}
         aria-label={translate({id: 'extensions.pageNavigation', message: 'Extension pages'})}>
      {page > 1 && (
        <button type="button" onClick={() => onPage(page - 1)}
                aria-label={translate({id: 'extensions.pagePrevious', message: 'Previous page'})}>
          <FiChevronLeft size={18} aria-hidden="true" />
        </button>
      )}
      <span className={styles.compact} aria-current="page">{page} / {last}</span>
      {pageNumbers(page, last).map(item => typeof item === 'number' ? (
        <button key={item} type="button" aria-current={item === page ? 'page' : undefined}
                className={styles.number}
                aria-label={translate({id: 'extensions.pageNumber', message: 'Page {page}'}, {page: item})}
                onClick={item === page ? undefined : () => onPage(item)}>
          {item}
        </button>
      ) : <span key={item} className={styles.number} aria-hidden="true">…</span>)}
      {page < last && (
        <button type="button" onClick={() => onPage(page + 1)}
                aria-label={translate({id: 'extensions.pageNext', message: 'Next page'})}>
          <FiChevronRight size={18} aria-hidden="true" />
        </button>
      )}
    </nav>
  );
}
