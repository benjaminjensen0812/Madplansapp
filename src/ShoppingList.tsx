import { useRef, useState, type FormEvent } from 'react';
import { addDays, calculateShopping, days, formatAmount, type ManualItem, type Meal, type Pantry, type Recipe } from './model';
import './shopping.css';

type Props = {
 week: string;
 meals: Meal[];
 recipes: Recipe[];
 pantry: Pantry[];
 manual: ManualItem[];
 onPantrySave: (item: Pick<Pantry, 'item_key' | 'amount' | 'checked' | 'checked_required'>) => Promise<boolean>;
 onManualAdd: (name: string) => Promise<boolean>;
 onManualCheck: (id: string, checked: boolean) => Promise<boolean>;
 onManualRemove: (id: string) => Promise<boolean>;
};

function ShoppingCheck({ name, checked, onChange }: {
 name: string;
 checked: boolean;
 onChange: (checked: boolean) => Promise<boolean>;
}) {
 const [pending, setPending] = useState<boolean | null>(null);
 return <label className="shopping-check">
  <input type="checkbox" checked={pending ?? checked} aria-disabled={pending !== null}
   onChange={async event => {
    if (pending !== null) return;
    const next = event.target.checked;
    setPending(next);
    try { await onChange(next); }
    finally { setPending(null); }
   }} />
  <span className="shopping-check-box" aria-hidden="true" />
  <span className="shopping-item-name"><span className="sr-only">Købt: </span>{name}</span>
 </label>;
}

function PantryEditor({ name, amount, unit, onSave, onClose }: {
 name: string;
 amount: number;
 unit: string;
 onSave: (amount: number) => Promise<boolean>;
 onClose: () => void;
}) {
 const [value, setValue] = useState(amount ? String(amount).replace('.', ',') : '');
 const [saving, setSaving] = useState(false);
 const [error, setError] = useState('');

 async function save(event: FormEvent) {
  event.preventDefault();
  if (saving) return;
  const text = value.trim();
  const next = Number(text.replace(',', '.'));
  if (!/^\d+(?:[.,]\d+)?$/.test(text) || !Number.isFinite(next)) {
   setError('Skriv en mængde på 0 eller derover.');
   return;
  }
  setError('');
  setSaving(true);
  const ok = next === amount || await onSave(next);
  setSaving(false);
  if (ok) onClose();
  else setError('Mængden kunne ikke gemmes. Prøv igen.');
 }

 return <form className="shopping-pantry-editor" onSubmit={save}>
  <label>
   <span>Mængde hjemme<span className="sr-only"> for {name}</span>{unit && ` (${unit})`}</span>
   <input type="text" inputMode="decimal" value={value} onChange={event => setValue(event.target.value)} aria-invalid={Boolean(error)} />
  </label>
  {error && <p role="alert">{error}</p>}
  <div className="shopping-pantry-actions">
   <button type="submit" className="primary" disabled={saving}>{saving ? 'Gemmer …' : 'Gem'}</button>
   <button type="button" disabled={saving} onClick={onClose}>Annullér</button>
  </div>
 </form>;
}

