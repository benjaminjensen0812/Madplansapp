import dns from 'node:dns/promises';
import https from 'node:https';
import http from 'node:http';
import net from 'node:net';
import { recipeFromMicrodata } from '../lib/recipe-microdata.js';

function isPublic(address) {
 const a = address.split('.').map(Number);
 return net.isIP(address)===4 && a[0]!==0 && a[0]!==10 && a[0]!==127 && a[0]<224 && !(a[0]===100&&a[1]>=64&&a[1]<=127) && !(a[0]===169&&a[1]===254) && !(a[0]===172&&a[1]>=16&&a[1]<=31) && !(a[0]===192&&a[1]===168) && !(a[0]===192&&a[1]===0) && !(a[0]===198&&(a[1]===18||a[1]===19));
}
export function pinnedLookup(address) { return (_host, opts, cb) => opts.all ? cb(null, [address]) : cb(null, address.address, address.family); }
export async function getPage(raw, redirects=0, allowedHosts=null) {
 const url=new URL(raw); if(!['http:','https:'].includes(url.protocol)||url.username||url.password||url.port||net.isIP(url.hostname)||(allowedHosts&&!allowedHosts.includes(url.hostname))) throw Error('Ugyldigt link');
 const addresses=await dns.lookup(url.hostname,{all:true, family:4}); if(!addresses.length||addresses.some(a=>!isPublic(a.address))) throw Error('Adressen kan ikke importeres');
 return new Promise((resolve,reject)=>{const req=(url.protocol==='https:'?https:http).get(url,{headers:{'User-Agent':'Madplan/1.0','Accept':'text/html'},family:4,autoSelectFamily:false,lookup:pinnedLookup(addresses[0]),timeout:8000},res=>{if(res.statusCode>=300&&res.statusCode<400&&res.headers.location){res.resume(); if(redirects>=3) return reject(Error('For mange viderestillinger'));return resolve(getPage(new URL(res.headers.location,url).href,redirects+1,allowedHosts))} if(res.statusCode!==200){res.resume();return reject(Error('Hjemmesiden kunne ikke hentes'))} let data='';res.setEncoding('utf8');res.on('data',part=>{data+=part;if(data.length>1500000)req.destroy(Error('Siden er for stor'))});res.on('end',()=>resolve(data));});req.on('timeout',()=>req.destroy(Error('Hjemmesiden svarede ikke i tide')));req.on('error',reject)})
}
export function findRecipe(value){if(!value||typeof value!=='object')return null;if(Array.isArray(value)){for(const v of value){const found=findRecipe(v);if(found)return found}return null}if([value['@type']].flat().some(t=>String(t).toLowerCase()==='recipe'))return value;return findRecipe(value['@graph']||value.mainEntity)}
export function instruction(value){if(typeof value==='string')return value;if(Array.isArray(value))return value.map(instruction).filter(Boolean).join('\n');if(value&&typeof value==='object')return instruction(value.text||value.itemListElement||'');return ''}
export function recipeFromHtml(html) {
 for (const match of html.matchAll(/<script\b[^>]*type\s*=\s*["']application\/ld(?:\+|&#(?:x2b|43);)json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
  try {
   const recipe = findRecipe(JSON.parse(match[1]));
   if (recipe) return recipe;
  } catch { /* Prøv næste blok med strukturerede data. */ }
 }
 return recipeFromMicrodata(html);
}
export default async function handler(req,res){if(req.method!=='POST')return res.status(405).json({error:'Metoden understøttes ikke'});try{const token=(req.headers.authorization||'').replace(/^Bearer /,'');const base=process.env.VITE_SUPABASE_URL, key=process.env.VITE_SUPABASE_ANON_KEY;if(!token||!base||!key)return res.status(401).json({error:'Log ind for at importere'});const auth=await fetch(`${base}/auth/v1/user`,{headers:{apikey:key,authorization:`Bearer ${token}`}});if(!auth.ok)return res.status(401).json({error:'Log ind for at importere'});if(typeof req.body?.url!=='string'||req.body.url.length>2048)throw Error('Indtast et gyldigt link');const html=await getPage(req.body.url);const recipe=recipeFromHtml(html);if(!recipe)throw Error('Der blev ikke fundet en opskrift på siden');const duration=String(recipe.totalTime||recipe.cookTime||recipe.prepTime||'').match(/PT(?:(\d+)H)?(?:(\d+)M)?/i);const servings=parseFloat(String(Array.isArray(recipe.recipeYield)?recipe.recipeYield[0]:recipe.recipeYield||''));return res.status(200).json({name:String(recipe.name||''),category:String([recipe.recipeCategory].flat().filter(Boolean)[0]||''),minutes:duration?(Number(duration[1]||0)*60+Number(duration[2]||0)):0,servings:servings>0?servings:4,ingredientLines:Array.isArray(recipe.recipeIngredient)?recipe.recipeIngredient:[],instructions:instruction(recipe.recipeInstructions)});}catch(e){return res.status(400).json({error:e.message||'Importen lykkedes ikke'})}}
