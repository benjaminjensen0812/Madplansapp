import { parse } from 'parse5';

const properties = new Set([
 'name', 'headline', 'recipeCategory', 'recipeYield', 'recipeIngredient',
 'recipeInstructions', 'totalTime', 'cookTime', 'prepTime', 'image'
]);
const lineBreakTags = new Set(['br', 'div', 'p', 'li', 'ul', 'ol', 'h2', 'h3', 'h4']);
const ignoredTags = new Set(['script', 'style', 'template', 'noscript']);
const attribute = (node, name) => node.attrs?.find(attr => attr.name === name)?.value;

function* elements(root, stopAtScope = false) {
 const stack = [...(root.childNodes || [])].reverse();
 while (stack.length) {
  const node = stack.pop();
  if (!node.tagName || ignoredTags.has(node.tagName)) continue;
  yield node;
  if (stopAtScope && attribute(node, 'itemscope') !== undefined) continue;
  for (let i = (node.childNodes?.length || 0) - 1; i >= 0; i--) {
   stack.push(node.childNodes[i]);
  }
 }
}

function propertyValue(node) {
 const explicitValue = attribute(node, 'content') ??
  (node.tagName === 'img' ? attribute(node, 'src') : undefined) ??
  (node.tagName === 'time' ? attribute(node, 'datetime') : undefined) ??
  (node.tagName === 'a' ? attribute(node, 'href') : undefined);
 if (explicitValue !== undefined) return explicitValue.trim();

 const parts = [];
 const stack = [node];
 while (stack.length) {
  const child = stack.pop();
  if (child === null) {
   parts.push('\n');
   continue;
  }
  if (child.nodeName === '#text') {
   parts.push(child.value.replace(/\s+/g, ' '));
   continue;
  }
  if (ignoredTags.has(child.tagName)) continue;
  if (lineBreakTags.has(child.tagName)) {
   parts.push('\n');
   stack.push(null);
  }
  for (let i = (child.childNodes?.length || 0) - 1; i >= 0; i--) {
   stack.push(child.childNodes[i]);
  }
 }
 return parts.join('').split('\n').map(line => line.replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n');
}

export function recipeFromMicrodata(html) {
 if (!/schema\.org\/Recipe\b/i.test(html)) return null;

 for (const scope of elements(parse(html))) {
  const types = attribute(scope, 'itemtype')?.split(/\s+/) || [];
  if (attribute(scope, 'itemscope') === undefined ||
   !types.some(type => /^https?:\/\/schema\.org\/Recipe$/i.test(type))) continue;

  const fields = new Map();
  for (const node of elements(scope, true)) {
   for (const prop of attribute(node, 'itemprop')?.split(/\s+/) || []) {
    if (!properties.has(prop)) continue;
    const value = propertyValue(node);
    if (!value) continue;
    if (!fields.has(prop)) fields.set(prop, []);
    fields.get(prop).push(value);
   }
  }
  const name = fields.get('name')?.[0] || fields.get('headline')?.[0];
  const ingredients = fields.get('recipeIngredient');
  if (!name || !ingredients?.length) continue;

  return {
   '@type': 'Recipe',
   name,
   recipeIngredient: ingredients.map(ingredient => ingredient.replace(/\n/g, ' ')),
   recipeInstructions: fields.get('recipeInstructions'),
   recipeCategory: fields.get('recipeCategory'),
   recipeYield: fields.get('recipeYield')?.[0],
   totalTime: fields.get('totalTime')?.[0],
   cookTime: fields.get('cookTime')?.[0],
   prepTime: fields.get('prepTime')?.[0],
   image: fields.get('image')
  };
 }
 return null;
}
