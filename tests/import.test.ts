import { test } from 'node:test';
import assert from 'node:assert/strict';
import handler, { findRecipe, instruction, recipeFromHtml } from '../api/import.js';

test('finder opskriften i en JSON-LD-graf og samler instruktioner',()=>{const recipe={ '@type':'Recipe', name:'Suppe', recipeInstructions:[{text:'Skær grønt'},{'@type':'HowToSection',itemListElement:[{text:'Kog suppen'}]}]};assert.equal(findRecipe({'@graph':[{ '@type':'WebPage'},recipe]}),recipe);assert.equal(instruction(recipe.recipeInstructions),'Skær grønt\nKog suppen')});
test('import kræver login',async()=>{const result:any={statusCode:0,body:null,status(n:number){this.statusCode=n;return this},json(data:unknown){this.body=data;return this}};await handler({method:'POST',headers:{},body:{url:'https://example.com'}} as any,result);assert.equal(result.statusCode,401)});
test('import afviser lokale IP-adresser efter login',async()=>{const oldFetch=globalThis.fetch, oldUrl=process.env.VITE_SUPABASE_URL, oldKey=process.env.VITE_SUPABASE_ANON_KEY;process.env.VITE_SUPABASE_URL='https://auth.example';process.env.VITE_SUPABASE_ANON_KEY='public';globalThis.fetch=async()=>({ok:true}) as Response;const result:any={statusCode:0,body:null,status(n:number){this.statusCode=n;return this},json(data:unknown){this.body=data;return this}};try{await handler({method:'POST',headers:{authorization:'Bearer token'},body:{url:'http://127.0.0.1/'}} as any,result);assert.equal(result.statusCode,400);assert.equal(result.body.error,'Ugyldigt link')}finally{globalThis.fetch=oldFetch;if(oldUrl===undefined)delete process.env.VITE_SUPABASE_URL;else process.env.VITE_SUPABASE_URL=oldUrl;if(oldKey===undefined)delete process.env.VITE_SUPABASE_ANON_KEY;else process.env.VITE_SUPABASE_ANON_KEY=oldKey}});

test('DNS-opslag returnerer et godkendt resultat i begge Node-formater', async()=>{const {pinnedLookup}=await import('../api/import.js');const address={address:'93.184.216.34',family:4};const lookup=pinnedLookup(address);lookup('example.com',{all:true},(err:any,addresses:any)=>{assert.equal(err,null);assert.deepEqual(addresses,[address])});lookup('example.com',{all:false},(err:any,ip:any,family:any)=>{assert.equal(err,null);assert.equal(ip,address.address);assert.equal(family,4)})});
test('finder opskriftsdata med HTML-kodet plustegn i script-typen',async()=>{const {recipeFromHtml}=await import('../api/import.js');const data={'@type':'Recipe',name:'Lasagne'};for(const type of ['application/ld+json','application/ld&#x2B;json','application/ld&#43;json'])assert.equal(recipeFromHtml(`<script type="${type}">${JSON.stringify(data)}</script>`)?.name,'Lasagne')});

test('læser opskriftsmikrodata, når JSON-LD kun beskriver websiden', () => {
 const html = `
  <script type="application/ld+json">{"@graph":[{"@type":"WebPage"}]}</script>
  <main itemscope itemtype="http://schema.org/Recipe">
   <span itemprop="author" itemscope itemtype="https://schema.org/Person">
    <span itemprop="name">En forfatter</span>
   </span>
   <h2 itemprop="name">Suppe med grønt</h2>
   <meta itemprop="recipeCategory" content="Aftensmad">
   <time itemprop="totalTime" datetime="PT25M">25 minutter</time>
   <span itemprop="recipeYield">4</span>
   <img itemprop="image" src="https://example.com/suppe.jpg">
   <ul>
    <li class="ingredient-header">Til suppen</li>
    <li itemprop="recipeIngredient">400&nbsp;g <b>kartofler</b></li>
    <li itemprop="recipeIngredient">&frac12; løg</li>
   </ul>
   <div itemprop="recipeInstructions"><p>Skær grønt.<br>Kog det mørt.</p>
   <script>eksempel()</script><p>Servér.</p></div>
  </main>`;
 const recipe = recipeFromHtml(html);
 assert.equal(recipe?.name, 'Suppe med grønt');
 assert.deepEqual(recipe?.recipeIngredient, ['400 g kartofler', '½ løg']);
 assert.deepEqual(recipe?.recipeCategory, ['Aftensmad']);
 assert.deepEqual(recipe?.image, ['https://example.com/suppe.jpg']);
 assert.equal(recipe?.recipeYield, '4');
 assert.equal(recipe?.totalTime, 'PT25M');
 assert.equal(instruction(recipe?.recipeInstructions), 'Skær grønt.\nKog det mørt.\nServér.');
});
