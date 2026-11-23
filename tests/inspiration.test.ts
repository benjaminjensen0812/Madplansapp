import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inspirationRecipeId, inspirationRecipes } from '../src/inspirationData.ts';
import { addInspirationMeal } from '../src/inspirationService.ts';
import { calculateShopping } from '../src/model.ts';

test('familier får hver deres stabile inspirations-id', async () => {
  const id = await inspirationRecipeId('familie-a', 'tomatpasta');
  assert.equal(id, await inspirationRecipeId('familie-a', 'tomatpasta'));
  assert.notEqual(id, await inspirationRecipeId('familie-b', 'tomatpasta'));
});

test('inspirationsret gemmes én gang og lægges på valgte dage', async () => {
  const copies: any[] = [], meals: any[] = [];
  const store = {
    findRecipe: async (id: string, family: string) => copies.find(r => r.id === id && r.family_id === family) ?? null,
    createRecipe: async (recipe: any) => { copies.push(recipe); return 'created' as const; },
    addMeal: async (meal: any) => { meals.push({ ...meal, id: `meal-${meals.length}` }); }
  };
  const inspiration = inspirationRecipes[0];
  await addInspirationMeal(store, 'familie-a', inspiration, '2026-11-23');
  await addInspirationMeal(store, 'familie-a', inspiration, '2026-11-24');
  assert.equal(copies.length, 1);
  assert.deepEqual(meals.map(m => m.day), ['2026-11-23', '2026-11-24']);
  assert.equal(meals[0].servings, 4);
  assert.equal(calculateShopping(meals, copies).find(i => i.name === 'pasta')?.required, 800);
});

test('eksisterende redigeret familiekopi genbruges uden at blive overskrevet', async () => {
  let created = false; let portions = 0;
  await addInspirationMeal({
    findRecipe: async () => ({ servings: 6 }),
    createRecipe: async () => { created = true; return 'created'; },
    addMeal: async meal => { portions = meal.servings; }
  }, 'familie-a', inspirationRecipes[0], '2026-11-23');
  assert.equal(created, false); assert.equal(portions, 6);
});

test('en fejl ved oprettelse tilføjer ikke en ret til madplanen', async () => {
  let added = false;
  await assert.rejects(() => addInspirationMeal({
    findRecipe: async () => null,
    createRecipe: async () => { throw new Error('Ingen forbindelse'); },
    addMeal: async () => { added = true; }
  }, 'familie-a', inspirationRecipes[0], '2026-11-23'));
  assert.equal(added, false);
});

test('rettede importerede ingredienser gemmes med link til kilden', async () => {
  let saved: any; let selected: any;
  const recipe = { ...inspirationRecipes[0], id: 'mummum:https://mummum.dk/en-ret/', source: 'https://mummum.dk/en-ret/', servings: 3, ingredients: [{name:'pasta', amount:300, unit:'g'}] };
  await addInspirationMeal({
    findRecipe: async () => null,
    createRecipe: async copy => { saved = copy; return 'created'; },
    addMeal: async meal => { selected = meal; }
  }, 'familie-a', recipe, '2026-11-25');
  assert.equal(saved.source, recipe.source); assert.equal(saved.servings, 3); assert.equal(saved.ingredients[0].amount, 300);
  assert.equal(selected.day, '2026-11-25'); assert.equal(selected.servings, 3);
});

test('forskellige rettelser af en import får hver sin opskriftskopi', async () => {
  const copies: any[] = [];
  const store = {
    findRecipe: async (id: string) => copies.find(copy => copy.id === id) ?? null,
    createRecipe: async (recipe: any) => { copies.push(recipe); return 'created' as const; },
    addMeal: async () => {}
  };
  const recipe = { ...inspirationRecipes[0], id:'mummum:eksempel', source:'https://mummum.dk/eksempel/' };
  await addInspirationMeal(store, 'familie-a', recipe, '2026-11-23');
  await addInspirationMeal(store, 'familie-a', { ...recipe, servings: 2 }, '2026-11-24');
  assert.equal(copies.length, 2); assert.notEqual(copies[0].id, copies[1].id);
});
