/* Manabrew play mode: card pictures from Scryfall, kept on the device after the first load.
   Without internet the table simply shows the plain tiles. Scryfall asks for few, batched requests (75 names each). */
(function(){'use strict';
const API='https://api.scryfall.com',CACHE='art-1',KEEP=900;
let on=true,info={},norm=x=>x.toLowerCase(),wait=new Map(),miss=new Set(),busy=false,pauseUntil=0,timer=0;const urls=new Map(),loading=new Map(),showing=new Set();
try{info=JSON.parse(localStorage.getItem('mb-art')||'{}')}catch(e){}
const front=n=>n.split(' // ')[0];
const key=d=>d.token?`t:${norm(d.name)}|${d.p??''}|${d.t??''}|${d.colors||''}`:norm(front(d.name));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function keep(){const k=Object.keys(info);if(k.length>3000)for(const x of k.slice(0,k.length-3000))delete info[x];try{localStorage.setItem('mb-art',JSON.stringify(info))}catch(e){}}
function put(k,c,f){const u=(f&&f.image_uris)||c.image_uris;if(u&&u.art_crop)info[k]={a:u.art_crop,n:u.normal,by:(f&&f.artist)||c.artist||''}}
async function api(path,o){const r=await fetch(API+path,{...o,headers:{Accept:'application/json',...(o&&o.headers)}});if(r.status===429){pauseUntil=Date.now()+60000;throw Error('slow down')}if(r.status===404)return null;if(!r.ok)throw Error('scryfall '+r.status);return r.json()}
async function pump(){if(busy||!on)return;busy=true;
  try{while(wait.size&&on){if(Date.now()<pauseUntil)break;
      const cards=[...wait].filter(([,d])=>!d.token).slice(0,75);
      if(cards.length){const j=await api('/cards/collection',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({identifiers:cards.map(([,d])=>({name:front(d.name)}))})});
        for(const c of j&&j.data||[]){put(norm(front(c.name)),c,c.card_faces&&c.card_faces[0]);for(const f of (c.card_faces||[]).slice(1))if(f.image_uris)put(norm(f.name),c,f)}
        for(const [k] of cards){wait.delete(k);if(!info[k])miss.add(k)}}
      else{const [k,d]=[...wait][0];const q=`t:token !"${d.name.replace(/"/g,'')}"`+(d.p!=null?` pow=${d.p} tou=${d.t}`:'');const j=await api('/cards/search?q='+encodeURIComponent(q));
        const l=j&&j.data||[],same=c=>[...((c.card_faces&&c.card_faces[0].colors)||c.colors||[])].sort().join('')===[...(d.colors||'')].sort().join('');const c=l.find(same)||l[0];if(c)put(k,c,c.card_faces&&c.card_faces.find(f=>f.name===d.name));wait.delete(k);if(!info[k])miss.add(k)}
      keep();for(const k of [...showing])if(info[k.replace(/#n$/,'')])image(k);await sleep(120)}
  }catch(e){pauseUntil=Math.max(pauseUntil,Date.now()+20000)}
  busy=false;if(wait.size&&on){clearTimeout(timer);timer=setTimeout(pump,Math.max(200,pauseUntil-Date.now()))}}
function want(d){const k=key(d);if(info[k]||miss.has(k)||wait.has(k))return;wait.set(k,d);if(!busy){clearTimeout(timer);timer=setTimeout(pump,Math.max(30,pauseUntil-Date.now()))}}
/* one picture: device first, then network */
async function blobUrl(u){if(urls.has(u))return urls.get(u);if(loading.has(u))return loading.get(u);
  const p=(async()=>{let c=null,r=null;try{c=await caches.open(CACHE);r=await c.match(u)}catch(e){}
    if(!r){r=await fetch(u);if(!r.ok)throw Error('picture '+r.status);if(c)try{await c.put(u,r.clone());const ks=await c.keys();for(const old of ks.slice(0,Math.max(0,ks.length-KEEP)))await c.delete(old)}catch(e){}}
    const o=URL.createObjectURL(await r.blob());urls.set(u,o);return o})();
  loading.set(u,p);try{return await p}finally{loading.delete(u)}}
const failed=new Map();
async function image(k){const i=info[k.replace(/#n$/,'')],src=i&&(k.endsWith('#n')&&i.n||i.a);if(!i||(failed.get(src)||0)>Date.now())return;try{const u=await blobUrl(src);showing.delete(k);document.querySelectorAll('#pg .pgc[data-art]:not(.ha)').forEach(e=>{if(e.dataset.art===k){e.classList.add('ha');e.insertAdjacentHTML('afterbegin',img(u))}})}catch(e){failed.set(src,Date.now()+20000)}}
const img=u=>`<img class="ar" src="${u}" alt="" decoding="sync" draggable="false">`;
window.MBArt={
  init(n){norm=n},set(v){on=!!v;if(on)pump()},
  /* for a tile: {key, html}; html is empty until the picture is there. whole: the full card instead of only the art */
  tile(d,whole){if(!on)return null;const i=info[key(d)],k=key(d)+(whole?'#n':''),src=i&&(whole&&i.n||i.a);if(i&&urls.has(src))return {key:k,html:img(urls.get(src))};showing.add(k);if(i)image(k);else want(d);return {key:k,html:''}},
  /* ask for picture addresses ahead of time, so a whole game needs only a few requests */
  ahead(l){if(on)l.forEach(want)},
  /* the whole card for the detail sheet */
  async full(d,el){if(!on)return;const k=key(d);for(let n=0;n<100&&!info[k]&&!miss.has(k);n++){want(d);await sleep(150);if(!el.isConnected)return}const i=info[k];if(!i||!i.n)return;try{const u=await blobUrl(i.n);if(!el.isConnected)return;el.innerHTML=`<img src="${u}" alt="" draggable="false">`;el.hidden=false;return i.by}catch(e){}}};
})();
