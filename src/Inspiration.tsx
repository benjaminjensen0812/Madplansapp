import { useEffect, useRef, useState } from 'react';
import { addDays, days, formatAmount, parseIngredient, type Ingredient } from './model';
import { type InspirationRecipe } from './inspirationData';
import { excludePrevious, randomBatch, randomUnseenBatch } from './randomInspiration';

type Props = { week: string; accessToken: string; onAdd: (recipe: InspirationRecipe, day: string) => Promise<void> };
type FeedRecipe = Omit<InspirationRecipe, 'ingredients' | 'servings' | 'description'> & { ingredientLines: string[]; servings: number | null };

export function Inspiration({ week, accessToken, onAdd }: Props) {
  const [selected, setSelected] = useState<InspirationRecipe | null>(null);
  const [external, setExternal] = useState<InspirationRecipe[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedError, setFeedError] = useState('');
  const [retry, setRetry] = useState(0);
  const [batch, setBatch] = useState(() => randomBatch(null));
  const requestedBatches = useRef<number[]>([batch]);
  const [allShown, setAllShown] = useState(false);
  const previousRecipes = useRef<InspirationRecipe[]>([]);
  const previousBatch = useRef<number | null>(null);
  const [day, setDay] = useState(week);
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [portions, setPortions] = useState('');
  const [adding, setAdding] = useState(false);
  const [feedback, setFeedback] = useState('');
  const closeRef = useRef<HTMLButtonElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  const addingRef = useRef(adding);
  addingRef.current = adding;

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setFeedError('');
    fetch(`/api/inspiration?batch=${batch}`,  { headers: { Authorization: `Bearer ${accessToken}` }, signal: controller.signal })
      .then(async response => { if (!response.ok) throw new Error('Inspiration kunne ikke hentes lige nu'); return response.json(); })
      .then(data => {
        if (!Array.isArray(data.recipes)) throw new Error('Ugyldigt svar');
        const mapped: InspirationRecipe[] = data.recipes.map((recipe: FeedRecipe) => ({
          ...recipe, description: '', servings: recipe.servings ?? 0, needsPortions: !recipe.servings,
          ingredients: recipe.ingredientLines.map(line => parseIngredient(line))
        }));
        const sameBatch = previousBatch.current === batch;
        const fresh = sameBatch ? mapped : excludePrevious(mapped, previousRecipes.current);
        if (!fresh.length) throw new Error('Ingen nye retter i dette udvalg');
        if (!sameBatch) previousRecipes.current = [...previousRecipes.current, ...fresh];
        previousBatch.current = batch;
        const batchIds = new Set(mapped.map(recipe => recipe.id));
        setExternal(current => sameBatch ? [...current.filter(recipe => !batchIds.has(recipe.id)), ...mapped] : [...current, ...fresh]);
      })
      .catch(error => { if (error.name !== 'AbortError') { setFeedError('Inspiration kunne ikke hentes lige nu.'); } })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [accessToken, retry, batch]);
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

  function openRecipe(recipe: InspirationRecipe) {
    setFeedback(''); setDay(week); setIngredients(recipe.ingredients.map(item => ({ ...item })));
    setPortions(recipe.needsPortions ? '' : String(recipe.servings)); setSelected(recipe);
  }
  function showMoreRecipes() {
    const next = randomUnseenBatch(requestedBatches.current);
    if (next === null) { setAllShown(true); return; }
    requestedBatches.current = [...requestedBatches.current, next];
    setAllShown(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setBatch(next);
  }
  function updateIngredient(index: number, patch: Partial<Ingredient>) {
    setIngredients(current => current.map((item, i) => i === index ? { ...item, ...patch } : item));
  }
  async function addSelected() {
    if (!selected || adding) return;
    const count = Number(portions);
    if (!Number.isFinite(count) || count < 0.25) { setFeedback('Angiv, hvor mange portioner hele opskriften giver.'); return; }
    if (ingredients.some(item => !item.name.trim() || !Number.isFinite(item.amount) || item.amount < 0)) { setFeedback('Kontrollér ingrediensernes navne og mængder.'); return; }
    setAdding(true); setFeedback('');
    try {
      await onAdd({ ...selected, servings: count, ingredients }, day);
      setSelected(null); setFeedback(`${selected.name} er tilføjet til ${days.find((_, i) => addDays(week, i) === day)?.toLocaleLowerCase('da')}`);
    } catch { setFeedback('Retten kunne ikke tilføjes. Kontrollér forbindelsen, og prøv igen.'); }
    finally { setAdding(false); }
  }
  function cards(recipes: InspirationRecipe[]) {
    return <div className="inspiration-grid">{recipes.map(recipe => <article className="inspiration-card" key={recipe.id}>
      <button className="inspiration-image-button" onClick={() => openRecipe(recipe)} aria-label={`Se opskrift på ${recipe.name}`}>
        <img src={recipe.image} alt={recipe.name} loading="lazy" referrerPolicy="no-referrer" />
      </button>
      <div className="inspiration-card-body"><div className="inspiration-meta"><span>{recipe.category}</span>{recipe.minutes > 0 && <span>{recipe.minutes} min</span>}</div>
        <h2>{recipe.name}</h2><p>{recipe.sourceName ? `Opskrift fra ${recipe.sourceName}` : recipe.description}</p>
        <button className="inspiration-open" onClick={() => openRecipe(recipe)}>Se opskrift <span aria-hidden="true">↗</span></button>
      </div>
    </article>)}</div>;
  }
  return <section className="inspiration-page" aria-label="Opskriftsinspiration">
    {feedback && !selected && <div className="message" role="status">{feedback}<button onClick={() => setFeedback('')} aria-label="Luk besked">×</button></div>}
    <div className="inspiration-intro"><span className="section-kicker">Aftensmad fra flere kilder</span><p>Tilfældige opskrifter fra <a href="https://mummum.dk/" target="_blank" rel="noreferrer">Mummum</a>, <a href="https://www.arla.dk/opskrifter/inspiration/aftensmad/" target="_blank" rel="noreferrer">Arla</a> og <a href="https://www.valdemarsro.dk/aftensmad/" target="_blank" rel="noreferrer">Valdemarsro</a>.</p></div>
    {loading && <p className="empty" role="status">{external.length ? 'Henter flere opskrifter …' : 'Henter inspiration …'}</p>}
    {feedError && <div className="feed-error" role="status"><p>{feedError}</p><button onClick={() => setRetry(value => value + 1)}>Prøv igen</button></div>}
    {external.length > 0 && cards(external)}
    {!feedError && !allShown && <div className="inspiration-more"><button disabled={loading} onClick={showMoreRecipes}>{loading ? 'Henter flere …' : 'Vis flere opskrifter'}</button></div>}
    {allShown && <p className="empty" role="status">Du har set alle de tilgængelige udvalg.</p>}
    {selected && <div className="overlay inspiration-overlay" onMouseDown={event => { if (event.target === event.currentTarget && !adding) setSelected(null); }}>
      <div className="dialog inspiration-dialog" role="dialog" aria-modal="true" aria-labelledby="inspiration-title">
        <div className="inspiration-detail-image"><img src={selected.image} alt="" referrerPolicy="no-referrer" /><button ref={closeRef} className="close-detail" aria-label="Luk opskrift" onClick={() => setSelected(null)} disabled={adding}>×</button></div>
        <div className="inspiration-detail-content">
          <div className="inspiration-meta"><span>{selected.category}</span><span>{selected.minutes > 0 ? `${selected.minutes} min · ` : ''}{selected.yieldText || `${formatAmount(selected.servings)} portioner`}</span></div>
          <h2 id="inspiration-title">{selected.name}</h2>
          {selected.source ? <p className="detail-description">Opskrift og billede fra <a href={selected.source} target="_blank" rel="noreferrer">{selected.sourceName} · Åbn original opskrift ↗</a></p> : <p className="detail-description">{selected.description}</p>}
          {selected.source && <p className="review-note">Kontrollér ingredienserne og angiv, hvor mange portioner hele opskriften giver, inden du tilføjer den.</p>}
          <div className="detail-columns"><section><h3>Ingredienser</h3>{selected.source ? <div className="review-ingredients">{ingredients.map((item, i) => <div className="review-row" key={i}><input aria-label={`Mængde for ingrediens ${i+1}`} type="number" min="0" step="any" value={item.amount} onChange={event => updateIngredient(i, {amount:Number(event.target.value)})}/><input aria-label={`Enhed for ingrediens ${i+1}`} placeholder="Enhed" value={item.unit} onChange={event => updateIngredient(i,{unit:event.target.value})}/><input aria-label={`Navn på ingrediens ${i+1}`} value={item.name} onChange={event => updateIngredient(i,{name:event.target.value})}/></div>)}</div> : <ul className="detail-ingredients">{ingredients.map((ingredient, i) => <li key={i}><span>{ingredient.name}</span><span>{formatAmount(ingredient.amount)} {ingredient.unit}</span></li>)}</ul>}</section>
          <section><h3>Sådan gør du</h3><p>{selected.instructions || 'Se fremgangsmåden i den originale opskrift.'}</p></section></div>
          {feedback && <div className="message error" role="alert">{feedback}</div>}
          <div className="detail-add">{selected.source && <label>Portioner for hele opskriften<input type="number" min="0.25" step="0.25" value={portions} onChange={event => setPortions(event.target.value)} placeholder="Antal" /></label>}<label>Vælg dag<select value={day} onChange={event => setDay(event.target.value)}>{days.map((name, i) => <option value={addDays(week, i)} key={name}>{name}</option>)}</select></label><button className="primary" disabled={adding} onClick={addSelected}>{adding ? 'Tilføjer …' : 'Tilføj til madplan'}</button></div>
        </div>
      </div>
    </div>}
  </section>;
}
