import { getPage, recipeFromHtml, instruction } from './import.js';

const FEED_URL = 'https://mummum.dk/feed/';
const CACHE_MS = 15 * 60 * 1000;
let cachedRecipes = null;
let cachedUntil = 0;

/** RSS-kilden er fast, og kun links på kildens eget domæne accepteres. */
export function recipeLinksFromFeed(xml) {
 const links = [];
 for (const [, item] of xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi)) {
  const rawTitle = item.match(/<title>([\s\S]*?)<\/title>/i)?.[1] || '';
  if (/madplan/i.test(rawTitle)) continue;
  const raw = item.match(/<link>\s*(?:<!\[CDATA\[)?(.*?)(?:\]\]>)?\s*<\/link>/i)?.[1];
  if (!raw) continue;
  try {
   const url = new URL(raw.replace(/&amp;/g, '&').trim());
   if (url.protocol === 'https:' && url.hostname === 'mummum.dk' && !url.username && !url.password && !url.port && !links.includes(url.href)) links.push(url.href);
  } catch { /* Spring ugyldige links over. */ }
 }
 return links;
}

export function normalizeRecipe(recipe, source) {
 if (!recipe || typeof recipe.name !== 'string' || !Array.isArray(recipe.recipeIngredient) || !recipe.recipeIngredient.length) return null;
 const candidates = [recipe.image].flat().map(item => typeof item === 'string' ? item : item?.url).filter(Boolean);
 const image = candidates.find(candidate => { try { return new URL(candidate).protocol === 'https:'; } catch { return false; } });
 if (!image) return null;
 const yieldText = String(Array.isArray(recipe.recipeYield) ? recipe.recipeYield[0] : recipe.recipeYield || '').trim();
 const portions = yieldText.match(/^(\d+(?:[.,]\d+)?)\s*(?:personer?|portioner?)\b/i);
 const duration = String(recipe.totalTime || recipe.cookTime || recipe.prepTime || '').match(/^PT(?:(\d+)H)?(?:(\d+)M)?/i);
 return {
  id: `mummum:${source}`, name: recipe.name,
  category: String([recipe.recipeCategory].flat().find(item => typeof item === 'string') || 'Opskrift'),
  minutes: duration ? Number(duration[1] || 0) * 60 + Number(duration[2] || 0) : 0,
  servings: portions ? Number(portions[1].replace(',', '.')) : null,
  yieldText, ingredientLines: recipe.recipeIngredient.filter(item => typeof item === 'string'),
  instructions: instruction(recipe.recipeInstructions), image, source, sourceName: 'Mummum'
 };
}

export async function fetchInspiration() {
 const links = recipeLinksFromFeed(await getPage(FEED_URL)).slice(0, 6);
 const recipes = [];
 // Begræns samtidige forespørgsler til kilden.
 for (let index = 0; index < links.length; index += 3) {
  const found = await Promise.all(links.slice(index, index + 3).map(async source => {
   try { return normalizeRecipe(recipeFromHtml(await getPage(source)), source); } catch { return null; }
  }));
  recipes.push(...found.filter(Boolean));
 }
 if (!recipes.length) throw new Error('Ingen opskrifter kunne hentes');
 return recipes;
}

export default async function handler(req, res) {
 if (req.method !== 'GET') return res.status(405).json({ error: 'Metoden understøttes ikke' });
 try {
  const token = (req.headers.authorization || '').replace(/^Bearer /, '');
  const base = process.env.VITE_SUPABASE_URL, key = process.env.VITE_SUPABASE_ANON_KEY;
  if (!token || !base || !key) return res.status(401).json({ error: 'Log ind for at se inspiration' });
  const auth = await fetch(`${base}/auth/v1/user`, { headers: { apikey: key, authorization: `Bearer ${token}` } });
  if (!auth.ok) return res.status(401).json({ error: 'Log ind for at se inspiration' });
  if (!cachedRecipes || Date.now() >= cachedUntil) { cachedRecipes = await fetchInspiration(); cachedUntil = Date.now() + CACHE_MS; }
  res.setHeader('Cache-Control', 'private, no-store');
  return res.status(200).json({ recipes: cachedRecipes, source: 'Mummum' });
 } catch { return res.status(503).json({ error: 'Inspiration kunne ikke hentes lige nu. Prøv igen senere.' }); }
}
