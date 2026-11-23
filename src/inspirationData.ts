import type { Ingredient } from './model';

/** Inspirationskilder kan senere levere samme format fra et eksternt API. */
export type InspirationRecipe = {
  id: string;
  name: string;
  description: string;
  category: string;
  minutes: number;
  servings: number;
  ingredients: Ingredient[];
  instructions: string;
  image: string;
  source?: string;
  sourceName?: string;
  yieldText?: string;
  needsPortions?: boolean;
};

export const inspirationRecipes: InspirationRecipe[] = [
  {
    id: 'tomatpasta', name: 'Cremet tomatpasta', category: 'Grønt', minutes: 30, servings: 4,
    description: 'Pasta med bagte tomater og frisk spinat', image: '/inspiration/tomatpasta.jpg',
    ingredients: [
      { name: 'pasta', amount: 400, unit: 'g' }, { name: 'cherrytomater', amount: 500, unit: 'g' },
      { name: 'spinat', amount: 150, unit: 'g' }, { name: 'hvidløg', amount: 2, unit: 'fed' },
      { name: 'madlavningsfløde', amount: 2, unit: 'dl' }, { name: 'olivenolie', amount: 2, unit: 'spsk' }
    ],
    instructions: 'Vend tomater og hvidløg med olie, og bag dem ved 200 grader i cirka 20 minutter. Kog pastaen. Vend tomaterne med fløde og spinat, og bland saucen med pastaen. Smag til med salt og peber.'
  },
  {
    id: 'laks-med-kartofler', name: 'Laks med kartofler', category: 'Fisk', minutes: 35, servings: 4,
    description: 'Ovnbagt laks med broccoli og gyldne kartofler', image: '/inspiration/laks.jpg',
    ingredients: [
      { name: 'laksefilet', amount: 4, unit: 'stk' }, { name: 'kartofler', amount: 800, unit: 'g' },
      { name: 'broccoli', amount: 1, unit: 'stk' }, { name: 'citron', amount: 1, unit: 'stk' },
      { name: 'olivenolie', amount: 2, unit: 'spsk' }
    ],
    instructions: 'Halvér kartoflerne, vend dem i olie, og bag dem ved 200 grader i 25–30 minutter. Læg laks og broccoli på en bageplade, og bag med de sidste 15 minutter. Servér med citron og smag til med salt og peber.'
  },
  {
    id: 'linsekarry', name: 'Mild linsekarry', category: 'Grønt', minutes: 30, servings: 4,
    description: 'En varmende karry med røde linser og ris', image: '/inspiration/linsekarry.jpg',
    ingredients: [
      { name: 'røde linser', amount: 250, unit: 'g' }, { name: 'ris', amount: 300, unit: 'g' },
      { name: 'kokosmælk', amount: 400, unit: 'ml' }, { name: 'hakkede tomater', amount: 400, unit: 'g' },
      { name: 'løg', amount: 1, unit: 'stk' }, { name: 'karry', amount: 2, unit: 'tsk' },
      { name: 'vand', amount: 3, unit: 'dl' }
    ],
    instructions: 'Kog risene efter anvisningen. Hak løget, og steg det med karry i lidt olie. Tilsæt skyllede linser, tomater, kokosmælk og vand. Lad det simre i cirka 20 minutter, til linserne er møre. Smag til med salt og peber.'
  }
];

/** Stabilt id gør, at samme idé kun kopieres én gang pr. familie. */
export async function inspirationRecipeId(familyId: string, recipeId: string): Promise<string> {
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`madplan:inspiration:${familyId}:${recipeId}`)));
  bytes[6] = (bytes[6] & 0x0f) | 0x50;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes.slice(0, 16), byte => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
