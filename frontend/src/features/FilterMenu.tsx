import {MapPin,Stethoscope,BriefcaseBusiness,GraduationCap,Hospital,MapPinned,UserRound,ChevronDown} from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import css from './Practices.module.css';

type Props = {
  label: string;
  options: string[];
  selected: Set<string>;
  onChange: (next: Set<string>) => void;
};

export default function FilterMenu({ label, options, selected, onChange }: Props) {
  const Icon = ({ City:MapPin, Department:Stethoscope, Experience:BriefcaseBusiness,
    Qualification:GraduationCap, Hospital, 'Branch Area':MapPinned, Designation:UserRound } as Record<string,typeof MapPin>)[label] || MapPin;
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const id = useId();
  const visible = options.filter(value => value.toLowerCase().includes(query.trim().toLowerCase()));
  const count = visible.filter(value => selected.has(value)).length;
  const all = visible.length > 0 && count === visible.length;
  const caption = selected.size === 0 ? label :
    selected.size === 1 ? Array.from(selected)[0] : selected.size + ' selected';

  useEffect(() => {
    if (!open) return;
    function outside(event: PointerEvent) {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);

  function update(values: string[], checked: boolean) {
    const next = new Set(selected);
    for (const value of values) {
      if (checked) next.add(value);
      else next.delete(value);
    }
    onChange(next);
  }

  return (
    <div className={css.field} ref={root}
      onBlur={e => {
        if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
      onKeyDown={e => {
        if (open && e.key === 'Escape') {
          e.preventDefault();
          setOpen(false);
          trigger.current?.focus();
        }
      }}>
      <button data-active={selected.size>0} type="button" ref={trigger} aria-expanded={open} aria-controls={open ? id : undefined}
        aria-label={selected.size ? label + ', ' + caption : label}
        onClick={() => { setQuery(''); setOpen(!open); }}>
        <Icon size={17} aria-hidden/><span>{caption}</span><ChevronDown size={14} aria-hidden/>
      </button>
      {open && (
        <div className={css.popover} id={id} role="group" aria-label={label + ' options'}>
          <input autoFocus type="search" placeholder="Search options..." aria-label={'Search ' + label}
            value={query} onChange={e => setQuery(e.target.value)} />
          <label>
            <input type="checkbox" checked={all} disabled={!visible.length}
              ref={node => { if (node) node.indeterminate = count > 0 && !all; }}
              onChange={e => update(visible, e.target.checked)} />
            Select All
          </label>
          <div className={css.choices}>
            {visible.map(value => (
              <label key={value}>
                <input type="checkbox" checked={selected.has(value)}
                  onChange={e => update([value], e.target.checked)} />
                {value}
              </label>
            ))}
            {!visible.length && <div role="status">No options found</div>}
          </div>
        </div>
      )}
    </div>
  );
}
