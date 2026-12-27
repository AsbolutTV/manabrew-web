/* Manabrew play mode, part 2: the game itself (turns, mana, combat, triggers) and the offline bots.
   No screen code in here: people are asked through ui.ask(player, question), bots answer themselves. */
(function(root){'use strict';
const MC=root.MBCards||require('./play-cards.js');const {TOK,blank}=MC;
const has=(o,k)=>!!(o&&o[k]);
const DB={rows:[],txt:[],cache:new Map()};
function init(rows,txt){DB.rows=rows;DB.txt=txt;DB.cache.clear();MC.setSubtypes(rows)}
function rowDef(i){let d=DB.cache.get(i);if(!d){d=MC.compile(DB.rows[i],DB.txt[i]);DB.cache.set(i,d)}return d}
const def=c=>c.tok?(typeof c.tok==='string'?TOK[c.tok]:c.tok):rowDef(c.i);
const isT=(d,t)=>d.types.includes(t);
const isPermCard=d=>!isT(d,'Instant')&&!isT(d,'Sorcery');
let T=(en,de)=>en,nmd=d=>d.name;const setLang=(f,n)=>{T=f;if(n)nmd=n};
const COLS='WUBRG';

class Game{
  constructor(state,ui){this.s=state;this.ui=ui;this.dead=false;this.tq=[];this.dirty()}
  /* ----- basics ----- */
  rnd(){let a=this.s.seed=(this.s.seed+0x6D2B79F5)|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}
  shuffle(a){for(let i=a.length-1;i>0;i--){const j=Math.floor(this.rnd()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
  id(){return ++this.s.nid}
  dirty(){this._ch=new Map();this._st=null}
  P(i){return this.s.pl[i]}
  alive(){return this.s.pl.filter(p=>!p.lost)}
  opps(i){return this.s.pl.filter(p=>!p.lost&&p.i!==i)}
  order(from){const n=this.s.pl.length,o=[];for(let k=0;k<n;k++){const p=this.s.pl[(from+k)%n];if(!p.lost)o.push(p)}return o}
  *perms(){for(const p of this.s.pl)for(const m of p.bf)yield m}
  perm(id){for(const m of this.perms())if(m.id===id)return m;return null}
  on(m){return !!m&&this.P(m.ctrl).bf.includes(m)}
  log(en,de,k){const l={t:T(en,de??en),k:k||'',n:this.s.turnNo};this.s.log.push(l);if(this.s.log.length>250)this.s.log.shift();this.ui&&this.ui.log&&this.ui.log(l)}
  async pause(k,d){if(this.ui&&this.ui.pause)await this.ui.pause(k,d);if(this.dead)await new Promise(()=>{})}
  async ask(i,q){const p=this.P(i);if(p.bot)return Bot.answer(this,p,q);const a=await this.ui.ask(i,q);if(this.dead)await new Promise(()=>{});return a}
  nm(m){return nmd(def(m.c||m))}

  /* ----- characteristics ----- */
  statics(){if(this._st)return this._st;const o=[];for(const m of this.perms()){const d=def(m.c);if(d.stat.length)for(const s of d.stat)o.push({m,s})}return this._st=o}
  types(m){const d=def(m.c);return m.crewed||m.anim?[...new Set([...d.types,'Creature'])]:d.types}
  isC(m){return this.types(m).includes('Creature')}
  ch(m){
    if(m.lki)return m.lki;let c=this._ch.get(m.id);if(c)return c;
    const d=def(m.c);c={p:d.p||0,t:d.t||0,kw:{...d.kw}};this._ch.set(m.id,c); // set first: breaks cycles
    if(d.pe!=null)c.p=this.val(d.pe,{src:m,ctrl:m.ctrl,x:0});if(d.te!=null)c.t=this.val(d.te,{src:m,ctrl:m.ctrl,x:0});
    c.p+=(m.ctr.p1||0)-(m.ctr.m1||0);c.t+=(m.ctr.p1||0)-(m.ctr.m1||0);
    for(const {m:src,s} of this.statics()){
      if(!s.kw)continue;if(s.att?src.att!==m.id:s.self?src!==m:!this.match(s.f,m,{src,ctrl:src.ctrl,stat:1}))continue;
      if(s.cond&&!this.cond(s.cond,{src,ctrl:src.ctrl}))continue;
      const k=s.per!=null?this.val(s.per,{src,ctrl:src.ctrl}):1;c.p+=s.p*k;c.t+=s.t*k;for(const z in s.kw)c.kw[z]=s.kw[z]}
    for(const t of m.tmp){c.p+=t.p;c.t+=t.t;for(const z in t.kw)c.kw[z]=t.kw[z]}
    if(c.kw.nodef)delete c.kw.defender;
    return c}
  kw(m,k){return has(this.ch(m).kw,k)}
  isCmd(c){return !c.tok&&this.P(c.owner).cmdIds.includes(c.id)}
  match(f,o,ctx){ // o: permanent or card
    if(!f)return true;const pm=o.c?o:null,card=pm?pm.c:o,d=def(card);const me=ctx.ctrl;const ctl=pm?pm.ctrl:(card.castBy??card.owner);
    if(f.ctrl==='you'&&ctl!==me)return false;if(f.ctrl==='opp'&&ctl===me)return false;if(f.ctrl==='that'&&ctx.that_p!=null&&ctl!==ctx.that_p)return false;
    if(f.other&&ctx.src&&pm&&pm.id===ctx.src.id)return false;if(f.own&&card.owner!==me)return false;
    if(f.tap&&!pm?.tap)return false;if(f.atk&&!pm?.atk)return false;if(f.ctr&&!(pm?.ctr.p1>0))return false;
    if(f.chosen){const src=ctx.src&&ctx.src.chosen;if(!src||!(d.sub.includes(src)||has(d.kw,'changeling')))return false}
    const types=pm?this.types(pm):d.types;
    if(!f.any.some(g=>{
      if(pm&&g.spell&&!g.t.length&&!g.perm)return false;
      if(!pm&&g.perm&&!isPermCard(d))return false;
      if(!g.t.every(t=>types.includes(t)))return false;if(!g.s.every(s=>d.sub.includes(s)||(has(d.kw,'changeling')&&!/^(Plains|Island|Swamp|Mountain|Forest|Equipment|Aura|Vehicle|Treasure|Food|Clue)$/.test(s))))return false;
      if(g.not.some(t=>types.includes(t)||d.sub.includes(t)))return false;
      if(g.tok!=null&&!!card.tok!==!!g.tok)return false;if(g.cmd&&!this.isCmd(card))return false;
      if(g.atk&&!pm?.atk)return false;if(g.blk&&!pm?.blk)return false;if(g.tap!=null&&!!pm?.tap!==!!g.tap)return false;
      if(g.leg!=null&&!!d.leg!==!!g.leg)return false;if(g.basic!=null&&!!d.basic!==!!g.basic)return false;
      if(g.col!=null&&(g.col===''?d.colors!=='':![...g.col].some(k=>d.colors.includes(k))))return false;if(g.ncol&&[...g.ncol].some(k=>d.colors.includes(k)))return false;
      if(g.multi&&d.colors.length<2)return false;if(g.hist&&!(d.leg||types.includes('Artifact')||d.sub.includes('Saga')))return false;return true}))return false;
    const X=v=>v==='x'?(ctx.x||0):v;
    if(f.mvMax!=null&&d.mv>X(f.mvMax))return false;if(f.mvMin!=null&&d.mv<X(f.mvMin))return false;
    if(f.pMax!=null||f.pMin!=null||f.tMax!=null||f.tMin!=null){const c=pm&&!ctx.stat?this.ch(pm):{p:d.p||0,t:d.t||0};if(f.pMax!=null&&c.p>X(f.pMax))return false;if(f.pMin!=null&&c.p<X(f.pMin))return false;if(f.tMax!=null&&c.t>X(f.tMax))return false;if(f.tMin!=null&&c.t<X(f.tMin))return false}
    if(f.kw||f.nokw){const k=pm&&!ctx.stat?this.ch(pm).kw:d.kw;if(f.kw&&!k[f.kw])return false;if(f.nokw&&k[f.nokw])return false}
    return true}
  count(f,ctx){let n=0;for(const m of this.perms())if(this.match(f,m,ctx))n++;return n}
  val(v,ctx){
    if(typeof v==='number')return v;if(!v)return 0;const me=ctx.ctrl,p=this.P(me);
    if(v.mul!=null)return v.mul*this.val(v.of,ctx);if(v.x)return ctx.x||0;if(v.that)return ctx.that||0;
    if(v.hand)return v.hand==='that'?this.P(ctx.that_p??me).hand.length:p.hand.length;if(v.opps)return this.opps(me).length;
    if(v.cnt)return this.count(v.cnt,ctx);if(v.gy)return (v.all?this.s.pl:[p]).reduce((s,q)=>s+q.gy.filter(c=>this.match({...v.gy,ctrl:null},c,ctx)).length,0);
    const o=k=>k==='self'?ctx.src:(ctx.it&&ctx.it[0]);const stat=(m,k)=>!m?0:m.c?this.ch(m)[k]:(def(m)[k]||0);
    if(v.pow)return Math.max(0,stat(o(v.pow),'p'));if(v.tou)return Math.max(0,stat(o(v.tou),'t'));if(v.mv){const m=o(v.mv);return m?def(m.c||m).mv:0}
    if(v.maxp){let b=0;for(const m of this.perms())if(this.match(v.maxp,m,ctx))b=Math.max(b,this.ch(m).p);return b}
    if(v.sump){let b=0;for(const m of this.perms())if(this.match(v.sump,m,ctx))b+=this.ch(m).p;return b}
    if(v.ctr)return ctx.src?(ctx.src.ctr.p1||0)+Object.keys(ctx.src.ctr).filter(k=>k!=='p1'&&k!=='m1').reduce((s,k)=>s+ctx.src.ctr[k],0):0;
    if(v.spells)return Math.max(0,p.spells-1);if(v.died)return this.s.died;return 0}
  cond(c,ctx){const p=this.P(ctx.ctrl);const r=(()=>{switch(c.c){
    case 'ctl':{const n=this.count(c.f,ctx);return c.none?n===0:n>=(typeof c.n==='number'?c.n:1)}
    case 'life':return p.life>=c.n;case 'lifeMax':return p.life<=c.n;case 'hell':return !p.hand.length;case 'myturn':return this.s.turn===p.i;
    case 'landless':{const l=q=>q.bf.filter(m=>isT(def(m.c),'Land')).length,k=l(p);return this.opps(p.i).some(q=>l(q)>k)}
    case 'gained':return p.gained>0;case 'died':return this.s.died>0;case 'attacked':return !!p.attacked;case 'opplost':return this.opps(p.i).some(q=>q.lostLife>0);
    case 'self':return ctx.src&&(c.k==='attacking'?!!ctx.src.atk:c.k==='tapped'?!!ctx.src.tap:!ctx.src.tap);
    case 'gy':return p.gy.length>=c.n;case 'hand':return p.hand.length>=c.n;case 'kick':return !!(ctx.kick||ctx.src&&ctx.src.kick);case 'cmd':return p.bf.some(m=>this.isCmd(m.c));
    case 'fast':return p.bf.filter(m=>m!==ctx.src&&isT(def(m.c),'Land')).length<=2;case 'opps':return this.opps(p.i).length>=c.n;
    case 'opplands':return this.opps(p.i).reduce((s,q)=>s+q.bf.filter(m=>isT(def(m.c),'Land')).length,0)>=c.n;case 'low13':return this.alive().some(q=>q.life<=13);default:return false}})();return c.not?!r:r}
  flag(i,k){let n=0;for(const {m,s} of this.statics())if(m.ctrl===i&&s[k])n+=s[k]===true?1:+s[k]||1;return n}
  oppFlag(i,k){return this.statics().some(({m,s})=>m.ctrl!==i&&s[k])}

  /* ----- mana ----- */
  units(i,o={}){ // every single mana p could make right now
    const p=this.P(i),out=[];let n=0;
    for(const [k,v] of Object.entries(p.pool))for(let z=0;z<v;z++)out.push({src:'pool',col:k,k,w:-5,u:n++});
    for(const m of p.bf){const d=def(m.c);if(o.excl===m.id)continue;const c=this.isC(m);
      const opts=m.tap||c&&m.sick&&!this.kw(m,'haste')||this.kw(m,'noact')&&c?[]:d.mana.filter(a=>a.tap&&(!a.fil||p.bf.length>1));
      const best=opts.map(a=>({a,amt:a.per!=null?this.val(a.per,{src:m,ctrl:i}):a.amt})).filter(x=>x.amt>0&&!(x.a.sac&&o.nosac)&&!((x.a.life||0)>=p.life)).sort((x,y)=>(x.a.sac?1:0)-(y.a.sac?1:0)||(x.a.life||0)-(y.a.life||0)||y.amt-x.amt);
      if(best.length){const b=best[0];const cols=x=>x.a.col==='I'?(p.ident||'C'):x.a.col;
        const alt=best.filter(x=>x!==b&&x.amt===b.amt&&!!x.a.sac===!!b.a.sac);
        for(let z=0;z<b.amt;z++){const col=b.a.units?b.a.units[z]:cols(b),more=alt.map(cols).join('');out.push({src:m.id,col:[...new Set(col+more)].join(''),free:b.a.life?col0(alt,cols):null,sac:b.a.sac,life:b.a.life||0,alife:more&&!b.a.life?Math.min(...alt.map(x=>x.a.life||0)):0,base:col,w:(b.a.sac?6:0)+(b.a.life?2:0)+(c?2:0)+new Set(col).size*.3+b.amt*.1,u:n++})}}
      else if(o.convoke&&c&&!m.tap)out.push({src:m.id,col:d.colors||'C',w:4+this.ch(m).p*.2,u:n++,gen:1});
      else if(o.improvise&&!m.tap&&isT(d,'Artifact'))out.push({src:m.id,col:'',w:3,u:n++,gen:1})}
    return out;function col0(){return null}}
  solve(i,c,o={}){ // c:{g,pips}; returns the units to use, or null
    const us=this.units(i,o).sort((a,b)=>a.w-b.w);const pips=c.pips||[],use=new Map();let life=0;
    if(us.length<(c.g||0)+pips.filter(k=>!k.includes('P')).length)return null;
    const can=(u,k)=>k==='C'?u.col.includes('C')&&!u.gen:[...k.replace('P','')].some(z=>u.col.includes(z));
    const order=pips.map((k,x)=>({k,x,n:us.filter(u=>can(u,k)).length})).sort((a,b)=>a.n-b.n);
    const got={};const aug=(pi,seen)=>{for(const u of us){if(seen.has(u.u)||!can(u,pi.k))continue;seen.add(u.u);if(got[u.u]==null||aug(got[u.u],seen)){got[u.u]=pi;return true}}return false};
    for(const pi of order)if(!aug(pi,new Set())){if(pi.k.includes('P'))life+=2;else return null}
    for(const u of us)if(got[u.u]!=null)use.set(u.u,{u,k:got[u.u].k});
    let g=c.g||0;const srcs=new Set([...use.values()].map(x=>x.u.src));
    const rest=us.filter(u=>!use.has(u.u)).sort((a,b)=>(srcs.has(b.src)&&b.src!=='pool')-(srcs.has(a.src)&&a.src!=='pool')||a.w-b.w);
    for(const u of rest){if(g<=0)break;use.set(u.u,{u,k:'g'});g--}
    if(g>0)return null;const list=[...use.values()];const pl=new Set();for(const {u,k} of list)if(u.src!=='pool'&&!pl.has(u.src)){pl.add(u.src);life+=u.life||0;if(u.alife&&k!=='g'&&!can({...u,col:u.base},k))life+=u.alife}
    if(life&&life>=this.P(i).life)return null;return {list,life}}
  async payMana(i,c,o){const s=this.solve(i,c,o);if(!s)return false;const p=this.P(i),done=new Set();
    for(const {u} of s.list){if(u.src==='pool'){p.pool[u.k]--;continue}if(done.has(u.src))continue;done.add(u.src);const m=this.perm(u.src);if(!m)continue;if(u.sac)await this.sacrifice(m);else m.tap=true}
    if(s.life)this.loseLife(i,s.life);this.dirty();return true}
  avail(i){return this.units(i).length}
  maxX(i,c,o){let x=0;while(x<60&&this.solve(i,{g:c.g+(x+1)*(c.x||1),pips:c.pips},o))x++;return x}

  /* ----- casting ----- */
  castCost(i,card,o={}){const d=def(card);const b=o.fb?d.fb:d.cost;const c={g:b.g||0,pips:[...(b.pips||[])],x:b.x||0};
    if(o.kick&&d.kick){c.g+=d.kick.g;c.pips.push(...d.kick.pips)}
    if(d.addc){c.g+=d.addc.g;c.pips.push(...d.addc.pips)}
    if(o.free||d.freecmd&&this.P(i).bf.some(m=>this.isCmd(m.c)))return {g:0,pips:[],x:0};
    if(o.from==='cz')c.g+=2*(this.P(i).tax[card.id]||0);let red=0;
    card.castBy=i;for(const {m,s} of this.statics())if(s.red&&m.ctrl===i&&this.match(s.f,card,{ctrl:i,src:m}))red+=s.red;delete card.castBy;
    if(d.selfred)red+=d.selfred.n*this.val(d.selfred.per,{ctrl:i});
    if(d.kw.delve)red+=Math.min(c.g,this.P(i).gy.length);
    c.red=red;c.g=Math.max(0,c.g-red);return c}
  manaOpt(d){return {convoke:has(d.kw,'convoke'),improvise:has(d.kw,'improvise')}}
  extraOk(i,a,src){ // can the non-mana part of a cost be paid?
    if(!a)return true;const p=this.P(i);
    if(a.life&&p.life<=a.life)return false;if(a.disc&&p.hand.filter(c=>c!==src).length<this.val(a.disc,{ctrl:i}))return false;
    if(a.sacF&&p.bf.filter(m=>this.match(a.sacF,m,{ctrl:i,src})).length<a.sacN)return false;
    if(a.tapF&&p.bf.filter(m=>!m.tap&&m!==src&&this.match(a.tapF,m,{ctrl:i,src})).length<a.tapN)return false;return true}
  timing(i,d,instant){const flash=isT(d,'Instant')||has(d.kw,'flash');if(instant)return flash;return this.s.turn===i||flash}
  canCast(i,card,from,instant){const d=def(card);if(isT(d,'Land')||!this.timing(i,d,instant))return false;
    if(from==='gy'&&!d.fb)return false;if(!d.cost)return false;const o={from,fb:from==='gy'};
    if(from==='gy'&&!this.extraOk(i,d.fb,card))return false;
    if(!this.extraOk(i,d.addc,card))return false;if(!this.solve(i,this.castCost(i,card,o),this.manaOpt(d)))return false;
    return this.hasTargets(i,d)}
  hasTargets(i,d){if(d.ench)return this.cands({tgt:'perm',f:d.ench},{ctrl:i}).length>0;
    if(d.modes)return d.modes.ms.filter(fx=>this.fxOk(i,fx)).length>=Math.max(d.modes.min,1);return !d.spell||this.fxOk(i,d.spell)}
  fxOk(i,fx,src,x){for(const e of fx){if(e.op==='cnt'){if(!this.s.stack.some(it=>this.cntOk(e,it,i)))return false;continue}for(const t of [e.o,e.a,e.who])if(t&&t.tgt&&!t.choose&&!(t.min===0)&&!this.cands(t,{ctrl:i,src,x:x??99}).length)return false}return true}
  cntOk(e,it,i){if(it.kind!=='spell'||it.d.kw.nocnt)return false;if(this.statics().some(({m,s})=>m.ctrl===it.p&&s.nocnt&&(s.nocnt===1||isT(it.d,s.nocnt))))return false;it.card.castBy=it.p;const r=this.match(e.f,it.card,{ctrl:i});delete it.card.castBy;return r}
  cands(t,ctx){ // legal choices for a target
    const i=ctx.ctrl,out=[];const pl=()=>{for(const p of this.alive())if(!(t.tgt==='opp'&&p.i===i)&&!(p.i!==i&&this.flag(p.i,'phex')))out.push({pl:p.i})};
    if(t.tgt==='player'||t.tgt==='opp'){pl();return out}if(t.tgt==='any')pl();
    const f=t.tgt==='any'?{any:[{t:['Creature'],s:[],not:[]},{t:['Planeswalker'],s:[],not:[]}]}:t.f;
    for(const m of this.perms()){if(!this.match(f,m,ctx))continue;if(!t.choose){const k=this.ch(m).kw;if(k.shroud||k.hexproof&&m.ctrl!==i)continue;if(k.prot&&ctx.src&&this.prot(k.prot,ctx.src))continue;if(k.ward&&m.ctrl!==i&&ctx.ward!==false&&!this.solve(i,{g:k.ward+(ctx.reserve||0),pips:[]}))continue}out.push({id:m.id})}
    return out}
  prot(pr,src){const d=def(src.c||src);if(/everything/.test(pr))return true;for(const [w,c] of Object.entries({white:'W',blue:'U',black:'B',red:'R',green:'G'}))if(pr.includes(w)&&d.colors.includes(c))return true;return /creatures/.test(pr)&&isT(d,'Creature')}
  HARM(op,e){return {dmg:1,des:1,exi:1,bnc:1,tap:1,ctl:1,goad:1,bite:1,sacO:1}[op]?1:op==='pump'?(typeof e.p==='number'&&typeof e.t==='number'?(e.p+e.t<0||e.kw.noblk?1:-1):(e.p&&e.p.mul<0?1:-1)):op==='ctr'?(e.k==='m1'?1:-1):op==='life'?(e.n&&e.n.mul<0||e.n<0?1:-1):op==='draw'?-1:op==='disc'||op==='mill'||op==='sac'||op==='half'||op==='poison'?1:op==='exgy'?1:-1}
  /* choose every target up front so opponents can see and answer them */
  async pickT(i,fx,ctx,src){
    for(let k=0;k<fx.length;k++){const e=fx[k];
      if(e.op==='modes'){const ch=await this.pickModes(i,e,ctx,src);if(!ch)return false;ctx.md=ctx.md||new Map();ctx.md.set(e,ch);for(const z of ch)if(!await this.pickT(i,e.ms[z],ctx,src))return false;continue}
      if(e.op==='cnt'){const l=this.s.stack.filter(it=>this.cntOk(e,it,i));if(!l.length)return false;let it=l[l.length-1];if(l.length>1&&!this.P(i).bot){const a=await this.ask(i,{t:'pick',items:l.map(z=>({card:z.card})),min:1,max:1,cancel:!ctx.trig,text:T('Counter which spell?','Welchen Zauber neutralisieren?')});if(!a||!a.length)return false;it=l[a[0]]}ctx.tg.set(e,[{stack:it.id}]);continue}
      if((e.op==='if'||e.op==='may'||e.op==='unless')&&e.fx.length){if(e.op==='if'&&!ctx.trig&&!this.cond(e.c,ctx))continue;if(!await this.pickT(i,e.fx,ctx,src)&&!ctx.trig)return false}
      for(const key of ['a','o','who']){const t=e[key];if(!t||!t.tgt||t.choose)continue;
        const c=this.cands(t,ctx);const max=Math.min(c.length,t.max==null?1:this.val(t.max,ctx)),min=t.min===0?0:Math.min(max,t.max==null?1:this.val(t.max,ctx));
        if(!c.length){if(t.min===0||ctx.trig){ctx.tg.set(t,[]);continue}return false}
        let a=c.length===1&&min===1&&(this.P(i).bot||ctx.trig)?[c[0]]:null;
        if(!a){const r=await this.ask(i,{t:'target',items:c,min,max,harm:this.HARM(e.op,e)*(key==='a'?-1:1),e,src,ctx,cancel:!ctx.trig,text:e.txt||''});if(!r)return false;a=r}
        for(const z of a)if(z.id){const m=this.perm(z.id),w=m&&m.ctrl!==i&&this.ch(m).kw.ward;if(w)await this.payMana(i,{g:w,pips:[]})}
        ctx.tg.set(t,a)}}
    return true}
  async pickModes(i,e,ctx,src){let [mn,mx]=[e.min,e.max];if(e.cmd&&this.P(i).bf.some(m=>this.isCmd(m.c)))mx=Math.max(mx,2);const ok=e.ms.map((f,z)=>z).filter(z=>this.fxOk(i,e.ms[z],src,ctx.x));if(!ok.length)return ctx.trig?[]:null;mx=Math.min(mx,ok.length);mn=Math.min(mn,mx);
    if(ok.length===1&&mn===1)return ok;return this.ask(i,{t:'modes',opts:ok.map(z=>({z,tx:e.tx[z]})),min:mn,max:mx,e,ctx,src,cancel:!ctx.trig})}
  async paySpecial(i,a,src,ctx){ // non-mana costs
    if(!a)return true;const p=this.P(i);
    if(a.life){this.loseLife(i,a.life)}
    if(a.disc)await this.discard(i,this.val(a.disc,{ctrl:i}));
    if(a.sacF)for(let k=0;k<a.sacN;k++){const l=p.bf.filter(m=>this.match(a.sacF,m,{ctrl:i,src}));if(!l.length)return false;const r=l.length===1?[0]:await this.ask(i,{t:'pick',items:l.map(m=>({id:m.id})),min:1,max:1,low:1,text:T('Sacrifice','Opfern')});const m=l[(r&&r[0])||0];ctx.it=[m];await this.sacrifice(m)}
    if(a.tapF){const l=p.bf.filter(m=>!m.tap&&m!==src&&this.match(a.tapF,m,{ctrl:i,src}));l.sort((x,y)=>this.worth(x)-this.worth(y)).slice(0,a.tapN).forEach(m=>m.tap=true)}
    return true}
  async cast(i,card,o={}){ // o:{from, x, kick, free, fb}
    const p=this.P(i),d=def(card);const from=o.from||'hand';const ctx={ctrl:i,src:card,tg:new Map(),x:0,it:[],cast:1};
    if(d.kick&&!o.fb&&!o.free){const kc=this.castCost(i,card,{...o,kick:1});if(this.solve(i,kc,this.manaOpt(d))){ctx.kick=o.kick=await this.ask(i,{t:'yes',text:T('Pay the kicker cost?','Bonuskosten bezahlen?'),card,bot:true})}}
    const c=this.castCost(i,card,o);
    if(c.x){const mx=this.maxXs(i,c,d);const v=o.x!=null?o.x:await this.ask(i,{t:'num',min:0,max:mx,card,text:'X'});if(v==null)return false;ctx.x=Math.min(v,mx);c.g+=Math.max(0,ctx.x*c.x-(c.over||0))}
    let modes=null;ctx.reserve=c.g+c.pips.length;
    if(d.modes){modes=await this.pickModes(i,d.modes,ctx,card);if(!modes)return false;for(const z of modes)if(!await this.pickT(i,d.modes.ms[z],ctx,card))return false}
    else if(d.spell&&!await this.pickT(i,d.spell,ctx,card))return false;
    let att=null;if(d.ench){const t={tgt:'perm',f:d.ench},l=this.cands(t,ctx);if(!l.length)return false;const harm=this.auraHarm(d);const r=await this.ask(i,{t:'target',items:l,min:1,max:1,harm,src:card,ctx,cancel:true,text:T('Enchant what?','Was verzaubern?')});if(!r||!r.length)return false;att=r[0].id}
    if(!this.extraOk(i,d.addc,card)||!await this.payMana(i,c,this.manaOpt(d)))return false;
    this.take(p,card);
    if(d.kw.delve&&c.red){const need=Math.min(p.gy.length,c.red);p.ex.push(...p.gy.splice(0,need))}
    await this.paySpecial(i,o.fb?{...d.fb,g:0}:null,card,ctx);await this.paySpecial(i,d.addc,card,ctx);
    if(from==='cz')p.tax[card.id]=(p.tax[card.id]||0)+1;
    p.spells++;const it={id:this.id(),kind:'spell',p:i,card,d,ctx,from,modes,att,fb:!!o.fb};this.s.stack.push(it);this.dirty();
    this.log(`${p.name} casts ${nmd(d)}${ctx.x?' (X='+ctx.x+')':''}${this.tgtText(ctx,' → ')}`,`${p.name} spielt ${nmd(d)}${ctx.x?' (X='+ctx.x+')':''}${this.tgtText(ctx,' → ')}`,'cast');
    await this.pause('cast',it);
    card.castBy=i;this.emit('cast',{p:i,card,nth:p.spells});this.emit('castself',{p:i,card,x:ctx.x});delete card.castBy;await this.flush();
    if(d.kw.cascade)await this.cascade(i,d.mv);
    await this.respond(it);
    const k=this.s.stack.indexOf(it);if(k>=0)this.s.stack.splice(k,1);
    if(it.gone){await this.flush();return true}
    if(it.countered){this.toGy(card,from==='gy');this.log(`${nmd(d)} is countered`,`${nmd(d)} wird neutralisiert`,'bad');await this.flush();return true}
    if(isPermCard(d)){await this.enter(card,i,{x:ctx.x,kick:ctx.kick,att,cast:1})}
    else{const copies=d.kw.storm?this.s.pl.reduce((s,q)=>s+q.spells,0)-1:0;
      for(let z=0;z<=Math.min(copies,20);z++){if(modes)for(const y of modes)await this.run(d.modes.ms[y],ctx);else if(d.spell)await this.run(d.spell,ctx)}
      if(d.exSelf||it.fb)this.P(card.owner).ex.push(card);else if(!ctx.movedSelf)this.toGy(card)}
    if(!p.bot&&d.un.length)await this.ask(i,{t:'manual',card,d});
    await this.flush();return true}
  maxXs(i,c,d){let x=0;while(x<40&&this.solve(i,{g:c.g+(x+1)*c.x,pips:c.pips},this.manaOpt(d)))x++;return x}
  auraHarm(d){const s=d.stat.find(z=>z.att);if(d.stat.some(z=>z.steal))return 1;return s&&(s.p+s.t<0||s.kw.noatk||s.kw.noblk||s.kw.noun)?1:-1}
  tgtText(ctx,pre){const a=[];for(const l of ctx.tg.values())for(const z of l){if(z.pl!=null)a.push(this.P(z.pl).name);else if(z.id){const m=this.perm(z.id);if(m)a.push(this.nm(m))}else if(z.stack){const it=this.s.stack.find(q=>q.id===z.stack);if(it)a.push(nmd(it.d))}}return a.length?pre+a.slice(0,4).join(', '):''}
  take(p,card){for(const q of this.s.pl)for(const z of ['hand','cz','gy','ex','lib']){const k=q[z].indexOf(card);if(k>=0){q[z].splice(k,1);delete card.may;return z}}return null}
  toGy(card,ex){if(card.tok)return;const p=this.P(card.owner);if(this.isCmd(card)){p.cz.push(card);return}(ex?p.ex:p.gy).push(card)}
  async cascade(i,mv){const p=this.P(i),seen=[];let hit=null;while(p.lib.length){const c=p.lib.shift(),d=def(c);if(!isT(d,'Land')&&d.mv<mv){hit=c;break}seen.push(c)}this.shuffle(seen);p.lib.push(...seen);if(hit){p.ex.push(hit);if(this.hasTargets(i,def(hit))&&await this.ask(i,{t:'yes',card:hit,text:T(`Cast ${nmd(def(hit))} for free?`,`${nmd(def(hit))} kostenlos spielen?`)}))await this.cast(i,hit,{from:'ex',free:1,x:0});if(p.ex.includes(hit)){p.ex.splice(p.ex.indexOf(hit),1);p.lib.push(hit)}}}
  async respond(it){ // everyone else may answer
    if(this.s.stack.length>8)return;
    for(const q of this.order((it.p+1)%this.s.pl.length)){if(q.i===it.p||q.lost||it.countered)continue;
      for(let guard=0;guard<6;guard++){const opt=this.instants(q.i);if(!opt.length)break;const r=await this.ask(q.i,{t:'respond',item:it,opts:opt});if(!r)break;if(r.act){await this.activate(q.i,r.m,r.act)}else await this.cast(q.i,r.card,{from:r.from});if(it.countered)break}}}
  instants(i){const p=this.P(i),o=[];for(const [z,l] of [['hand',p.hand],['cz',p.cz],['gy',p.gy]])for(const c of l){const d=def(c);if((isT(d,'Instant')||has(d.kw,'flash'))&&this.canCast(i,c,z,true))o.push({card:c,from:z})}for(const c of p.ex)if(c.may&&c.may.p===i&&this.canCast(i,c,'ex',true))o.push({card:c,from:'ex'});return o}

  /* ----- abilities ----- */
  acts(i,instant){const o=[];const p=this.P(i);for(const m of p.bf){const d=def(m.c);d.act.forEach((a,k)=>{if(!a.cost.fromGy&&this.canAct(i,m,a,instant))o.push({m,a,k})});if(d.crew&&!m.crewed&&!instant){const l=this.crewers(m);if(l)o.push({m,crew:1})}}
    if(!instant)for(const c of p.gy)def(c).act.forEach((a,k)=>{if(a.cost.fromGy&&this.s.turn===i&&this.solve(i,a.cost)&&this.extraOk(i,a.cost,c)&&this.fxOk(i,a.fx))o.push({c,a,k})});return o}
  crewers(m){const l=this.P(m.ctrl).bf.filter(z=>z!==m&&!z.tap&&this.isC(z)).sort((a,b)=>this.ch(b).p-this.ch(a).p);let n=0;const u=[];for(const z of l.reverse()){if(n>=def(m.c).crew)break;u.push(z);n+=this.ch(z).p}return n>=def(m.c).crew?u:null}
  canAct(i,m,a,instant){const c=a.cost;if(instant&&a.sorc)return false;if(a.sorc&&this.s.turn!==i)return false;
    if(a.loy!=null){if(m.loyUsed||instant||this.s.turn!==i)return false;if((m.ctr.loy||0)+a.loy<0)return false;return this.fxOk(i,a.fx,m)}
    if(this.isC(m)&&this.kw(m,'noact'))return false;if(c.tap&&(m.tap||this.isC(m)&&m.sick&&!this.kw(m,'haste')))return false;if(a.lim&&m.used&&m.used[a.txt])return false;
    if(a.cond&&!this.cond(a.cond,{src:m,ctrl:i}))return false;if(c.rem&&(m.ctr[c.remK]||0)<this.val(c.rem,{ctrl:i,x:1}))return false;
    if(!this.extraOk(i,c,m)||!this.solve(i,c,{excl:c.tap||c.sac?m.id:0}))return false;return this.fxOk(i,a.fx,m)}
  async activate(i,m,a){
    const p=this.P(i),c=a.cost,ctx={ctrl:i,src:m,tg:new Map(),x:0,it:[]};
    if(c.x){const mx=this.maxX(i,{g:c.g,pips:c.pips,x:1},{excl:c.tap?m.id:0});const v=await this.ask(i,{t:'num',min:0,max:mx,text:'X',src:m});if(v==null)return false;ctx.x=v}
    ctx.reserve=(c.g||0)+(c.pips||[]).length;if(!await this.pickT(i,a.fx,ctx,m))return false;
    if(!await this.payMana(i,{g:(c.g||0)+ctx.x,pips:c.pips||[]},{excl:c.tap||c.sac?m.id:0}))return false;
    if(c.tap)m.tap=true;if(a.loy!=null){m.ctr.loy=(m.ctr.loy||0)+a.loy;m.loyUsed=1}if(a.lim)(m.used=m.used||{})[a.txt]=1;if(c.rem){m.ctr[c.remK]-=this.val(c.rem,ctx)}
    if(m.c)this.dirty();await this.paySpecial(i,c,m,ctx);
    this.log(`${p.name} uses ${this.nm(m)}${this.tgtText(ctx,' → ')}`,`${p.name} aktiviert ${this.nm(m)}${this.tgtText(ctx,' → ')}`,'act');
    if(c.sac){this.keep(m);await this.sacrifice(m)}if(c.bounce)await this.leave(m,'hand');if(c.exSelf&&!m.c){this.take(p,m);p.ex.push(m)}
    await this.pause('act',{m,a});await this.run(a.fx,ctx);await this.sba();await this.flush();return true}
  async crew(i,m){const l=this.crewers(m);if(!l)return false;l.forEach(z=>z.tap=true);m.crewed=1;this.dirty();this.log(`${this.P(i).name} crews ${this.nm(m)}`,`${this.P(i).name} bemannt ${this.nm(m)}`);return true}
  async cycle(i,card){const p=this.P(i),d=def(card);if(!d.cyc||!this.solve(i,d.cyc)||!this.extraOk(i,d.cyc,card))return false;await this.payMana(i,d.cyc);if(d.cyc.life)this.loseLife(i,d.cyc.life);this.take(p,card);p.gy.push(card);this.log(`${p.name} cycles ${nmd(d)}`,`${p.name} wirft ${nmd(d)} um`);this.emit('disc',{p:i,card});if(d.cycL)await this.op({op:'srch',f:d.cycL,n:1,to:'hand',who:{pl:'you'}},{ctrl:i,tg:new Map(),it:[]});else await this.draw(i,1);await this.flush();return true}
  async playLand(i,card,back){const p=this.P(i);if(p.lands>=1+this.flag(i,'xland')+(p.xl||0))return false;this.take(p,card);p.lands++;this.log(`${p.name} plays ${nmd(def(card))}`,`${p.name} spielt ${nmd(def(card))}`,'land');await this.enter(card,i,{back});if(!p.bot&&def(card).un.length)await this.ask(i,{t:'manual',card,d:def(card)});await this.flush();return true}

  /* ----- zones ----- */
  async enter(card,i,o={}){
    const base=def(card);let c=card;
    if(o.back&&base.backLand){c={...card,back:1,tok:blank({name:base.name,types:['Land'],mana:[{amt:1,col:base.backLand.col,tap:1}],txt:'Land',un:[]}),orig:card}}
    const d=def(c);const m={id:this.id(),c,ctrl:i,tap:!!o.tap,sick:true,ctr:{},dmg:0,tmp:[],att:o.att||null};if(o.kick)m.kick=1;
    if(o.back&&base.backLand.tap)m.tap=true;
    this.P(i).bf.push(m);this.dirty();const ctx={src:m,ctrl:i,x:o.x||0,it:[m]};
    if(d.etap===1)m.tap=true;else if(d.etap&&d.etap.life){if(this.P(i).life>d.etap.life+4&&await this.ask(i,{t:'yes',card:c,etap:1,text:T(`Pay ${d.etap.life} life so ${nmd(d)} enters untapped?`,`${d.etap.life} Leben zahlen, damit ${nmd(d)} ungetappt kommt?`)}))this.loseLife(i,d.etap.life);else m.tap=true}
    else if(d.etap&&d.etap.unless&&!this.cond(d.etap.unless,ctx))m.tap=true;
    if(this.isC(m)&&this.oppFlag(i,'opptap'))m.tap=true;
    if(d.entc)this.addCtr(m,d.entc.k,this.val(d.entc.n,ctx));if(o.ctr)this.addCtr(m,'p1',o.ctr);if(o.m1)this.addCtr(m,'m1',o.m1);if(d.loy!=null&&isT(d,'Planeswalker'))m.ctr.loy=d.loy||o.x||0;
    if(d.chooseType){const t={};for(const z of [...this.P(i).bf.map(q=>q.c),...this.P(i).hand,...this.P(i).lib,...this.P(i).cz])if(isT(def(z),'Creature'))for(const s of def(z).sub)t[s]=(t[s]||0)+1;const l=Object.keys(t).sort((a,b)=>t[b]-t[a]);m.chosen=this.P(i).bot||l.length<2?l[0]:(await this.ask(i,{t:'list',opts:l.slice(0,24),text:T('Choose a creature type','Wähle einen Kreaturentyp')}))||l[0]}
    if(d.ench&&!m.att){const l=this.cands({tgt:'perm',f:d.ench,choose:1},ctx);if(l.length){const r=await this.ask(i,{t:'target',items:l,min:1,max:1,harm:this.auraHarm(d),src:c,ctx,text:T('Enchant what?','Was verzaubern?')});m.att=(r&&r[0]||l[0]).id}}
    this.dirty();if(d.stat.some(s=>s.steal)&&m.att){const z=this.perm(m.att);if(z)this.control(z,i,m.id)}
    if(d.saga)m.ctr.lore=0;
    if(o.haste){m.tmp.push({p:0,t:0,kw:{haste:1},keep:1});if(o.exEnd)m.exEnd=1}
    this.dirty();this.emit('etb',{pm:m,p:i,x:o.x});if(d.saga)await this.lore(m);
    await this.sba();return m}
  keep(m){if(!m.lki)m.lkiNext={...this.ch(m),kw:{...this.ch(m).kw}}}
  async leave(m,to,o={}){ // battlefield → anywhere
    const p=this.P(m.ctrl),k=p.bf.indexOf(m);if(k<0)return false;const wasC=this.isC(m),lk={...this.ch(m),kw:{...this.ch(m).kw}};
    const wit=[...this.perms()];p.bf.splice(k,1);m.lki=lk;m.wasC=wasC;m.attWas=m.att;this.dirty();
    let card=m.c;if(card.back)card=card.orig;const ow=this.P(card.owner);
    if(!card.tok){if(this.isCmd(card)&&to!=='bf')ow.cz.push(card);else if(to==='gy')ow.gy.push(card);else if(to==='ex')ow.ex.push(card);else if(to==='hand')ow.hand.push(card);else if(to==='top')ow.lib.unshift(card);else if(to==='bottom')ow.lib.push(card)}
    if(to==='gy'&&wasC){this.s.died++;this.emit('dies',{pm:m,p:m.ctrl,wit});if(!card.tok&&!o.nore&&ow.gy.concat(ow.cz).includes(card)){if(lk.kw.persist&&!(m.ctr.m1>0)||lk.kw.undying&&!(m.ctr.p1>0)){this.take(ow,card);if((card.back2=(card.back2||0)+1)>30){ow.ex.push(card)}else await this.enter(card,card.owner,lk.kw.persist&&!(m.ctr.m1>0)?{m1:1}:{ctr:1})}}}
    this.emit('ltb',{pm:m,p:m.ctrl});
    if(m.link)for(const id of m.link){for(const q of this.s.pl){const c=q.ex.find(z=>z.id===id);if(c){q.ex.splice(q.ex.indexOf(c),1);await this.enter(c,c.owner,{})}}}
    for(const z of this.perms())if(z.stolenBy===m.id)this.control(z,z.c.owner);
    return true}
  async sacrifice(m){if(!this.on(m))return;const i=m.ctrl;await this.leave(m,'gy');this.emit('sacd',{pm:m,p:i})}
  async destroy(m){if(!this.on(m)||this.kw(m,'indestructible'))return false;return this.leave(m,'gy')}
  control(m,i,by){const p=this.P(m.ctrl),k=p.bf.indexOf(m);if(k<0||m.ctrl===i)return;p.bf.splice(k,1);m.ctrl=i;m.sick=true;m.atk=null;m.blk=null;if(by)m.stolenBy=by;else delete m.stolenBy;this.P(i).bf.push(m);this.dirty()}
  addCtr(m,k,n){if(n<=0)return;if(k==='p1'){const x=this.flag(m.ctrl,'ctrp');if(this.isC(m)){n+=x;for(let z=this.flag(m.ctrl,'ctr2');z>0;z--)n*=2}}m.ctr[k]=(m.ctr[k]||0)+Math.min(n,500);if(m.ctr.p1&&m.ctr.m1){const z=Math.min(m.ctr.p1,m.ctr.m1);m.ctr.p1-=z;m.ctr.m1-=z}this.dirty();if(k==='p1')this.emit('ctrs',{pm:m,p:m.ctrl,n})}
  loseLife(i,n){if(n<=0)return;const p=this.P(i);p.life-=n;p.lostLife+=n;this.emit('lose',{p:i,n})}
  gainLife(i,n){if(n<=0||this.oppFlag(i,'nogain'))return;for(let z=this.flag(i,'gain2');z>0;z--)n*=2;const p=this.P(i);p.life+=n;p.gained+=n;this.emit('gain',{p:i,n})}
  async draw(i,n,step){const p=this.P(i);for(let k=0;k<Math.min(n,200);k++){if(!p.lib.length){p.decked=1;break}const c=p.lib.shift();p.hand.push(c);p.drawn++;this.emit('draw',{p:i,nth:p.drawn,step:step&&k===0})}if(p.bot===null&&this.ui&&this.ui.drew)this.ui.drew(n)}
  async discard(i,n,rnd){const p=this.P(i);n=Math.min(n,p.hand.length);if(!n)return 0;let l;if(rnd)l=this.shuffle([...p.hand]).slice(0,n);else if(n===p.hand.length)l=[...p.hand];else{const r=await this.ask(i,{t:'pick',items:p.hand.map(c=>({card:c})),min:n,max:n,low:1,disc:1,text:T(`Discard ${n}`,`Wirf ${n} ab`)});l=(r||[]).map(k=>p.hand[k]);while(l.length<n){const c=p.hand.find(z=>!l.includes(z));l.push(c)}}
    for(const c of l){p.hand.splice(p.hand.indexOf(c),1);this.toGy(c);this.emit('disc',{p:i,card:c})}return l.length}
  async damage(src,o,n,comb){ // o:{pl}|perm
    if(n<=0)return 0;const pm=src&&src.c?src:null,k=pm?this.ch(pm).kw:src?def(src).kw:{};
    if(o.pl!=null){const p=this.P(o.pl);if(p.lost)return 0;if(k.infect)p.poison+=n;else this.loseLife(o.pl,n);if(k.toxic&&comb)p.poison+=k.toxic;
      if(comb&&pm&&this.isCmd(pm.c))p.cmd[pm.c.id]=(p.cmd[pm.c.id]||0)+n;
      const by=src?(pm?pm.ctrl:src.owner):null;if(by!=null&&by!==o.pl)p.grudge[by]=(p.grudge[by]||0)+n}
    else{const m=o;if(!this.on(m))return 0;if(this.kw(m,'prot')&&src&&this.prot(this.ch(m).kw.prot,src))return 0;if(this.types(m).includes('Planeswalker')&&!this.isC(m))m.ctr.loy=Math.max(0,(m.ctr.loy||0)-n);else if(k.infect||k.wither)this.addCtr(m,'m1',n);else{m.dmg+=n;if(k.deathtouch)m.dt=1}}
    if(k.lifelink)this.gainLife(pm?pm.ctrl:src.owner,n);return n}
  async lore(m){m.ctr.lore=(m.ctr.lore||0)+1;const d=def(m.c);for(const s of d.saga)if(s.ch.includes(m.ctr.lore))this.tq.push({src:m,ctrl:m.ctrl,tr:{fx:s.fx,txt:'saga'},d:{}});if(m.ctr.lore>=Math.max(...d.saga.flatMap(s=>s.ch)))m.sagaEnd=1}

  /* ----- triggers ----- */
  emit(ev,d){
    const srcs=d.wit||[...this.perms()];if((ev==='ltb'||ev==='sacd')&&!srcs.includes(d.pm))srcs.push(d.pm);
    if(ev==='castself'){const cd=def(d.card);for(const tr of cd.trig)if(tr.ev===ev)this.tq.push({src:d.card,ctrl:d.p,tr,d});return}
    for(const m of srcs){const df=def(m.c);if(!df.trig.length)continue;for(const tr of df.trig){if(tr.ev!==ev||!this.trigOk(tr,m,d,ev))continue;
      if(tr.once){const k='o'+df.trig.indexOf(tr);if(m[k]===this.s.turnId)continue;m[k]=this.s.turnId}
      if(tr.many&&d.batch){if(d.batch.has(m.id+'/'+df.trig.indexOf(tr)))continue;d.batch.add(m.id+'/'+df.trig.indexOf(tr))}
      this.tq.push({src:m,ctrl:m.ctrl,tr,d});if(ev==='etb'&&d.pm)for(let z=this.flag(m.ctrl,'pan');z>0;z--)this.tq.push({src:m,ctrl:m.ctrl,tr,d})}}}
  trigOk(tr,m,d,ev){const me=m.ctrl;
    if(tr.self&&d.pm!==m)return false;if(tr.att&&!(d.pm&&(m.att||m.attWas)===d.pm.id))return false;
    if(tr.who){const mine=d.p===me;if(tr.who==='you'&&!mine||tr.who==='opp'&&mine)return false}
    if(tr.nth&&d.nth!==tr.nth)return false;if(tr.notFirst&&d.step)return false;
    if(tr.f&&!(tr.orSelf&&d.pm===m)){const o=d.pm||d.card;if(!o||!this.match(tr.f,o,{src:m,ctrl:me}))return false}
    if(tr.evolve){const a=this.ch(d.pm),b=this.ch(m);if(!(a.p>b.p||a.t>b.t))return false}
    if(tr.cond&&!this.cond(tr.cond,{src:m,ctrl:me}))return false;return true}
  async flush(){
    if(this.flushing)return;this.flushing=true;
    try{await this.sba();let g=0;while(this.tq.length&&!this.s.over){const q=this.tq.shift();if(this.P(q.ctrl).lost)continue;if(++this.s.trigs>400||++g>250){this.tq=[];this.log('Too many triggers: the rest are skipped','Zu viele Auslöser: Rest übersprungen');break}
      const {tr,d,src}=q;if(tr.cond&&!this.cond(tr.cond,{src,ctrl:q.ctrl}))continue;
      const ctx={ctrl:q.ctrl,src,tg:new Map(),x:d.x||0,that:d.n!=null?d.n:1,that_p:d.def!=null?d.def:d.p,def:d.def,it:d.pm?[d.pm]:d.card?[d.card]:[src],trig:1};
      if(tr.self&&!d.pm)ctx.it=[src];
      if(!await this.pickT(q.ctrl,tr.fx,ctx,src))continue;
      if(tr.txt!=='saga'&&!/^(prowess|exalted|evolve)$/.test(tr.txt))this.log(`${this.nm(src)} triggers${this.tgtText(ctx,' → ')}`,`${this.nm(src)} wird ausgelöst${this.tgtText(ctx,' → ')}`,'trig');
      await this.run(tr.fx,ctx);await this.sba()}}
    finally{this.flushing=false}
    if(this.tq.length&&!this.s.over)await this.flush()}

  /* ----- state-based checks ----- */
  async sba(){
    for(let loop=0;loop<40;loop++){let again=false;this.dirty();const dead=[];
      for(const m of this.perms()){const d=def(m.c);if(this.isC(m)){const c=this.ch(m);if(c.t<=0)dead.push([m,1]);else if((m.dmg>=c.t||m.dt&&m.dmg>0)&&!c.kw.indestructible)dead.push([m])}
        if(isT(d,'Planeswalker')&&!(m.ctr.loy>0))dead.push([m,1]);
        if(d.ench){const t=m.att&&this.perm(m.att);if(!t||!this.match(d.ench,t,{ctrl:m.ctrl,src:m}))dead.push([m,1])}else if(m.att&&!this.perm(m.att))m.att=null;
        if(m.sagaEnd&&!this.tq.some(q=>q.src===m)&&!this.flushing)dead.push([m,1]);if(m.sagaEnd&&this.flushing&&!this.tq.some(q=>q.src===m)&&m.sagaEnd++>1)dead.push([m,1])}
      if(dead.length){again=true;const dc=dead.map(z=>z[0]).filter(m=>this.isC(m)||isT(def(m.c),'Planeswalker'));if(dc.length)await this.pause('die',dc);const wit=[...this.perms()];for(const [m] of dead)if(this.on(m)){if(this.isC(m))this.log(`${this.nm(m)} dies`,`${this.nm(m)} stirbt`,'die');await this.leaveW(m,wit)}}
      for(const p of this.s.pl){if(p.lost)continue;const seen={};for(const m of [...p.bf]){const d=def(m.c);if(!d.leg)continue;if(seen[d.name]){const a=seen[d.name],b=m;const w=this.isCmd(a.c)||(a.ctr.p1||0)>(b.ctr.p1||0)||!b.c.tok&&!a.c.tok||b.c.tok?b:a;if(w===a)seen[d.name]=b;await this.leave(w,'gy');again=true}else seen[d.name]=m}}
      for(const p of this.s.pl)if(!p.lost){let why=null;if(p.life<=0)why=['no life left','keine Leben mehr'];else if(p.poison>=10)why=['10 poison','10 Gift'];else if(p.decked)why=['empty library','leere Bibliothek'];else if(Object.values(p.cmd).some(v=>v>=21))why=['21 commander damage','21 Commander-Schaden'];if(why){this.lose(p,why);again=true}}
      if(!again)break}}
  async leaveW(m){await this.leave(m,'gy')}
  lose(p,why){p.lost=true;p.why=T(why[0],why[1]);p.place=this.alive().length+1;this.log(`${p.name} is out: ${why[0]}`,`${p.name} ist raus: ${why[1]}`,'out');
    for(const m of [...this.perms()])if(m.ctrl===p.i||m.c.owner===p.i){const q=this.P(m.ctrl);q.bf.splice(q.bf.indexOf(m),1);if(m.c.owner!==p.i&&!m.c.tok)this.P(m.c.owner).ex.push(m.c)}
    this.tq=this.tq.filter(q=>q.ctrl!==p.i);if(this.s.monarch===p.i)this.s.monarch=this.alive().some(q=>q.i===this.s.turn)?this.s.turn:(this.alive()[0]||p).i;this.dirty();
    const a=this.alive();if(a.length<=1){this.s.over=true;this.s.winner=a.length?a[0].i:null;if(a.length)this.log(`${a[0].name} wins the game`,`${a[0].name} gewinnt das Spiel`,'win')}
    if(this.ui&&this.ui.out)this.ui.out(p)}

  /* ----- effects ----- */
  players(w,ctx){if(!w)return [ctx.ctrl];if(w.tgt){let t=ctx.tg.get(w);if(!t)t=this.cands(w,ctx).slice(0,1);return t.filter(z=>z.pl!=null&&!this.P(z.pl).lost).map(z=>z.pl)}
    if(w.pl==='you')return this.P(ctx.ctrl).lost?[]:[ctx.ctrl];if(w.pl==='opps')return this.order((ctx.ctrl+1)%this.s.pl.length).filter(p=>p.i!==ctx.ctrl).map(p=>p.i);if(w.pl==='all')return this.order(ctx.ctrl).map(p=>p.i);
    if(w.pl==='def')return ctx.def!=null?[ctx.def]:[];if(w.pl==='that'){const o=ctx.it&&ctx.it[0];const i=ctx.trig&&ctx.that_p!=null&&!ctx.moved?ctx.that_p:o?(o.c?o.ctrl:o.castBy??o.owner):ctx.lastPl;return i!=null&&!this.P(i).lost?[i]:[]}return []}
  async objs(o,ctx){ // → list of permanents and/or {pl}
    if(!o)return [];if(o.ref){if(o.ref==='self')return ctx.src?[ctx.src]:[];if(o.ref==='att'){const m=ctx.src&&this.perm(ctx.src.att);return m?[m]:[]}return (ctx.it||[]).slice()}
    if(o.pl)return this.players(o,ctx).map(pl=>({pl}));if(o.all)return [...this.perms()].filter(m=>this.match(o.all,m,ctx));
    let t=ctx.tg.get(o);if(!t){const c=this.cands(o,ctx);const mx=Math.min(c.length,o.max==null?1:this.val(o.max,ctx));if(!c.length)return [];t=c.length<=mx&&o.min!==0?c:await this.ask(ctx.ctrl,{t:'target',items:c,min:o.min===0?0:mx,max:mx,harm:ctx.harm||-1,src:ctx.src,ctx})||[];}
    return t.map(z=>z.pl!=null?(this.P(z.pl).lost?null:z):this.perm(z.id)).filter(Boolean).filter(m=>m.pl!=null||o.choose||this.match(o.f||{any:[{t:[],s:[],not:[]}]},m,ctx))}
  async run(fx,ctx){let ok=true;for(const e of fx){if(this.s.over)return false;const r=await this.op(e,ctx);if(r===false)ok=false;this.dirty()}return ok}
  async op(e,ctx){
    const me=ctx.ctrl,p=this.P(me);const V=v=>Math.max(0,Math.min(999,Math.round(this.val(v,ctx))));ctx.harm=this.HARM(e.op,e);
    const setIt=l=>{const q=l.filter(z=>z.pl==null);if(q.length){ctx.it=q;ctx.moved=1}const y=l.find(z=>z.pl!=null);if(y)ctx.lastPl=y.pl};
    switch(e.op){
    case 'nop':return true;
    case 'draw':{const n=V(e.n);for(const i of this.players(e.who,ctx)){await this.draw(i,n);ctx.lastPl=i;this.log(`${this.P(i).name} draws ${n}`,`${this.P(i).name} zieht ${n}`)}return true}
    case 'life':{const n=Math.round(this.val(e.n,ctx));const l=this.players(e.who,ctx);if(e.who&&e.who.tgt||e.who&&e.who.pl!=='you')ctx.lastPl=l[0];for(const i of l)n<0?this.loseLife(i,-n):this.gainLife(i,n);if(n)this.log(`${l.map(i=>this.P(i).name).join(', ')}: ${n>0?'+':''}${n} life`,`${l.map(i=>this.P(i).name).join(', ')}: ${n>0?'+':''}${n} Leben`);ctx.that=Math.abs(n);await this.sba();return true}
    case 'half':for(const i of this.players(e.who,ctx))this.loseLife(i,Math.ceil(this.P(i).life/2));return true;
    case 'poison':for(const i of this.players(e.who,ctx))this.P(i).poison+=e.n;return true;
    case 'disc':{let k=0;for(const i of this.players(e.who,ctx))k+=await this.discard(i,V(e.n),e.rnd);return k>0}
    case 'mill':for(const i of this.players(e.who,ctx)){const q=this.P(i);for(const c of q.lib.splice(0,V(e.n)))this.toGy(c)}return true;
    case 'scry':case 'surveil':{const l=p.lib.splice(0,V(e.n));if(!l.length)return true;const r=await this.ask(me,{t:'scry',items:l.map(c=>({card:c})),gy:e.op==='surveil'})||[];const away=l.filter((c,k)=>r.includes(k)),keep=l.filter((c,k)=>!r.includes(k));p.lib.unshift(...keep);if(e.op==='surveil')away.forEach(c=>this.toGy(c));else p.lib.push(...away);return true}
    case 'dig':{const l=p.lib.splice(0,V(e.n));if(!l.length)return true;const r=await this.ask(me,{t:'pick',items:l.map(c=>({card:c})),min:Math.min(e.k,l.length),max:Math.min(e.k,l.length),text:T('Put into your hand','Auf die Hand nehmen')})||[0];l.forEach((c,k)=>{if(r.includes(k))p.hand.push(c);else if(e.gy)this.toGy(c);else p.lib.push(c)});return true}
    case 'imp':{const l=p.lib.splice(0,V(e.n));for(const c of l){c.may={p:me,t:this.s.turnNo,next:e.next?1:0};p.ex.push(c)}if(l.length)this.log(`${p.name} exiles ${l.map(c=>nmd(def(c))).join(', ')} and may play it`,`${p.name} schickt ${l.map(c=>nmd(def(c))).join(', ')} ins Exil und darf es spielen`);return true}
    case 'prolif':{for(const m of this.perms())if(m.ctrl===me?!m.ctr.m1:m.ctr.m1||this.types(m).includes('Planeswalker')&&false)for(const k in m.ctr)if(m.ctr[k]>0)m.ctr[k]++;for(const q of this.opps(me))if(q.poison)q.poison++;return true}
    case 'monarch':this.s.monarch=me;this.log(`${p.name} is the monarch`,`${p.name} ist jetzt der Monarch`);return true;
    case 'extra':this.s.extra.push(me);return true;
    case 'xland':p.xl=(p.xl||0)+1;return true;
    case 'fog':this.s.fog=1;return true;
    case 'mana':{if(e.any!=null){const n=V(e.any);const c=p.ident||'C';let left=n;const need={};for(const z of p.hand.concat(p.cz))for(const k of def(z).cost?.pips||[])if(c.includes(k[0]))need[k[0]]=(need[k[0]]||0)+1;const o=Object.keys(need).sort((a,b)=>need[b]-need[a]);while(left-->0){const k=p.bot||c.length===1?(o[left%Math.max(1,o.length)]||c[0]):await this.ask(me,{t:'color',opts:c})||c[0];p.pool[k]=(p.pool[k]||0)+1}}else{const n=e.n!=null?V(e.n):1;for(const k of e.m)p.pool[k]=(p.pool[k]||0)+n}return true}
    case 'sacO':{const l=(await this.objs(e.o,ctx)).filter(m=>m.c&&this.on(m)&&m.ctrl===me);for(const m of l)await this.sacrifice(m);return l.length>0}
    case 'sac':{let any=false;const n=V(e.n);for(const i of this.players(e.who,ctx)){for(let k=0;k<n;k++){const l=this.P(i).bf.filter(m=>this.match({...e.f,ctrl:null},m,{...ctx,ctrl:i}));if(!l.length)break;const r=l.length===1?[0]:await this.ask(i,{t:'pick',items:l.map(m=>({id:m.id})),min:1,max:1,low:1,text:T('Sacrifice one','Opfere eine')});const m=l[(r&&r[0])||0];this.log(`${this.P(i).name} sacrifices ${this.nm(m)}`,`${this.P(i).name} opfert ${this.nm(m)}`);ctx.it=[m];await this.sacrifice(m);any=true}}return any}
    case 'dmg':{const n=V(e.n),l=await this.objs(e.o,ctx);const src=ctx.src;if(n>0&&l.length)await this.pause('bolt',{src,p:ctx.ctrl,l,n});for(const o of l)await this.damage(src,o,n);if(n>0&&l.length)await this.pause('hurt');if(n&&l.length)this.log(`${src?this.nm(src):''}: ${n} damage to ${l.slice(0,3).map(o=>o.pl!=null?this.P(o.pl).name:this.nm(o)).join(', ')}${l.length>3?'…':''}`,`${src?this.nm(src):''}: ${n} Schaden an ${l.slice(0,3).map(o=>o.pl!=null?this.P(o.pl).name:this.nm(o)).join(', ')}${l.length>3?'…':''}`,'dmg');setIt(l);ctx.that=n;await this.sba();return true}
    case 'bite':case 'fight':{const a=(await this.objs(e.a,ctx))[0],l=await this.objs(e.o,ctx);if(!a||!a.c)return false;for(const o of l){const x=Math.max(0,this.ch(a).p),y=o.c?Math.max(0,this.ch(o).p):0;const hs=[[a,o,x]];if(e.op==='fight'&&o.c)hs.push([o,a,y]);await this.pause('strike',hs.filter(h=>h[2]>0));await this.damage(a,o,x);if(e.op==='fight'&&o.c)await this.damage(o,a,y);await this.pause('hurt')}await this.sba();return true}
    case 'des':{const l=(await this.objs(e.o,ctx)).filter(m=>m.c);let n=0;{const dl=l.filter(m=>this.on(m)&&!this.kw(m,'indestructible'));if(dl.length)await this.pause('die',dl)}for(const m of l){this.keep(m);if(await this.destroy(m)){n++;if(l.length<4)this.log(`${this.nm(m)} is destroyed`,`${this.nm(m)} wird zerstört`,'die')}}if(l.length>=4)this.log(`${n} permanents destroyed`,`${n} bleibende Karten zerstört`,'die');setIt(l);ctx.that=n;return n>0}
    case 'exi':{const l=(await this.objs(e.o,ctx)).filter(m=>m.c&&this.on(m));if(e.link&&!this.on(ctx.src))return false;for(const m of l){if(e.link&&!m.c.tok){(ctx.src.link=ctx.src.link||[]).push(m.c.back?m.c.orig.id:m.c.id)}await this.leave(m,'ex');this.log(`${this.nm(m)} is exiled`,`${this.nm(m)} geht ins Exil`,'die')}setIt(l);return l.length>0}
    case 'blink':{const l=(await this.objs(e.o,ctx)).filter(m=>m.c&&this.on(m)&&!m.c.tok),r=[];for(const m of l){const c=m.c.back?m.c.orig:m.c;await this.leave(m,'ex');this.take(p,c);r.push(await this.enter(c,c.owner,{}))}setIt(r);return true}
    case 'exgy':for(const i of this.players(e.who,ctx)){const q=this.P(i);q.ex.push(...q.gy);q.gy=[]}return true;
    case 'exgy1':{const q=this.opps(me).sort((a,b)=>b.gy.length-a.gy.length)[0];if(q&&q.gy.length){const c=q.gy.slice().sort((a,b)=>def(b).mv-def(a).mv)[0];q.gy.splice(q.gy.indexOf(c),1);q.ex.push(c)}return true}
    case 'exself':{const m=ctx.src;if(m&&m.c&&this.on(m))await this.leave(m,'ex');else if(m){this.take(p,m);this.P(m.owner).ex.push(m);ctx.movedSelf=1}return true}
    case 'tap':case 'unt':{const l=(await this.objs(e.o,ctx)).filter(m=>m.c);l.forEach(m=>m.tap=e.op==='tap');setIt(l);return true}
    case 'goad':{const l=(await this.objs(e.o,ctx)).filter(m=>m.c);l.forEach(m=>m.goad={by:me,t:this.s.turnNo});setIt(l);return true}
    case 'bnc':{const l=await this.objs(e.o,ctx);for(const m of l){if(m.c&&this.on(m)){await this.leave(m,'hand');this.log(`${this.nm(m)} returns to hand`,`${this.nm(m)} geht auf die Hand zurück`)}else if(e.orGy){const c=m.c||m,q=this.P(c.owner);if(q.gy.includes(c)){this.take(q,c);q.hand.push(c);ctx.movedSelf=1}else if(this.s.stack.length&&!m.c){q.hand.push(c);ctx.movedSelf=1}}}setIt(l);return true}
    case 'cnt':{const t=(ctx.tg.get(e)||[])[0],it=t&&this.s.stack.find(z=>z.id===t.stack);if(!it)return false;const n=V(e.pay);if(n&&this.solve(it.p,{g:n,pips:[]})&&await this.ask(it.p,{t:'yes',card:it.card,pay:n,text:T(`Pay {${n}} to save ${nmd(it.d)}?`,`{${n}} zahlen, um ${nmd(it.d)} zu retten?`)})){await this.payMana(it.p,{g:n,pips:[]});return false}it.countered=true;this.P(it.p).grudge[me]=(this.P(it.p).grudge[me]||0)+4;ctx.it=[it.card];ctx.that_p=it.p;return true}
    case 'ctl':{const l=(await this.objs(e.o,ctx)).filter(m=>m.c);for(const m of l){const old=m.ctrl;this.control(m,me);if(e.eot)m.back=old;this.log(`${p.name} takes ${this.nm(m)}`,`${p.name} übernimmt ${this.nm(m)}`)}setIt(l);return true}
    case 'ret':{const pool=e.any?this.s.pl.flatMap(q=>q.gy):p.gy;const l=pool.filter(c=>c!==ctx.src&&this.match({...e.f,ctrl:null},c,ctx)&&(e.to==='hand'||isPermCard(def(c))));if(!l.length)return false;const n=Math.min(e.n,l.length);const r=l.length<=n?l.map((_,k)=>k):await this.ask(me,{t:'pick',items:l.map(c=>({card:c})),min:ctx.trig?0:1,max:n,text:e.to==='hand'?T('Return to hand','Auf die Hand zurück'):T('Return to the battlefield','Zurück ins Spiel')})||[];const out=[];for(const k of r){const c=l[k];this.take(p,c);this.log(`${nmd(def(c))} returns from the graveyard`,`${nmd(def(c))} kommt aus dem Friedhof zurück`);if(e.to==='hand')this.P(c.owner).hand.push(c);else out.push(await this.enter(c,me,{tap:e.tap,ctr:e.ctr}))}if(out.length)setIt(out);return r.length>0}
    case 'retself':{const m=ctx.src,c=m.c?(m.c.back?m.c.orig:m.c):m;if(c.tok)return false;const q=this.P(c.owner);if(![...q.gy,...q.cz,...q.ex].includes(c))return false;this.take(q,c);if(e.to==='hand')q.hand.push(c);else setIt([await this.enter(c,c.owner,{tap:e.tap,haste:e.haste,exEnd:e.exEnd})]);return true}
    case 'srch':for(const i of this.players(e.who,ctx)){const q=this.P(i),l=q.lib.filter(c=>this.match({...e.f,ctrl:null},c,{...ctx,ctrl:i}));if(l.length){const u=[];const sn=new Set();for(const c of l){const k=def(c).name;if(sn.has(k)&&e.n===1)continue;sn.add(k);u.push(c)}const r=await this.ask(i,{t:'pick',items:u.map(c=>({card:c})),min:0,max:Math.min(V(e.n),u.length),search:1,to:e.to,text:T('Search your library','Bibliothek durchsuchen')})||[];
        for(const k of r){const c=u[k];q.lib.splice(q.lib.indexOf(c),1);if(e.to==='bf')setIt([await this.enter(c,i,{tap:e.tap})]);else if(e.to==='hand')q.hand.push(c);else q.top=c;if(e.to!=='top'&&!this.match({any:[{t:[],s:[],not:[]}]},c,ctx))continue;this.log(e.to==='bf'?`${q.name} puts ${nmd(def(c))} onto the battlefield`:`${q.name} searches for a card`,e.to==='bf'?`${q.name} bringt ${nmd(def(c))} ins Spiel`:`${q.name} sucht eine Karte`)}}
        this.shuffle(q.lib);if(q.top){q.lib.unshift(q.top);delete q.top}}return true;
    case 'cheat':{const l=p.hand.filter(c=>isPermCard(def(c))&&this.match({...e.f,ctrl:null},c,ctx));if(!l.length)return false;const r=await this.ask(me,{t:'pick',items:l.map(c=>({card:c})),min:0,max:Math.min(e.n,l.length),text:T('Put onto the battlefield','Ins Spiel bringen')})||[];for(const k of r){this.take(p,l[k]);this.log(`${p.name} puts ${nmd(def(l[k]))} onto the battlefield`,`${p.name} bringt ${nmd(def(l[k]))} ins Spiel`);await this.enter(l[k],me,{tap:e.tap})}return r.length>0}
    case 'tok':for(const i of this.players(e.who,ctx)){let n=V(e.n);for(let z=this.flag(i,'tok2');z>0;z--)n*=2;n=Math.min(n,60);let d=e.d;if(e.xx!=null){const x=V(e.xx);d={...e.d,p:x,t:x}}const l=[];for(let k=0;k<n;k++){const m=await this.enter({id:this.id(),owner:i,tok:d},i,{tap:e.tap||e.atk});if(e.atk&&ctx.src&&ctx.src.atk)m.atk={...ctx.src.atk};l.push(m)}if(e.equip&&l[0])ctx.src.att=l[0].id;if(n)this.log(`${this.P(i).name} creates ${n}× ${nmd(typeof d==='string'?TOK[d]:d)}`,`${this.P(i).name} erzeugt ${n}× ${nmd(typeof d==='string'?TOK[d]:d)}`);if(l.length)setIt(l)}return true;
    case 'copy':{const o=(await this.objs(e.o,ctx)).filter(m=>m.c)[0];if(!o)return false;const l=[];let n=V(e.n);for(let z=this.flag(me,'tok2');z>0;z--)n*=2;const b=def(o.c);for(let k=0;k<Math.min(n,20);k++)l.push(await this.enter({id:this.id(),owner:me,tok:{...b,leg:0,token:1}},me,{tap:e.tap}));this.log(`${p.name} copies ${nmd(b)}`,`${p.name} kopiert ${nmd(b)}`);setIt(l);return true}
    case 'ctr':{const n=V(e.n),l=(await this.objs(e.o,ctx)).filter(m=>m.c&&this.on(m));l.forEach(m=>this.addCtr(m,e.k,n));setIt(l);await this.sba();return true}
    case 'dblctr':{const l=(await this.objs(e.o,ctx)).filter(m=>m.c);l.forEach(m=>this.addCtr(m,'p1',m.ctr.p1||0));setIt(l);return true}
    case 'pump':{const l=(await this.objs(e.o,ctx)).filter(m=>m.c&&this.on(m));const a=Math.round(this.val(e.p,ctx)),b=Math.round(this.val(e.t,ctx));l.forEach(m=>m.tmp.push({p:a,t:b,kw:e.kw}));setIt(l);this.dirty();await this.sba();return true}
    case 'dblp':{const l=(await this.objs(e.o,ctx)).filter(m=>m.c);l.forEach(m=>m.tmp.push({p:Math.max(0,this.ch(m).p),t:0,kw:{}}));return true}
    case 'attach':{const m=(await this.objs(e.o,ctx))[0];if(m&&m.c&&ctx.src.c&&this.on(ctx.src)){ctx.src.att=m.id;this.dirty()}return true}
    case 'modes':{const ch=ctx.md&&ctx.md.get(e)||[];for(const z of ch)await this.run(e.ms[z],ctx);return true}
    case 'if':return this.cond(e.c,ctx)?this.run(e.fx,ctx):true;
    case 'may':{if(e.pay&&!this.solve(me,e.pay))return false;if(e.fx.length&&e.then&&!this.payable(e.fx,ctx))return false;if(!await this.ask(me,{t:'yes',e,ctx,src:ctx.src,text:T('Use this ability?','Fähigkeit nutzen?')}))return false;if(e.pay)await this.payMana(me,e.pay);const r=await this.run(e.fx,ctx);if(r&&e.then)await this.run(e.then,ctx);return r}
    case 'unless':{const n=V(e.n);const i=ctx.that_p;if(i==null||this.P(i).lost)return this.run(e.fx,ctx);if(this.solve(i,{g:n,pips:[]})&&await this.ask(i,{t:'yes',unless:e,pay:n,src:ctx.src,text:T(`Pay {${n}} for ${this.nm(ctx.src)}?`,`{${n}} für ${this.nm(ctx.src)} zahlen?`)})){await this.payMana(i,{g:n,pips:[]});return false}return this.run(e.fx,ctx)}
    }return true}
  payable(fx,ctx){return fx.every(e=>{if(e.op==='sac')return this.P(ctx.ctrl).bf.some(m=>this.match({...e.f,ctrl:null},m,ctx));if(e.op==='disc')return this.P(ctx.ctrl).hand.length>=this.val(e.n,ctx);if(e.op==='sacO')return this.on(ctx.src);return true})}

  /* ----- turns ----- */
  async start(){ // opening hands
    for(const p of this.s.pl){await this.draw(p.i,7)}this.tq=[];
    for(const p of this.s.pl){for(let k=0;k<4;k++){const keep=await this.ask(p.i,{t:'mull',n:k});if(keep)break;p.lib.push(...p.hand.splice(0));this.shuffle(p.lib);await this.draw(p.i,7);p.mull=k;this.log(`${p.name} takes a mulligan`,`${p.name} nimmt einen Mulligan`)}
      if(p.mull>0){const r=await this.ask(p.i,{t:'pick',items:p.hand.map(c=>({card:c})),min:p.mull,max:p.mull,low:1,disc:1,text:T(`Put ${p.mull} on the bottom`,`Lege ${p.mull} unter die Bibliothek`)})||[];const l=r.map(k=>p.hand[k]);for(const c of l){p.hand.splice(p.hand.indexOf(c),1);p.lib.push(c)}}p.drawn=0}
    this.tq=[];this.s.started=1;await this.loop()}
  async loop(){while(!this.s.over&&!this.dead){if(this.s.step!=='main1'&&this.s.step!=='main2'){this.nextTurn();if(this.s.turnNo>(this.s.maxTurns||400)){this.s.over=true;break}}await this.turn(this.s.step)}
    if(this.s.over&&this.ui&&this.ui.over&&!this.dead)await this.ui.over(this.s.winner)}
  nextTurn(){const s=this.s;let n;if(s.extra.length&&!this.P(s.extra[0]).lost){n=s.extra.shift()}else{s.extra=s.extra.filter(i=>!this.P(i).lost);n=s.turn==null?s.first:s.turn;if(s.turn!=null)do{n=(n+1)%s.pl.length}while(this.P(n).lost)}s.turn=n;s.turnNo++;s.turnId=s.turnNo;s.step='start'}
  async turn(from){
    const s=this.s,p=this.P(s.turn);const go=()=>!s.over&&!p.lost;
    if(from!=='main1'&&from!=='main2'){
      s.died=0;s.fog=0;s.trigs=0;for(const q of s.pl){q.gained=0;q.lostLife=0;q.spells=0;q.drawn=0;q.pool={}}p.lands=0;p.xl=0;p.attacked=0;p.turns=(p.turns||0)+1;
      this.log(`— ${p.name}: turn ${p.turns} —`,`— ${p.name}: Zug ${p.turns} —`,'turn');await this.pause('turn',p);
      for(const m of p.bf){if(!(this.kw(m,'noun')))m.tap=false;m.sick=false;m.loyUsed=0;m.used=null}
      for(const q of s.pl)for(const c of q.ex)if(c.may&&(c.may.p===p.i&&s.turnNo>c.may.t&&c.may.next>1))delete c.may;else if(c.may&&c.may.p===p.i&&c.may.next)c.may.next=2;
      this.dirty();this.emit('upkeep',{p:p.i});await this.flush();if(!go())return this.endTurn();
      if(!(s.turnNo===1&&s.pl.length===2)){await this.draw(p.i,1,true)}this.emit('dstep',{p:p.i});await this.flush();
      for(const m of [...p.bf])if(def(m.c).saga)await this.lore(m);await this.flush();if(!go())return this.endTurn();
      s.step='main1';this.emit('main',{p:p.i});await this.flush()}
    if(s.step==='main1'){await this.main(p);if(go())await this.combat(p);if(go())s.step='main2'}
    if(go()&&s.step==='main2')await this.main(p);
    return this.endTurn()}
  async main(p){for(let g=0;g<120&&!this.s.over&&!p.lost;g++){await this.flush();if(this.s.over||p.lost)return;const a=await this.ask(p.i,{t:'main',step:this.s.step});if(!a||a.a==='next')return;let ok=false;
      if(a.a==='land')ok=await this.playLand(p.i,a.card,a.back);else if(a.a==='cast')ok=await this.cast(p.i,a.card,{from:a.from,fb:a.from==='gy',x:a.x});else if(a.a==='act')ok=await this.activate(p.i,a.m||a.c,a.ab);else if(a.a==='crew')ok=await this.crew(p.i,a.m);else if(a.a==='cycle')ok=await this.cycle(p.i,a.card);else if(a.a==='tool'){await a.fn(this);ok=true}
      if(!ok&&p.bot)(p.bad=p.bad||[]).push(a.key);await this.sba();await this.flush();await this.pause('step')}
    if(p.bot)p.bad=[]}
  canAttack(m){const k=this.ch(m).kw;return this.isC(m)&&!m.tap&&(!m.sick||k.haste)&&!k.defender&&!k.noatk}
  canBlock(b,a){const B=this.ch(b),A=this.ch(a);if(b.tap||!this.isC(b)||B.kw.noblk||A.kw.unbl)return false;const bd=def(b.c),ad=def(a.c);
    if(A.kw.flying&&!B.kw.flying&&!B.kw.reach)return false;if(B.kw.blkfly&&!A.kw.flying)return false;if(A.kw.shadow||A.kw.horsemanship&&!B.kw.horsemanship)return false;if(A.kw.skulk&&B.p>A.p)return false;if(A.kw.daunt&&B.p<=A.kw.daunt)return false;
    if(A.kw.fear&&!isT(bd,'Artifact')&&!bd.colors.includes('B'))return false;if(A.kw.intimidate&&!isT(bd,'Artifact')&&![...ad.colors].some(c=>bd.colors.includes(c)))return false;if(A.kw.prot&&this.prot(A.kw.prot,b))return false;return true}
  async combat(p){
    const s=this.s;s.step='combat';this.emit('combat',{p:p.i});await this.flush();if(s.over||p.lost)return;
    let l=p.bf.filter(m=>this.canAttack(m));if(!l.length||!this.opps(p.i).length)return;
    const at=await this.ask(p.i,{t:'attack',items:l})||[]; // [{id, pl, pw}]
    for(const m of l)if((this.kw(m,'must')||m.goad&&s.turnNo-m.goad.t<=s.pl.length)&&!at.some(a=>a.id===m.id)){const o=this.opps(p.i).filter(q=>!m.goad||q.i!==m.goad.by);at.push({id:m.id,pl:(o[0]||this.opps(p.i)[0]).i})}
    if(!at.length)return;p.attacked=1;const A=[];
    for(const a of at){const m=this.perm(a.id);if(!m||!this.canAttack(m))continue;m.atk={pl:a.pl,pw:a.pw||null};if(!this.kw(m,'vigilance'))m.tap=true;A.push(m)}if(!A.length)return;
    this.dirty();const by={};A.forEach(m=>(by[m.atk.pl]=by[m.atk.pl]||[]).push(this.nm(m)));for(const i in by)this.log(`${p.name} attacks ${this.P(+i).name}: ${sum(by[i])}`,`${p.name} greift ${this.P(+i).name} an: ${sum(by[i])}`,'atk');
    await this.pause('attack',A);const batch=new Set();
    this.emit('youattack',{p:p.i});if(A.length===1)this.emit('alone',{p:p.i,pm:A[0]});
    for(const m of A){this.emit('attacks',{pm:m,p:p.i,def:m.atk.pl,batch});if(this.kw(m,'myriad'))for(const q of this.opps(p.i))if(q.i!==m.atk.pl){const t=await this.enter({id:this.id(),owner:p.i,tok:{...def(m.c),leg:0,token:1}},p.i,{tap:true});t.atk={pl:q.i};t.exCmb=1}}
    await this.flush();if(s.over)return this.endCombat();
    // blocks
    const all=()=>[...this.perms()].filter(m=>m.atk);
    for(const q of this.order((p.i+1)%s.pl.length)){if(q.i===p.i)continue;const inc=all().filter(m=>m.atk.pl===q.i);if(!inc.length)continue;
      for(let g=0;g<8;g++){const opt=this.instants(q.i);if(!opt.length||q.bot)break;const r=await this.ask(q.i,{t:'respond',atk:inc,opts:opt});if(!r)break;await this.cast(q.i,r.card,{from:r.from})}
      const inc2=all().filter(m=>m.atk.pl===q.i);const bl=q.bf.filter(b=>inc2.some(a=>this.canBlock(b,a)));if(!bl.length||!inc2.length)continue;
      const r=await this.ask(q.i,{t:'block',attackers:inc2,blockers:bl})||[];
      const cnt={};for(const z of r)cnt[z.a]=(cnt[z.a]||0)+1;
      for(const z of r){const b=this.perm(z.b),a=this.perm(z.a);if(!a||!b||b.ctrl!==q.i||b.blk||!this.canBlock(b,a)||this.kw(a,'menace')&&cnt[z.a]<2)continue;b.blk=a.id;a.wasBlk=1;this.emit('blocks',{pm:b,p:q.i});this.log(`${this.nm(b)} blocks ${this.nm(a)}`,`${this.nm(b)} blockt ${this.nm(a)}`,'blk')}}
    for(const m of all())if(m.wasBlk)this.emit('blocked',{pm:m,p:p.i});await this.flush();await this.pause('blocks');
    if(!s.fog){const fs=[...all(),...[...this.perms()].filter(m=>m.blk)].some(m=>this.kw(m,'first strike')||this.kw(m,'double strike'));if(fs)await this.strike(1);if(!s.over)await this.strike(fs?2:0)}
    return this.endCombat()}
  async strike(round){ // 0: everyone, 1: first strikers, 2: the rest
    const s=this.s,hits=[],cd=new Map();const ok=m=>{const k=this.ch(m).kw;return round===0||(round===1?k['first strike']||k['double strike']:!k['first strike']||k['double strike'])};
    const A=[...this.perms()].filter(m=>m.atk);
    for(const a of A){const bs=[...this.perms()].filter(b=>b.blk===a.id);let P=Math.max(0,this.ch(a).p);
      if(ok(a)&&P>0){const tr=this.kw(a,'trample'),dt=this.kw(a,'deathtouch');
        if(!a.wasBlk||!bs.length&&tr)hits.push([a,this.dest(a),P,1]);
        else{bs.sort((x,y)=>(this.ch(x).t-x.dmg)-(this.ch(y).t-y.dmg));bs.forEach((b,k)=>{const need=dt?1:Math.max(1,this.ch(b).t-b.dmg);const g=k===bs.length-1&&!tr?P:Math.min(P,need);if(g>0){hits.push([a,b,g]);P-=g}});if(tr&&P>0)hits.push([a,this.dest(a),P,1])}}
      for(const b of bs)if(ok(b))hits.push([b,a,Math.max(0,this.ch(b).p)])}
    await this.pause('strike',hits.filter(h=>h[1]&&h[2]>0));const batch=new Set(),em=[];for(const [x,o,n,pl] of hits){if(!o||n<=0)continue;const d=await this.damage(x,o,n,1);if(d&&o.pl!=null){cd.set(o.pl,(cd.get(o.pl)||0)+d);em.push([x,o.pl,d]);if(s.monarch===o.pl)s.newMon=x.ctrl}}
    for(const [i,n] of cd)this.log(`${this.P(i).name} takes ${n} damage (${this.P(i).life} life)`,`${this.P(i).name} nimmt ${n} Schaden (${this.P(i).life} Leben)`,'dmg');
    for(const [x,i,d] of em){batch.pl=i;this.emit('cdmg',{pm:x,p:x.ctrl,def:i,n:d,batch})}
    if(s.newMon!=null){s.monarch=s.newMon;delete s.newMon;this.log(`${this.P(s.monarch).name} is the monarch`,`${this.P(s.monarch).name} ist jetzt der Monarch`)}
    await this.pause('damage');await this.sba();await this.flush()}
  dest(a){if(a.atk.pw){const m=this.perm(a.atk.pw);return m||null}return {pl:a.atk.pl}}
  async endCombat(){for(const m of [...this.perms()]){if(m.exCmb)await this.leave(m,'ex');delete m.atk;delete m.blk;delete m.wasBlk}this.dirty()}
  async endTurn(){
    const s=this.s,p=this.P(s.turn);s.step='end';if(s.over)return;
    if(!p.lost){this.emit('end',{p:p.i});if(s.monarch===p.i)await this.draw(p.i,1);await this.flush();if(s.over)return;
      // the last stop before a person's own turn: they may still use instants
      for(const q of s.pl)if(!q.bot&&!q.lost&&q.i!==p.i&&this.nextUp()===q.i)for(let g=0;g<8;g++){const opt=this.instants(q.i).concat(this.acts(q.i,true).filter(z=>!z.a.cost.sac&&!z.a.cost.sacF).map(z=>({m:z.m,act:z.a})));if(!opt.length)break;const r=await this.ask(q.i,{t:'respond',end:1,opts:opt});if(!r)break;if(r.act)await this.activate(q.i,r.m,r.act);else await this.cast(q.i,r.card,{from:r.from})}
      for(const m of [...this.perms()])if(m.exEnd&&m.ctrl===p.i)await this.leave(m,'ex');
      if(!this.flag(p.i,'nomax')&&p.hand.length>7)await this.discard(p.i,p.hand.length-7);await this.flush()}
    for(const m of [...this.perms()]){m.dmg=0;m.dt=0;m.tmp=m.tmp.filter(t=>t.keep);m.crewed=0;if(m.back!=null){const b=m.back;delete m.back;if(!this.P(b).lost)this.control(m,b)}}
    for(const q of s.pl){q.pool={};for(const c of q.ex)if(c.may&&!c.may.next)delete c.may}this.dirty();await this.sba();s.step='end'}
  nextUp(){const s=this.s;if(s.extra.length)return s.extra[0];let n=s.turn;do{n=(n+1)%s.pl.length}while(this.P(n).lost&&n!==s.turn);return n}

  /* ----- how much something matters (used by the bots) ----- */
  worth(m){if(m.lki)return 0;const d=def(m.c);let v=0;if(this.isC(m)){const c=this.ch(m);v=Math.max(0,c.p)*1.3+Math.max(0,c.t)*.6;for(const k of ['flying','trample','menace','deathtouch','lifelink','double strike','hexproof','indestructible','unbl','infect'])if(c.kw[k])v+=1+Math.max(0,c.p)*.15;if(c.kw.noatk)v*=.3}
    else if(isT(d,'Land'))v=1.2;else if(d.mana.length)v=2;else v=1+d.mv*.7;
    v+=d.trig.length*1.4+d.stat.length*1.6+d.act.length*.9;if(m.ctr.loy)v+=3+m.ctr.loy*.6;if(this.isCmd(m.c))v+=2;if(m.c.tok&&!d.trig.length&&!this.isC(m))v=.5;return v}
  threat(i){const p=this.P(i);let v=p.hand.length*.8;for(const m of p.bf)v+=this.worth(m)*(isT(def(m.c),'Land')?.3:1);return v}
}
const sum=l=>{const c={};l.forEach(n=>c[n]=(c[n]||0)+1);return Object.entries(c).map(([n,k])=>k>1?k+'× '+n:n).join(', ')};

/* ================= bots ================= */
const STYLES={aggro:{atk:1.5,guard:.35,rem:.9},control:{atk:.75,guard:1.1,rem:1.4},value:{atk:.95,guard:.8,rem:1},politics:{atk:1,guard:.8,rem:1}};
const Bot={
  lvl:p=>p.bot.level, // 1 easy, 2 normal, 3 hard
  foe(g,p){ // who this bot goes after
    const st=p.bot.style,l=g.opps(p.i);return l.map(q=>({q,s:g.threat(q.i)*(st==='politics'?1.3:.7)+(p.grudge[q.i]||0)*(st==='politics'?.8:.35)+(40-Math.min(40,q.life))*(st==='aggro'?.7:.4)+(p.bot.mood[q.i]||0)})).sort((a,b)=>b.s-a.s)},
  tval(g,p,z,harm,e,ctx){ // value of choosing z
    if(z.pl!=null){if(z.pl===p.i)return harm>0?-50:20;const f=Bot.foe(g,p),s=f.find(x=>x.q.i===z.pl);let v=s?s.s*.12:0;if(e&&(e.op==='dmg'||e.op==='life')&&harm>0){const n=Math.abs(g.val(e.n,ctx||{ctrl:p.i,x:0,it:[]}));if(n>=g.P(z.pl).life)v+=100;v+=n*.35}return harm>0?v:-v}
    const m=g.perm(z.id);if(!m)return -99;let w=g.worth(m);const mine=m.ctrl===p.i;
    if(harm>0){if(mine)return -w-5;if(e&&e.op==='dmg'){const n=g.val(e.n,ctx||{ctrl:p.i,x:0,it:[]}),c=g.ch(m);if(g.isC(m)&&(n<c.t-m.dmg||c.kw.indestructible))w*=.1}if(e&&e.op==='des'&&g.kw(m,'indestructible'))w=0;if(e&&(e.op==='tap'))w*=m.tap?0:.4;if(e&&e.op==='bite'||e&&e.op==='fight')w*=.8;const f=Bot.foe(g,p),k=f.findIndex(x=>x.q.i===m.ctrl);return w*(k===0?1.25:1)}
    if(!mine)return -w-5;return w+(g.isC(m)?2:0)-(m.sick?1:0)},
  best(g,p,items,harm,e,ctx,n){return items.map(z=>({z,v:Bot.tval(g,p,z,harm,e,ctx)+g.rnd()*(Bot.lvl(p)===1?4:.3)})).sort((a,b)=>b.v-a.v).slice(0,n)},
  cardVal(p,c,g){const d=def(c);let v=d.mv*.5+2;const lands=p.bf.filter(m=>isT(def(m.c),'Land')).length;if(isT(d,'Land'))return lands<6?6-lands*.5:.5;if(d.mv>lands+3)v-=2;if(d.mana.length&&lands<5)v+=2;return v},
  /* rough worth of an effect list right now */
  fxVal(g,p,fx,src,x){let v=0;const ctx={ctrl:p.i,src,x:x||0,it:[],tg:new Map(),reserve:0};const N=n=>Math.min(20,Math.abs(g.val(n,ctx))||0);
    for(const e of fx){const h=g.HARM(e.op,e);
      switch(e.op){
      case 'draw':{const n=N(e.n);v+=e.who&&e.who.pl==='all'?.6:e.who&&(e.who.pl==='opps'||e.who.pl==='that')?-1.5*n:2.1*n;break}
      case 'life':{const n=g.val(e.n,ctx),w=e.who;const mine=!w||w.pl==='you'||w.tgt==='player'&&n>0;v+=mine?n*(p.life<15?.5:.22):w.pl==='all'?-n*.1*g.opps(p.i).length+n*.2:-n*.4*(w.pl==='opps'?g.opps(p.i).length:1);if(mine&&n<0&&-n>=p.life)v-=100;break}
      case 'disc':v+=!e.who||e.who.pl==='you'?-.8*Math.min(N(e.n),p.hand.length):1.6*Math.min(3,N(e.n));break;
      case 'scry':case 'surveil':v+=.6;break;case 'dig':v+=2.3;break;case 'imp':v+=1.5*N(e.n);break;case 'mill':v+=.2;break;case 'monarch':v+=5;break;case 'extra':v+=12;break;case 'prolif':v+=1.5;break;case 'xland':v+=p.hand.some(c=>isT(def(c),'Land'))?1.5:0;break;
      case 'mana':v+=p.hand.length>1?.8:0;break;
      case 'tok':{const n=e.d&&N(e.n),d=typeof e.d==='string'?TOK[e.d]:e.d;const u=d.p!=null?(d.p==='x'?N(e.xx):d.p)*1.1+1+(d.kw.flying?1:0):1.6;v+=(e.who&&e.who.pl==='that'?-1:1)*u*n;break}
      case 'srch':v+=e.to==='bf'?(e.f.any.some(z=>z.t.includes('Land')||z.s.some(y=>/Plains|Island|Swamp|Mountain|Forest/.test(y)))?3.2*Math.min(2,N(e.n))-Math.max(0,p.bf.filter(m=>isT(def(m.c),'Land')).length-6)*.6:7):3;break;
      case 'ret':{const l=p.gy.filter(c=>g.match({...e.f,ctrl:null},c,ctx));v+=l.length?(e.to==='bf'?Math.max(...l.map(c=>def(c).mv))*1.4:2.5):-4;break}
      case 'cheat':v+=3;break;case 'fog':v+=0;break;case 'cnt':v-=20;break;
      case 'sac':{const w=e.who;v+=!w||w.pl==='you'?-Math.min(8,...p.bf.filter(m=>g.match({...e.f,ctrl:null},m,ctx)).map(m=>g.worth(m)),8):3.2*(w.pl==='opps'?1.6:1);break}
      case 'copy':case 'des':case 'exi':case 'bnc':case 'tap':case 'unt':case 'dmg':case 'pump':case 'ctr':case 'ctl':case 'goad':case 'bite':case 'fight':case 'blink':case 'dblp':case 'dblctr':{
        const t=e.o;const k={des:1,exi:1.1,bnc:.55,tap:.2,unt:.25,dmg:.95,ctl:1.7,goad:.3,copy:1,blink:.4,bite:.8,fight:.6}[e.op];
        if(t&&t.all||t&&t.pl){let s=0;const l=t.all?[...g.perms()].filter(m=>g.match(t.all,m,ctx)):[];
          if(t.pl){if(e.op==='dmg')s=N(e.n)*.45*(t.pl==='you'?-1.2:t.pl==='all'?g.opps(p.i).length*.7:g.opps(p.i).length)}
          for(const m of l){let w=g.worth(m);const mine=m.ctrl===p.i;if(e.op==='dmg'&&N(e.n)<g.ch(m).t-m.dmg)w=0;if(e.op==='des'&&g.kw(m,'indestructible'))w=0;if(e.op==='pump'||e.op==='ctr'){const q=typeof e.p==='number'?Math.abs(e.p)+Math.abs(e.t)*.5:2;s+=(mine?1:-1)*(h>0?-1:1)*(e.op==='ctr'?1.4*N(e.n):m.sick||m.tap?0:g.s.step==='main1'?q*.6:0);continue}s+=(mine?-1.15:.8)*w*k*(h>0?1:-1)}v+=s;break}
        if(t&&t.tgt){const c=g.cands(t,ctx);if(!c.length){v-=t.min===0?0:10;break}const n=Math.max(1,Math.min(3,t.max==null?1:g.val(t.max,ctx)));const b=Bot.best(g,p,c,h,e,ctx,n);
          if(e.op==='pump'&&h<0)v+=g.s.step==='main1'&&typeof e.p==='number'?Math.min(2,(e.p+e.t)*.3):.2;else if(e.op==='ctr'&&h<0)v+=b[0].v>0?1.4*N(e.n):-2;else if(e.op==='dblp')v+=1;else for(const z of b)v+=Math.max(z.v,-6)*(h>0?k||1:.35);break}
        if(e.op==='pump'&&t&&t.ref)v+=g.s.step==='main1'&&src&&src.c&&!src.sick&&!src.tap?.8:0;else if(e.op==='ctr')v+=1.3*N(e.n);else if(e.op==='unt')v+=.3;else if(e.op==='exi'||e.op==='des')v-=1;break}
      case 'attach':{const c=p.bf.filter(m=>g.isC(m));const cur=src&&src.c&&src.att&&g.perm(src.att);const b=c.sort((a,z)=>g.worth(z)-g.worth(a))[0];v+=!b?-5:cur&&cur.ctrl===p.i?(g.worth(b)>g.worth(cur)+4&&b!==cur?1:-5):4;break}
      case 'may':v+=Math.max(0,Bot.fxVal(g,p,e.fx,src,x)+(e.then?Bot.fxVal(g,p,e.then,src,x):0));break;case 'if':v+=g.cond(e.c,{ctrl:p.i,src})?Bot.fxVal(g,p,e.fx,src,x):0;break;case 'unless':v+=.7*Bot.fxVal(g,p,e.fx,src,x);break;
      case 'modes':{const l=e.ms.map(f=>g.fxOk(p.i,f,src)?Bot.fxVal(g,p,f,src,x):-9).sort((a,b)=>b-a);v+=Math.max(0,l[0]);break}
      case 'poison':v+=e.n*2;break;case 'half':v+=8;break}}
    return v},
  castVal(g,p,c,from){const d=def(c);let v=0,x=0;const cost=g.castCost(p.i,c,{from});if(cost.x){x=g.maxXs(p.i,cost,d);if(x<(d.spell||d.modes?2:3))return {v:-9}}
    const lands=p.bf.filter(m=>isT(def(m.c),'Land')).length;
    if(isT(d,'Creature')){const pw=(d.p||0)+(d.entc&&d.entc.k==='p1'?g.val(d.entc.n,{ctrl:p.i,x}):0);v+=pw*1.1+(d.t||0)*.5+1.5+Object.keys(d.kw).length*.5;if(d.pe!=null)v+=g.val(d.pe,{ctrl:p.i})*1.2}
    else if(isT(d,'Planeswalker'))v+=7;else if(d.stat.length||d.trig.length||d.act.length)v+=2;
    if(d.mana.length&&!isT(d,'Land'))v+=lands<5?5:lands<8?1.5:-.5;
    for(const t of d.trig)v+=t.ev==='etb'&&t.self?Bot.fxVal(g,p,t.fx,c,x):t.self&&t.ev==='dies'?1:1.8;v+=d.stat.reduce((s,z)=>s+(z.f&&z.p?z.p*1.5*p.bf.filter(m=>g.isC(m)).length*.6+1.5:1.2),0)+Math.min(3,d.act.length)*.9;
    if(d.equip)v+=p.bf.some(m=>g.isC(m))?2:-1;
    if(d.ench){const h=g.auraHarm(d);const b=Bot.best(g,p,g.cands({tgt:'perm',f:d.ench},{ctrl:p.i,src:c}),h,null,null,1)[0];v=b&&b.v>0?(h>0?b.v*.8:3):-9}
    if(d.spell)v+=Bot.fxVal(g,p,d.spell,c,x);if(d.modes)v+=Bot.fxVal(g,p,[{op:'modes',ms:d.modes.ms}],c,x);
    if(from==='cz')v+=3;if(d.addc){if(d.addc.sacF)v-=2.5;if(d.addc.disc)v-=1}if(isT(d,'Instant')||isT(d,'Sorcery')){v-=1.3;if(d.un.length)v=-9}
    return {v,x}},
  main(g,p){ // choose one action
    const bad=p.bad||[],L=Bot.lvl(p),opt=[];const maxL=1+g.flag(p.i,'xland')+(p.xl||0);
    const lz=p.hand.filter(c=>isT(def(c),'Land')||def(c).backLand&&!p.hand.some(z=>isT(def(z),'Land')));
    if(p.lands<maxL&&lz.length){const need={};for(const c of p.hand.concat(p.cz))for(const k of def(c).cost?.pips||[])need[k[0]]=(need[k[0]]||0)+1;const have={};for(const m of p.bf)for(const a of def(m.c).mana)for(const k of (a.col==='I'?p.ident:a.col))have[k]=(have[k]||0)+1;
      const s=c=>{const d=def(c),cols=d.backLand&&!isT(d,'Land')?d.backLand.col:d.mana.map(a=>a.col==='I'?p.ident:a.col).join('');let v=0;for(const k of new Set(cols))v+=(need[k]||0)/(1+(have[k]||0));return v-(d.etap===1?(g.avail(p.i)<4?.3:0):0)+(cols?1:0)-(isT(d,'Land')?0:1)};
      const c=lz.sort((a,b)=>s(b)-s(a))[0];return {a:'land',card:c,back:!isT(def(c),'Land')}}
    const zones=[['hand',p.hand],['cz',p.cz],['gy',p.gy]];
    const tot=g.avail(p.i);
    for(const [z,l] of zones)for(const c of l){const d=def(c);if(isT(d,'Land')||bad.includes('c'+c.id)||!g.canCast(p.i,c,z))continue;if(d.spell&&d.spell.some(e=>e.op==='cnt'))continue;const r=Bot.castVal(g,p,c,z);if(r.v>.4)opt.push({a:'cast',card:c,from:z,x:r.x,v:r.v+d.mv*.45,key:'c'+c.id})}
    for(const c of p.ex)if(c.may&&c.may.p===p.i&&!bad.includes('c'+c.id)){if(isT(def(c),'Land')){if(p.lands<maxL)return {a:'land',card:c}}else if(g.canCast(p.i,c,'ex')){const r=Bot.castVal(g,p,c,'ex');if(r.v>0)opt.push({a:'cast',card:c,from:'ex',x:r.x,v:r.v+3,key:'c'+c.id})}}
    if(!(p.actN>25))for(const o of g.acts(p.i)){const key='a'+(o.m||o.c).id+'/'+o.k;if(bad.includes(key))continue;if(o.crew){const m=o.m,w=g.crewers(m);if(g.s.step==='main1'&&!m.sick&&w&&(def(m.c).p||0)>w.reduce((s,z)=>s+(z.sick?0:g.ch(z).p),0)+0)opt.push({a:'crew',m,v:2,key});continue}
      let v=Bot.fxVal(g,p,o.a.fx,o.m||o.c);const c=o.a.cost;if(o.a.loy!=null)v+=1.5+(o.a.loy>0?.8:o.a.loy*.25);v-=((c.g||0)+(c.pips||[]).length)*.35;if(c.sac)v-=o.m.c.tok?1.2:g.worth(o.m)*.9;if(c.sacF)v-=Math.min(...p.bf.filter(m=>g.match(c.sacF,m,{ctrl:p.i,src:o.m})).map(m=>g.worth(m)),20)+.6;if(c.disc)v-=1.5;if(c.life)v-=c.life*(p.life<12?1:.35);if(c.tap&&o.m&&g.isC(o.m)&&g.s.step==='main1')v-=.3*Math.max(0,g.ch(o.m).p);
      if(v>.5)opt.push({a:'act',m:o.m,c:o.c,ab:o.a,v,key})}
    if(!opt.length)return {a:'next'};
    // hard bots keep a counterspell ready once their board is set up
    if(L>=2){const cs=p.hand.filter(c=>def(c).spell&&def(c).spell.some(e=>e.op==='cnt'));if(cs.length&&tot>=5&&g.rnd()<(L===3?.75:.4)){const n=Math.min(...cs.map(c=>def(c).mv));const o2=opt.filter(o=>o.a!=='cast'||def(o.card).mv<=tot-n);if(!o2.length)return {a:'next'};opt.splice(0,opt.length,...o2)}}
    opt.sort((a,b)=>b.v-a.v);let k=opt[0];if(L===1){if(g.rnd()<.12)return {a:'next'};k=opt[Math.floor(g.rnd()*Math.min(3,opt.length))]}
    if(k.a==='act'){p.actN=p.actT===g.s.turnNo?(p.actN||0)+1:1;p.actT=g.s.turnNo}
    return k},
  attack(g,p,items){
    const st=STYLES[p.bot.style],L=Bot.lvl(p),out=[],foes=Bot.foe(g,p);const blockersOf=q=>q.bf.filter(b=>g.isC(b)&&!b.tap);
    const P=m=>Math.max(0,g.ch(m).p)*(g.kw(m,'double strike')?2:1);
    // lethal on someone?
    for(const {q} of foes){const bl=blockersOf(q);const l=items.slice().sort((a,b)=>P(b)-P(a));const ev=l.filter(m=>!bl.some(b=>g.canBlock(b,m)));let d=ev.reduce((s,m)=>s+P(m),0);const rest=l.filter(m=>!ev.includes(m));d+=rest.slice(bl.length).reduce((s,m)=>s+P(m),0);const cm=l.find(m=>g.isCmd(m.c)&&(q.cmd[m.c.id]||0)+P(m)>=21&&ev.includes(m));if(d>=q.life||cm)return l.map(m=>({id:m.id,pl:q.i}))}
    // keep enough at home
    const danger=g.opps(p.i).reduce((s,q)=>s+q.bf.filter(m=>g.isC(m)&&!g.kw(m,'defender')).reduce((a,m)=>a+Math.max(0,g.ch(m).p),0)*.45,0)*st.guard;const home=p.bf.filter(m=>g.isC(m)&&!m.tap);
    let keep=p.life-danger<8?Math.ceil(home.length*.5):p.life-danger<18?Math.ceil(home.length*.25):0;if(L===1)keep=0;
    const pool=items.slice().sort((a,b)=>P(b)-P(a));const later=pool.filter(m=>!g.kw(m,'vigilance'));let stay=Math.max(0,keep-(home.length-later.length));
    const load={};
    for(const m of pool){const c=g.ch(m);if(c.p<=0&&!def(m.c).trig.some(t=>t.ev==='attacks'))continue;let best=null;const must=c.kw.must||m.goad;
      for(const {q,s} of foes){if(m.goad&&q.i===m.goad.by&&foes.length>1)continue;const bl=blockersOf(q).filter(b=>g.canBlock(b,m));const w=g.worth(m);let risk=0,free=!bl.length||c.kw.menace&&bl.length<2;
        if(!free){for(const b of bl){const B=g.ch(b);const dies=(B.p>=c.t-m.dmg&&!(c.kw['first strike']&&c.p>=B.t))||B.kw.deathtouch;const kills=c.p>=B.t-b.dmg&&!B.kw.indestructible||c.kw.deathtouch;const r=(dies&&!c.kw.indestructible?w:0)-(kills?g.worth(b)*.8:0);risk=Math.max(risk,r)}if(load[q.i]>bl.length)risk*=.4}
        const trig=def(m.c).trig.reduce((a,t)=>a+(t.ev==='attacks'&&t.self?1.6:t.ev==='cdmg'&&free?2:0),0);
        let v=(free?P(m)*1.15:P(m)*.35+(c.kw.trample?P(m)*.3:0))*st.atk*(q.life<=15?1.4:1)+trig+s*.05-risk*(L===3?1:L===2?.9:.5);if(g.isCmd(m.c)&&free)v+=1;if(g.s.monarch===q.i&&free)v+=3;
        const pw=q.bf.filter(z=>z.ctr.loy>0&&!g.isC(z)).sort((a,b)=>b.ctr.loy-a.ctr.loy)[0];
        if(!best||v>best.v)best={v,q,pw:pw&&P(m)>=pw.ctr.loy*.6&&P(m)<q.life*.5&&!(load['w'+pw.id]>=pw.ctr.loy)?pw:null}}
      if(!best)continue;if(best.v>1||must){if(stay>0&&!must&&!c.kw.vigilance&&best.v<5){stay--;continue}out.push({id:m.id,pl:best.q.i,pw:best.pw?best.pw.id:null});load[best.q.i]=(load[best.q.i]||0)+1;if(best.pw)load['w'+best.pw.id]=(load['w'+best.pw.id]||0)+P(m)}}
    return out},
  block(g,p,q){const L=Bot.lvl(p),out=[],used=new Set();const P=a=>Math.max(0,g.ch(a).p)*(g.kw(a,'double strike')?2:1);const at=q.attackers.slice().sort((a,b)=>P(b)-P(a));
    let inc=at.filter(a=>!a.atk.pw).reduce((s,a)=>s+P(a),0);const cmdL=a=>g.isCmd(a.c)&&(p.cmd[a.c.id]||0)+P(a)>=21;const inf=a=>g.kw(a,'infect')&&p.poison+P(a)>=10;
    const kill=(b,a)=>{const B=g.ch(b),A=g.ch(a);return (B.p>=A.t-a.dmg||B.kw.deathtouch&&B.p>0)&&!A.kw.indestructible&&!(A.kw['first strike']&&A.p>=B.t&&!B.kw['first strike'])},surv=(b,a)=>{const B=g.ch(b),A=g.ch(a);return (A.p<B.t-b.dmg&&!A.kw.deathtouch)||B.kw.indestructible||B.kw['first strike']&&B.p>=A.t&&!A.kw['first strike']};
    for(const a of at){const desperate=inc>=p.life||cmdL(a)||inf(a),low=inc>=p.life-6;const need=g.kw(a,'menace')?2:1;const l=q.blockers.filter(b=>!used.has(b.id)&&g.canBlock(b,a));if(l.length<need)continue;
      const sc=b=>{const k=kill(b,a),s=surv(b,a);return (k?g.worth(a):0)-(s?0:g.worth(b))+(s?1.5:0)+P(a)*(low?.8:.12)};l.sort((x,y)=>sc(y)-sc(x));let pick=null;
      if(need===2){if(desperate||sc(l[0])+sc(l[1])>2)pick=l.slice(0,2)}else if(sc(l[0])>.8)pick=[l[0]];else if(desperate)pick=[l.slice().sort((x,y)=>g.worth(x)-g.worth(y))[0]];
      if(!pick&&L===3&&l.length>1){const t=l.slice(0,2),A=g.ch(a);if(t.reduce((s,b)=>s+g.ch(b).p,0)>=A.t-a.dmg&&g.worth(a)>Math.min(...t.map(b=>g.worth(b)))+3&&!A.kw.indestructible&&!A.kw.deathtouch)pick=t}
      if(L===1&&pick&&!desperate&&g.rnd()<.3)pick=null;if(pick){for(const b of pick){used.add(b.id);out.push({b:b.id,a:a.id})}if(!a.atk.pw&&!g.kw(a,'trample'))inc-=P(a)}}
    return out},
  respond(g,p,q){const L=Bot.lvl(p),it=q.item;if(!it||L===1&&g.rnd()<.7)return null;const cs=q.opts.filter(o=>o.card&&def(o.card).spell&&def(o.card).spell.some(e=>e.op==='cnt'));if(!cs.length)return null;
    let v=0;const d=it.d;if(it.kind==='spell'){v=d.mv*.9+(isT(d,'Creature')?(d.p||0)*.3:0)+(d.leg?1:0);if(d.spell){const wipe=d.spell.some(e=>e.o&&e.o.all&&(e.op==='des'||e.op==='exi'));if(wipe)v+=p.bf.filter(m=>g.isC(m)).length*1.5;if(d.spell.some(e=>e.op==='extra'))v+=6}for(const l of it.ctx.tg.values())for(const z of l){if(z.id){const m=g.perm(z.id);if(m&&m.ctrl===p.i)v+=g.worth(m)*.6}if(z.pl===p.i)v+=2;if(z.stack){const s=g.s.stack.find(y=>y.id===z.stack);if(s&&s.p===p.i)v+=s.d.mv*.6}}
      const onMe=[...it.ctx.tg.values()].some(l=>l.some(z=>z.pl===p.i||z.id&&g.perm(z.id)&&g.perm(z.id).ctrl===p.i));if(!onMe&&g.threat(it.p)<g.threat(p.i)*.6)v-=2.5}
    if(v<(L===3?5:6))return null;return cs.sort((a,b)=>def(a.card).mv-def(b.card).mv)[0]},
  answer(g,p,q){
    switch(q.t){
    case 'main':return Bot.main(g,p);case 'attack':return Bot.attack(g,p,q.items);case 'block':return Bot.block(g,p,q);case 'respond':return Bot.respond(g,p,q);
    case 'mull':{const n=p.hand.filter(c=>isT(def(c),'Land')||def(c).backLand).length;return q.n>=2||n>=2&&n<=5}
    case 'target':{const b=Bot.best(g,p,q.items,q.harm,q.e,q.ctx,q.max);const l=b.filter((z,k)=>k<q.min||z.v>0).map(z=>z.z);if(q.cancel&&l.length&&b[0].v<-3)return null;return l}
    case 'modes':{const l=q.opts.map((o,k)=>({z:o.z,v:Bot.fxVal(g,p,q.e.ms[o.z],q.src,q.ctx.x)})).sort((a,b)=>b.v-a.v);return l.filter((o,k)=>k<q.min||k<q.max&&o.v>.5).map(o=>o.z)}
    case 'pick':{const l=q.items.map((z,k)=>({k,v:z.card?Bot.cardVal(p,z.card,g)+(q.search&&!isT(def(z.card),'Land')?def(z.card).mv*.5-(q.to!=='bf'&&def(z.card).mv>p.bf.length?2:0):0):z.id?g.worth(g.perm(z.id)):0})).sort((a,b)=>q.low?a.v-b.v:b.v-a.v);return l.slice(0,q.max).map(z=>z.k)}
    case 'scry':{const lands=p.bf.filter(m=>isT(def(m.c),'Land')).length+p.hand.filter(c=>isT(def(c),'Land')).length;return q.items.map((z,k)=>isT(def(z.card),'Land')?(lands>=7?k:-1):(def(z.card).mv>lands+2?k:-1)).filter(k=>k>=0)}
    case 'num':return q.max;case 'list':return q.opts[0];case 'color':return q.opts[0];
    case 'yes':if(q.bot)return true;if(q.etap)return p.life>12&&p.hand.length>0;if(q.unless){const v=-Bot.fxVal(g,g.P(q.src.ctrl),q.unless.fx,q.src);return -v>q.pay*1.2&&g.avail(p.i)>=q.pay+(g.s.turn===p.i?2:0)}if(q.pay)return true;
      if(q.e){const v=Bot.fxVal(g,p,q.e.fx,q.src,q.ctx.x)+(q.e.then?Bot.fxVal(g,p,q.e.then,q.src,q.ctx.x):0)-(q.e.pay?q.e.pay.g*.3:0);return v>0}return true;
    case 'manual':return null}
    return null}};

/* ================= decks for the bots ================= */
let POOL=null;
function pool(){ // every Commander-legal card the engine fully understands
  if(POOL)return POOL;POOL=[];const R=DB.rows;for(let i=0;i<R.length;i++){const r=R[i];if(!(r[5]&1)||r[5]&64||!r[6]||r[6]>9000)continue;const d=rowDef(i);if(d.auto&&!d.types.includes('Battle'))POOL.push({i,d,rank:r[6],roles:r[11],ident:r[4],eur:r[8]})}return POOL}
const LANDN={W:'Plains',U:'Island',B:'Swamp',R:'Mountain',G:'Forest'};
let BASICI=null;const basics=()=>{if(!BASICI){BASICI={};DB.rows.forEach((r,i)=>{for(const k in LANDN)if(r[0]===LANDN[k])BASICI[k]=i;if(r[0]==='Wastes')BASICI.C=i})}return BASICI};
function commanders(){return pool().filter(c=>c.d.cancmd&&c.d.types.includes('Creature')&&c.d.leg&&(c.d.trig.length||c.d.stat.length||c.d.act.length))}
function botDeck(rnd,level,used){
  const cs=commanders().filter(c=>!used.has(c.i)&&c.ident.length>=1&&c.rank<(level===3?4000:9000));const cmd=cs[Math.floor(rnd()*cs.length)];used.add(cmd.i);const id=cmd.ident;
  const tribes={};const J=JSON.stringify([cmd.d.trig,cmd.d.stat,cmd.d.act]);const scan=J.match(/"s":\["([A-Z][a-z]+)"/g)||[];scan.forEach(x=>{const t=x.slice(6,-1);tribes[t]=1});
  const want={ctr:/"p1"/.test(J),tok:/"op":"tok"/.test(J),gy:/"op":"ret"|"gy"/.test(J),art:/"Artifact"/.test(J),ench:/"Enchantment"/.test(J),spell:/"Instant"|"Sorcery"/.test(J),life:/"ev":"gain"/.test(J),sac:/"sacd"|"sacF"|"dies"/.test(J)};
  const lim=level===1?9000:level===2?6000:3500;
  const P=pool().filter(c=>c.i!==cmd.i&&c.rank<=lim&&[...c.ident].every(k=>id.includes(k))&&!DB.rows[c.i][0].match(/^(Plains|Island|Swamp|Mountain|Forest|Wastes|Snow-Covered)/));
  const sc=c=>{let s=(level===1?1.5:3)*(1-c.rank/9500)+rnd()*2.2;const d=c.d,K=c.K||(c.K=JSON.stringify([d.trig,d.stat,d.act,d.spell,d.entc]));for(const t in tribes)if(d.sub.includes(t))s+=2.4;if(want.ctr&&/"p1"/.test(K))s+=1;if(want.tok&&/"op":"tok"/.test(K))s+=.9;if(want.art&&d.types.includes('Artifact'))s+=.8;if(want.ench&&d.types.includes('Enchantment'))s+=1;if(want.spell&&(d.types.includes('Instant')||d.types.includes('Sorcery')))s+=1;if(want.life&&/"op":"life","n":\d|lifelink/.test(K+Object.keys(d.kw)))s+=1;if(want.sac&&/"dies"|"sacF"/.test(K))s+=.8;if(want.gy&&/"op":"(ret|mill)"/.test(K))s+=.6;return s};
  const S=P.map(c=>({c,s:sc(c)})).sort((a,b)=>b.s-a.s);const pick=[],has=new Set();const cnt={};
  const add=(f,n)=>{for(const {c} of S){if(n<=0)break;if(has.has(c.i)||!f(c))continue;const b=Math.min(7,Math.floor(c.d.mv));if(b>=5&&(cnt[b]||0)>=6)continue;cnt[b]=(cnt[b]||0)+1;has.add(c.i);pick.push(c.i);n--}};
  const L=c=>c.d.types.includes('Land'),cr=c=>c.d.types.includes('Creature');
  add(c=>!L(c)&&c.d.mv<=3&&(c.d.mana.length>0||c.d.spell&&c.d.spell.some(e=>e.op==='srch'&&e.to==='bf')),10);
  add(c=>!L(c)&&!cr(c)&&(c.roles&4)&&!(c.roles&8)&&c.d.mv<=5&&(c.d.spell||c.d.modes),8);add(c=>!L(c)&&(c.roles&2),9);add(c=>!L(c)&&(c.roles&8)&&(c.d.spell||c.d.modes),level===1?1:3);
  add(c=>cr(c)&&c.d.mv>=1&&!c.d.kw.defender,30);add(c=>!L(c)&&!(c.d.addc)&&!(c.d.spell&&c.d.spell.every(e=>e.op==='pump'||e.op==='fog')),99-37-pick.length);
  const nb=id.length===1?6:id.length===2?12:18;let nl=0;for(const {c} of S.slice().sort((a,b)=>a.c.rank-b.c.rank)){if(nl>=nb)break;if(!L(c)||!c.d.mana.length)continue;const col=c.d.mana.map(a=>a.col).join('');if(!(col.includes('I')||id.length>1&&[...id].filter(k=>col.includes(k)).length>=2||id.length===1&&col.includes(id)))continue;pick.push(c.i);nl++}
  const pips={};for(const i of pick)for(const k of rowDef(i).cost?.pips||[])if(id.includes(k[0]))pips[k[0]]=(pips[k[0]]||0)+1;const tot=Object.values(pips).reduce((a,b)=>a+b,0)||1;const B=basics();let left=99-pick.length;const ks=[...id];ks.forEach((k,x)=>{const n=x===ks.length-1?left:Math.min(left,Math.max(3,Math.round((99-pick.length)*(pips[k]||0)/tot)));for(let z=0;z<n;z++)pick.push(B[k]);left-=n});
  while(pick.length<99)pick.push(B[ks[0]]);
  return {cmd:[cmd.i],cards:pick.slice(0,99)}}

const NAMES=['Fizz','Morla','Grimm','Tilda','Orrin','Vex','Juna','Brokk','Saffi','Kael'];
function newGame(o){ // o:{decks:[{name,cmd:[i],cards:[i]}] for people, bots:n, level, seed, life}
  const s={v:1,seed:(o.seed??Math.floor(Math.random()*2**31))|0,nid:0,pl:[],turn:null,turnNo:0,turnId:0,step:'none',log:[],stack:[],extra:[],monarch:null,died:0,trigs:0,over:false,first:0,level:o.level||2,maxTurns:o.maxTurns};
  const g=new Game(s,null);const rnd=()=>g.rnd();const used=new Set();const names=g.shuffle([...NAMES]);const styles=g.shuffle(['aggro','control','value','politics','aggro']);
  const add=(name,deck,bot)=>{const i=s.pl.length;const mk=x=>({id:g.id(),i:x,owner:i});const cz=deck.cmd.map(mk);const p={i,name,bot,life:o.life||40,poison:0,cmd:{},lib:g.shuffle(deck.cards.map(mk)),hand:[],gy:[],ex:[],cz,cmdIds:cz.map(c=>c.id),tax:{},bf:[],pool:{},lands:0,spells:0,drawn:0,gained:0,lostLife:0,lost:false,mull:0,grudge:{},ident:[...'WUBRG'].filter(k=>deck.cmd.some(x=>DB.rows[x][4].includes(k))).join('')};s.pl.push(p)};
  for(const d of o.decks||[])add(d.name,d,null);
  for(let k=0;k<(o.bots||0);k++)add(names[k],botDeck(rnd,s.level,used),{style:styles[k%styles.length],level:s.level,mood:{}});
  for(const p of s.pl)if(p.bot)for(const q of s.pl)p.bot.mood[q.i]=rnd()*3;
  s.first=Math.floor(rnd()*s.pl.length);return s}
const api={init,Game,newGame,def,rowDef,pool,commanders,Bot,setLang,isT,isPermCard,TOK,blank};
if(typeof module!=='undefined'&&module.exports)module.exports=api;root.MBPlay=api;
})(typeof window!=='undefined'?window:globalThis);
