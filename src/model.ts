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
export function scaleIngredients(ingredients: Ingredient[], previousServings: number, nextServings: number): Ingredient[] {
 if (!Number.isFinite(previousServings) || !Number.isFinite(nextServings) || previousServings <= 0 || nextServings <= 0) return ingredients;
 return ingredients.map(ingredient => ({ ...ingredient, amount: Number((ingredient.amount * nextServings / previousServings).toFixed(6)) }));
}

export function parseIngredient(line: string): Ingredient {
 const text = line.trim();
 const amountMatch = text.match(/^(?:(\d+(?:[.,]\d+)?)(?:\s*(\d+\s*\/\s*\d+|[½¼¾]))?|(\d+\s*\/\s*\d+|[½¼¾]))(?=\s|[a-zæøå]|$)/i);
 if (!amountMatch) return { name: text, amount: 0, unit: '' };
 const fraction = (value: string) => {
  const glyphs: Record<string, number> = { '½': 0.5, '¼': 0.25, '¾': 0.75 };
  if (glyphs[value] !== undefined) return glyphs[value];
  const [numerator, denominator] = value.split('/').map(Number);
  return denominator ? numerator / denominator : 0;
 };
 const whole = amountMatch[1] ? Number(amountMatch[1].replace(',', '.')) : 0;
 const amount = whole + (amountMatch[2] ? fraction(amountMatch[2]) : amountMatch[3] ? fraction(amountMatch[3]) : 0);
 const rest = text.slice(amountMatch[0].length).trim();
 const unitMatch = rest.match(/^(kilogram|gram|liter|bundter|bundt|dåser|dåse|stykker|stykke|spsk|tsk|stk|kg|dl|cl|ml|g|l|fed)\.?(?=\s|$)\s*/i);
 return { name: (unitMatch ? rest.slice(unitMatch[0].length) : rest).trim(), amount, unit: (unitMatch?.[1] || '').toLocaleLowerCase('da') };
}
