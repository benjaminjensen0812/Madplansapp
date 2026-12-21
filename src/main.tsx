import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { createClient, type Session } from '@supabase/supabase-js';
import { addDays, calculateShopping, days, formatAmount, monday, parseIngredient, scaleIngredients, type Ingredient, type Recipe, type Meal, type Pantry, type ManualItem } from './model';
import { Inspiration } from './Inspiration';
import { PlannedMeal } from './PlannedMeal';
import { type InspirationRecipe } from './inspirationData';
import { addInspirationMeal } from './inspirationService';
import './style.css';
const url=import.meta.env.VITE_SUPABASE_URL, key=import.meta.env.VITE_SUPABASE_ANON_KEY;
const db = url && key ? createClient(url,key) : null;
const emptyRecipe = {name:'', category:'', minutes:30, servings:4, ingredients:[] as Ingredient[], instructions:'', source:''};
function ServingsInput({ value, onChange }: { value: number; onChange: (value: number) => void }) {
 const [text, setText] = useState(String(value));
 useEffect(() => { setText(String(value)); }, [value]);
 return <input type="number" min="0.25" step="0.25" required value={text} onChange={e => { const next = e.target.value; setText(next); const amount = Number(next); if (next !== '' && Number.isFinite(amount) && amount >= 0.25) onChange(amount); }} onBlur={() => { if (!text || Number(text) < 0.25) setText(String(value)); }} />;
}
function startRecipeDrag(event: React.DragEvent<HTMLElement>, recipe: Recipe) {
 event.dataTransfer.effectAllowed = 'copy';
 event.dataTransfer.setData('recipe', recipe.id);
 const ghost = document.createElement('div');
 ghost.setAttribute('aria-hidden', 'true');
 Object.assign(ghost.style, { position: 'absolute', top: '-1000px', left: '-1000px', width: '250px', padding: '16px 18px', border: '1px solid #dce8d8', borderRadius: '16px', background: '#fffefa', color: '#29392d', boxShadow: '0 14px 36px rgba(40,55,42,.2)', font: '600 15px -apple-system,BlinkMacSystemFont,sans-serif' });
 const kicker = document.createElement('span'); kicker.textContent = recipe.category || 'Opskrift';
 Object.assign(kicker.style, { display: 'block', marginBottom: '8px', color: '#66816a', fontSize: '11px', fontWeight: '600' });
 const title = document.createElement('strong'); title.textContent = recipe.name;
 Object.assign(title.style, { display: 'block', lineHeight: '1.35' });
 const hint = document.createElement('span'); hint.textContent = 'Slip på en ugedag';
 Object.assign(hint.style, { display: 'block', marginTop: '10px', color: '#6e766b', fontSize: '12px', fontWeight: '400' });
 ghost.append(kicker, title, hint); document.body.append(ghost);
 event.dataTransfer.setDragImage(ghost, 28, 24);
 window.setTimeout(() => ghost.remove(), 0);
 event.currentTarget.classList.add('is-dragging');
}
function App(){
 const [session,setSession]=useState<Session|null>(null), [ready,setReady]=useState(false), [family,setFamily]=useState(''), [familyName,setFamilyName]=useState(''), [invite,setInvite]=useState(''), [isOwner,setIsOwner]=useState(false), [hasFamilyCode,setHasFamilyCode]=useState(false);
 const [email,setEmail]=useState(''), [password,setPassword]=useState(''), [authMode,setAuthMode]=useState<'login'|'signup'|'reset'>('login'), [familyInput,setFamilyInput]=useState(''), [accessCode,setAccessCode]=useState(''), [guestAccess,setGuestAccess]=useState(false), [newFamilyCode,setNewFamilyCode]=useState('');
 const [week,setWeek]=useState(monday()), [tab,setTab]=useState<'plan'|'shopping'|'inspiration'>('plan'), [recipes,setRecipes]=useState<Recipe[]>([]), [meals,setMeals]=useState<Meal[]>([]), [pantry,setPantry]=useState<Pantry[]>([]), [manual,setManual]=useState<ManualItem[]>([]);
 const currentView=useRef({family,week}); currentView.current={family,week};
 const [search,setSearch]=useState(''), [category,setCategory]=useState(''), [time,setTime]=useState(''), [error,setError]=useState(''), [notice,setNotice]=useState(''), [busy,setBusy]=useState(false), [recovering,setRecovering]=useState(false), [newPassword,setNewPassword]=useState('');
 const [editor,setEditor]=useState<(typeof emptyRecipe & {id?: string})|null>(null), [importUrl,setImportUrl]=useState(''), [manualName,setManualName]=useState(''), [editingPantryKey,setEditingPantryKey]=useState<string|null>(null);
 const userId = session?.user.id;
 const [membershipCheck, setMembershipCheck] = useState<{userId: string; error: string} | null>(null);
 const [membershipRetry, retryMembership] = useState(0);
 useEffect(()=>{if(!db){setReady(true);return} db.auth.getSession().then(({data})=>{setSession(data.session);setReady(true)}); const {data}=db.auth.onAuthStateChange((event,s)=>{setSession(s);if(event==='PASSWORD_RECOVERY')setRecovering(true)}); return ()=>data.subscription.unsubscribe()},[]);
 useEffect(() => {
  setFamily('');
  setIsOwner(false);
  if (!db || !userId) {
   setMembershipCheck(null);
   return;
  }
  const controller = new AbortController();
  void db.from('members').select('family_id,is_owner').eq('user_id', userId)
   .abortSignal(controller.signal).maybeSingle().then(({data, error}) => {
    if (controller.signal.aborted) return;
    if (error) {
     const needsMigration = ['42703', 'PGRST204'].includes(error.code) && error.message.includes('is_owner');
     setMembershipCheck({
      userId,
      error: needsMigration
       ? 'Databasen mangler opdateringen til gæsteadgang. Kør migrate-family-guest-access.sql i Supabase, og prøv igen.'
       : 'Vi kunne ikke slå dit familiemedlemskab op. Prøv igen om lidt.',
     });
     return;
    }
    if (data) {
     setFamily(data.family_id);
     setIsOwner(data.is_owner);
    }
    setMembershipCheck({userId, error: ''});
   });
  return () => controller.abort();
 }, [userId, membershipRetry]);
 async function load(){if(!db||!family)return; const results=await Promise.all([db.from('recipes').select('*').eq('family_id',family).order('created_at'),db.from('meals').select('*').eq('family_id',family).gte('day',week).lte('day',addDays(week,6)),db.from('pantry').select('*').eq('family_id',family).eq('week',week),db.from('manual_items').select('*').eq('family_id',family).eq('week',week).order('created_at'),db.rpc('family_info')]); if(currentView.current.family!==family||currentView.current.week!==week)return; const problem=results.find(x=>x.error)?.error; if(problem){setError(problem.message);return} const loadedRecipes=results[0].data||[], loadedMeals=results[1].data||[], loadedPantry=results[2].data||[]; const calculated=calculateShopping(loadedMeals,loadedRecipes); for(const p of loadedPantry){const item=calculated.find(i=>i.key===p.item_key); if(item && p.checked && Math.max(0,item.required-p.amount)>p.checked_required+0.000001){p.checked=false;void db.from('pantry').update({checked:false}).eq('family_id',family).eq('week',week).eq('item_key',p.item_key).then(({error})=>{if(error)setError(error.message)})}} setRecipes(loadedRecipes);setMeals(loadedMeals);setPantry(loadedPantry);setManual(results[3].data||[]); const info=results[4].data?.[0];if(info){setFamilyName(info.name);setInvite(info.invite_code);setIsOwner(!!info.is_owner);setHasFamilyCode(!!info.has_family_code)}else{setFamily('');setRecipes([]);setMeals([]);setPantry([]);setManual([])} }
 useEffect(()=>{if(!db||!family)return; load(); const channel=db.channel('family-'+family+'-'+week).on('postgres_changes',{event:'*',schema:'public',table:'recipes',filter:`family_id=eq.${family}`},()=>load()).on('postgres_changes',{event:'*',schema:'public',table:'meals',filter:`family_id=eq.${family}`},()=>load()).on('postgres_changes',{event:'*',schema:'public',table:'pantry',filter:`family_id=eq.${family}`},()=>load()).on('postgres_changes',{event:'*',schema:'public',table:'manual_items',filter:`family_id=eq.${family}`},()=>load()).subscribe(); const interval=window.setInterval(()=>load(),15000); const refresh=()=>load(); window.addEventListener('focus',refresh);return ()=>{window.clearInterval(interval);window.removeEventListener('focus',refresh);db?.removeChannel(channel)}},[family,week]);
 async function action(fn:()=>PromiseLike<{error: {message:string}|null}>) {
  setError('');
  try {
   const {error} = await fn();
   if (error) { setError(error.message); return false; }
   await load();
   return true;
  } catch (e) {
   setError(e instanceof Error ? e.message : String((e as {message?:string})?.message || e));
   return false;
  }
 }
 async function auth(e:React.FormEvent) {
  e.preventDefault();
  if (!db) return;
  setBusy(true); setError(''); setNotice('');
  try {
   const result = authMode === 'reset' ? await db.auth.resetPasswordForEmail(email,{redirectTo:location.origin}) : authMode === 'login' ? await db.auth.signInWithPassword({email,password}) : await db.auth.signUp({email,password});
   if (result.error) { setError(result.error.message); return; }
   if (authMode === 'reset') setNotice('Hvis adressen findes, modtager du et link til at nulstille adgangskoden');
   else if (authMode === 'signup' && (!('session' in result.data) || !result.data.session)) setNotice('Tjek din e-mail, og bekræft din konto før du logger ind');
  } catch (e) {
   setError((e as Error).message);
  } finally {
   setBusy(false);
  }
 }
 async function joinAsGuest(e:React.FormEvent){e.preventDefault();if(!db)return;setBusy(true);setError('');try{let activeSession=session;if(!activeSession){const result=await db.auth.signInAnonymously();if(result.error)throw result.error;activeSession=result.data.session}if(!activeSession)throw new Error('Gæsteadgangen kunne ikke startes');const {data,error}=await db.rpc('join_family',{invite_code:familyInput.trim(),family_code:accessCode.trim()});if(error)throw error;setFamily(data);setGuestAccess(false)}catch(e){setError((e as Error).message)}finally{setBusy(false)}}
 async function familyAction(e:React.FormEvent){e.preventDefault();if(!db)return;setBusy(true);setError('');try{const {data,error}=await db.rpc('create_family',{family_name:familyInput});if(error)throw error;setFamily(data)}catch(e){setError((e as Error).message)}finally{setBusy(false)}}
 async function saveFamilyCode(e:React.FormEvent){e.preventDefault();if(!db)return;if(newFamilyCode.trim().length<12){setError('Familiekoden skal være på mindst 12 tegn');return}if(hasFamilyCode&&!confirm('Skift familiekoden? Alle andre familiemedlemmers adgang lukkes, indtil de indtaster de nye koder.'))return;if(await action(()=>db!.rpc('set_family_code',{new_code:newFamilyCode.trim()}))){setHasFamilyCode(true);setNewFamilyCode('');setNotice('Familiekoden er ændret. Gæsteadgange er lukket, og gæster skal indtaste de nye koder.')}}
 async function rotateInviteCode(){if(!db||!confirm('Skift invitationskoden? Alle andre familiemedlemmers adgang lukkes, indtil de indtaster de nye koder.'))return;setBusy(true);setError('');const {data,error}=await db.rpc('rotate_invite_code');setBusy(false);if(error)setError(error.message);else{setInvite(data);setNotice('Invitationskoden er ændret. Gæsteadgange er lukket, og gæster skal indtaste de nye koder.')}}
 async function saveRecipe(e:React.FormEvent){e.preventDefault();if(!db||!editor)return;const {id,...values}=editor; if(values.ingredients.some(i=>!i.name.trim()||i.amount<0)){setError('Udfyld ingrediensernes navne og gyldige mængder');return} if(await action(()=>id?db!.from('recipes').update(values).eq('id',id):db!.from('recipes').insert({...values,family_id:family})))setEditor(null)}
 async function importRecipe() {
  if (!importUrl) return;
  setBusy(true); setError('');
  const showImportError = (message: string) => {
   setError(message + ' Du kan indtaste opskriften manuelt.');
   setEditor({...emptyRecipe,source:importUrl});
  };
  try {
   const response = await fetch('/api/import',{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${session?.access_token}`},body:JSON.stringify({url:importUrl})});
   const data = await response.json();
   if (!response.ok) { showImportError(data.error || 'Importen lykkedes ikke.'); return; }
   setEditor({...emptyRecipe,name:data.name,category:data.category,minutes:data.minutes,servings:data.servings,instructions:data.instructions,ingredients:(data.ingredientLines||[]).map((line:string)=>parseIngredient(line)),source:importUrl});
   setNotice('Kontrollér de importerede oplysninger, før du gemmer');
  } catch (e) {
   showImportError((e as Error).message);
  } finally {
   setBusy(false);
  }
 }
 function updateIngredient(index:number,patch:Partial<Ingredient>){if(!editor)return;setEditor({...editor,ingredients:editor.ingredients.map((item,i)=>i===index?{...item,...patch}:item)})}
 async function addMeal(recipe:Recipe,day:string){await action(()=>db!.from('meals').insert({family_id:family,recipe_id:recipe.id,day,servings:recipe.servings}))}
 async function addInspiration(recipe: InspirationRecipe, day: string) {
  if (!db || !family) throw new Error('Mangler familie');
  const client = db;
  await addInspirationMeal({
   async findRecipe(id, familyId) {
    const result = await client.from('recipes').select('servings').eq('id', id).eq('family_id', familyId).maybeSingle();
    if (result.error) throw result.error;
    return result.data;
   },
   async createRecipe(copy) {
    const result = await client.from('recipes').insert(copy);
    if (result.error?.code === '23505') return 'exists';
    if (result.error) throw result.error;
    return 'created';
   },
   async addMeal(meal) {
    const result = await client.from('meals').insert(meal);
    if (result.error) throw result.error;
   }
  }, family, recipe, day);
  await load();
 }

 const shopping=calculateShopping(meals,recipes); const mealShopping=meals.map(meal=>({meal,recipe:recipes.find(recipe=>recipe.id===meal.recipe_id),items:calculateShopping([meal],recipes)})).filter((entry):entry is {meal:Meal;recipe:Recipe;items:ReturnType<typeof calculateShopping>}=>!!entry.recipe).sort((a,b)=>a.meal.day.localeCompare(b.meal.day)); const shoppingByDay=days.map((name,index)=>({name,date:addDays(week,index),entries:mealShopping.filter(entry=>entry.meal.day===addDays(week,index))})); const categories=[...new Set(recipes.map(r=>r.category).filter(Boolean))].sort(); const filtered=recipes.filter(r=>r.name.toLocaleLowerCase('da').includes(search.toLocaleLowerCase('da'))&&(!category||r.category===category)&&(!time||r.minutes<=Number(time)));
 const banner=<>{error&&<div className="message error" role="alert">{error}<button onClick={()=>setError('')} aria-label="Luk fejl">×</button></div>}{notice&&<div className="message" role="status">{notice}<button onClick={()=>setNotice('')} aria-label="Luk besked">×</button></div>}</>;
 const guestForm=<main className="auth"><div className="brand">madplan<span>.</span></div><section className="auth-card"><p className="eyebrow">Gæsteadgang</p><h1>Adgang med koder</h1><p>Indtast familiens invitationskode og familiekode.</p>{banner}<form onSubmit={joinAsGuest}><label>Invitationskode<input autoComplete="off" required value={familyInput} onChange={e=>setFamilyInput(e.target.value)}/></label><label>Familiekode<input type="password" autoComplete="off" minLength={12} required value={accessCode} onChange={e=>setAccessCode(e.target.value)}/></label><button className="primary" disabled={busy}>{busy?'Kontrollerer koder …':'Få adgang'}</button></form><button className="link" onClick={()=>{if(session?.user.is_anonymous)void db?.auth.signOut();setGuestAccess(false);setFamilyInput('');setAccessCode('')}}>Tilbage til ejerlogin</button></section></main>;
 if(!ready)return <main className="auth"><p>Indlæser …</p></main>;
 if(!db)return <main className="auth"><h1>Madplan</h1><p>Opret en .env.local med Supabase-oplysningerne for at starte appen. Se README for vejledning.</p></main>;
 if(!session){if(guestAccess)return guestForm;return <main className="auth"><div className="brand">madplan<span>.</span></div><section className="auth-card"><p className="eyebrow">Familiens fælles køkken</p><h1>{authMode==='login'?'Ejerlogin':authMode==='signup'?'Opret ejerkonto':'Nulstil adgangskode'}</h1><p>Log ind for at administrere familiens madplan og adgangskoder.</p>{banner}<form onSubmit={auth}><label>E-mail<input type="email" value={email} onChange={e=>setEmail(e.target.value)} required /></label>{authMode!=='reset'&&<label>Adgangskode<input type="password" value={password} onChange={e=>setPassword(e.target.value)} minLength={8} required /></label>}<button className="primary" disabled={busy}>{authMode==='login'?'Log ind':authMode==='signup'?'Opret ejerkonto':'Send link'}</button></form><div className="auth-links"><button className="link" onClick={()=>setAuthMode(authMode==='signup'?'login':'signup')}>{authMode==='signup'?'Har du allerede en konto? Log ind':'Opret ejerkonto'}</button>{authMode==='login'&&<button className="link" onClick={()=>setAuthMode('reset')}>Glemt adgangskode?</button>}{authMode==='reset'&&<button className="link" onClick={()=>setAuthMode('login')}>Tilbage til login</button>}</div><button className="link guest-entry" onClick={()=>setGuestAccess(true)}>Jeg har familiens koder</button></section></main>}
 if(recovering)return <main className="auth"><section className="auth-card"><h1>Vælg ny adgangskode</h1>{banner}<form onSubmit={async e=>{e.preventDefault();const {error}=await db.auth.updateUser({password:newPassword});if(error)setError(error.message);else{setRecovering(false);setNotice('Din adgangskode er ændret')}}}><label>Ny adgangskode<input type="password" minLength={8} required value={newPassword} onChange={e=>setNewPassword(e.target.value)}/></label><button className="primary">Gem adgangskode</button></form></section></main>;
 if (membershipCheck?.userId !== session.user.id) {
  return <main className="auth"><p role="status">Kontrollerer familiemedlemskab …</p></main>;
 }
 if (membershipCheck.error) {
  return <main className="auth">
   <div className="brand">madplan<span>.</span></div>
   <section className="auth-card">
    <h1>Madplanen kunne ikke åbnes</h1>
    <div className="message error" role="alert">{membershipCheck.error}</div>
    <button className="primary" onClick={() => {
     setMembershipCheck(null);
     retryMembership(attempt => attempt + 1);
    }}>Prøv igen</button>
    <button className="link" onClick={() => db.auth.signOut()}>Log ud</button>
   </section>
  </main>;
 }
 if(!family){if(session.user.is_anonymous)return guestForm;return <main className="auth"><div className="brand">madplan<span>.</span></div><section className="auth-card"><h1>Opret jeres familie</h1><p>Giv jeres fælles madplan et navn.</p>{banner}<form onSubmit={familyAction}><label>Familiens navn<input required value={familyInput} onChange={e=>setFamilyInput(e.target.value)}/></label><button className="primary" disabled={busy}>{busy?'Opretter …':'Opret familie'}</button></form><button className="link" onClick={()=>db.auth.signOut()}>Log ud</button></section></main>}
 return <div className="app"><header className="top"><div className="brand">madplan<span>.</span></div><nav aria-label="Hovedmenu"><button aria-current={tab==='plan'?'page':undefined} className={tab==='plan'?'active':''} onClick={()=>setTab('plan')}>Madplan</button><button aria-current={tab==='shopping'?'page':undefined} className={tab==='shopping'?'active':''} onClick={()=>setTab('shopping')}>Indkøbsliste</button><button aria-current={tab==='inspiration'?'page':undefined} className={tab==='inspiration'?'active':''} onClick={()=>setTab('inspiration')}>Inspiration</button></nav><details className="account"><summary>{familyName || 'Familie'}</summary><div>{isOwner?<><p>Invitationskode til nye familiemedlemmer</p><code>{invite}</code><button disabled={busy} onClick={()=>navigator.clipboard.writeText(invite).then(()=>setNotice('Invitationskoden er kopieret')).catch(()=>setError('Koden kunne ikke kopieres'))}>Kopiér invitationskode</button><button disabled={busy} onClick={rotateInviteCode}>Skift invitationskode</button><hr/><p>{hasFamilyCode?'Skift den separate familiekode':'Opret en familiekode, som gæster også skal indtaste'}</p><form className="family-code-form" onSubmit={saveFamilyCode}><label><span className="sr-only">Ny familiekode</span><input type="password" autoComplete="new-password" minLength={12} required placeholder="Ny familiekode · mindst 12 tegn" value={newFamilyCode} onChange={e=>setNewFamilyCode(e.target.value)}/></label><button className="primary" disabled={busy}>{hasFamilyCode?'Skift familiekode':'Gem familiekode'}</button></form><p>{session.user.email}</p><button onClick={()=>db.auth.signOut()}>Log ud</button></>:<><p>Gæsteadgang på denne enhed</p><button onClick={()=>db.auth.signOut()}>Afslut gæsteadgang</button></>}</div></details></header><main className="content">{banner}<div className="page-heading"><div><p className="eyebrow">{familyName}</p><h1>{tab==='plan'?'Ugens madplan':tab==='shopping'?'Indkøbsliste':'Inspiration'}</h1><p>{tab==='plan'?'En god uge begynder med en plan':tab==='shopping'?'Det, I mangler til ugens retter':'Find noget nyt til familiens bord'}</p></div><div className="week-picker"><button aria-label="Forrige uge" onClick={()=>setWeek(addDays(week,-7))}>←</button><span>{new Date(week+'T12:00:00').toLocaleDateString('da-DK',{day:'numeric',month:'short'})} – {new Date(addDays(week,6)+'T12:00:00').toLocaleDateString('da-DK',{day:'numeric',month:'short',year:'numeric'})}</span><button aria-label="Næste uge" onClick={()=>setWeek(addDays(week,7))}>→</button></div></div>
 {tab==='plan'?<><div className="week-grid">{days.map((day,index)=>{const date=addDays(week,index);return <section className="day" key={day} onDragOver={e=>{e.preventDefault();e.currentTarget.classList.add('drag-over')}} onDragLeave={e=>{if(!e.currentTarget.contains(e.relatedTarget as Node|null))e.currentTarget.classList.remove('drag-over')}} onDrop={e=>{e.preventDefault();e.currentTarget.classList.remove('drag-over');const recipe=recipes.find(r=>r.id===e.dataTransfer.getData('recipe'));if(recipe)addMeal(recipe,date);const mealId=e.dataTransfer.getData('meal');if(mealId)action(()=>db.from('meals').update({day:date}).eq('id',mealId))}}><div className="day-title"><strong>{day}</strong><span>{new Date(date+'T12:00:00').getDate()}</span></div>{meals.filter(m=>m.day===date).map(meal=>{const recipe=recipes.find(r=>r.id===meal.recipe_id);if(!recipe)return null;return <PlannedMeal key={meal.id} meal={meal} recipe={recipe} week={week} onServingsChange={servings=>action(()=>db.from('meals').update({servings}).eq('id',meal.id))} onMove={day=>action(()=>db.from('meals').update({day}).eq('id',meal.id))} onRemove={()=>action(()=>db.from('meals').delete().eq('id',meal.id))}/>})}{!meals.some(m=>m.day===date)&&<p className="empty-day">Ingen ret endnu</p>}</section>})}</div><section className="library"><div className="section-heading"><div><p className="eyebrow">Til ugens måltider</p><h2>Opskrifter</h2><p>Træk en opskrift til en dag, eller vælg dag på kortet</p></div><button className="primary" onClick={()=>setEditor({...emptyRecipe,ingredients:[]})}>+ Ny opskrift</button></div><div className="filters"><label className="search"><span className="sr-only">Søg i opskrifter</span><input placeholder="Søg i opskrifter" value={search} onChange={e=>setSearch(e.target.value)}/></label><select aria-label="Kategori" value={category} onChange={e=>setCategory(e.target.value)}><option value="">Alle kategorier</option>{categories.map(c=><option key={c}>{c}</option>)}</select><select aria-label="Tilberedningstid" value={time} onChange={e=>setTime(e.target.value)}><option value="">Alle tider</option><option value="30">Højst 30 min</option><option value="60">Højst 60 min</option></select></div><div className="recipe-grid">{filtered.map(recipe=><article className="recipe" draggable onDragStart={e=>startRecipeDrag(e,recipe)} onDragEnd={e=>e.currentTarget.classList.remove('is-dragging')} key={recipe.id}><div className="recipe-meta"><span>{recipe.category||'Opskrift'}</span><span>{recipe.minutes?`${recipe.minutes} min`:''}</span></div><h3>{recipe.name}</h3><p>{recipe.servings} portioner · {recipe.ingredients.length} ingredienser</p><div className="recipe-actions"><select aria-label={`Tilføj ${recipe.name} til dag`} defaultValue="" onChange={e=>{if(e.target.value)addMeal(recipe,e.target.value);e.target.value=''}}><option value="" disabled>+ Tilføj til dag</option>{days.map((d,i)=><option key={d} value={addDays(week,i)}>{d}</option>)}</select><button onClick={()=>setEditor({...recipe,ingredients:recipe.ingredients.map(i=>({...i}))})}>Redigér</button></div></article>)}</div>{filtered.length===0&&<p className="empty">{recipes.length?'Ingen opskrifter matcher din søgning':'Tilføj jeres første opskrift for at komme i gang'}</p>}</section></>:tab==='inspiration'?<Inspiration week={week} onAdd={addInspiration} accessToken={session.access_token}/>:<section className="shopping"><div className="shopping-header"><div><h2>Ugens indkøb</h2><p>Fold dagen og retten ud for at se ingredienserne. Mængderne er fordelt efter det, I allerede har.</p></div></div>{shopping.length===0&&<p className="empty">Tilføj retter til ugeplanen for at samle ingredienserne her</p>}{shoppingByDay.filter(day=>day.entries.length>0).map(day=><details className="shopping-day" key={day.date}><summary><strong>{day.name}</strong><span>{day.entries.length} {day.entries.length===1?'ret':'retter'}</span></summary><div className="shopping-day-content">{day.entries.flatMap(({meal,items})=>items.map(item=>({meal,item}))).map(({meal,item},index)=>{const state=pantry.find(p=>p.item_key===item.key);const have=state?.amount||0;const missing=Math.max(0,item.required-have);const weeklyMissing=Math.max(0,(shopping.find(total=>total.key===item.key)?.required||0)-have);const checked=!!state?.checked&&(state.checked_required>=weeklyMissing-0.000001);const save=(patch:Partial<Pantry>)=>action(()=>db.from('pantry').upsert({family_id:family,week,item_key:item.key,amount:have,checked,checked_required:state?.checked_required||0,...patch}));return <div className="shopping-meal-item" key={`${meal.id}-${index}`}><input type="checkbox" aria-label={`Markér ${item.name} som købt`} checked={checked} onChange={event=>save({checked:event.target.checked,checked_required:event.target.checked?weeklyMissing:0})}/><span className={checked?'crossed':''}>{item.name}</span><button type="button" className="link pantry-edit-toggle" onClick={()=>setEditingPantryKey(editingPantryKey===`${meal.id}-${item.key}`?null:`${meal.id}-${item.key}`)}>{have>0?`I har ${formatAmount(have)} ${item.unit} · Ret`: 'Angiv, hvad I allerede har'}</button>{editingPantryKey===`${meal.id}-${item.key}`&&<label className="pantry-edit">Hvor meget har I allerede?<span><input type="number" min="0" step="any" autoFocus key={`${item.key}-${have}`} defaultValue={have} onBlur={event=>{const amount=Number(event.target.value);if(amount>=0&&amount!==have)save({amount});setEditingPantryKey(null)}}/> {item.unit}</span></label>}<strong>Mangler {formatAmount(checked?0:missing)} {item.unit}</strong></div>})}</div></details>)}<div className="manual"><h2>Andre varer</h2><form onSubmit={e=>{e.preventDefault();if(manualName.trim())action(()=>db.from('manual_items').insert({family_id:family,week,name:manualName.trim()})).then(ok=>{if(ok)setManualName('')})}}><label className="sr-only" htmlFor="manual">Tilføj vare</label><input id="manual" placeholder="Tilføj en vare" value={manualName} onChange={e=>setManualName(e.target.value)}/><button>Tilføj</button></form>{manual.map(item=><div className="manual-row" key={item.id}><input type="checkbox" checked={item.checked} aria-label={`Markér ${item.name} som købt`} onChange={e=>action(()=>db.from('manual_items').update({checked:e.target.checked}).eq('id',item.id))}/><span className={item.checked?'crossed':''}>{item.name}</span><button className="link" onClick={()=>action(()=>db.from('manual_items').delete().eq('id',item.id))}>Fjern</button></div>)}</div></section>}
 </main>{editor&&<div className="overlay" onMouseDown={e=>{if(e.target===e.currentTarget)setEditor(null)}}><div className="dialog" role="dialog" aria-modal="true" aria-labelledby="edit-title"><div className="dialog-head"><div><p className="eyebrow">Opskriftsbog</p><h2 id="edit-title">{editor.id?'Redigér opskrift':'Ny opskrift'}</h2></div><button aria-label="Luk" onClick={()=>setEditor(null)}>×</button></div>{error&&<div className="message error" role="alert">{error}</div>}<form onSubmit={saveRecipe}>{!editor.id&&<div className="import-row"><label>Importér opskrift fra link<input type="url" placeholder="https://…" value={importUrl} onChange={e=>setImportUrl(e.target.value)}/></label><button type="button" disabled={busy||!importUrl} onClick={importRecipe}>{busy?'Henter …':'Hent opskrift'}</button></div>}<label>Navn<input required value={editor.name} onChange={e=>setEditor({...editor,name:e.target.value})}/></label><div className="form-grid"><label>Kategori<input placeholder="Fx vegetar" value={editor.category} onChange={e=>setEditor({...editor,category:e.target.value})}/></label><label>Tid i minutter<input type="number" min="0" value={editor.minutes} onChange={e=>setEditor({...editor,minutes:Number(e.target.value)})}/></label><label>Portioner<ServingsInput value={editor.servings} onChange={servings=>setEditor(current=>current ? {...current, servings, ingredients:scaleIngredients(current.ingredients,current.servings,servings)} : current)}/></label></div><div className="ingredient-title"><h3>Ingredienser</h3><button type="button" onClick={()=>setEditor({...editor,ingredients:[...editor.ingredients,{name:'',amount:0,unit:''}]})}>+ Tilføj</button></div>{editor.ingredients.map((ing,i)=><div className="ingredient-row" key={i}><label><span className="sr-only">Mængde</span><input type="number" min="0" step="any" value={ing.amount} onChange={e=>updateIngredient(i,{amount:Number(e.target.value)})}/></label><label><span className="sr-only">Enhed</span><input placeholder="Enhed" value={ing.unit} onChange={e=>updateIngredient(i,{unit:e.target.value})}/></label><label><span className="sr-only">Ingrediens</span><input placeholder="Ingrediens" required value={ing.name} onChange={e=>updateIngredient(i,{name:e.target.value})}/></label><button type="button" aria-label="Fjern ingrediens" onClick={()=>setEditor({...editor,ingredients:editor.ingredients.filter((_,n)=>n!==i)})}>×</button></div>)}<label>Fremgangsmåde<textarea rows={5} value={editor.instructions} onChange={e=>setEditor({...editor,instructions:e.target.value})}/></label><label>Kildelink<input type="url" value={editor.source} onChange={e=>setEditor({...editor,source:e.target.value})}/></label><div className="dialog-actions">{editor.id&&<button type="button" className="danger" onClick={()=>{if(confirm('Slet opskriften? Den fjernes også fra madplanen.'))action(()=>db.from('recipes').delete().eq('id',editor.id!)).then(ok=>{if(ok)setEditor(null)})}}>Slet opskrift</button>}<button className="primary">Gem opskrift</button></div></form></div></div>}</div>
}
createRoot(document.getElementById('root')!).render(<App/>);
