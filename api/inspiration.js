import { getPage, recipeFromHtml, instruction } from './import.js';

const CATEGORY_URL = 'https://mummum.dk/opskrifter/aftensmad/';
const ARLA_CATEGORY_URL = 'https://www.arla.dk/opskrifter/inspiration/aftensmad/';
const VALDEMARSRO_CATEGORY_URL = 'https://www.valdemarsro.dk/aftensmad/';
const CACHE_MS = 15 * 60 * 1000;
const cache = new Map();
const pageCache = new Map();
const BATCH_SIZE = 7;
const BATCHES_PER_PAGE = 4;

async function getCachedPage(url, hosts) {
 const existing = pageCache.get(url);
 if (existing?.pending) return existing.pending;
 if (existing?.html && Date.now() < existing.until) return existing.html;
 const pending = getPage(url, 0, hosts).then(html => {
  pageCache.set(url, { html, until: Date.now() + CACHE_MS });
  if (pageCache.size > 100) pageCache.delete(pageCache.keys().next().value);
  return html;
 }).finally(() => { if (pageCache.get(url)?.pending === pending) pageCache.delete(url); });
 pageCache.set(url, { pending, until: Date.now() + CACHE_MS });
 return pending;
}

/** Udvælg kun artikler, som kilden selv har placeret i kategorien aftensmad. */
export function recipeLinksFromCategory(html) {
 const links = [];
 for (const [, attributes, body] of html.matchAll(/<article\b([^>]*)>([\s\S]*?)<\/article>/gi)) {
  if (!/\bcategory-aftensmad(?=\s|[\"']|$)/i.test(attributes)) continue;
  const raw = body.match(/<a\s+[^>]*href=["']([^"']+)["']/i)?.[1];
  if (!raw) continue;
  try {
   const url = new URL(raw.replace(/&amp;/g, '&').trim());
   if (url.protocol === 'https:' && url.hostname === 'mummum.dk' && !url.username && !url.password && !url.port && !links.includes(url.href)) links.push(url.href);
  } catch { /* Spring ugyldige links over. */ }
 }
 return links;
}

export function normalizeRecipe(recipe, source, sourceName = 'Mummum') {
 if (!recipe || typeof recipe.name !== 'string' || !Array.isArray(recipe.recipeIngredient) || !recipe.recipeIngredient.length) return null;
 const candidates = [recipe.image].flat().map(item => typeof item === 'string' ? item : item?.url).filter(Boolean);
 const image = candidates.find(candidate => { try { return new URL(candidate).protocol === 'https:'; } catch { return false; } });
 if (!image) return null;
 const yieldText = String(Array.isArray(recipe.recipeYield) ? recipe.recipeYield[0] : recipe.recipeYield || '').trim();
 const portions = yieldText.match(/^(\d+(?:[.,]\d+)?)\s*(?:personer?|portioner?)\b/i);
 const duration = String(recipe.totalTime || recipe.cookTime || recipe.prepTime || '').match(/^PT(?:(\d+)H)?(?:(\d+)M)?/i);
 return {
  id: `${sourceName.toLocaleLowerCase('da')}:${source}`, name: recipe.name,
  category: String([recipe.recipeCategory].flat().find(item => typeof item === 'string') || 'Opskrift'),
  minutes: duration ? Number(duration[1] || 0) * 60 + Number(duration[2] || 0) : 0,
  servings: portions ? Number(portions[1].replace(',', '.')) : null,
  yieldText, ingredientLines: recipe.recipeIngredient.filter(item => typeof item === 'string'),
  instructions: instruction(recipe.recipeInstructions), image, source, sourceName
 };
}

const INSPIRATION_SOURCES = {
 arla: { name: 'Arla', category: ARLA_CATEGORY_URL, hosts: ['www.arla.dk', 'arla.dk'] },
 valdemarsro: { name: 'Valdemarsro', category: VALDEMARSRO_CATEGORY_URL, hosts: ['www.valdemarsro.dk', 'valdemarsro.dk'] }
};

/** Find kun opskriftslinks fra den valgte kildes aftensmadssamling. */
export function recipeLinksFromSource(html, source) {
 const config = INSPIRATION_SOURCES[source];
 if (!config) return [];
 const links = [];
 for (const [, raw] of html.matchAll(/<a\b[^>]*href=["']([^"']+)["'][^>]*>/gi)) {
  try {
   const url = new URL(raw.replace(/&amp;/g, '&').trim(), config.category);
   const arlaRecipe = source === 'arla' && /^\/opskrifter\/[a-z0-9-]+\/?$/i.test(url.pathname);
   const valdemarsroRecipe = source === 'valdemarsro' && /^\/[a-z0-9-]+\/?$/i.test(url.pathname) && !['/aftensmad/', '/opskrifter/', '/madplan/', '/indkoebsliste/', '/favoritter/'].includes(url.pathname.toLowerCase());
   if (url.protocol === 'https:' && config.hosts.includes(url.hostname) && !url.username && !url.password && !url.port && (arlaRecipe || valdemarsroRecipe) && !links.includes(url.href)) links.push(url.href);
  } catch { /* Spring ugyldige links over. */ }
 }
 return links;
}

function chooseLinks(links, batch, count, salt) {
 if (!links.length) return [];
 const start = (batch * count + salt) % links.length;
 return Array.from({ length: Math.min(count, links.length) }, (_, i) => links[(start + i) % links.length]);
}

export function shuffleRecipes(recipes, random = Math.random) {
 const shuffled = [...recipes];
 for (let index = shuffled.length - 1; index > 0; index--) {
  const other = Math.floor(random() * (index + 1));
  [shuffled[index], shuffled[other]] = [shuffled[other], shuffled[index]];
 }
 return shuffled;
}

export function mixSourceRecipes(mummum, arla, valdemarsro, random = Math.random) {
 const balanced = [
  ...mummum.slice(0, 2),
  ...arla.slice(0, 2),
  ...valdemarsro.slice(0, 2)
 ];
 const fallback = [...arla.slice(2), ...valdemarsro.slice(2), ...mummum.slice(2)];
 return shuffleRecipes([...balanced, ...fallback.slice(0, Math.max(0, 6 - balanced.length))], random);
}

async function fetchSourceRecipes(source, batch) {
 const config = INSPIRATION_SOURCES[source];
 const listPage = source === 'arla' ? `${config.category}?page=${Math.floor(batch / BATCHES_PER_PAGE) + 1}` : config.category;
 const listing = await getCachedPage(listPage, config.hosts);
 const links = recipeLinksFromSource(listing, source);
 const candidates = chooseLinks(links, batch, 3, source === 'arla' ? 13 : 29);
 const found = await Promise.all(candidates.map(async link => {
  try { return normalizeRecipe(recipeFromHtml(await getCachedPage(link, config.hosts)), link, config.name); } catch { return null; }
 }));
 return found.filter(Boolean).slice(0, 2);
}

async function fetchMummumRecipes(batch) {
 const page = Math.floor(batch / BATCHES_PER_PAGE) + 1;
 const offset = (batch % BATCHES_PER_PAGE) * BATCH_SIZE;
 const listing = await getCachedPage(`${CATEGORY_URL}?page=${page}`, ['mummum.dk']);
 const links = recipeLinksFromCategory(listing).slice(offset, offset + 6);
 return (await Promise.all(links.map(async source => {
  try { return normalizeRecipe(recipeFromHtml(await getCachedPage(source, ['mummum.dk'])), source); } catch { return null; }
 }))).filter(Boolean);
}

export async function fetchInspiration(batch = 0) {
 const results = await Promise.allSettled([fetchMummumRecipes(batch), fetchSourceRecipes('arla', batch), fetchSourceRecipes('valdemarsro', batch)]);
 const [mummum, arla, valdemarsro] = results.map(result => result.status === 'fulfilled' ? result.value : []);
 const recipes = mixSourceRecipes(mummum, arla, valdemarsro);
 if (!recipes.length) throw new Error('Ingen opskrifter kunne hentes');
 return shuffleRecipes(recipes);
}

export default async function handler(req, res) {
 if (req.method !== 'GET') return res.status(405).json({ error: 'Metoden understøttes ikke' });
 try {
  const token = (req.headers.authorization || '').replace(/^Bearer /, '');
  const base = process.env.VITE_SUPABASE_URL, key = process.env.VITE_SUPABASE_ANON_KEY;
  if (!token || !base || !key) return res.status(401).json({ error: 'Log ind for at se inspiration' });
  const auth = await fetch(`${base}/auth/v1/user`, { headers: { apikey: key, authorization: `Bearer ${token}` } });
  if (!auth.ok) return res.status(401).json({ error: 'Log ind for at se inspiration' });
  const rawBatch = req.query?.batch ?? new URL(req.url || '/', 'https://app.invalid').searchParams.get('batch') ?? '0';
  if (typeof rawBatch !== 'string' || !/^(0|[1-9]\d{0,2})$/.test(rawBatch)) return res.status(400).json({ error: 'Ugyldigt udvalg' });
  const batch = Number(rawBatch);
  let cached = cache.get(batch);
  if (!cached || Date.now() >= cached.until) {
   const recipes = await fetchInspiration(batch);
   cached = { recipes, until: Date.now() + CACHE_MS };
   if (cache.size >= 20) cache.delete(cache.keys().next().value);
   cache.set(batch, cached);
  }
  res.setHeader('Cache-Control', 'private, no-store');
  return res.status(200).json({ recipes: cached.recipes, sources: ['Mummum', 'Arla', 'Valdemarsro'] });
 } catch { return res.status(503).json({ error: 'Inspiration kunne ikke hentes lige nu. Prøv igen senere.' }); }
}
