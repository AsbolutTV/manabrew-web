/* Manabrew play mode, part 1: turns a card's rules text into effects the engine can run.
   A line that isn't understood goes into def.un, so the app can hand it to the player. */
(function(root){'use strict';
const NUM={a:1,an:1,one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,eleven:11,twelve:12,thirteen:13,fifteen:15,twenty:20};
const N='(a|an|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fifteen|twenty|\\d+|x|that many|that much)';
const num=s=>{s=String(s).trim();if(/^\d+$/.test(s))return +s;if(s==='x')return {x:1};if(/^that (many|much)$/.test(s))return {that:1};return NUM[s]??null};
const COLW={white:'W',blue:'U',black:'B',red:'R',green:'G'};
const TYPES=['creature','artifact','enchantment','land','planeswalker','battle','instant','sorcery'];
const cap=s=>s.charAt(0).toUpperCase()+s.slice(1);
/* keywords the engine enforces; the value after "ward"/"toxic"… is kept as a number */
const KW=['flying','reach','trample','menace','vigilance','deathtouch','indestructible','haste','lifelink','first strike','double strike','defender','hexproof','shroud','flash','infect','wither','changeling','convoke','improvise','delve','skulk','fear','intimidate','horsemanship','shadow','persist','undying','cascade','split second'];
const KWMACRO=/^(prowess|exalted|extort|battle cry|evolve|myriad|melee|mentor|training|living weapon|storm)$/;
const HARMLESS=[/^partner( with .+)?$/,/^choose a background$/,/^~ can be your commander$/,/^devoid$/,/^friends forever$/,/^doctor's companion$/,/^you may look at the top card of your library any time$/,/^split second$/,/^if ~ is in your opening hand, you may begin the game with it on the battlefield$/,/^a deck can have any number of cards named ~$/,/^partner—.+$/,/^\{t\}: add [^.]*spend this mana only[^.]*$/,/^activate only as a sorcery$/];
let SUBS=null;
function setSubtypes(rows){SUBS=new Map();for(const r of rows){const t=String(r[1]).split('—')[1];if(t)for(const w of t.trim().split(/\s+/))if(/^[A-Z]/.test(w))SUBS.set(w.toLowerCase(),w)}
  for(const w of ['Saproling','Thopter','Servo','Treasure','Food','Clue','Blood','Germ','Pentavite'])SUBS.set(w.toLowerCase(),w)}
const sub=w=>{if(SUBS.has(w))return SUBS.get(w);for(const [a,b] of [[/ves$/,'f'],[/ies$/,'y'],[/men$/,'man'],[/es$/,''],[/s$/,'']]){if(a.test(w)){const k=w.replace(a,b);if(SUBS.has(k))return SUBS.get(k)}}return w==='mice'?'Mouse':null};

/* ---------- filters: "nonland permanent an opponent controls" ---------- */
function F(s){
  s=' '+s.trim().replace(/^(each|all|any|one or more|a|an|the)\s+/,'')+' ';const f={any:[]};let m,go=true;
  const cl=[[/ (?:that )?you control $/,()=>f.ctrl='you'],[/ (?:an opponent|your opponents|opponents|target opponent) controls? $/,()=>f.ctrl='opp'],[/ you don't control $/,()=>f.ctrl='opp'],[/ (?:that player|defending player|they) controls? $/,()=>f.ctrl='that'],
    [/ you own $/,()=>f.own=1],[/ (?:on|onto) the battlefield $/,()=>1],[/ under your control $/,()=>f.ctrl='you'],
    [/ with (power|toughness|mana value) (\d+|x) or (less|greater) $/,m=>{f[{power:'p',toughness:'t','mana value':'mv'}[m[1]]+(m[3]==='less'?'Max':'Min')]=m[2]==='x'?'x':+m[2]}],
    [/ with (power|toughness|mana value) (\d+) $/,m=>{const k={power:'p',toughness:'t','mana value':'mv'}[m[1]];f[k+'Max']=f[k+'Min']=+m[2]}],
    [/ with (flying|reach|trample|haste|vigilance|deathtouch|lifelink|defender|menace|first strike|infect) $/,m=>f.kw=m[1]],[/ without flying $/,()=>f.nokw='flying'],
    [/ with (?:a|one or more) \+1\/\+1 counters? on (?:it|them) $/,()=>f.ctr=1],[/ that's (?:attacking|tapped) $/,m=>f[m[0].includes('att')?'atk':'tap']=1],[/ of the chosen type $/,()=>f.chosen=1]];
  while(go){go=false;for(const [re,fn] of cl)if(m=s.match(re)){fn(m);s=s.slice(0,m.index)+' ';go=true}}
  s=s.trim();if(!s)return null;
  const parts=s.split(/,? and\/or |,? or |, and |, | and /);let carry=null;
  for(const part of parts){
    const g=carry||{t:[],s:[],not:[]};carry=null;let noun=false;
    for(const w of part.trim().split(/\s+/)){
      const one=w.replace(/s$/,'').replace(/ie$/,'y');
      if(w==='another'||w==='other')f.other=1;
      else if(/^(permanents?|cards?|spells?)$/.test(w)){noun=true;if(/^perm/.test(w))g.perm=1;if(/^spell/.test(w))g.spell=1}
      else if(w==='sorceries'){g.t.push('Sorcery');noun=true}
      else if(TYPES.includes(one)||TYPES.includes(w)){g.t.push(cap(TYPES.includes(w)?w:one));noun=true}
      else if(/^tokens?$/.test(w)){g.tok=1;noun=true}
      else if(w==='nontoken')g.tok=0;
      else if(/^commanders?$/.test(w)){g.cmd=1;noun=true}
      else if(w==='attacking')g.atk=1;else if(w==='blocking')g.blk=1;else if(w==='tapped')g.tap=1;else if(w==='untapped')g.tap=0;
      else if(w==='legendary')g.leg=1;else if(w==='nonlegendary')g.leg=0;else if(w==='basic')g.basic=1;else if(w==='nonbasic')g.basic=0;else if(w==='colorless')g.col='';else if(w==='multicolored')g.multi=1;else if(w==='historic')g.hist=1;
      else if(COLW[w])g.col=(g.col||'')+COLW[w];
      else if(/^non/.test(w)){const k=w.replace(/^non-?/,'');if(TYPES.includes(k))g.not.push(cap(k));else if(COLW[k])g.ncol=(g.ncol||'')+COLW[k];else if(sub(k))g.not.push(sub(k));else return null}
      else if(sub(w)){g.s.push(sub(w));noun=true}
      else return null}
    if(noun)f.any.push(g);else carry=g}
  if(carry||!f.any.length)return null;
  // "white or black creature": give earlier groups nothing extra; "noncreature, nonland permanent" was merged through carry
  return f}

/* ---------- counts: "for each creature you control" ---------- */
function C(s){
  s=s.trim().replace(/^the number of /,'').replace(/^twice /,()=>'2*');let k=1;if(s.startsWith('2*')){k=2;s=s.slice(2).replace(/^the number of /,'')}
  const w=o=>k>1?{mul:k,of:o}:o;let m;
  if(/^\d+$/.test(s))return w(+s);if(s==='x')return w({x:1});
  if(/^(that much|that many|the damage dealt|the life lost|the amount of life you gained|that damage)$/.test(s))return w({that:1});
  if(/^cards? in your hand$/.test(s))return w({hand:1});
  if(/^cards? in that player's hand$/.test(s))return w({hand:'that'});
  if(/^(your )?opponents?( you have)?$/.test(s))return w({opps:1});
  if(/^(its|that creature's|that card's|the sacrificed creature's|the exiled card's) power$/.test(s))return w({pow:'it'});
  if(/^(its|that creature's|the sacrificed creature's) toughness$/.test(s))return w({tou:'it'});
  if(/^(its|that spell's|that card's|that creature's|that permanent's) mana value$/.test(s))return w({mv:'it'});
  if(/^~'s power$/.test(s))return w({pow:'self'});
  if(/^~'s toughness$/.test(s))return w({tou:'self'});
  if(m=s.match(/^the (?:greatest|highest) power among (.+)$/)){const f=F(m[1]);return f&&w({maxp:f})}
  if(m=s.match(/^(?:the )?total power of (.+)$/)){const f=F(m[1]);return f&&w({sump:f})}
  if(/^(\+1\/\+1 )?counters? on (~|it)$/.test(s))return w({ctr:1});
  if(/^(other )?spells? (you've )?cast (before it )?this turn$/.test(s))return w({spells:1});
  if(/^creatures? that died this turn$/.test(s))return w({died:1});
  if(/^cards? in your graveyard$/.test(s))return w({gy:{any:[{t:[],s:[],not:[]}]}});
  if(m=s.match(/^(.+?) cards? in (your graveyard|all graveyards)$/)){const f=F(m[1].replace(/ and /,' or ')+' card');return f&&w({gy:f,all:m[2][0]==='a'})}
  const f=F(s);return f&&w({cnt:f})}

/* ---------- objects and players ---------- */
function O(s){
  s=s.trim();let m;
  if(s==='~'||s==='itself')return {ref:'self'};
  if(/^(it|them|that creature|that permanent|that card|those creatures|that token|the token|those tokens|those permanents|that artifact|that land)$/.test(s))return {ref:'it'};
  if(/^(equipped|enchanted|fortified) (creature|permanent|land|artifact|planeswalker)$/.test(s))return {ref:'att'};
  if(/^any (other )?target$/.test(s))return {tgt:'any'};
  if(/^target (creature, player,? or planeswalker|creature or player)$/.test(s))return {tgt:'any'};
  if(/^target (player|opponent)( or planeswalker)?$/.test(s))return {tgt:s.includes('opponent')?'opp':'player'};
  if(/^each opponent$/.test(s))return {pl:'opps'};if(/^each player$/.test(s))return {pl:'all'};if(/^(that player|its controller|that creature's controller|that spell's controller)$/.test(s))return {pl:'that'};
  if(/^(you)$/.test(s))return {pl:'you'};if(s==='defending player')return {pl:'def'};if(s==='each other player')return {pl:'opps'};
  if(m=s.match(/^(?:(up to) )?(?:(one|two|three|four|five|x|any number of) )?(another |other )?target (.+)$/)){const f=F(m[4]);if(!f)return null;if(m[3])f.other=1;const n=m[2]==='any number of'?20:m[2]==='x'?{x:1}:NUM[m[2]]||1;return {tgt:'perm',f,max:n,min:m[1]||m[2]==='any number of'?0:n}}
  if(m=s.match(/^(?:each|all) (.+)$/)){const f=F(m[1]);return f&&{all:f}}
  if(m=s.match(/^(.+ (?:you control|your opponents control|you don't control))$/)){if(/^(a|an|another|one|two|three) /.test(s)){const f=F(s.replace(/^(one|two|three) /,''));return f&&{tgt:'perm',f,max:NUM[s.split(' ')[0]]||1,min:1,choose:1}}const f=F(m[1]);return f&&{all:f}}
  if(m=s.match(/^(a|an|another) (.+)$/)){const f=F(m[2]);if(f){if(m[1]==='another')f.other=1;return {tgt:'perm',f,max:1,min:1,choose:1}}}
  return null}
const WHO='(you|each opponent|each player|each other player|target player|target opponent|that player|its controller|that creature\'s controller|that permanent\'s controller|that spell\'s controller|defending player|they|its owner)';
const who=s=>!s||s==='you'?{pl:'you'}:/^(they|its owner|that permanent's controller)$/.test(s)?{pl:'that'}:O(s);
function kws(s,mac){const out={};for(let k of s.trim().split(/,? and |, /)){k=k.trim();let m;if(!k)continue;if(KW.includes(k))out[k]=1;else if(k==="can't be blocked"||k==='unblockable')out.unbl=1;else if(m=k.match(/^(ward|toxic|annihilator|afterlife) \{?(\d+)\}?$/)){if(!mac&&/^a/.test(m[1]))return null;out[m[1]]=+m[2]}else if(m=k.match(/^protection from (.+)$/)){out.prot=m[1]}else if(KWMACRO.test(k)&&(mac||k==='myriad'))out[k]=1;else return null}return out}

/* ---------- tokens ---------- */
const TOK={treasure:{name:'Treasure',types:['Artifact'],sub:['Treasure'],mana:[{amt:1,col:'WUBRG',sac:1,tap:1}]},
  food:{name:'Food',types:['Artifact'],sub:['Food'],act:[{cost:{g:2,tap:1,sac:1},fx:[{op:'life',n:3,who:{pl:'you'}}],txt:'{2}, {T}, Sacrifice: You gain 3 life.'}]},
  clue:{name:'Clue',types:['Artifact'],sub:['Clue'],act:[{cost:{g:2,sac:1},fx:[{op:'draw',n:1,who:{pl:'you'}}],txt:'{2}, Sacrifice: Draw a card.'}]},
  blood:{name:'Blood',types:['Artifact'],sub:['Blood'],act:[{cost:{g:1,tap:1,sac:1,disc:1},fx:[{op:'draw',n:1,who:{pl:'you'}}],txt:'{1}, {T}, Discard a card, Sacrifice: Draw a card.'}]}};
const blank=o=>Object.assign({name:'',types:[],sub:[],colors:'',mv:0,cost:{},p:null,t:null,kw:{},trig:[],stat:[],act:[],mana:[],spell:null,un:[],auto:true,txt:''},o);
function tokDef(p,t,desc,withs){
  const d=blank({p,t,types:['Creature'],token:1});const nm=[];
  for(const w of desc.split(/\s+/)){if(!w||w==='and')continue;if(COLW[w])d.colors+=COLW[w];else if(w==='colorless')continue;else if(w==='legendary')d.leg=1;else if(w==='artifact'||w==='enchantment'||w==='land')d.types.unshift(cap(w));else if(w==='creature')continue;else if(sub(w)){d.sub.push(sub(w));nm.push(sub(w))}else return null}
  if(withs){const k=kws(withs,1);if(!k)return null;for(const z in k)KWMACRO.test(z)||['annihilator','afterlife'].includes(z)?macro(d,z,k[z]):d.kw[z]=k[z]}
  d.name=nm.join(' ')||'Token';d.txt=Object.keys(d.kw).map(k=>k==='unbl'?"can't be blocked":k).join(', ');return d}

/* ---------- conditions ---------- */
function COND(s){
  s=s.trim();let m;
  if(m=s.match(/^you control (?:a|an|another) (.+)$/)){const f=F(m[1]+' you control');if(f&&/another/.test(s))f.other=1;return f&&{c:'ctl',f,n:1}}
  if(m=s.match(new RegExp('^you control '+N+' or more (.+)$'))){const f=F(m[2]+' you control');return f&&{c:'ctl',f,n:num(m[1])}}
  if(m=s.match(/^you control no (.+)$/)){const f=F(m[1]+' you control');return f&&{c:'ctl',f,n:0,none:1}}
  if(m=s.match(/^you have (\d+) or more life$/))return {c:'life',n:+m[1]};
  if(m=s.match(/^you have (\d+) or less life$/))return {c:'lifeMax',n:+m[1]};
  if(/^(it|~) was kicked$/.test(s))return {c:'kick'};if(/^you control (your|a) commander$/.test(s))return {c:'cmd'};
  if(s==='you have no cards in hand')return {c:'hell'};
  if(/^an opponent controls more lands than you$/.test(s))return {c:'landless'};
  if(/^(it's your turn|it is your turn)$/.test(s))return {c:'myturn'};if(/^it's not your turn$/.test(s))return {c:'myturn',not:1};
  if(/^you gained life this turn$/.test(s))return {c:'gained'};if(/^a creature died this turn$/.test(s))return {c:'died'};if(/^you attacked this turn$/.test(s))return {c:'attacked'};
  if(/^an opponent lost life this turn$/.test(s))return {c:'opplost'};
  if(/^~ is (attacking|tapped|untapped)$/.test(s))return {c:'self',k:s.split(' ')[2]};
  if(/^it was a creature$|^it had no .*$/.test(s))return null;
  if(m=s.match(new RegExp('^(?:there are|you have) '+N+' or more cards in your (graveyard|hand)$')))return {c:m[2]==='hand'?'hand':'gy',n:num(m[1])};
  return null}

/* ---------- mana costs ---------- */
function cost(s){const c={g:0,pips:[]};for(const [,k0] of String(s||'').matchAll(/\{([^}]+)\}/g)){const k=k0.toUpperCase();if(/^\d+$/.test(k))c.g+=+k;else if(k==='X')c.x=(c.x||0)+1;else if(k==='S')c.g++;else if('WUBRGC'.includes(k))c.pips.push(k);else if(k.includes('/')){const col=k.split('/').filter(z=>'WUBRG'.includes(z)).join('');c.pips.push(k.includes('P')?col+'P':col||'C')}else return null}return c}
function actCost(s){
  const c={g:0,pips:[]};
  for(let part of s.split(/, (?!then)/)){part=part.trim();let m;
    if(/^(\{[^}]+\})+$/.test(part)){for(const [x] of part.matchAll(/\{[^}]+\}/g)){if(x==='{t}')c.tap=1;else if(x==='{q}'||x==='{e}')return null;else{const k=cost(x);if(!k)return null;c.g+=k.g;c.pips.push(...k.pips);if(k.x)c.x=1}}}
    else if(part==='sacrifice ~')c.sac=1;
    else if(m=part.match(/^sacrifice (a|an|another|two|three) (.+)$/)){const f=F(m[2]+' you control');if(!f)return null;if(m[1]==='another')f.other=1;c.sacF=f;c.sacN=NUM[m[1]]||1}
    else if(m=part.match(/^pay (\d+) life$/))c.life=+m[1];
    else if(m=part.match(new RegExp('^discard '+N+' cards?$')))c.disc=num(m[1]);
    else if(part==='exile ~ from your graveyard'){c.fromGy=1;c.exSelf=1}
    else if(m=part.match(new RegExp('^remove '+N+' (\\+1/\\+1|[a-z]+) counters? from ~$'))){c.rem=num(m[1]);c.remK=m[2]==='+1/+1'?'p1':m[2]}
    else if(m=part.match(/^tap (an|two|three|four) (?:other )?untapped (.+)$/)){const f=F(m[2]);if(!f)return null;c.tapF=f;c.tapN=NUM[m[1]]}
    else if(part==='return ~ to its owner\'s hand')c.bounce=1;
    else return null}
  return c}

/* ---------- effects ---------- */
const ZT='(?:until end of turn|this turn)';
const you={pl:'you'};
const R=[];const r=(re,fn)=>R.push([new RegExp('^'+re+'$'),fn]);
const amt=(n,per)=>{if(per==null)return num(n);const c=C(per);if(c==null)return null;const k=num(n);return k===1?c:{mul:k,of:c}};
const need=(o,...v)=>v.some(x=>x==null)?null:o;
// cards and life
for(const [verb,op,sg] of [['draw','draw',1],['gain','life',1],['lose','life',-1]]){
  const unit=op==='draw'?'cards?':'life';
  r(`(?:${WHO} )?${verb}s? ${N} ${op==='draw'?'(?:additional )?':''}${unit}(?: for each (.+))?`,m=>{const n=amt(m[2],m[3]),w=who(m[1]);return need({op,n:sg<0?{mul:-1,of:n}:n,who:w},n,w)});
  r(`(?:${WHO} )?${verb}s? ${op==='draw'?'cards':'life'} equal to (.+)`,m=>{const n=C(m[2]),w=who(m[1]);return need({op,n:sg<0?{mul:-1,of:n}:n,who:w},n,w)})}
r(`(?:${WHO} )?draws? ${N} cards?,? where x is (.+)`,m=>{const n=C(m[3]),w=who(m[1]);return need({op:'draw',n,who:w},n,w)});
r(`(?:${WHO} )?(gain|lose)s? x life,? where x is (.+)`,m=>{const n=C(m[3]),w=who(m[1]);return need({op:'life',n:m[2]==='lose'?{mul:-1,of:n}:n,who:w},n,w)});
r(`(?:${WHO} )?loses? half (?:their|your|his or her) life, rounded up`,m=>need({op:'half',who:who(m[1])},who(m[1])));
r(`(?:${WHO} )?discards? ${N} cards?( at random)?`,m=>{const w=who(m[1]);return need({op:'disc',n:num(m[2]),who:w,rnd:!!m[3]},w)});
r(`(?:${WHO} )?discards? (?:your|their) hand`,m=>{const w=who(m[1]);return need({op:'disc',n:99,who:w},w)});
r(`(?:${WHO} )?mills? ${N} cards?`,m=>{const w=who(m[1]);return need({op:'mill',n:num(m[2]),who:w},w)});
r(`(scry|surveil) (\\d+|x)`,m=>({op:m[1],n:num(m[2])}));
r(`look at the top ${N} cards of your library,? (?:and )?put (?:any number of them on the bottom of your library|them back) .*`,m=>({op:'scry',n:num(m[1])}));
r(`look at the top ${N} cards of your library\\. put (one|two) of (?:them|those cards) into your hand and the (?:rest|other) (?:on the bottom of your library(?: in (?:any|a random) order)?|into your graveyard)`,m=>({op:'dig',n:num(m[1]),k:NUM[m[2]],gy:/graveyard/.test(m[0])}));
r(`exile the top (?:(two|three|four|x) )?cards? of your library\\. (?:until (?:the end of your next turn|end of turn), )?you may (?:play|cast) (?:it|that card|those cards|them)(?: this turn| until (?:the end of your next turn|end of turn))?`,m=>({op:'imp',n:m[1]?num(m[1]):1,next:/next turn/.test(m[0])}));
r(`investigate`,()=>({op:'tok',d:'clue',n:1}));
r(`proliferate`,()=>({op:'prolif'}));
r(`you become the monarch`,()=>({op:'monarch'}));
r(`(?:${WHO} )?takes? an extra turn after this one`,()=>({op:'extra'}));
r(`shuffle(?: your library)?`,()=>({op:'nop'}));
r(`(?:${WHO} )?gets? (a|two|three) poison counters?`,m=>{const w=who(m[1]);return need({op:'poison',n:NUM[m[2]],who:w},w)});
// sacrifice
r(`sacrifice (~|it|them|that token|those tokens|that creature)`,m=>({op:'sacO',o:O(m[1])||{ref:'it'}}));
r(`(?:${WHO} )?sacrifices? ${N} (.+?)(?: of their choice)?`,m=>{const w=who(m[1]),f=F(m[3]);return need({op:'sac',n:num(m[2]),f,who:w},w,f)});
// damage
r(`(?:~|it|that creature) deals? (\\d+|x|that much|twice x) damage to (.+?)(?:,? where x is (.+))?`,m=>{const two=m[2].match(/^(.+) and (\d+) damage to (.+)$/);if(two){const a=O(two[1]),b=O(two[3]);return a&&b&&[{op:'dmg',n:num(m[1]),o:a},{op:'dmg',n:+two[2],o:b}]}
  const both=m[2].match(/^(.+?) and (each .+|you)$/);let o=O(m[2]),o2=null;if(!o&&both){o=O(both[1]);o2=O(both[2].replace(/^each planeswalker.*/,'all planeswalkers'))}
  const n=m[3]?C(m[3]):m[1]==='twice x'?{mul:2,of:{x:1}}:num(m[1]);if(!o||n==null||both&&!O(m[2])&&!o2)return null;return o2?[{op:'dmg',n,o},{op:'dmg',n,o:o2}]:{op:'dmg',n,o}});
r(`(?:~|it|that creature) deals? damage to (.+?) equal to (.+)`,m=>{const o=O(m[1]),n=C(m[0].startsWith('~')?m[2].replace(/^its /,"~'s "):m[2]);return need({op:'dmg',n,o},o,n)});
r(`(?:~|it) deals? damage equal to (.+?) to (.+)`,m=>{const o=O(m[2]),n=C(m[0].startsWith('~')?m[1].replace(/^its /,"~'s "):m[1]);return need({op:'dmg',n,o},o,n)});
r(`(target .+?|it|~) deals? damage equal to its power to (.+)`,m=>{const a=O(m[1]),o=O(m[2]);return need({op:'bite',a,o},a,o)});
r(`(target .+?|it|~|that creature) fights? (.+)`,m=>{const a=O(m[1]),o=O(m[2]);return need({op:'fight',a,o},a,o)});
// removal
r(`exile (.+?) until ~ leaves the battlefield`,m=>{const o=O(m[1]);return need({op:'exi',o,link:1},o)});
r(`exile (.+?),? then return (?:it|that card|them|those cards) to the battlefield(?: tapped)? under (?:its owner's|their owner's|their owners'|your) control`,m=>{const o=O(m[1]);return need({op:'blink',o},o)});
r(`exile (target player|target opponent|each opponent|each player)'s graveyard`,m=>{const w=who(m[1]);return need({op:'exgy',who:w},w)});
r(`exile all (?:cards from all )?graveyards`,()=>({op:'exgy',who:{pl:'all'}}));
r(`exile (?:up to (?:one|two|three) )?target cards? from (?:a|a single) graveyard`,()=>({op:'exgy1'}));
r(`exile ~`,()=>({op:'exself'}));
r(`(destroy|exile|tap|untap|goad) (.+?)(\\. (?:it|they|creatures destroyed this way) can't be regenerated)?`,m=>{const o=O(m[2]);if(!o||o.pl||o.tgt&&o.tgt!=='perm')return null;return {op:{destroy:'des',exile:'exi',tap:'tap',untap:'unt',goad:'goad'}[m[1]],o}});
r(`return (.+?) to (?:its|their) owners?'s?'? hands?`,m=>{if(/graveyard/.test(m[1]))return null;const o=O(m[1]);return o&&(o.f||o.all||o.ref)?{op:'bnc',o}:null});
r(`counter target (.+?)(?: unless its controller pays (\\{[^}]+\\}))?`,m=>{const f=/^spell$/.test(m[1])?{any:[{t:[],s:[],not:[]}]}:F(m[1]);if(!f||!/spell/.test(m[1]))return null;const c=m[2]&&cost(m[2]);return {op:'cnt',f,pay:c?(c.x?{x:1}:c.g):0}});
r(`gain control of (.+?)( until end of turn)?`,m=>{const o=O(m[1]);return need({op:'ctl',o,eot:!!m[2]},o)});
// graveyard
r(`return (?:up to (one|two|three) |(two|three) )?(?:target )?(.+?) from your graveyard to (your hand|the battlefield)( tapped)?(?: under your control)?(?: with (a|two|three) (?:additional )?\\+1/\\+1 counters? on it)?`,m=>{if(/^(~)$/.test(m[3]))return {op:'retself',to:m[4]==='your hand'?'hand':'bf',tap:!!m[5]};const f=F(m[3].replace(/^all /,''));return need({op:'ret',f,n:/^all /.test(m[3])?99:NUM[m[1]||m[2]]||1,to:m[4]==='your hand'?'hand':'bf',tap:!!m[5],ctr:m[6]?NUM[m[6]]:0},f)});
r(`return ~ to (?:your|its owner's) hand`,()=>({op:'bnc',o:{ref:'self'},orGy:1}));
r(`return (?:~|it) to the battlefield( tapped)? under (?:your|its owner's) control`,m=>({op:'retself',to:'bf',tap:!!m[1]}));
r(`put target (.+?) card from (a|an opponent's|your) graveyard onto the battlefield under your control`,m=>{const f=F(m[1]+' card');return need({op:'ret',f,n:1,to:'bf',any:m[2]!=='your'},f)});
// library search
r(`(?:${WHO} )?(?:may )?search(?:es)? (?:your|their) library for (.+?)(?:, reveal (?:it|them|that card|those cards))?,? (?:and )?put (?:it|them|that card|those cards|the card) (onto the battlefield|into your hand|into their hand|on top)( tapped)?(?:,? then shuffle|, then shuffle and put (?:that|the) card on top)?`,m=>{const w=who(m[1]);let s=m[2],n=1;const q=s.match(/^(?:up to )?(one|two|three|four|a|an|x) (.+)$/);if(q){n=num(q[1]);s=q[2]}s=s.replace(/^card$/,'card');const f=s==='card'||s==='cards'?{any:[{t:[],s:[],not:[]}]}:F(s.replace(/ and\/or /g,' or '));return need({op:'srch',f,n,to:{onto:'bf',into:'hand',on:'top'}[m[3].split(' ')[0]],tap:!!m[4],who:w},f,w)});
r(`search your library for (.+?), reveal it, then shuffle and put that card on top`,m=>{let s=m[1].replace(/^an? /,'');const f=s==='card'?{any:[{t:[],s:[],not:[]}]}:F(s);return need({op:'srch',f,n:1,to:'top',who:you},f)});
r(`search your library for up to two basic land cards, reveal those cards, put one onto the battlefield tapped and the other into your hand, then shuffle`,()=>{const f=F('basic land card');return [{op:'srch',f,n:1,to:'bf',tap:true,who:you},{op:'srch',f,n:1,to:'hand',who:you}]});
r(`(?:you may )?put (a|up to two) (.*?)cards? from your hand onto the battlefield( tapped)?`,m=>{const f=F(m[2]+'card');return need({op:'cheat',f,n:m[1]==='a'?1:2,tap:!!m[3]},f)});
// tokens
r(`(?:${WHO} )?creates? ${N} (tapped )?(treasure|food|clue|blood) tokens?(?: for each (.+)|,? where x is (.+))?`,m=>{const w=who(m[1]),n=m[6]?C(m[6]):amt(m[2],m[5]);return need({op:'tok',d:m[4],n,tap:!!m[3],who:w},w,n)});
r(`(?:${WHO} )?creates? a number of (?:(tapped) )?(\\d+)/(\\d+) (.+?) creature tokens(?: with ([^"]+?))? equal to (.+)`,m=>{const w=who(m[1]),d=tokDef(+m[3],+m[4],m[5],m[6]),n=C(m[7]);return need({op:'tok',d,n,tap:!!m[2],who:w},w,d,n)});
r(`(?:${WHO} )?creates? ${N} (tapped )?(\\d+)/(\\d+) (.+?) (?:creature )?tokens?(?: with ([^"]+?))?( (?:that's|that are) tapped and attacking)?(?: for each (.+?)|,? where x is (.+?))?`,m=>{const w=who(m[1]);const d=tokDef(+m[4],+m[5],m[6],m[7]),n=m[10]?C(m[10]):amt(m[2],m[9]);return need({op:'tok',d,n,tap:!!m[3],atk:!!m[8],who:w},w,d,n)});
r(`create an? x/x (.+?) creature token(?: with ([^"]+?))?,? where x is (.+)`,m=>{const d=tokDef('x','x',m[1],m[2]),n=C(m[3]);return need({op:'tok',d,n:1,xx:n},d,n)});
r(`create an? x/x (.+?) creature token(?: with ([^"]+?))?`,m=>{const d=tokDef('x','x',m[1],m[2]);return need({op:'tok',d,n:1,xx:{x:1}},d)});
r(`create (a|two|x) (tapped )?tokens? (?:that's a copy|that are copies) of (.+?)(, except (?:it isn't|the token isn't|it's not|they aren't) legendary)?`,m=>{const o=O(m[3]);return need({op:'copy',o,n:num(m[1]),tap:!!m[2]},o)});
r(`populate`,()=>({op:'copy',o:{tgt:'perm',f:{any:[{t:['Creature'],s:[],not:[],tok:1}],ctrl:'you'},max:1,min:1,choose:1},n:1}));
// counters
r(`(?:put|distribute) ${N} (\\+1/\\+1|-1/-1) counters? on (.+?)(?: for each (.+)|,? where x is (.+))?`,m=>{const o=O(m[3]),n=m[5]?C(m[5]):amt(m[1],m[4]);return need({op:'ctr',k:m[2][0]==='+'?'p1':'m1',n,o},o,n)});
r(`put a number of \\+1/\\+1 counters on (.+?) equal to (.+)`,m=>{const o=O(m[1]),n=C(m[2]);return need({op:'ctr',k:'p1',n,o},o,n)});
r(`put ${N} (charge|page|oil|quest|lore|loyalty|study|verse|time|storage|spore|experience|age|coin|brick|ki|divinity|blood|growth|training) counters? on (~|it)`,m=>({op:'ctr',k:m[2]==='loyalty'?'loy':m[2],n:num(m[1]),o:{ref:m[3]==='it'?'it':'self'}}));
r(`double the number of \\+1/\\+1 counters on (.+)`,m=>{const o=O(m[1]);return need({op:'dblctr',o},o)});
// pump
const pumpN=(a,x)=>{const s=a[0]==='-'?-1:1,b=a.slice(1);return b==='x'?(s<0?{mul:-1,of:x}:x):s*b};
r(`(?:${ZT}, )?(.+?) (?:each )?gets? ([+-](?:\\d+|x))/([+-](?:\\d+|x))(?: and (?:gains?|has|have) (.+?))?(?: ${ZT})?(?: for each (.+?)|,? where x is (.+?))?(?: ${ZT})?`,m=>{if(!/until end of turn|this turn/.test(m[0]))return null;const o=O(m[1]),k=m[4]?kws(m[4]):{};if(!o||!k)return null;let x={x:1};if(m[6])x=C(m[6]);if(x==null)return null;let p=pumpN(m[2],x),t=pumpN(m[3],x);if(m[5]){const c=C(m[5]);if(c==null)return null;p={mul:p,of:c};t={mul:t,of:c}}return {op:'pump',o,p,t,kw:k}});
r(`(?:${ZT}, )?(.+?) gains? ([^"]+?) ${ZT}`,m=>{const o=O(m[1]),k=kws(m[2]);return o&&k&&!o.pl?{op:'pump',o,p:0,t:0,kw:k}:null});
r(`(.+?) can't be blocked this turn`,m=>{const o=O(m[1]);return need({op:'pump',o,p:0,t:0,kw:{unbl:1}},o)});
r(`(.+?) can't block this turn`,m=>{const o=O(m[1]);return need({op:'pump',o,p:0,t:0,kw:{noblk:1}},o)});
r(`double (.+?)'s power until end of turn`,m=>{const o=O(m[1]);return need({op:'dblp',o},o)});
r(`regenerate (.+)`,m=>{const o=O(m[1]);return need({op:'pump',o,p:0,t:0,kw:{indestructible:1}},o)});
r(`prevent all combat damage that would be dealt this turn`,()=>({op:'fog'}));
r(`attach (?:~|it) to (.+)`,m=>{const o=O(m[1]);return need({op:'attach',o},o)});
// mana as an effect
r(`add ((?:\\{[wubrgc]\\})+)`,m=>({op:'mana',m:m[1].replace(/[{}]/g,'').toUpperCase()}));
r(`add (one|two|three|five|x) mana (?:of any (?:one )?color|in any combination of colors)`,m=>({op:'mana',any:num(m[1])}));
r(`add (\\{[wubrgc]\\}) for each (.+)`,m=>{const c=C(m[2]);return need({op:'mana',m:m[1][1].toUpperCase(),n:c},c)});
r(`(?:you may )?play an additional land this turn`,()=>({op:'xland'}));
r(`you may play an additional land this turn`,()=>({op:'xland'}));

function one(t){for(const [re,fn] of R){const m=t.match(re);if(m){const o=fn(m);if(o)return Array.isArray(o)?o:[o]}}return null}
function clause(t){
  t=t.trim().replace(/^then /,'').replace(/^,\s*/,'');if(!t)return [];let m,x;
  if(x=one(t))return x;
  if(m=t.match(/^(.+?) unless (?:that player|they|its controller|he or she) pays? (\{[^}]+\})$/)){const f=clause(m[1]),c=cost(m[2]);if(f&&c&&!c.pips.length)return [{op:'unless',n:c.x?{x:1}:c.g,fx:f}]}
  if(m=t.match(/^you may pay ((?:\{[^}]+\})+)$/)){const c=cost(m[1]);if(c)return [{op:'may',pay:c,fx:[]}]}
  if(m=t.match(/^you may (.+)$/)){const f=clause(m[1]);if(f)return [{op:'may',fx:f}]}
  if(m=t.match(/^if (.+?), (.+)$/)){const c=COND(m[1]);if(c){const f=clause(m[2]);if(f)return [{op:'if',c,fx:f}]}}
  if(m=t.match(/^(.+) if (.+)$/)){const c=COND(m[2]);if(c){const f=clause(m[1]);if(f)return [{op:'if',c,fx:f}]}}
  for(const sep of [', then ',', and ',' and ',', ']){let i=-1;while((i=t.indexOf(sep,i+1))>=0){const a=one(t.slice(0,i))||(sep===', then '?clause(t.slice(0,i)):null);if(!a)continue;let rest=t.slice(i+sep.length);
      // carry the subject over: "each opponent loses 1 life and discards a card"
      const w=t.match(new RegExp('^'+WHO+' '));const b=clause(rest)||(w&&/^(loses?|discards?|draws?|gains?|sacrifices?|mills?|creates?)/.test(rest)?clause(w[1]+' '+rest):null);if(b)return a.concat(b)}}
  return null}
function FX(t){
  t=t.trim().replace(/\.$/,'').replace(/\. activate only as a sorcery$/,'');if(!t)return [];
  let x=clause(t);if(x)return x;
  const ss=t.split(/\. /),out=[];
  for(let i=0;i<ss.length;i++){let s=ss[i].trim().replace(/\.$/,'');
    if(i+1<ss.length){const two=one(s+'. '+ss[i+1].replace(/\.$/,''));if(two){out.push(...two);i++;continue}}
    let m;if(m=s.match(/^if you do, (.+)$/)){const l=out[out.length-1];if(!l||l.op!=='may')return null;const f=clause(m[1]);if(!f)return null;l.then=(l.then||[]).concat(f);continue}
    if(/^(it|they) can't be regenerated$|^you choose the targets?$/.test(s))continue;
    const f=clause(s);if(!f)return null;out.push(...f)}
  return out}

/* ---------- triggers ---------- */
function TRIG(s){
  let m;const T=[];
  const t=s.replace(/^(when|whenever|at) /,'');
  const add=(o)=>{T.push(o);return T};let em;
  if(em=t.match(/^(another .+?) enters or dies$/)){const f=F(em[1]);if(f){f.other=1;add({ev:'etb',f});return add({ev:'dies',f})}}
  if(/^~ enters(?: the battlefield)?$/.test(t))return add({ev:'etb',self:1});
  if(/^~ enters or attacks$/.test(t)){add({ev:'etb',self:1});return add({ev:'attacks',self:1})}
  if(/^~ enters or dies$/.test(t)){add({ev:'etb',self:1});return add({ev:'dies',self:1})}
  if(/^you cast ~$/.test(t))return add({ev:'castself',self:1});
  if(/^(~ dies|~ is put into a graveyard from the battlefield)$/.test(t))return add({ev:'dies',self:1});
  if(/^~ leaves the battlefield$/.test(t))return add({ev:'ltb',self:1});
  if(/^~ attacks( a player)?$/.test(t))return add({ev:'attacks',self:1});
  if(/^~ blocks$/.test(t))return add({ev:'blocks',self:1});if(/^~ attacks or blocks$/.test(t)){add({ev:'attacks',self:1});return add({ev:'blocks',self:1})}
  if(/^~ becomes blocked$/.test(t))return add({ev:'blocked',self:1});
  if(/^~ deals combat damage to (a player|an opponent|a player or planeswalker)$/.test(t)||/^~ deals damage to (a player|an opponent)$/.test(t))return add({ev:'cdmg',self:1});
  if(/^equipped creature deals combat damage to a player$|^enchanted creature deals combat damage to a player$/.test(t))return add({ev:'cdmg',att:1});
  if(/^(equipped|enchanted) creature attacks$/.test(t))return add({ev:'attacks',att:1});if(/^(equipped|enchanted) creature dies$/.test(t))return add({ev:'dies',att:1});
  if(/^you attack$|^you attack with one or more creatures$/.test(t))return add({ev:'youattack',who:'you'});
  if(m=t.match(/^(?:~ or )?(.+?) enters?(?: the battlefield)?( under your control)?$/)){const f=F(m[1]+(m[2]||''));if(f&&!/^~$/.test(m[1])){const or=/^~ or /.test(t);if(/another|other /.test(m[1]))f.other=1;return add({ev:'etb',f,orSelf:or,many:/^one or more/.test(m[1])})}}
  if(m=t.match(/^(?:~ or )?(.+?) dies?$/)){const f=F(m[1]);if(f){const or=/^~ or /.test(t);if(/another|other /.test(m[1]))f.other=1;return add({ev:'dies',f,orSelf:or})}}
  if(m=t.match(/^(.+?) attacks?$/)){const f=F(m[1]);if(f)return add({ev:'attacks',f,many:/^one or more/.test(m[1])})}
  if(m=t.match(/^(.+?) deals? combat damage to (?:a player|an opponent|one of your opponents)$/)){const f=F(m[1]);if(f)return add({ev:'cdmg',f,many:/^one or more/.test(m[1])})}
  if(m=t.match(/^the beginning of (your|each|each player's|each opponent's|each other player's) (upkeep|end step|draw step|combat|first main phase|precombat main phase)$/))return add({ev:{upkeep:'upkeep','end step':'end','draw step':'dstep',combat:'combat'}[m[2]]||'main',who:m[1]==='your'?'you':/opponent|other/.test(m[1])?'opp':'each'});
  if(/^the beginning of combat on your turn$/.test(t))return add({ev:'combat',who:'you'});
  if(/^the beginning of combat on each opponent's turn$/.test(t))return add({ev:'combat',who:'opp'});
  if(m=t.match(/^(you|an opponent|a player|each opponent) casts? (?:(an|a|your|their) )?(second |first |third )?(.+)$/)){const w=m[1]==='you'?'you':m[1]==='a player'?'each':'opp';const s2=m[4].replace(/ each turn$/,'').replace(/ during .*$/,'!');if(s2.includes('!'))return null;const f=/^spell$/.test(s2)?null:F(s2);if(f===null&&s2!=='spell')return null;if(f&&!/spell/.test(s2))return null;return add({ev:'cast',who:w,f,nth:m[3]?{first:1,second:2,third:3}[m[3].trim()]:0})}
  if(/^you gain life$/.test(t))return add({ev:'gain',who:'you'});if(/^an opponent gains life$/.test(t))return add({ev:'gain',who:'opp'});
  if(/^you lose life$/.test(t))return add({ev:'lose',who:'you'});if(/^an opponent loses life$/.test(t))return add({ev:'lose',who:'opp'});
  if(m=t.match(/^(you|an opponent|a player) draws? (?:a|(?:your|their) (second)) card( each turn)?$/))return add({ev:'draw',who:m[1]==='you'?'you':m[1]==='a player'?'each':'opp',nth:m[2]?2:0});
  if(/^an opponent draws a card except the first one they draw in each of their draw steps$/.test(t))return add({ev:'draw',who:'opp',notFirst:1});
  if(m=t.match(/^(you|an opponent|a player|each opponent) discards? a card$/))return add({ev:'disc',who:m[1]==='you'?'you':m[1]==='a player'?'each':'opp'});
  if(m=t.match(/^you sacrifice (?:~ or )?(.+)$/)){const f=F(m[1]);if(f){if(/^another/.test(m[1]))f.other=1;return add({ev:'sacd',who:'you',f})}}
  if(m=t.match(/^one or more \+1\/\+1 counters are put on ~$/))return add({ev:'ctrs',self:1});
  return null}

/* ---------- statics ---------- */
function STAT(t){
  let m;
  if(/^you have no maximum hand size$/.test(t))return [{nomax:1}];if(/^you have hexproof$/.test(t))return [{phex:1}];
  if(/^if you would gain life, you gain twice that much life instead$/.test(t))return [{gain2:1}];
  if(/^if one or more \+1\/\+1 counters would be put on a creature you control, twice that many \+1\/\+1 counters are put on (?:that creature|it) instead$/.test(t))return [{ctr2:1}];
  if(/^if an artifact or creature entering causes a triggered ability of a permanent you control to trigger, that ability triggers an additional time$/.test(t)||/^if a permanent entering causes a triggered ability of a permanent you control to trigger, that ability triggers an additional time$/.test(t))return [{pan:1}];
  if(/^creatures your opponents control enter tapped$/.test(t))return [{opptap:1}];
  if(/^(creature )?spells you control can't be countered$/.test(t))return [{nocnt:/^creature/.test(t)?'Creature':1}];
  if(m=t.match(/^as long as (.+?), (.+)$/)){const c=COND(m[1]),s=c&&STAT(m[2]);if(s){s.forEach(x=>x.cond=c);return s}return null}
  if(m=t.match(/^(.+?) as long as (.+)$/)){const c=COND(m[2]),s=c&&STAT(m[1]);if(s){s.forEach(x=>x.cond=c);return s}return null}
  if(m=t.match(/^during your turn, (.+)$/)){const s=STAT(m[1]);if(s){s.forEach(x=>x.cond={c:'myturn'});return s}return null}
  const subj=s=>{if(s==='~')return {self:1};if(/^(equipped|enchanted) (creature|permanent|land)$/.test(s))return {att:1};const f=F(s);return f&&{f}};
  if(m=t.match(/^(.+?) gets? ([+-]\d+)\/([+-]\d+)(?: for each (.+?))?(?:,? and (?:has|have|gains?) (.+))?$/)){const s=subj(m[1]);if(!s)return null;const per=m[4]?C(m[4]):null;if(m[4]&&per==null)return null;let k={},x=m[5];if(x){x=x.replace(/,? and can't be blocked.*$/,', unbl').replace(', unbl',"");k=kws(x);if(!k)return null;if(/can't be blocked$/.test(m[5]))k.unbl=1}return [{...s,p:+m[2],t:+m[3],per,kw:k}]}
  if(m=t.match(/^(.+?) gets? \+x\/\+(x|0),? (?:and (?:has|have) (.+?), )?where x is (.+)$/)){const s=subj(m[1]),c=C(m[4]),k=m[3]?kws(m[3]):{};return s&&c!=null&&k?[{...s,p:1,t:m[2]==='x'?1:0,per:c,kw:k}]:null}
  if(m=t.match(/^(.+?) (?:has|have) ([^"]+)$/)){const s=subj(m[1]),k=kws(m[2]);return s&&k?[{...s,p:0,t:0,kw:k}]:null}
  if(m=t.match(/^(.+?) can't be blocked$/)){const s=subj(m[1]);return s&&[{...s,p:0,t:0,kw:{unbl:1}}]}
  if(m=t.match(/^(.+?) can't (attack|block|attack or block)(?:, and its activated abilities can't be activated(?: unless they're mana abilities)?)?$/)){const s=subj(m[1]);const k={};if(/attack/.test(m[2]))k.noatk=1;if(/block$/.test(m[2]))k.noblk=1;if(/activated/.test(t))k.noact=1;return s&&[{...s,p:0,t:0,kw:k}]}
  if(m=t.match(/^(.+?) doesn't untap during its controller's untap step$/)){const s=subj(m[1]);return s&&[{...s,p:0,t:0,kw:{noun:1}}]}
  if(m=t.match(/^you control enchanted (creature|permanent|artifact|land)$/))return [{steal:1}];
  if(m=t.match(/^(.+?) (?:spells )?you cast cost \{(\d)\} less to cast$/)){const f=F(m[1].replace(/ ?spells$/,'')+' spell');return f&&[{red:+m[2],f}]}
  if(m=t.match(/^(.+?) can attack as though (?:it|they) didn't have defender$/)){const s=subj(m[1]);return s&&[{...s,p:0,t:0,kw:{nodef:1}}]}
  if(/^you may play (an|two) additional lands? on each of your turns$/.test(t))return [{xland:/two/.test(t)?2:1}];
  if(/^if an effect would create one or more tokens under your control, it creates twice that many of those tokens instead$/.test(t)||/^if one or more tokens would be created under your control, twice that many of those tokens are created instead$/.test(t))return [{tok2:1}];
  if(/^if one or more \+1\/\+1 counters would be put on a creature you control, that many plus one \+1\/\+1 counters are put on it instead$/.test(t))return [{ctrp:1}];
  if(/^creatures attacking you.*$/.test(t))return null;
  if(/^your opponents can't gain life$/.test(t)||/^opponents can't gain life$/.test(t))return [{nogain:1}];
  return null}

/* ---------- mana abilities ---------- */
function MANA(costS,eff,ident){
  const c=actCost(costS);if(!c||c.disc||c.sacF||c.rem||c.tapF||c.fromGy)return null;let m;
  eff=eff.replace(/\.$/,'').replace(/\. ~ deals (\d) damage to you$/,(a,n)=>{c.life=(c.life||0)+ +n;return ''}).replace(/\. spend this mana only .*$/,()=>{c.only=1;return ''}).replace(/ in your commander's color identity$/,' ident');
  const e={tap:c.tap,sac:c.sac,life:c.life,net:c.g+c.pips.length+(c.x?9:0),only:c.only};
  if(m=eff.match(/^add ((?:\{[wubrgc]\})+)$/)){const s=m[1].replace(/[{}]/g,'').toUpperCase(),u=[...new Set(s)];return {...e,amt:s.length,col:u.join(''),units:u.length>1?s:undefined}}
  if(m=eff.match(/^add (\{[wubrgc]\})(?:, (\{[wubrgc]\}))?(?:, (\{[wubrgc]\}))?,? or (\{[wubrgc]\})$/))return {...e,amt:1,col:[m[1],m[2],m[3],m[4]].filter(Boolean).map(x=>x[1].toUpperCase()).join('')};
  if(m=eff.match(/^add ((?:\{[wubrgc]\}){2}),(?: ((?:\{[wubrgc]\}){2}),)? or ((?:\{[wubrgc]\}){2})$/))return {...e,amt:2,col:[...new Set(m[0].replace(/[^wubrgc{}]/g,'').match(/\{(.)\}/g).map(x=>x[1].toUpperCase()))].join('')};
  if(/^add one mana of any (color|type) ident$/.test(eff))return {...e,amt:1,col:'I'};
  if(/^add one mana of any color$|^add one mana of the chosen color$|^add one mana of any (color|type) that a land .*could produce$|^add one mana of any color among .+$/.test(eff))return {...e,amt:1,col:'WUBRG'};
  if(m=eff.match(/^add (two|three) mana (?:of any one color|in any combination of colors)$/))return {...e,amt:NUM[m[1]],col:'WUBRG'};
  if(m=eff.match(/^add (\{[wubrgc]\}) for each (.+)$/)){const k=C(m[2]);return k&&{...e,amt:1,per:k,col:m[1][1].toUpperCase()}}
  if(m=eff.match(/^add an amount of (\{[wubrgc]\}) equal to (.+)$/)){const k=C(m[2]);return k&&{...e,amt:1,per:k,col:m[1][1].toUpperCase()}}
  return null}

/* ---------- whole cards ---------- */
const BASIC={Plains:'W',Island:'U',Swamp:'B',Mountain:'R',Forest:'G'};
function compile(row,txt){
  const front=row[0].split(' // ')[0];const faces=String(txt[1]||'').split(' // ');
  const [tl,sl]=String(row[1]).split('—');const types=tl.trim().split(/\s+/);const isLand=types.includes('Land');
  const cs=isLand?'':String(txt[0]||'').split(' // ')[0];
  const d=blank({name:front,types:types.filter(t=>TYPES.includes(t.toLowerCase())),sub:sl?sl.trim().split(/\s+/):[],colors:row[3],mv:row[2],cost:cost(cs)||{g:row[2],pips:[]},cs,ident:row[4],rank:row[6],raw:faces[0]});
  if(types.includes('Legendary'))d.leg=1;if(types.includes('Basic'))d.basic=1;if(row[5]&16)d.cancmd=1;
  const pt=String(txt[2]||'').split(' // ')[0];let m;
  if(m=pt.match(/^loyalty (\d+|X)/))d.loy=m[1]==='X'?0:+m[1];else if(m=pt.match(/^([^/]+)\/(.+)$/)){d.p=/^\d+$/.test(m[1])?+m[1]:0;d.t=/^\d+$/.test(m[2])?+m[2]:0;if(/\*/.test(pt))d.star=1}
  // text → lines, with bullets folded into the line above
  const lines=[];for(const l of faces[0].split(' | ')){const c=l.replace(/\([^)]*\)/g,'').trim();if(/^[•]/.test(c)&&lines.length)lines[lines.length-1].push(c.replace(/^•\s*/,''));else if(c)lines.push([c])}
  const short=[front];if(front.includes(','))short.push(front.split(',')[0]);else if(d.leg&&/ (the|of) /.test(front))short.push(front.split(/ (?:the|of) /)[0]);if(d.leg&&front.includes(' ')&&!/^(The|A) /.test(front))short.push(front.split(' ')[0]);
  const low=s=>{for(const n of short)s=s.split(n).join('~');return s.toLowerCase().replace(/[’]/g,"'").replace(/\bthis (creature|land|artifact|enchantment|aura|equipment|vehicle|saga|token|permanent|spell|card|siege|case|class|planeswalker)\b(?!')/g,'~').replace(/\bthis (creature|land|artifact|enchantment)'s/g,"~'s").replace(/ the battlefield under your control/g,' the battlefield under your control').trim()};
  for(const g of lines){
    let s=low(g[0]);const orig=g.join(' • ');const bad=()=>d.un.push(orig);
    // drop ability words ("Landfall — ")
    s=s.replace(/^[a-z'’ -]{3,30} — (?=when|whenever|at the|if |as long|~|you |creatures|each|\{|other|during)/,'');
    const modes=g.slice(1).map(x=>low(x).replace(/^[a-z'’ ,-]{3,40} — /,''));
    if(!line(d,s,modes))bad()}
  if(BASIC[d.sub[0]]||isLand)for(const s of d.sub)if(BASIC[s]&&!d.mana.some(x=>x.col.includes(BASIC[s])))d.mana.push({amt:1,col:BASIC[s],tap:1});
  if(isLand&&d.mana.length>1&&d.mana.every(x=>x.amt===1&&!x.per&&!x.net&&!x.sac&&!x.units)){const l=Math.min(...d.mana.map(x=>x.life||0));d.mana=[...d.mana.filter(x=>(x.life||0)>l),{amt:1,tap:1,life:l,col:[...new Set(d.mana.filter(x=>(x.life||0)===l).map(x=>x.col).join(''))].join('')}]}
  if(d.star&&!d.pe)d.un.push('*/* power and toughness');
  if(d.un.length||(!types.length))d.auto=false;
  if(d.types.includes('Battle'))d.auto=false;
  // modal double-faced card with a land on the back
  if(!isLand&&faces[1]&&/^(This land enters tapped\.|As this land enters, you may pay 3 life)/.test(faces[1])){const b=[...faces[1].matchAll(/Add \{([WUBRG])\}(?: or \{([WUBRG])\})?/g)].flatMap(x=>[x[1],x[2]]).filter(Boolean);if(b.length)d.backLand={col:b.join(''),tap:/^This land enters tapped/.test(faces[1])}}
  if((d.types.includes('Instant')||d.types.includes('Sorcery'))&&!d.spell&&!d.modes&&!d.un.length){d.auto=false;d.un.push(faces[0])}
  if(/ \/\/ /.test(row[0])&&!d.backLand&&/transform|craft|disturb/i.test(faces[0]))d.auto=false;
  return d}
function modal(s){let m;
  if(m=s.match(/^choose (one|two|three|one or both|one or more|any number|up to one|up to two)(?: —|\.|$)(?: if you control a commander as you cast ~, you may choose both instead\.?)?$/)){return {one:[1,1],two:[2,2],three:[3,3],'one or both':[1,2],'one or more':[1,9],'any number':[0,9],'up to one':[0,1],'up to two':[0,2]}[m[1]].concat(/commander/.test(s)?'cmd':[])}return null}
function line(d,s,modes){
  let m,x;const isSpell=d.types.includes('Instant')||d.types.includes('Sorcery');
  const bare=s.replace(/\.$/,'');
  if(HARMLESS.some(r=>r.test(bare)))return true;
  // keyword lines
  if(x=kws(bare.replace(/ward—pay (\d+) life/,'ward $1'),1)){for(const k in x)KWMACRO.test(k)||['annihilator','afterlife'].includes(k)?macro(d,k,x[k]):d.kw[k]=x[k];return true}
  if(m=bare.match(/^cycling (.+)$/)){const c=actCost(m[1]);if(c){d.cyc=c;return true}}
  if(m=bare.match(/^basic landcycling (.+)$/)){const c=actCost(m[1]);if(c){d.cyc=c;d.cycL={any:[{t:['Land'],s:[],not:[],basic:1}]};return true}}
  if(m=bare.match(/^(plains|island|swamp|mountain|forest)cycling (.+)$/)){const c=actCost(m[2]);if(c){d.cyc=c;d.cycL={any:[{t:[],s:[cap(m[1])],not:[]}]};return true}}
  if(m=bare.match(/^kicker (.+)$/)){const c=actCost(m[1]);if(c){d.kick=c;return true}}
  if(/^if you control a commander, you may cast ~ without paying its mana cost$/.test(bare)){d.freecmd=1;return true}
  if(m=bare.match(/^flashback(?: |—)(.+)$/)){const c=actCost(m[1]);if(c){d.fb=c;return true}}
  if(m=bare.match(/^unearth (.+)$/)){const c=actCost(m[1]);if(c){d.act.push({cost:{...c,fromGy:1},sorc:1,fx:[{op:'retself',to:'bf',haste:1,exEnd:1}],txt:'Unearth '+m[1].toUpperCase()});return true}}
  if(m=bare.match(/^equip (?:—)?(.+)$/)){const c=actCost(m[1]);if(c){d.equip=c;d.act.push({cost:c,sorc:1,fx:[{op:'attach',o:{tgt:'perm',f:{any:[{t:['Creature'],s:[],not:[]}],ctrl:'you'},max:1,min:1}}],txt:'Equip '+m[1].toUpperCase(),eq:1});return true}}
  if(m=bare.match(/^enchant (.+)$/)){if(m[1]==='player'||m[1]==='opponent')return false;const f=F(m[1]);if(f){d.ench=f;return true}}
  if(m=bare.match(/^crew (\d+)$/)){d.crew=+m[1];return true}
  if(m=bare.match(/^affinity for (.+)$/)){const f=F(m[1]+' you control');if(f){d.selfred={per:{cnt:f},n:1};return true}}
  if(m=bare.match(/^~ costs \{(\d|x)\} less to cast(?: for each (.+)|,? where x is (.+))$/)){const c=C(m[2]||m[3]);if(c){d.selfred={per:c,n:m[1]==='x'?1:+m[1]};return true}}
  if(/^~ can't be countered$/.test(bare)){d.kw.nocnt=1;return true}
  if(/^~ can't block$/.test(bare)){d.kw.noblk=1;return true}if(/^~ can't be blocked$/.test(bare)){d.kw.unbl=1;return true}
  if(/^~ attacks each combat if able$/.test(bare)){d.kw.must=1;return true}
  if(m=bare.match(/^~ can't be blocked (?:by creatures with power (\d) or less|except by (two|three) or more creatures|by more than one creature)$/)){if(m[1])d.kw.daunt=+m[1];else if(m[2]==='two')d.kw.menace=1;else return m[2]!=='three';return true}
  if(/^~ can block only creatures with flying$/.test(bare)){d.kw.blkfly=1;return true}
  if(/^~ can block an additional creature each combat$/.test(bare))return true;
  if(/^exile ~$/.test(bare)&&isSpell){d.exSelf=1;return true}
  // enters tapped / with counters
  if(/^~ enters tapped$/.test(bare)){d.etap=1;return true}
  if(/^as ~ enters, you may pay (\d) life\. if you don't, it enters tapped$/.test(bare)){d.etap={life:+bare.match(/pay (\d)/)[1]};return true}
  if(m=bare.match(/^~ enters tapped unless (.+)$/)){let c=COND(m[1].replace(/two or fewer other lands/,'')),q;if(/you control two or fewer other lands/.test(bare))c={c:'fast'};if(/you have two or more opponents/.test(bare))c={c:'opps',n:2};if(/your opponents control eight or more lands/.test(bare))c={c:'opplands',n:8};if(q=m[1].match(/^you control (?:a|an) (.+)$/)&&[0,m[1].replace(/^you control an? /,'').replace(/ or an? /,' or ')])c={c:'ctl',f:F(q[1]+' you control'),n:1};if(/a player has 13 or less life/.test(bare))c={c:'low13'};if(c&&(c.c!=='ctl'||c.f)){d.etap={unless:c};return true}}
  if(m=bare.match(new RegExp('^~ enters with '+N+' (?:additional )?(\\+1/\\+1|[a-z]+) counters? on it(?: for each (.+))?$'))){const n=amt(m[1],m[3]);if(n!=null){d.entc={k:m[2]==='+1/+1'?'p1':m[2],n};return true}}
  if(m=bare.match(/^~ enters with a number of \+1\/\+1 counters on it equal to (.+)$/)){const n=C(m[1]);if(n!=null){d.entc={k:'p1',n};return true}}
  if(/^~ enters tapped\. as it enters, choose a color$/.test(bare)){d.etap=1;return true}
  if(/^as ~ enters, choose a color$/.test(bare))return true;
  if(/^as ~ enters, choose a creature type$/.test(bare)){d.chooseType=1;return true}
  if(m=bare.match(/^~'s power and toughness are each equal to (.+)$/)){const c=C(m[1]);if(c!=null){d.pe=c;d.te=c;return true}}
  if(m=bare.match(/^~'s power is equal to (.+)$/)){const c=C(m[1]);if(c!=null){d.pe=c;d.te=d.t;return true}}
  // additional costs
  if(m=bare.match(/^as an additional cost to cast ~, (.+)$/)){let c=actCost(m[1]);if(!c&&/^sacrifice a creature or discard a card$/.test(m[1]))c={g:0,pips:[],sacF:F('creature you control'),sacN:1};if(c){d.addc=c;return true}}
  // sagas and planeswalkers
  if(m=bare.match(/^((?:i|v)+(?:, (?:i|v)+)*) — (.+)$/)&&bare.match(/^((?:i|v)+(?:, (?:i|v)+)*) — (.+)$/)){const f=FX(m[2]);if(f){(d.saga=d.saga||[]).push({ch:m[1].split(', ').map(k=>['','i','ii','iii','iv','v','vi'].indexOf(k)),fx:f});return true}return false}
  if(m=bare.match(/^\[([+−-]?)(\d+|x)\]: (.+)$/)){if(m[2]==='x')return false;const n=(m[1]===''||m[1]==='+'?1:-1)*m[2];const f=FX(m[3]);if(f){d.act.push({loy:n,sorc:1,fx:f,cost:{},txt:(n>0?'+':n<0?'−':'')+Math.abs(n)+': '+m[3]});return true}return false}
  // triggered
  if(m=s.match(/^((?:when|whenever|at) .+?), (.+)$/)){
    let once=0,s2=s.replace(/ (?:~|this ability) triggers only once each turn\.?$|\. this ability triggers only once each turn\.?$|\. do this only once each turn\.?$/,()=>{once=1;return ''});
    let i=-1;while((i=s2.indexOf(', ',i+1))>=0){const T=TRIG(s2.slice(0,i));if(!T)continue;let eff=s2.slice(i+2).replace(/\.$/,'').replace(/^then /,''),c=null;let q;
      if(q=eff.match(/^if (.+?), (.+)$/)){c=COND(q[1]);if(c)eff=q[2];else if(!/^if you do/.test(eff)&&!FX(eff))return false}
      let f,md;if(modes.length&&(md=modal(eff))){const ms=modes.map(FX);if(ms.some(z=>!z))return false;f=[{op:'modes',min:md[0],max:md[1],ms,tx:modes}]}else if(modes.length)return false;else f=FX(eff);
      if(!f)return false;T.forEach(t=>d.trig.push({...t,fx:f,cond:c||undefined,once:once||undefined,txt:s2}));return true}
    return false}
  // activated
  if(m=s.match(/^([^"]+?): (.+)$/)&&/^[^:]*(\{|sacrifice|discard|pay|tap an|exile ~|remove)/.test(s)&&s.match(/^([^"]+?): (.+)$/)){const cs=m[1];let ef=m[2],sorc=0,lim=0;ef=ef.replace(/\.? activate only as a sorcery\.?$/,()=>{sorc=1;return ''}).replace(/\.? activate only once each turn\.?$/,()=>{lim=1;return ''}).replace(/\.? activate only during your turn\.?$/,()=>{sorc=1;return ''});
    const mn=MANA(cs,ef);if(mn){if(mn.net>=mn.amt&&!mn.per&&mn.net>1)return true;if(mn.net){mn.amt=Math.max(1,mn.amt-mn.net);mn.fil=1;mn.net=0}if(!mn.tap&&!mn.sac)return mn.life?true:false;d.mana.push(mn);return true}
    let cn=null,q;if(q=ef.match(/^(.+)\. activate only if (.+?)\.?$/)){cn=COND(q[2]);if(!cn)return false;ef=q[1]}
    const c=actCost(cs.replace(/^[a-z ]+ — /,''));if(!c)return false;let f,md;if(modes.length&&(md=modal(ef))){const ms=modes.map(FX);if(ms.some(z=>!z))return false;f=[{op:'modes',min:md[0],max:md[1],ms,tx:modes}]}else f=FX(ef);if(!f)return false;
    d.act.push({cost:c,fx:f,sorc:sorc||undefined,lim:lim||undefined,cond:cn||undefined,txt:cs.replace(/\{.\}/g,z=>z.toUpperCase())+': '+ef});return true}
  // spells
  if(isSpell){
    if(modes.length){const md=modal(bare);if(!md)return false;const ms=modes.map(FX);if(ms.some(z=>!z))return false;d.modes={min:md[0],max:md[1],cmd:md[2]==='cmd',ms,tx:modes};return true}
    const f=FX(s);if(f){d.spell=(d.spell||[]).concat(f);return true}
    return false}
  if(x=STAT(bare)){d.stat.push(...x);return true}
  // two static sentences on one line
  if(/\. /.test(bare)){const a=bare.split('. ').map(STAT);if(a.every(Boolean)){a.forEach(z=>d.stat.push(...z));return true}}
  return false}
function macro(d,k,n){const S={ref:'self'},p=(o,p,t,kw)=>({op:'pump',o,p,t,kw:kw||{}});
  if(k==='prowess')d.trig.push({ev:'cast',who:'you',f:{any:[{t:[],s:[],not:['Creature']}]},fx:[p(S,1,1)],txt:'prowess'});
  else if(k==='exalted')d.trig.push({ev:'alone',who:'you',fx:[p({ref:'it'},1,1)],txt:'exalted'});
  else if(k==='extort')d.trig.push({ev:'cast',who:'you',fx:[{op:'may',pay:{g:1,pips:[]},fx:[],then:[{op:'life',n:-1,who:{pl:'opps'}},{op:'life',n:{opps:1},who:you}]}],txt:'extort'});
  else if(k==='battle cry')d.trig.push({ev:'attacks',self:1,fx:[p({all:{any:[{t:['Creature'],s:[],not:[],atk:1}],ctrl:'you',other:1}},1,0)],txt:'battle cry'});
  else if(k==='evolve')d.trig.push({ev:'etb',f:{any:[{t:['Creature'],s:[],not:[]}],ctrl:'you',other:1},evolve:1,fx:[{op:'ctr',k:'p1',n:1,o:S}],txt:'evolve'});
  else if(k==='melee')d.trig.push({ev:'attacks',self:1,fx:[p(S,1,1)],txt:'melee'});
  else if(k==='mentor'||k==='training')d.trig.push({ev:'attacks',self:1,fx:[{op:'ctr',k:'p1',n:1,o:k==='training'?S:{tgt:'perm',f:{any:[{t:['Creature'],s:[],not:[],atk:1}],ctrl:'you',other:1},max:1,min:0}}],txt:k});
  else if(k==='myriad')d.kw.myriad=1;else if(k==='storm')d.kw.storm=1;
  else if(k==='annihilator')d.trig.push({ev:'attacks',self:1,fx:[{op:'sac',n,f:{any:[{t:[],s:[],not:[]}]},who:{pl:'def'}}],txt:'annihilator '+n});
  else if(k==='afterlife')d.trig.push({ev:'dies',self:1,fx:[{op:'tok',d:blank({name:'Spirit',p:1,t:1,colors:'WB',types:['Creature'],sub:['Spirit'],kw:{flying:1},token:1}),n}],txt:'afterlife '+n});
  else if(k==='living weapon')d.trig.push({ev:'etb',self:1,fx:[{op:'tok',d:blank({name:'Germ',p:0,t:0,colors:'B',types:['Creature'],sub:['Phyrexian','Germ'],token:1}),n:1,equip:1}],txt:'living weapon'})}
for(const k in TOK)TOK[k]=blank({...TOK[k],token:1});
const api={compile,setSubtypes,TOK,blank,F,C,FX,cost,cap};
if(typeof module!=='undefined'&&module.exports)module.exports=api;root.MBCards=api;
})(typeof window!=='undefined'?window:globalThis);
