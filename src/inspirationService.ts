import { inspirationRecipeId, type InspirationRecipe } from './inspirationData.ts';
import type { Ingredient } from './model';

type RecipeCopy = { id: string; family_id: string; name: string; category: string; minutes: number; servings: number; ingredients: Ingredient[]; instructions: string; source: string };
type MealInsert = { family_id: string; recipe_id: string; day: string; servings: number };
type Store = {
  findRecipe: (id: string, family: string) => Promise<{ servings: number } | null>;
  createRecipe: (recipe: RecipeCopy) => Promise<'created' | 'exists'>;
  addMeal: (meal: MealInsert) => Promise<void>;
};

/** Gemmer én familiekopi og tilføjer derefter retten med den kopis portioner. */
export async function addInspirationMeal(store: Store, family: string, recipe: InspirationRecipe, day: string): Promise<void> {
  const snapshot = recipe.source ? JSON.stringify([recipe.id, recipe.servings, recipe.ingredients]) : recipe.id;
  const id = await inspirationRecipeId(family, snapshot);
  let existing = await store.findRecipe(id, family);
  if (!existing) {
    const status = await store.createRecipe({ id, family_id: family, name: recipe.name, category: recipe.category, minutes: recipe.minutes, servings: recipe.servings, ingredients: recipe.ingredients.map(item => ({ ...item })), instructions: recipe.instructions, source: recipe.source ?? '' });
    if (status === 'exists') {
      existing = await store.findRecipe(id, family);
      if (!existing) throw new Error('Opskriften kunne ikke findes');
    } else existing = { servings: recipe.servings };
  }
  await store.addMeal({ family_id: family, recipe_id: id, day, servings: existing.servings });
}
