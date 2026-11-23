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
