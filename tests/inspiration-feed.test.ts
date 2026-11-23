import { test } from 'node:test';
import assert from 'node:assert/strict';
import handler, { recipeLinksFromFeed, normalizeRecipe } from '../api/inspiration.js';

test('feed begrænses til opskriftslinks på Mummum', () => {
 const xml = '<rss><item><title>Madplan uge 10</title><link>https://mummum.dk/madplan/</link></item><item><title>Pasta</title><link>https://mummum.dk/pasta/</link></item><item><title>Andet</title><link>http://127.0.0.1/</link></item><item><title>Andet</title><link>https://mummum.dk.evil.example/</link></item><item><title>Samme</title><link>https://mummum.dk/pasta/</link></item></rss>';
 assert.deepEqual(recipeLinksFromFeed(xml), ['https://mummum.dk/pasta/']);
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
