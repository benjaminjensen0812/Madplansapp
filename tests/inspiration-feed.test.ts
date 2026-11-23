import { test } from 'node:test';
import assert from 'node:assert/strict';
import handler, { recipeLinksFromCategory, normalizeRecipe } from '../api/inspiration.js';

test('kun aftensmadsartikler fra Mummum medtages', () => {
 const html = `<article class="category-aftensmad"><a href="https://mummum.dk/pasta/">Pasta</a></article><article class="category-bagvaerk"><a href="https://mummum.dk/chokoladeboller/">Boller</a></article><article class="category-aftensmad"><a href="http://127.0.0.1/">Andet</a></article><article class="category-aftensmad"><a href="https://mummum.dk.evil.example/">Andet</a></article><article class="category-aftensmad"><a href="https://mummum.dk/pasta/">Samme</a></article>`;
 assert.deepEqual(recipeLinksFromCategory(html), ['https://mummum.dk/pasta/']);
});

test('stykker bliver ikke fejlfortolket som portioner', () => {
 const recipe = { name:'Boller', image:['https://mummum.dk/boller.jpg'], recipeIngredient:['500 g mel'], recipeInstructions:[{text:'Bag bollerne'}], recipeYield:'10 stk.', totalTime:'PT1H10M' };
 const result = normalizeRecipe(recipe, 'https://mummum.dk/boller/');
 assert.equal(result.servings, null); assert.equal(result.yieldText, '10 stk.'); assert.equal(result.minutes, 70);
 assert.equal(normalizeRecipe({...recipe,recipeYield:'4 personer'}, 'https://mummum.dk/boller/').servings, 4);
 assert.equal(normalizeRecipe({...recipe,image:['http://example.com/a.jpg']}, 'https://mummum.dk/boller/'), null);
});

test('inspirationsfeed kræver login', async () => {
 const result: any = { statusCode:0, status(n:number){this.statusCode=n;return this}, json(){return this} };
 await handler({ method:'GET',headers:{} } as any, result);
 assert.equal(result.statusCode, 401);
});
