import React, {useEffect, useRef, useState} from 'react';
import {translate} from '@docusaurus/Translate';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import {FaDiscord, FaGithub, FaQq} from 'react-icons/fa';
import {FiAlertCircle, FiArrowLeft, FiArrowRight, FiArrowUpRight, FiCheck, FiCopy, FiEdit3, FiGlobe,
  FiMinus, FiPlus, FiX} from 'react-icons/fi';
import {editLink, limits, prepareEdit, projectText, textFields, textWidth, type Catalog, type Extension} from './catalog';
import {diffText, languages, listingChanges, textValue, type Change, type Language, type TextField} from './editDiff';
import {ProjectIcon} from './ProjectCard';
import useMedia from './useMedia';
import TypeIcon from './TypeIcon';
import styles from './styles.module.css';
import edit from './editor.module.css';

const linkIcons = {url: FiGlobe, discord: FaDiscord, qq: FaQq};

function Comparison({change, label, zh}: {change: Change; label: (type: string) => string; zh: boolean}) {
  const parts = change.field === 'types' ? null : diffText(change.before, change.after);
  function value(side: 'before' | 'after') {
    const before = side === 'before';
    if (!change[side].length) {
      if (before) return <span className={edit.empty}>{zh ? '未填写' : 'Not set'}</span>;
      if (change.field !== 'types' && change.fallback) {
        return <bdi>{change.fallback}</bdi>;
      }
      return <span className={edit.empty}>{zh ? '将清空' : 'Will be cleared'}</span>;
    }
    if (change.field === 'types') {
      const other = before ? change.after : change.before;
      const Sign = before ? FiMinus : FiPlus;
      return (
        <div className={edit.tags}>
          {change[side].map(type => {
            const changed = !other.includes(type);
            return <span key={type} data-changed={changed || undefined}>
              {changed ? <Sign aria-hidden="true" /> : <TypeIcon type={type} />}
              {changed && <span className={styles.live}>{before ? zh ? '移除' : 'Removed ' : zh ? '新增' : 'Added '}</span>}
              {label(type)}
            </span>;
          })}
        </div>
      );
    }
    const Mark = before ? 'del' : 'ins';
    return <div dir="auto">{parts?.[before ? 0 : 1].map(({text, changed}, index) =>
      changed ? <Mark key={index}>{text}</Mark> : text)}</div>;
  }
  return (
    <div className={edit.comparison}>
      <div className={edit.before} data-empty={!change.before.length || undefined}>
        <span className={edit.side}>{!!change.before.length && <FiMinus aria-hidden="true" />}{zh ? '修改前' : 'Before'}</span>
        {value('before')}
      </div>
      <FiArrowRight className={edit.arrow} aria-hidden="true" />
      <div className={edit.after} data-empty={!change.after.length || undefined}>
        <span className={edit.side}>
          {!!change.after.length && <FiPlus aria-hidden="true" />}
          {!change.after.length && change.field !== 'types' && change.fallback
            ? zh ? '清空后显示' : 'Falls back to'
            : zh ? '修改后' : 'After'}
        </span>
        {value('after')}
      </div>
    </div>
  );
}

function CopyField({name, value, zh}: {name: string; value: string; zh: boolean}) {
  const area = useRef<HTMLTextAreaElement>(null);
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
    } catch {
      area.current?.select();
    }
  }
  return (
    <div className={edit.field}>
      <button type="button" onClick={copy} aria-label={(zh ? '复制 ' : 'Copy ') + name}>
        {name}{copied ? <FiCheck aria-hidden="true" /> : <FiCopy aria-hidden="true" />}
      </button>
      <textarea ref={area} aria-label={name} readOnly rows={3} value={value} onFocus={event => event.currentTarget.select()} />
    </div>
  );
}

