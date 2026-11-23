import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addDays, monday, calculateShopping, parseIngredient } from '../src/model.ts';
import type { Meal, Recipe } from '../src/model.ts';
const recipe: Recipe = {id:'r',family_id:'f',name:'Kylling',category:'',minutes:30,servings:4,ingredients:[{name:'Kylling',amount:900,unit:'g'}],instructions:'',source:''};
const meal: Meal = {id:'m',family_id:'f',recipe_id:'r',day:'2026-11-23',servings:4};
test('ugens datoer går fra mandag til søndag',()=>{assert.equal(monday(new Date('2026-11-22T12:00:00')),'2026-11-16');assert.equal(addDays('2026-11-16',6),'2026-11-22')});
test('900 g minus 500 g og portionsændring',()=>{let item=calculateShopping([meal],[recipe])[0];assert.equal(item.required,900);assert.equal(item.required-500,400);item=calculateShopping([{...meal,servings:2}],[recipe])[0];assert.equal(item.required,450);assert.equal(Math.max(0,item.required-500),0)});
test('samler kompatible enheder, holder forskellige enheder adskilt',()=>{const second={...recipe,id:'r2',ingredients:[{name:'kylling',amount:.4,unit:'kg'},{name:'Kylling',amount:1,unit:'stk'}]};const result=calculateShopping([meal,{...meal,id:'m2',recipe_id:'r2'}],[recipe,second]);assert.equal(result.find(i=>i.unit==='g')?.required,1300);assert.equal(result.find(i=>i.unit==='stk')?.required,1)});
test('import parser tal, decimaler og brøker',()=>{assert.deepEqual(parseIngredient('1,5 kg kartofler'),{amount:1.5,unit:'kg',name:'kartofler'});assert.deepEqual(parseIngredient('1 1/2 dl mælk'),{amount:1.5,unit:'dl',name:'mælk'});assert.deepEqual(parseIngredient('salt'),{amount:0,unit:'',name:'salt'})});
test('import placerer enheder med punktum og almindelige danske enheder korrekt',()=>{
 assert.deepEqual(parseIngredient('200 g. spaghetti'),{amount:200,unit:'g',name:'spaghetti'});
 assert.deepEqual(parseIngredient('333 ml. AMA madlavning 4%'),{amount:333,unit:'ml',name:'AMA madlavning 4%'});
 assert.deepEqual(parseIngredient('1,5 fed hvidløg'),{amount:1.5,unit:'fed',name:'hvidløg'});
 assert.deepEqual(parseIngredient('0,2 bundt frisk persille'),{amount:0.2,unit:'bundt',name:'frisk persille'});
 assert.deepEqual(parseIngredient('1½ dl mælk'),{amount:1.5,unit:'dl',name:'mælk'});
 assert.deepEqual(parseIngredient('1/2 tsk. salt'),{amount:0.5,unit:'tsk',name:'salt'});
});
test('ændring af opskriftens portioner justerer ingredienser op og ned',async()=>{
 const {scaleIngredients}=await import('../src/model.ts');
 const original=[{name:'spaghetti',amount:200,unit:'g'},{name:'hvidløg',amount:1.5,unit:'fed'}];
 const doubled=scaleIngredients(original,2,4);
 assert.deepEqual(doubled.map(i=>i.amount),[400,3]);
 assert.deepEqual(scaleIngredients(doubled,4,2),original);
 const resizedRecipe={...recipe,servings:4,ingredients:doubled};
 assert.equal(calculateShopping([{...meal,servings:2}],[resizedRecipe])[0].required,1.5);
});
