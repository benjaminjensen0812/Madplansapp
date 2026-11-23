export type Ingredient = { name: string; amount: number; unit: string };
export type Recipe = { id: string; family_id: string; name: string; category: string; minutes: number; servings: number; ingredients: Ingredient[]; instructions: string; source: string };
export type Meal = { id: string; family_id: string; recipe_id: string; day: string; servings: number };
export type Pantry = { family_id: string; week: string; item_key: string; amount: number; checked: boolean; checked_required: number };
export type ManualItem = { id: string; family_id: string; week: string; name: string; checked: boolean };
export const days = ['Mandag','Tirsdag','Onsdag','Torsdag','Fredag','Lørdag','Søndag'];
export function dateString(d: Date) { return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; }
export function addDays(s: string, n: number) { const d = new Date(`${s}T12:00:00`); d.setDate(d.getDate()+n); return dateString(d); }
export function monday(d = new Date()) { const day = new Date(d); day.setDate(day.getDate()-((day.getDay()+6)%7)); return dateString(day); }
export function formatAmount(n: number) { return new Intl.NumberFormat('da-DK', { maximumFractionDigits: 2 }).format(n); }
function normalized(unit: string) { const u = unit.trim().toLocaleLowerCase('da'); if (['kg','kilogram'].includes(u)) return ['g',1000] as const; if (['g','gram'].includes(u)) return ['g',1] as const; if (['l','liter'].includes(u)) return ['ml',1000] as const; if (['dl'].includes(u)) return ['ml',100] as const; if (['cl'].includes(u)) return ['ml',10] as const; if (['ml'].includes(u)) return ['ml',1] as const; return [u,1] as const; }
export function calculateShopping(meals: Meal[], recipes: Recipe[]) {
 const items = new Map<string,{key:string;name:string;unit:string;required:number}>();
 for (const meal of meals) { const recipe = recipes.find(r => r.id === meal.recipe_id); if (!recipe || !recipe.servings) continue;
  for (const ingredient of recipe.ingredients || []) { if (!ingredient.name.trim()) continue; const [unit,factor] = normalized(ingredient.unit || ''); const key = `${ingredient.name.trim().toLocaleLowerCase('da')}|${unit}`; const existing = items.get(key) || {key,name:ingredient.name.trim(),unit,required:0}; existing.required += (Number(ingredient.amount)||0)*factor*meal.servings/recipe.servings; items.set(key,existing); }
 }
 return [...items.values()].sort((a,b)=>a.name.localeCompare(b.name,'da'));
}
export function parseIngredient(line: string): Ingredient { const match = line.trim().match(/^(?:(\d+(?:[.,]\d+)?(?:\s+\d+\/\d+|\/\d+)?|[½¼¾])\s*)?(?:(kg|gram|g|dl|cl|ml|liter|l|stk\.?|spsk\.?|tsk\.?)\s+)?(.+)$/i); if (!match) return {name:line,amount:0,unit:''}; const raw=match[1] || '0'; let amount = Number(raw.replace(',','.')); if (raw === '½') amount=.5; else if(raw === '¼') amount=.25; else if(raw === '¾') amount=.75; else if(raw.includes('/')) { const parts=raw.split(/\s+/); const fraction=parts.pop()!.split('/').map(Number); amount=(Number(parts[0])||0)+fraction[0]/fraction[1]; } return {name:match[3].trim(),amount:Number.isFinite(amount)?amount:0,unit:(match[2]||'').replace(/\.$/,'')}; }
