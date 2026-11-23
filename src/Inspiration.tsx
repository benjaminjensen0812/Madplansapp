import { useEffect, useRef, useState } from 'react';
import { addDays, days, formatAmount } from './model';
import { inspirationRecipes, type InspirationRecipe } from './inspirationData';

type Props = { week: string; onAdd: (recipe: InspirationRecipe, day: string) => Promise<void> };

export function Inspiration({ week, onAdd }: Props) {
  const [selected, setSelected] = useState<InspirationRecipe | null>(null);
  const [day, setDay] = useState(week);
  const [adding, setAdding] = useState(false);
  const [feedback, setFeedback] = useState('');
  const closeRef = useRef<HTMLButtonElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  const addingRef = useRef(adding);
  addingRef.current = adding;

  useEffect(() => { setDay(week); }, [week]);
  useEffect(() => {
    if (!selected) return;
    previousFocus.current = document.activeElement as HTMLElement;
    closeRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !addingRef.current) setSelected(null);
      if (event.key === 'Tab') {
        const dialog = closeRef.current?.closest('[role="dialog"]');
        const focusable = Array.from(dialog?.querySelectorAll<HTMLElement>('button:not(:disabled), select:not(:disabled), input:not(:disabled), a[href]') ?? []);
        if (!focusable.length) return;
        if (event.shiftKey && document.activeElement === focusable[0]) { event.preventDefault(); focusable[focusable.length - 1].focus(); }
        else if (!event.shiftKey && document.activeElement === focusable[focusable.length - 1]) { event.preventDefault(); focusable[0].focus(); }
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => { document.removeEventListener('keydown', onKeyDown); previousFocus.current?.focus(); };
  }, [selected]);

  async function addSelected() {
    if (!selected || adding) return;
    setAdding(true); setFeedback('');
    try { await onAdd(selected, day); setSelected(null); setFeedback(`${selected.name} er tilføjet til ${days.find((_, i) => addDays(week, i) === day)?.toLocaleLowerCase('da')}`); }
    catch { setFeedback('Retten kunne ikke tilføjes. Kontrollér forbindelsen, og prøv igen.'); }
    finally { setAdding(false); }
  }

  return <section className="inspiration-page" aria-label="Opskriftsinspiration">
    {feedback && !selected && <div className="message" role="status">{feedback}<button onClick={() => setFeedback('')} aria-label="Luk besked">×</button></div>}
    <div className="inspiration-intro"><span className="section-kicker">Lidt godt til ugen</span><p>Enkle idéer til dage, hvor det er rart med lidt inspiration.</p></div>
    <div className="inspiration-grid">
      {inspirationRecipes.map(recipe => <article className="inspiration-card" key={recipe.id}>
        <button className="inspiration-image-button" onClick={() => { setFeedback(''); setDay(week); setSelected(recipe); }} aria-label={`Se opskrift på ${recipe.name}`}>
          <img src={recipe.image} alt={recipe.name} loading="lazy" />
        </button>
        <div className="inspiration-card-body">
          <div className="inspiration-meta"><span>{recipe.category}</span><span>{recipe.minutes} min</span></div>
          <h2>{recipe.name}</h2><p>{recipe.description}</p>
          <button className="inspiration-open" onClick={() => { setFeedback(''); setDay(week); setSelected(recipe); }}>Se opskrift <span aria-hidden="true">↗</span></button>
        </div>
      </article>)}
    </div>
    {selected && <div className="overlay inspiration-overlay" onMouseDown={event => { if (event.target === event.currentTarget && !adding) setSelected(null); }}>
      <div className="dialog inspiration-dialog" role="dialog" aria-modal="true" aria-labelledby="inspiration-title">
        <div className="inspiration-detail-image"><img src={selected.image} alt="" /><button ref={closeRef} className="close-detail" aria-label="Luk opskrift" onClick={() => setSelected(null)} disabled={adding}>×</button></div>
        <div className="inspiration-detail-content">
          <div className="inspiration-meta"><span>{selected.category}</span><span>{selected.minutes} min · {formatAmount(selected.servings)} portioner</span></div>
          <h2 id="inspiration-title">{selected.name}</h2><p className="detail-description">{selected.description}</p>
          <div className="detail-columns"><section><h3>Ingredienser</h3><ul className="detail-ingredients">{selected.ingredients.map((ingredient, i) => <li key={i}><span>{ingredient.name}</span><span>{formatAmount(ingredient.amount)} {ingredient.unit}</span></li>)}</ul></section>
          <section><h3>Sådan gør du</h3><p>{selected.instructions}</p></section></div>
          {feedback && <div className="message error" role="alert">{feedback}</div>}
          <div className="detail-add"><label>Vælg dag<select value={day} onChange={event => setDay(event.target.value)}>{days.map((name, i) => <option value={addDays(week, i)} key={name}>{name}</option>)}</select></label><button className="primary" disabled={adding} onClick={addSelected}>{adding ? 'Tilføjer …' : 'Tilføj til madplan'}</button></div>
        </div>
      </div>
    </div>}
  </section>;
}
