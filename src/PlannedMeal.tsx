import { useEffect, useRef, useState } from 'react';
import { addDays, days, formatAmount, scaleIngredients, type Meal, type Recipe } from './model';

type Props = {
  meal: Meal;
  recipe: Recipe;
  week: string;
  onServingsChange: (servings: number) => Promise<boolean>;
  onMove: (day: string) => Promise<boolean>;
  onRemove: () => Promise<boolean>;
};

export function PlannedMeal({ meal, recipe, week, onServingsChange, onMove, onRemove }: Props) {
  const [open, setOpen] = useState(false);
  const [servings, setServings] = useState(String(meal.servings));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const openButton = useRef<HTMLButtonElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDivElement>(null);
  const savingRef = useRef(false);

  useEffect(() => { setServings(String(meal.servings)); }, [meal.servings]);
  useEffect(() => {
    if (!open) return;
    closeButton.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !savingRef.current) setOpen(false);
      if (event.key !== 'Tab') return;
      const controls = Array.from(dialog.current?.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), select:not(:disabled), a[href]') ?? []);
      if (!controls.length) return;
      if (event.shiftKey && document.activeElement === controls[0]) { event.preventDefault(); controls[controls.length - 1].focus(); }
      else if (!event.shiftKey && document.activeElement === controls[controls.length - 1]) { event.preventDefault(); controls[0].focus(); }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => { document.removeEventListener('keydown', onKeyDown); openButton.current?.focus(); };
  }, [open]);

  async function saveServings() {
    const value = Number(servings);
    if (!Number.isFinite(value) || value < 0.25) { setServings(String(meal.servings)); setError('Angiv mindst 0,25 portion.'); return; }
    if (value === meal.servings) return;
    setError('');
    if (!await onServingsChange(value)) { setServings(String(meal.servings)); setError('Antallet af portioner kunne ikke gemmes. Prøv igen.'); }
  }

  async function move(day: string) {
    setError('');
    if (!await onMove(day)) setError('Retten kunne ikke flyttes. Prøv igen.');
  }

  async function remove() {
    if (savingRef.current) return;
    savingRef.current = true; setSaving(true); setError('');
    if (!await onRemove()) { setError('Retten kunne ikke fjernes. Prøv igen.'); savingRef.current = false; setSaving(false); }
  }

  const portionCount = Number(servings);
  const shownServings = Number.isFinite(portionCount) && portionCount >= 0.25 ? portionCount : meal.servings;
  const ingredients = scaleIngredients(recipe.ingredients || [], Number(recipe.servings), shownServings);
  const source = /^https?:\/\//i.test(recipe.source || '') ? recipe.source : '';

  return <>
    <div className="planned" draggable onDragStart={event => event.dataTransfer.setData('meal', meal.id)}>
      <button ref={openButton} type="button" className="planned-open" aria-label={`Se ${recipe.name}`} onClick={() => { setError(''); setOpen(true); }}>
        <span className="planned-kicker">{recipe.category || 'Planlagt ret'}</span>
        <strong>{recipe.name}</strong>
        <span className="planned-footer"><span>{formatAmount(Number(meal.servings))} {Number(meal.servings) === 1 ? 'portion' : 'portioner'}{recipe.minutes > 0 ? ` · ${recipe.minutes} min` : ''}</span><span aria-hidden="true">↗</span></span>
      </button>
    </div>
    {open && <div className="overlay" onMouseDown={event => { if (event.target === event.currentTarget && !savingRef.current) setOpen(false); }}>
      <div ref={dialog} className="dialog meal-dialog" role="dialog" aria-modal="true" aria-labelledby={`meal-title-${meal.id}`}>
        <div className="meal-dialog-heading"><div><p className="eyebrow">{days.find((_, i) => addDays(week, i) === meal.day) || 'Madplan'}{recipe.minutes > 0 ? ` · ${recipe.minutes} min` : ''}</p><h2 id={`meal-title-${meal.id}`}>{recipe.name}</h2></div><button ref={closeButton} type="button" className="meal-close" aria-label="Luk opskrift" onClick={() => setOpen(false)}>×</button></div>
        <div className="meal-controls"><label>Antal portioner<input type="number" min="0.25" step="any" value={servings} onChange={event => { setError(''); setServings(event.target.value); }} onBlur={saveServings} /></label><label>Flyt til<select value={meal.day} onChange={event => move(event.target.value)}>{days.map((name, i) => <option value={addDays(week, i)} key={name}>{name}</option>)}</select></label></div>
        {error && <div className="message error" role="alert">{error}</div>}
        <div className="meal-detail-columns"><section><h3>Ingredienser</h3>{ingredients.length ? <ul className="detail-ingredients">{ingredients.map((ingredient, index) => <li key={index}><span>{ingredient.name}</span><span>{ingredient.amount > 0 ? `${formatAmount(ingredient.amount)}${ingredient.unit ? ` ${ingredient.unit}` : ''}` : 'Efter behov'}</span></li>)}</ul> : <p>Der er ikke tilføjet ingredienser til opskriften.</p>}</section><section><h3>Sådan gør du</h3><p className="meal-instructions">{recipe.instructions || 'Der er ikke tilføjet en fremgangsmåde til opskriften.'}</p>{source && <a className="meal-source" href={source} target="_blank" rel="noreferrer">Åbn original opskrift ↗</a>}</section></div>
        <div className="meal-dialog-footer"><button type="button" className="meal-remove" disabled={saving} onClick={remove}>{saving ? 'Fjerner …' : 'Fjern fra madplan'}</button><button type="button" onClick={() => setOpen(false)}>Luk</button></div>
      </div>
    </div>}
  </>;
}