export function ShoppingList({ week, meals, recipes, pantry, manual, onPantrySave, onManualAdd, onManualCheck, onManualRemove }: Props) {
 const [editingKey, setEditingKey] = useState<string | null>(null);
 const pantryToggle = useRef<{ id: string; button: HTMLButtonElement } | null>(null);
 const [manualName, setManualName] = useState('');
 const [adding, setAdding] = useState(false);
 const totals = new Map(calculateShopping(meals, recipes).map(item => [item.key, item.required]));
 const pantryByKey = new Map(pantry.map(item => [item.item_key, item]));
 const mealsWithItems = meals.map(meal => ({ meal, items: calculateShopping([meal], recipes) }));
 const groups = days.map((name, index) => {
  const date = addDays(week, index);
  const items = mealsWithItems.filter(({ meal }) => meal.day === date)
   .flatMap(({ meal, items }) => items.map(item => ({ item, id: `${meal.id}-${item.key}` })));
  return { name, date, items };
 }).filter(day => day.items.length);

 async function addItem(event: FormEvent) {
  event.preventDefault();
  const name = manualName.trim();
  if (!name || adding) return;
  setAdding(true);
  if (await onManualAdd(name)) setManualName('');
  setAdding(false);
 }

 return <div className="shopping">
  <section aria-labelledby="shopping-meals-heading">
   <h2 id="shopping-meals-heading">Varer fra madplanen</h2>
   {groups.length ? <p className="shopping-hint">Åbn en dag, og tryk på varen, når den er købt.</p> :
    <p className="shopping-hint">Tilføj en ret til madplanen for at se ingredienserne her.</p>}
   <div className="shopping-days">
    {groups.map(day => <details className="shopping-day" key={day.date}>
     <summary>
      <strong>{day.name}</strong>
      <span className="shopping-day-count">{day.items.length} {day.items.length === 1 ? 'vare' : 'varer'}</span>
     </summary>
     <ul className="shopping-items">
      {day.items.map(({ item, id }) => {
       const state = pantryByKey.get(item.key);
       const have = state?.amount || 0;
       const missing = Math.max(0, item.required - have);
       const weeklyMissing = Math.max(0, (totals.get(item.key) || 0) - have);
       const checked = Boolean(state?.checked && state.checked_required >= weeklyMissing - 0.000001);
       const save = (patch: Partial<Pantry>) => onPantrySave({
        item_key: item.key, amount: have, checked, checked_required: state?.checked_required || 0, ...patch
       });
       const editing = editingKey === id;
       return <li className="shopping-item" key={id} data-checked={checked}>
        <ShoppingCheck name={item.name} checked={checked}
         onChange={next => save({ checked: next, checked_required: next ? weeklyMissing : 0 })} />
        <div className="shopping-quantity">
         {item.required > 0 || checked
          ? <><span>Mangler</span><strong>{formatAmount(checked ? 0 : missing)}{item.unit && ` ${item.unit}`}</strong></>
          : <span>Mængde ikke angivet</span>}
        </div>
        <button type="button" className="shopping-pantry-toggle" aria-expanded={editing}
         aria-label={have > 0 ? `Ret mængde hjemme for ${item.name}` : `Angiv mængde hjemme for ${item.name}`}
         onClick={event => {
          pantryToggle.current = editing ? null : { id, button: event.currentTarget };
          setEditingKey(editing ? null : id);
         }}>
         {have > 0 ? `Har ${formatAmount(have)}${item.unit ? ` ${item.unit}` : ''} · Ret` : 'Angiv, hvad I har'}
        </button>
        {editing && <PantryEditor name={item.name} amount={have} unit={item.unit}
         onSave={amount => save({ amount })} onClose={() => {
          setEditingKey(current => current === id ? null : current);
          if (pantryToggle.current?.id === id) pantryToggle.current.button.focus();
         }} />}
       </li>;
      })}
     </ul>
    </details>)}
   </div>
  </section>

  <section className="shopping-manual" aria-labelledby="shopping-manual-heading">
   <h2 id="shopping-manual-heading">Andre varer</h2>
   <form className="shopping-add" onSubmit={addItem}>
    <label htmlFor="shopping-manual-item">Varens navn</label>
    <input id="shopping-manual-item" placeholder="Fx mælk" value={manualName} onChange={event => setManualName(event.target.value)} required />
    <button className="primary" disabled={adding}>{adding ? 'Tilføjer …' : 'Tilføj'}</button>
   </form>
   {manual.length > 0 && <ul className="shopping-items shopping-manual-items">
    {manual.map(item => <li className="shopping-manual-item" key={item.id} data-checked={item.checked}>
     <ShoppingCheck name={item.name} checked={item.checked} onChange={checked => onManualCheck(item.id, checked)} />
     <button type="button" className="shopping-remove" aria-label={`Fjern ${item.name}`}
      onClick={() => void onManualRemove(item.id)}>Fjern</button>
    </li>)}
   </ul>}
  </section>
 </div>;
}
