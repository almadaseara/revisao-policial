/* Revisão Policial — service worker. Guarda o app inteiro no aparelho na primeira visita;
   depois abre do cache (funciona sem internet) e busca atualizações em segundo plano. */
const VERSAO='2026-12-15-penal-processo-aprofundado';
const CACHE='rp-'+VERSAO;
self.addEventListener('install',e=>{e.waitUntil((async()=>{const c=await caches.open(CACHE);
  const lista=await (await fetch('files.json',{cache:'no-store'})).json();
  for(let i=0;i<lista.length;i+=20)await c.addAll(lista.slice(i,i+20));
  self.skipWaiting()})())});
self.addEventListener('activate',e=>{e.waitUntil((async()=>{for(const k of await caches.keys())if(k!==CACHE)await caches.delete(k);await self.clients.claim()})())});
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET'||new URL(r.url).origin!==location.origin)return;
  e.respondWith(caches.open(CACHE).then(async c=>{const hit=await c.match(r,{ignoreSearch:true});
    if(hit)return hit;try{const res=await fetch(r);if(res.ok)c.put(r,res.clone());return res}catch(err){return (await c.match('index.html'))||Response.error()}}))});
