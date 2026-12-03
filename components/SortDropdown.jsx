'use client';

import { useEffect, useId, useRef, useState } from 'react';

const options = [
  ['recommendation', '추천순'],
  ['sales', '예상 분기 매출 높은 순'],
  ['stable', '점포 수 적은 순'],
  ['traffic', '유동인구 높은 순'],
  ['low_cost', '임대료 낮은 순'],
];

export default function SortDropdown({ value, onChange, label = '정렬 기준', items = options }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const root = useRef(null);
  const trigger = useRef(null);
  const choices = useRef([]);
  const selected = Math.max(0, items.findIndex(([key]) => key === value));

  useEffect(() => {
    if (!open) return;
    const closeOutside = event => {
      if (!root.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', closeOutside);
    return () => document.removeEventListener('pointerdown', closeOutside);
  }, [open]);

  const show = () => {
    setOpen(true);
    requestAnimationFrame(() => choices.current[selected]?.focus());
  };
  const close = () => { setOpen(false); trigger.current?.focus(); };
  const choose = key => { onChange(key); close(); };
  const handleKeys = (event, index) => {
    if (event.key === 'Escape') { event.preventDefault(); close(); }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp' || event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1 :
        (index + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
      choices.current[next]?.focus();
    }
    if (event.key === 'Tab') setOpen(false);
  };

  return <div className="sort-control" ref={root}>
    <span id={`${id}-label`} className="sort-control-label">{label}</span>
    <div className="sort-dropdown">
      <button ref={trigger} type="button" className="sort-trigger" aria-labelledby={`${id}-label ${id}-value`} aria-haspopup="listbox" aria-expanded={open} aria-controls={`${id}-options`} onClick={() => open ? setOpen(false) : show()} onKeyDown={event => { if (!open && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) { event.preventDefault(); show(); } }}>
        <span id={`${id}-value`}>{items[selected][1]}</span>
        <svg className="sort-chevron" aria-hidden="true" viewBox="0 0 20 20" fill="none"><path d="m5 7.5 5 5 5-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>
      </button>
      {open && <div id={`${id}-options`} role="listbox" aria-labelledby={`${id}-label`} className="sort-options">
        {items.map(([key, itemLabel], index) => <button key={key} ref={element => { choices.current[index] = element; }} type="button" role="option" aria-selected={value === key} tabIndex={-1} className="sort-option" onClick={() => choose(key)} onKeyDown={event => handleKeys(event, index)}><span>{itemLabel}</span>{value === key && <span aria-hidden="true" className="sort-check">✓</span>}</button>)}
      </div>}
    </div>
  </div>;
}
