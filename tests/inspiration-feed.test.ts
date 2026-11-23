import { test } from 'node:test';
import assert from 'node:assert/strict';
import handler, { recipeLinksFromCategory, recipeLinksFromSource, normalizeRecipe, shuffleRecipes, mixSourceRecipes } from '../api/inspiration.js';
import { getPage } from '../api/import.js';

test('kun aftensmadsartikler fra Mummum medtages', () => {
 const html = `<article class="category-aftensmad"><a href="https://mummum.dk/pasta/">Pasta</a></article><article class="category-bagvaerk"><a href="https://mummum.dk/chokoladeboller/">Boller</a></article><article class="category-aftensmad"><a href="http://127.0.0.1/">Andet</a></article><article class="category-aftensmad"><a href="https://mummum.dk.evil.example/">Andet</a></article><article class="category-aftensmad"><a href="https://mummum.dk/pasta/">Samme</a></article>`;
 assert.deepEqual(recipeLinksFromCategory(html), ['https://mummum.dk/pasta/']);
});

test('Arla og Valdemarsro tillader kun deres egne opskriftslinks', () => {
 const arla = `<a href="/opskrifter/pikant-kylling-i-fad/">Kylling</a><a href="https://evil.example/opskrifter/snyd/">Snyd</a><a href="/opskrifter/inspiration/kage/">Kategori</a>`;
 assert.deepEqual(recipeLinksFromSource(arla, 'arla'), ['https://www.arla.dk/opskrifter/pikant-kylling-i-fad/']);
 const valdemarsro = `<a href="/kylling-i-cremet-parmesan-og-hvidloegssauce/">Kylling</a><a href="https://evil.example/pasta/">Snyd</a><a href="/aftensmad/">Kategori</a>`;
 assert.deepEqual(recipeLinksFromSource(valdemarsro, 'valdemarsro'), ['https://www.valdemarsro.dk/kylling-i-cremet-parmesan-og-hvidloegssauce/']);
});

test('opskriftens kilde bruges som stabilt id og kildeangivelse', () => {
 const recipe = { name:'Pikant kylling', image:['https://images.arla.com/recipe.jpg'], recipeIngredient:['300 g kylling'], recipeYield:'4 personer', totalTime:'PT40M' };
 const result = normalizeRecipe(recipe, 'https://www.arla.dk/opskrifter/pikant-kylling-i-fad/', 'Arla');
 assert.equal(result.id, 'arla:https://www.arla.dk/opskrifter/pikant-kylling-i-fad/');
 assert.equal(result.sourceName, 'Arla');
 assert.equal(result.servings, 4);
});

test('opskrifter fra forskellige kilder kan blandes uden at ændre originalen', () => {
 const recipes = [{ sourceName:'Mummum' }, { sourceName:'Arla' }, { sourceName:'Valdemarsro' }];
 assert.deepEqual(shuffleRecipes(recipes, () => 0), [{ sourceName:'Arla' }, { sourceName:'Valdemarsro' }, { sourceName:'Mummum' }]);
 assert.deepEqual(recipes.map(recipe => recipe.sourceName), ['Mummum', 'Arla', 'Valdemarsro']);
});

test('hvert udvalg tager op til to opskrifter fra hver kilde', () => {
 const recipes = (sourceName:string) => Array.from({ length:3 }, (_, index) => ({ sourceName, id:`${sourceName}-${index}` }));
 const mixed = mixSourceRecipes(recipes('Mummum'), recipes('Arla'), recipes('Valdemarsro'), () => 0);
 assert.equal(mixed.length, 6);
 assert.deepEqual(['Mummum', 'Arla', 'Valdemarsro'].map(name => mixed.filter(recipe => recipe.sourceName === name).length), [2, 2, 2]);
});

test('Mummum fylder ud til seks kort, hvis andre kilder ikke svarer', () => {
 const mummum = Array.from({ length:6 }, (_, index) => ({ sourceName:'Mummum', id:`m-${index}` }));
 const mixed = mixSourceRecipes(mummum, [], [], () => 0);
 assert.equal(mixed.length, 6);
 assert.ok(mixed.every(recipe => recipe.sourceName === 'Mummum'));
});

test('en inspirationskilde kan ikke viderestille hentningen til et fremmed domæne', async () => {
 await assert.rejects(getPage('https://example.org/', 0, ['www.arla.dk']), /Ugyldigt link/);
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