export default function ListingEditor({entry, catalog, label, onClose}: {
  entry: Extension; catalog: Catalog; label: (type: string) => string; onClose: () => void;
}) {
  const {i18n: {currentLocale}} = useDocusaurusContext();
  const zh = currentLocale === 'zh-Hans';
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const focusField = useRef<Change['field'] | null>(null);
  const icon = useMedia(entry, 'icon', false);
  const [draft, setDraft] = useState(entry);
  const [language, setLanguage] = useState<Language>('default');
  const [review, setReview] = useState(false);
  const github = entry.source === 'github';
  const repository = github ? new URL(entry.url).pathname.slice(1) : '';
  const stale = catalog.entries.find(item => item.issue === entry.issue)?.revision !== entry.revision;
  const {next, invalid} = prepareEdit(entry, draft);
  const fallback = language === 'default' ? null : projectText(next, language);
  const names = {
    name: zh ? '名称' : 'Name',
    author: translate({id: 'extensions.author', message: 'Author'}),
    description: zh ? '简介' : 'Description',
    url: zh ? '项目网址' : 'Project URL',
    types: translate({id: 'extensions.types', message: 'Type'}),
    discord: 'Discord', qq: 'QQ',
  };
  const locales = {default: zh ? '默认' : 'Default', 'zh-Hans': '简体中文', en: 'English'};
  const changes = listingChanges(entry, next);
  const changeCount = zh ? '已修改 ' + changes.length + ' 项' : changes.length + (changes.length === 1 ? ' change' : ' changes');
  const ready = !stale && !invalid.size && changes.length > 0;
  const link = review && ready ? editLink(next) : null;

  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    return () => node.close();
  }, []);

  useEffect(() => {
    if (focusField.current) {
      const field = dialog.current?.querySelector<HTMLElement>('[name="' + focusField.current + '"]');
      focusField.current = null;
      if (field) {
        field.focus({preventScroll: true});
        field.scrollIntoView({block: 'nearest'});
        return;
      }
    }
    heading.current?.focus({preventScroll: true});
  }, [review]);

  function editChange(change: Change) {
    if (change.language) setLanguage(change.language);
    focusField.current = change.field;
    setReview(false);
  }

  function updateText(field: TextField, value: string) {
    if (language === 'default') {
      setDraft({...draft, [field]: value});
    } else {
      const translations = {...draft.translations, [field]: {...draft.translations?.[field], [language]: value}};
      setDraft({...draft, translations});
    }
  }

  function toggleType(type: string) {
    const selected = new Set(draft.types);
    if (selected.has(type)) selected.delete(type);
    else selected.add(type);
    const order = new Set([...entry.types, ...selected]);
    setDraft({...draft, types: [...order].filter(key => selected.has(key))});
  }

  function textInput(field: TextField) {
    const base = language === 'default';
    const value = textValue(draft, field, language);
    const error = invalid.has(base ? field : field + '.' + language);
    const required = base && field === 'name';
    const width = textWidth(value);
    const inherited = fallback?.[field] || (field === 'author' ? repository.split('/')[0] : '');
    const placeholder = !value && inherited ? (zh ? '留空时显示 ' : 'Defaults to ') + inherited : '';
    const props = {value, placeholder, name: field, required, dir: 'auto', 'aria-invalid': error,
      'aria-label': names[field], 'aria-describedby': error ? 'error-' + field : undefined,
      onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => updateText(field, event.target.value)};
    return (
      <label className={edit.field}>
        <span className={edit.caption}>
          {names[field]}{required && <span aria-hidden="true" className={edit.error}>*</span>}
          {width !== undefined && <small className={width > limits[field] ? edit.error : undefined}
            title={zh ? '中文通常占 2 个宽度单位，英文字母占 1 个' : 'Chinese characters usually count as 2 units, English letters as 1.'}>
            {width} / {limits[field]}
          </small>}
        </span>
        {field === 'description' ? <textarea rows={3} {...props} /> : <input {...props} />}
        {error && <small id={'error-' + field} className={edit.error}>{required && !value.trim()
          ? zh ? '请填写名称' : 'Enter a name'
          : width > limits[field] ? zh ? '请缩短内容，中文通常占 2 个宽度单位' : 'Shorten the text to fit the width limit.'
          : zh ? '请使用有效的单行文本' : 'Enter valid single-line text.'}</small>}
      </label>
    );
  }

  function linkInput(key: 'url' | 'discord' | 'qq', placeholder: string, message: string) {
    const Icon = linkIcons[key];
    const inherited = key === 'url' ? undefined : entry.display?.[key];
    return (
      <label className={edit.field}>
        <span className={edit.caption}>
          <Icon aria-hidden="true" />{names[key]}{key === 'url' && <span aria-hidden="true" className={edit.error}>*</span>}
        </span>
        <input name={key} value={draft[key] ?? inherited ?? ''} type={key === 'qq' ? 'text' : 'url'}
               placeholder={inherited ? (zh ? '留空时显示 ' : 'Defaults to ') + inherited : placeholder}
               aria-label={names[key]} aria-describedby={invalid.has(key) ? 'error-' + key : undefined}
               required={key === 'url'} aria-invalid={invalid.has(key)}
               onChange={event => setDraft({...draft, [key]: event.target.value})} />
        {invalid.has(key) && <small id={'error-' + key} className={edit.error}>{message}</small>}
      </label>
    );
  }

  return (
    <dialog ref={dialog} className={styles.details + ' ' + edit.editor} data-review={review || undefined} aria-labelledby="editor-title"
            onClose={event => { if (!event.currentTarget.open) onClose(); }}>
      <div className={styles.panel + ' ' + edit.panel}>
        <div className={styles.detailHeader + ' ' + edit.header}>
          <ProjectIcon src={icon ?? null} />
          <div>
            <h2 id="editor-title" tabIndex={-1} ref={heading}>
              {review ? zh ? '核对修改' : 'Review changes' : zh ? '修改条目' : 'Edit listing'}
              {review && <small>{zh ? changes.length + ' 项' : '(' + changes.length + ')'}</small>}
            </h2>
            <div className={edit.source}>
              {github ? <FaGithub aria-hidden="true" /> : <FiGlobe aria-hidden="true" />}
              <bdi>{repository || projectText(entry, currentLocale).name}</bdi>
            </div>
            {stale && <p role="alert" className={edit.error}>{zh
              ? '条目已更新或移除，请复制需要保留的内容后重新打开条目'
              : 'The listing has changed or been removed. Copy your edits before reopening it.'}</p>}
          </div>
          <button type="button" className={styles.close} onClick={() => dialog.current?.close()}
                  aria-label={translate({id: 'extensions.close', message: 'Close'})}>
            <FiX aria-hidden="true" />
          </button>
        </div>
        {review ? (
          <div className={edit.body + ' ' + edit.review} key="review">
            {!!link?.omitted.length && <div className={edit.omitted}>
              <strong>{translate({id: 'extensions.longForm', message: 'Copy these fields into the edit form'})}</strong>
              {link.omitted.map(([name, value]) => <CopyField key={name} name={name} value={value} zh={zh} />)}
            </div>}
            {changes.map(change => (
              <div key={change.field + '.' + change.language} className={edit.change}>
                <div className={edit.caption}>
                  {names[change.field]}
                  {change.language && <span className={edit.locale}>{locales[change.language]}</span>}
                  <button type="button" onClick={() => editChange(change)}
                          aria-label={[zh ? '编辑' : 'Edit', names[change.field], change.language && locales[change.language]].join(' ').trim()}>
                    <FiEdit3 aria-hidden="true" />{zh ? '编辑' : 'Edit'}
                  </button>
                </div>
                <Comparison change={change} label={label} zh={zh} />
              </div>
            ))}
          </div>
        ) : (
          <div className={edit.body} key="edit">
            <div className={edit.languages} role="group" aria-label={zh ? '内容语言' : 'Content language'}>
              {languages.map(locale => {
                const error = textFields.some(key => invalid.has(locale === 'default' ? key : key + '.' + locale));
                const changed = changes.some(change => change.language === locale);
                return (
                  <button key={locale} type="button" aria-pressed={locale === language} onClick={() => setLanguage(locale)}>
                    {locales[locale]}
                    {error ? <FiAlertCircle className={edit.error} title={zh ? '请检查此语言的内容' : 'Check these fields'} />
                      : changed && <span className={edit.dot} title={zh ? '已修改' : 'Modified'} />}
                  </button>
                );
              })}
            </div>
            <div className={edit.pair}>{textInput('name')}{textInput('author')}</div>
            {textInput('description')}
            <div className={edit.shared}>
              <div className={edit.caption}>
                {names.types}
                {catalog.types.paid && <small>{zh ? '付费项目请同时选择「付费」' : 'For paid projects, also select Paid.'}</small>}
              </div>
              <div className={edit.types} role="group" aria-label={names.types}>
                {Object.keys(catalog.types).map(type => (
                  <button key={type} type="button" name="types" aria-pressed={draft.types.includes(type)} onClick={() => toggleType(type)}>
                    {draft.types.includes(type) ? <FiCheck aria-hidden="true" /> : <TypeIcon type={type} />}{label(type)}
                  </button>
                ))}
              </div>
            </div>
            {!github && linkInput('url', 'https://', zh ? '请填写非 GitHub 的 HTTPS 项目网址' : 'Enter an HTTPS project URL outside GitHub')}
            <div className={edit.pair}>
              {linkInput('discord', 'https://discord.gg/…',
                zh ? '请填写 Discord 邀请链接' : 'Enter a Discord invite link')}
              {linkInput('qq', zh ? '群号或邀请链接' : 'Group number or invite',
                zh ? '请填写 5–12 位群号或 QQ 邀请链接' : 'Enter a 5–12 digit group number or QQ invite link')}
            </div>
          </div>
        )}
        <div className={edit.footer}>
          {review ? <>
            <small>{zh ? '在 GitHub 提交后由管理员审核' : 'Submit on GitHub for review.'}</small>
            <button type="button" onClick={() => setReview(false)}><FiArrowLeft aria-hidden="true" />{zh ? '继续编辑' : 'Back to edit'}</button>
            {link && <a className={edit.primary} href={link.href} target="_blank" rel="noopener noreferrer">
              {zh ? '前往 GitHub' : 'Open GitHub'}<FiArrowUpRight aria-hidden="true" />
            </a>}
          </> : <>
            <small role="status">{invalid.size
              ? zh ? '请检查标记的字段' : 'Check fields'
              : changes.length > 0 && changeCount}</small>
            <button type="button" onClick={() => dialog.current?.close()}>
              {translate({id: 'extensions.cancel', message: 'Cancel'})}
            </button>
            <button type="button" className={edit.primary} disabled={!ready} onClick={() => setReview(true)}>
              {zh ? '核对修改' : 'Review'}<FiArrowRight aria-hidden="true" />
            </button>
          </>}
        </div>
      </div>
    </dialog>
  );
}
