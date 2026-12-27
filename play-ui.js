/* Manabrew play mode, part 3: the table on the phone. The rules live in play-engine.js. */
(function(){'use strict';
const E=window.MBPlay,ART=window.MBArt,{def,isT}=E;let H=null,G=null,A=null,SEL=null,FOC=null,FAST=false,PASS=false,UNDO=[],ME=0,SET={src:'mine',n:3,lv:2,sp:2,art:1,snd:2},READY=null,OPEN=false,LAST=[],LOGOPEN=false;
const t=(en,de)=>H&&H.lang()==='de'?de:en;const esc=v=>H.esc(v);const $=s=>document.querySelector(s);
const TOKDE={Treasure:'Schatz',Food:'Nahrung',Clue:'Hinweis',Blood:'Blut'};
const dname=d=>{if(!H||H.lang()!=='de')return d.name;if(TOKDE[d.name]&&d.token)return TOKDE[d.name];return d.token?d.name:H.dn(d.name).split(' // ')[0]};
const TY={Creature:['Creature','Kreatur'],Artifact:['Artifact','Artefakt'],Enchantment:['Enchantment','Verzauberung'],Land:['Land','Land'],Planeswalker:['Planeswalker','Planeswalker'],Instant:['Instant','Spontanzauber'],Sorcery:['Sorcery','Hexerei'],Battle:['Battle','Schlacht']};
const css=`
#pg{position:fixed;inset:0;z-index:56;background:radial-gradient(120% 70% at 50% 0,#14393a,#0a1a1b 62%);color:#e6f3f0;display:flex;flex-direction:column;overflow:hidden;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent;touch-action:manipulation;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left);font-size:14px;line-height:1.35}
#pg[hidden]{display:none}#pg button{font-family:inherit;color:inherit;cursor:pointer}#pg .pgc{color:#14201f;margin:0;gap:0}#pg .pgk{font-size:13px}#pg .pgc.pghc{padding-top:19px}#pg .pgc.pghc .co{left:3px;right:auto}#pg .pgc .x.tg{top:auto;bottom:21px;left:2px;right:2px;text-align:center;font-size:10px;white-space:nowrap;overflow:hidden}#pg .pgc.lo .x.tg{bottom:2px}#pg .pga .pri,#pg #pgs .b.pri{color:#03211c}#pg .pga .red{color:#2a0600}
#pg .in{width:100%;max-width:860px;margin:0 auto;display:flex;flex-direction:column;flex:1;min-height:0}
.pgo{display:flex;gap:5px;padding:6px 6px 4px;flex:none}
.pgt{flex:1 1 0;min-width:0;border:1.5px solid #23494a;background:#0f2829;border-radius:12px;padding:5px 6px;text-align:left;position:relative}
.pgt.turn{border-color:#e39361;background:#2a2119}.pgt.foc{box-shadow:0 0 0 2px #3fe0c5}.pgt.out{opacity:.4}.pgt.tgt{border-color:#ff6d5a;box-shadow:0 0 0 2px #ff6d5a}
.pgt .a{display:flex;justify-content:space-between;align-items:baseline;gap:4px}.pgt .n{display:block;font-weight:700;font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.pgt .l{font-weight:800;font-size:18px;font-variant-numeric:tabular-nums}
.pgt .s{font-size:11px;color:#a5c6c1;white-space:nowrap;overflow:hidden}
.pgb{flex:1 1 0;min-height:86px;overflow:auto;padding:4px 8px;-webkit-overflow-scrolling:touch}.pgb.opp{background:rgba(0,0,0,.18);border-bottom:1px solid #1d3f40}
.pgh{display:flex;gap:6px;align-items:center;justify-content:space-between;font-size:12px;color:#a5c6c1;margin:2px 0 4px}.pgh b{color:#e6f3f0}
.pgrw{display:flex;flex-wrap:wrap;align-items:flex-start;gap:5px;margin-bottom:6px}
.pgc{position:relative;width:64px;height:78px;border-radius:8px;border:2px solid #55706e;background:#dfe6e2;color:#14201f;padding:3px 4px;text-align:left;font-size:10.5px;line-height:1.12;font-weight:700;overflow:hidden;flex:none;display:flex;flex-direction:column}
.pgc.lo{height:46px;width:78px}.pgc .nm{overflow:hidden;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow-wrap:anywhere;hyphens:auto;-webkit-hyphens:auto}.pgc.lw{font-size:9.2px}.pgc.xw{font-size:8px}.pghand .pgc.lw{font-size:10.2px}.pghand .pgc.xw{font-size:9px}.pgc.lo .nm{-webkit-line-clamp:2}
.pgc.cW{background:#f6efd2;border-color:#d8c98c}.pgc.cU{background:#cfe3f6;border-color:#4d92d2}.pgc.cB{background:#cdc6cb;border-color:#5b5158}.pgc.cR{background:#f7d3c7;border-color:#d8573c}.pgc.cG{background:#cfe8d4;border-color:#3f9a5f}.pgc.cM{background:#f2e2b0;border-color:#c79b3b}.pgc.cL{background:#dccfbd;border-color:#8d7657}
.pgc.tap{opacity:.62;transform:rotate(7deg) scale(.94)}.pgc .pt{position:absolute;right:3px;bottom:3px;background:#14201f;color:#fff;border-radius:6px;padding:1px 5px;font-size:12.5px;font-weight:800}.pgc .pt.up{background:#0b7a55}.pgc .pt.dn{background:#a5321f}
.pgc .bd{position:absolute;left:3px;bottom:3px;display:flex;gap:2px;flex-wrap:wrap;max-width:36px}.pgc .bd i{font-style:normal;font-size:9.5px;font-weight:800;background:#0a8a77;color:#fff;border-radius:5px;padding:0 3px}.pgc .bd i.w{background:#a3542a}.pgc .bd i.k{background:#4a5d5c}
.pgc .x{position:absolute;right:2px;top:2px;background:#14201f;color:#fff;border-radius:6px;font-size:11px;padding:0 4px}
.pgc.sel{outline:3px solid #ff8a5c;outline-offset:1px}.pgc.can{box-shadow:0 0 0 2px #3fe0c5,0 0 12px #3fe0c5aa}.pgc.cmd{border-style:double;border-width:4px;padding:1px 2px}.pgc.atk{box-shadow:0 0 0 2px #ff6d5a}
.pgc .co{position:absolute;right:3px;top:3px;display:flex;gap:1px}
.sy{display:inline-grid;place-items:center;min-width:14px;height:14px;border-radius:7px;font-size:9px;font-weight:800;background:#c9cfcd;color:#14201f;padding:0 2px;font-style:normal;line-height:1;vertical-align:-2px}.sy.W{background:#f4ecc8}.sy.U{background:#2f83d6;color:#fff}.sy.B{background:#3a3436;color:#fff}.sy.R{background:#de4b30;color:#fff}.sy.G{background:#2f9a57;color:#fff}
.pgf{flex:none;padding:5px 10px;font-size:12.5px;background:#091415;border-block:1px solid #1d3f40;min-height:46px;text-align:left;width:100%;border-inline:0}.pgf div{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;opacity:.62}.pgf div:last-child{opacity:1;font-weight:700}
.pgm{flex:none;display:flex;align-items:center;gap:8px;padding:5px 8px;background:#0d2425;border-top:1px solid #1d3f40}.pgm .lf{font-size:26px;font-weight:800;min-width:40px;text-align:center;font-variant-numeric:tabular-nums}.pgm .st{flex:1;min-width:0;font-size:11.5px;color:#a5c6c1;line-height:1.35}.pgm .st b{color:#e6f3f0}
.pgk{border:1px solid #2c5556;background:#15383a;border-radius:10px;min-height:40px;min-width:44px;padding:0 10px;font-weight:700}
.pghand{flex:none;display:flex;gap:6px;overflow-x:auto;padding:7px 8px 6px;background:#0d2425;min-height:112px}.pghand .pgc{width:74px;height:98px;font-size:11.5px;padding-top:19px}.pghand .pgc .co{left:3px;right:auto}
.pga{flex:none;display:flex;gap:8px;padding:6px 8px 8px;background:#0d2425}.pga button{font-size:15px;flex:1;min-height:48px;border-radius:13px;border:1px solid #2c5556;background:#15383a;font-weight:800;font-size:15px}.pga .pri{background:#3fe0c5;color:#03211c;border-color:transparent;flex:2}.pga .red{background:#ff6d5a;color:#2a0600;border-color:transparent;flex:2}.pga .w{flex:1;display:grid;place-items:center;color:#a5c6c1;font-weight:700;min-height:48px}
#pgs{position:absolute;inset:0;z-index:3;display:flex;align-items:flex-end;justify-content:center;background:rgba(0,0,0,.5)}#pgs[hidden]{display:none}#pgs.peek{background:none;pointer-events:none}#pgs.peek .bx{pointer-events:auto;max-height:64px;overflow:hidden}
#pgs .bx{width:min(640px,100%);max-height:80%;overflow:auto;background:#0f2829;border:1px solid #2c5556;border-radius:20px 20px 0 0;padding:14px 14px calc(14px + env(safe-area-inset-bottom));box-shadow:0 -12px 40px rgba(0,0,0,.5)}
#pgs .hd{display:flex;justify-content:space-between;gap:10px;align-items:flex-start;margin-bottom:8px}#pgs h3{font-size:20px;margin:0}#pgs p{margin:6px 0}#pgs .tx{white-space:pre-line;color:#d2e6e2;font-size:14.5px;line-height:1.45}
#pgs .bt{display:grid;gap:8px;margin-top:12px}#pgs .bt.g2{grid-template-columns:1fr 1fr}#pgs .b{min-height:48px;border-radius:13px;border:1px solid #2c5556;background:#15383a;font-weight:700;padding:8px 14px;text-align:left}#pgs .b.pri{background:#3fe0c5;color:#03211c;border-color:transparent;text-align:center}#pgs .b.c{text-align:center}#pgs .b.on{border-color:#ff8a5c;box-shadow:0 0 0 2px #ff8a5c}#pgs .b small{display:block;font-weight:500;color:#a5c6c1}#pgs .b:disabled{opacity:.45}
#pgs .gr{font-size:12px;font-weight:700;color:#e39361;margin:10px 0 5px}#pgs .un{border:1px solid #a3542a;background:#2a2119;border-radius:12px;padding:8px 10px;margin:8px 0;font-size:14px}
#pgs .lg{font-size:13px;line-height:1.5}#pgs .lg .turn{color:#e39361;font-weight:700;margin-top:8px}#pgs .lg .out,#pgs .lg .win{color:#ffd98a;font-weight:700}
#pgs input{width:100%;min-height:46px;border-radius:12px;border:1px solid #2c5556;background:#0a1a1b;color:#e6f3f0;padding:0 12px;font-size:16px}
.pgrow{display:grid;grid-template-columns:auto minmax(0,1fr);gap:10px;align-items:center}
@media(min-height:900px){.pgc{width:70px;height:86px}}@media(max-width:380px){.pgc{width:58px;height:74px;font-size:10px}.pgt .l{font-size:16px}}
.pgc .pgn{display:block;flex:none;height:auto}
#pg .pgc.ha{padding:0}#pg .pgc.ha .ar{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:50% 30%;pointer-events:none}
#pg .pgc.ha .pgn{position:relative;background:inherit;padding:2px 4px 3px;border-radius:5px 5px 0 0}#pg .pgc.ha .co{position:static;margin-bottom:1px}#pg .pgc.ha .nm{-webkit-line-clamp:2}#pg .pgc.ha.lo .nm{-webkit-line-clamp:1}#pg .pgc.ha .ar{top:auto;height:calc(100% - 12px)}#pg .pgc.ha.pghc .ar{height:calc(100% - 28px)}
#pg{--bw:clamp(76px,11.5vh,138px);--hw:min(clamp(104px,19vh,230px),29vw)}
#pg .pgc{width:76px;height:98px}#pg .pgc.lo{width:88px;height:58px}
@media(min-width:900px) and (min-height:700px){#pg .in{max-width:1500px}#pg .pgb .pgc{width:var(--bw);height:calc(var(--bw)*1.29);font-size:calc(var(--bw)*.125)}#pg .pgb .pgc.lw{font-size:calc(var(--bw)*.112)}#pg .pgb .pgc.xw{font-size:calc(var(--bw)*.1)}#pg .pgb .pgc.lo{width:calc(var(--bw)*1.12);height:calc(var(--bw)*.74)}#pg .pgb{display:flex;flex-wrap:wrap;justify-content:center;align-content:flex-start;align-items:flex-start;gap:6px 34px}#pg .pgb .pgh{flex:0 0 100%}#pg .pgb .pgrw{justify-content:center;gap:8px;max-width:100%}#pg .pgb .pt{font-size:15px}#pg #pgs .bx{width:min(760px,100%)}}
/* whole cards, held like a real hand */
#pg .pgc.real{width:var(--hw);height:calc(var(--hw)*1.395);font-size:calc(var(--hw)*.115);border-radius:calc(var(--hw)*.05)}#pg .pgc.real.ha{border:0;background:#101010}#pg .pgc.real.ha .ar{inset:0;height:100%;object-fit:cover;object-position:50% 50%}#pg .pgc.real.ha .pt{display:none}#pg .pgc.real.ha .pgn{display:none}
#pg .pgc.real.ha.de .pgn{display:block;position:absolute;left:0;right:0;bottom:0;background:#101010;color:#fff;border-radius:0;padding:2px 6px;text-align:right}#pg .pgc.real.ha.de .co{display:none}#pg .pgc.real.ha.de .nm{display:block;white-space:nowrap;text-overflow:ellipsis;font-size:11px}
#pg .pgc.real .x.tg{left:4px;right:auto;bottom:34px;padding:2px 7px;font-size:11px;background:#e39361;color:#1c0d03}#pg .pgc.real .bd{left:5px;bottom:18px}#pg .pgc.real.cmd.ha{box-shadow:0 0 0 2px #e3b25a}#pg .pgc.real.cmd.ha.can{box-shadow:0 0 0 2px #3fe0c5,0 0 14px #3fe0c5}
#pg .pghand{gap:0;padding:16px 10px 8px;min-height:calc(var(--hw)*1.395 + 24px);align-items:flex-start;scrollbar-width:none}#pg .pghand::-webkit-scrollbar{display:none}#pg .pghand.fit{overflow:visible;justify-content:center;position:relative;z-index:1}
#pg .pghand .pgc{transform:translateY(var(--y,0px)) rotate(var(--r,0deg));transform-origin:50% 120%;transition:transform .14s ease-out}
@media(hover:hover){#pg .pghand .pgc:hover{transform:translateY(var(--y,0px)) rotate(var(--r,0deg)) translateY(-20%) scale(1.12) translateY(20%);z-index:4}}
@media(prefers-reduced-motion:reduce){#pg .pghand .pgc{transition:none}}
#pg #pgs .pgc.real{--hw:min(150px,21.5vw)}
#pgs .full{float:left;width:44%;max-width:210px;margin:2px 12px 6px 0}#pgs .full[hidden]{display:none}#pgs .full img{display:block;width:100%;border-radius:4.5%/3.2%}#pgs .full.big{float:none;width:100%;max-width:400px;margin:0 auto 10px}#pgs .bt{clear:both}#pgs .cr{font-size:11px;color:#a5c6c1;clear:both}
#pgv{position:absolute;z-index:6;pointer-events:none;background:#0f2829;border:1px solid #3a6b6a;border-radius:16px;padding:8px;box-shadow:0 14px 44px rgba(0,0,0,.65);font-size:14px;line-height:1.42;box-sizing:border-box;overflow:hidden}#pgv[hidden]{display:none}
#pgv .full[hidden]{display:none}#pgv .full img{display:block;width:100%;border-radius:4.5%/3.2%}#pgv .full:not([hidden])~.ptx{display:none}#pgv .ptx p{margin:4px 0}#pgv .tx{white-space:pre-line}#pgv .un{border:1px solid #a3542a;background:#2a2119;border-radius:10px;padding:6px 8px;margin-top:6px}#pgv .now{padding:6px 4px 0;font-size:13px}
#pg .pgc{-webkit-touch-callout:none}
.pldk{display:grid;gap:10px;margin-top:10px}.plinfo{font-size:14px}.plbar{height:8px;border-radius:99px;background:var(--line);overflow:hidden;margin:6px 0}.plbar i{display:block;height:100%;background:var(--brew)}

/* ---------- the table: scenery, portraits, two facing battle lines ---------- */
#pg{--gold:#e6bd70;--line2:#40506e;--glow:#5ccbff;background:#0b101c;color:#eef2fa;isolation:isolate}
#pg::before{content:"";position:absolute;inset:0;z-index:-1;background:linear-gradient(180deg,rgba(8,12,22,.72),rgba(8,12,22,.42) 34%,rgba(8,12,22,.42) 60%,rgba(8,12,22,.88)),var(--scene,none) 50% 40%/cover no-repeat}
.pgo{justify-content:center;padding:6px 6px 2px;gap:4px}
#pg .pgt{flex:1 1 0;max-width:150px;display:flex;flex-direction:column;align-items:center;border:0;background:none;padding:2px;border-radius:14px;box-shadow:none;text-align:center}
#pg .pgt.turn{background:radial-gradient(closest-side,rgba(255,176,74,.42),transparent)}#pg .pgt.foc .n{color:#fff;text-decoration:underline;text-decoration-color:var(--gold);text-underline-offset:3px}
.pgt .n{font-size:12px;max-width:100%;color:#cfd8ea;text-shadow:0 1px 3px #000}.pgt .n small{font-size:11px;font-weight:600;color:#b9c5dc}
.pav{position:relative;display:block;width:var(--av,50px);height:var(--av,50px);margin-bottom:9px;flex:none}
.pav .im{position:absolute;inset:0;border-radius:50%;overflow:hidden;border:2px solid var(--line2);background:linear-gradient(160deg,#3b4a6b,#1a2338);box-shadow:0 3px 10px rgba(0,0,0,.6);display:block}.pav .im img{width:100%;height:100%;object-fit:cover;object-position:50% 20%;display:block}
.pgt.foc .pav .im{border-color:var(--gold)}.pgt.turn .pav .im,.pgm.turn .pav .im{border-color:#ffb04a;box-shadow:0 0 0 2px #ffb04a88,0 0 16px #ffb04a}.pgt.tgt .pav .im{border-color:#ff5a3c;box-shadow:0 0 0 3px #ff5a3c,0 0 18px #ff5a3c}.pgt.out .pav .im{filter:grayscale(1)}
.pav .l{position:absolute;left:50%;bottom:-9px;transform:translateX(-50%);min-width:34px;padding:0 7px;border-radius:9px;background:linear-gradient(#25314b,#111828);border:1.5px solid var(--gold);color:#fff;font-size:17px!important;font-weight:800;line-height:21px;text-align:center;font-variant-numeric:tabular-nums}
#pg .pgb.opp{background:none;border:0}.pgh span{min-width:0}@media(max-width:899px){.pgh span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#pg .pgh .pgk{white-space:nowrap;flex:none}}#pg .pgh{color:#cfd8ea;text-shadow:0 1px 3px #000}
.pgbk{display:flex;flex-wrap:wrap;gap:0 16px}#pg .pgb{display:flex;flex-direction:column;flex-wrap:nowrap;justify-content:flex-start}#pg .pgb>*{flex:none}#pg .pgb:not(.opp) .pgbk{margin-top:auto}#pg .pgb.opp .pgh{order:-2}#pg .pgb.opp .pgbk{order:-1}#pg .pgb.opp>.pgrw{margin-top:auto}#pg .pgb.opp{padding-bottom:14px}#pg .pgb:not(.opp){padding-top:14px}
#pg .pgf{min-height:0;padding:3px 12px;border:0;border-block:1px solid rgba(230,189,112,.55);background:linear-gradient(90deg,transparent,rgba(8,12,22,.82) 22%,rgba(8,12,22,.82) 78%,transparent);text-align:center;color:#f4ead6}#pg .pgf div:first-child:not(:last-child){display:none}
#pg .pgm{background:none;border:0;padding:4px 8px}.pgm .pav{--av:46px}.pgm .st{color:#cfd8ea;text-shadow:0 1px 3px #000}
#pg .pgk{background:rgba(16,23,38,.86);border-color:var(--line2);color:#eef2fa}
#pg .pghand,#pg .pga{background:none}
#pg .pga button{background:linear-gradient(#2b3856,#182136);border:1px solid #50628a;color:#eef2fa;border-radius:12px}
#pg .pga .pri{background:linear-gradient(#ffc368,#e8791f);border:1px solid #ffdca3;color:#2a1000;box-shadow:0 0 18px rgba(255,150,50,.45),inset 0 1px 0 #fff6}
#pg .pga .red{background:linear-gradient(#dd4a28,#a31c0c);border:1px solid #ffa98f;color:#fff;box-shadow:0 0 20px rgba(255,70,30,.55),inset 0 1px 0 #fff4}
#pg .pga .w{color:#e3e9f5;text-shadow:0 1px 3px #000}.phs{display:none}
/* cards on the table: the art fills the card */
#pg .pgc.ha:not(.real){background:#10151f;border-radius:9px;box-shadow:0 3px 9px rgba(0,0,0,.6)}#pg .pgc.ha:not(.real) .ar{inset:0;height:100%}
#pg .pgc.ha:not(.real) .pgn{background:linear-gradient(rgba(6,9,16,.92) 45%,rgba(6,9,16,0));color:#fff;padding:3px 5px 9px;border-radius:0}
#pg .pgc.can{box-shadow:0 0 0 2px var(--glow),0 0 15px var(--glow)!important}#pg .pgc.sel{outline:3px solid #ff9a3c;box-shadow:0 0 18px #ff9a3c!important}#pg .pgc.atk{box-shadow:0 0 0 2px #ff5a3c,0 0 16px #ff5a3c!important}
#pg .pgb .pgc{transition:transform .16s ease-out}#pg .pgb .pgc.atk{opacity:1;transform:translateY(-10px)}#pg .pgb.opp .pgc.atk{transform:translateY(10px)}
#pg .pgc .pt{background:linear-gradient(#2c3850,#0e1420);border:1px solid #8fa0c0}#pg .pgc .pt.up{background:linear-gradient(#138a5f,#075038)}#pg .pgc .pt.dn{background:linear-gradient(#b83c26,#75190b)}
/* panels */
#pg #pgs .bx,#pg #pgv{background:linear-gradient(#1a2438,#0e1524);border-color:#56688f}#pg #pgs .bx{border-top:2px solid var(--gold)}
#pg #pgs .b{background:linear-gradient(#2b3856,#1b2540);border-color:#50628a;color:#eef2fa}#pg #pgs .b.pri{background:linear-gradient(#ffc368,#e8791f);border-color:#ffdca3;color:#2a1000}#pg #pgs .b small{color:#bcc8de}#pg #pgs .b.pri small{color:#4a2200}#pg #pgs .tx{color:#e0e7f4}#pg #pgs .gr{color:var(--gold)}#pg #pgs input,#pg #pgs select{background:#0b101c!important;border-color:#50628a}
/* moments: turn banner, life changes, spells being cast */
#pgfx{position:absolute;inset:0;z-index:2;pointer-events:none;overflow:hidden}
#pgfx .bn{position:absolute;left:0;right:0;top:40%;padding:12px 0;text-align:center;font:700 clamp(28px,6vw,54px)/1.1 Fraunces,serif;color:#fff3d6;text-shadow:0 0 22px #ff9a3c,0 2px 6px #000;background:linear-gradient(90deg,transparent,rgba(8,12,22,.85) 30%,rgba(8,12,22,.85) 70%,transparent);animation:pgbn 1.25s ease-out both}
#pgfx .lc{position:absolute;font-size:30px;font-weight:800;text-shadow:0 0 8px #000,0 2px 3px #000;transform:translate(-50%,-50%);animation:pglc 1.3s ease-out both}#pgfx .lc.m{color:#ff7a5e}#pgfx .lc.p{color:#76f0ab}
#pgfx .cs{position:absolute;right:4%;top:50%;width:min(270px,46vw);transform:translateY(-56%);animation:pgcs .22s ease-out both}#pgfx .cs .full img{display:block;width:100%;border-radius:4.5%/3.2%;box-shadow:0 0 34px rgba(255,176,74,.65),0 12px 30px #000}#pgfx .cs .cap{display:block;text-align:center;margin-top:8px;font-weight:700;text-shadow:0 1px 4px #000}#pgfx .cs .full[hidden]+.cap{padding:14px;background:rgba(14,21,36,.94);border:1px solid var(--gold);border-radius:12px;font-size:17px}
#pg .pghand .pgc{touch-action:pan-x;cursor:grab}#pg .pghand.fit .pgc{touch-action:none}#pg .pghand .held{opacity:.18}#pg.drag,#pg.drag *{cursor:grabbing!important}#pg.drag .pghand .pgc{pointer-events:none}
#pg .pgc.ghost{position:absolute;left:0;top:0;z-index:5;margin:0;opacity:1;transition:none;box-shadow:0 22px 44px rgba(0,0,0,.7)!important;will-change:transform}#pg .pgc.ghost.ok{box-shadow:0 0 0 2px var(--glow),0 0 26px var(--glow),0 22px 44px rgba(0,0,0,.7)!important}#pg .pgc.ghost.no{box-shadow:0 0 0 3px #ff5a3c,0 22px 44px rgba(0,0,0,.7)!important}#pg .pgc.ghost.back{transition:transform .18s ease-out}#pg .pgc.ghost.gone{opacity:0;transition:opacity .16s}
#pg .pgb:not(.opp){border-radius:16px}#pg.over .pgb:not(.opp){box-shadow:inset 0 0 0 2px var(--glow),inset 0 0 60px rgba(92,203,255,.35)}
#pgfx .tip{position:absolute;left:50%;bottom:34%;transform:translateX(-50%);padding:10px 18px;border-radius:12px;background:rgba(14,21,36,.95);border:1px solid var(--gold);font-weight:700;max-width:86%;text-align:center}
#pgcv{position:absolute;inset:0;width:100%;height:100%;z-index:2;pointer-events:none}
#pg .pgc.air{box-shadow:0 0 0 2px #ff5a3c,0 0 22px #ff7a3c,0 18px 34px rgba(0,0,0,.65)!important}
#pgfx .hitn{position:absolute;z-index:6;font-size:36px;font-weight:900;color:#ffe2c4;-webkit-text-stroke:1px #6b1405;text-shadow:0 0 14px #ff4a1c,0 0 5px #ff4a1c,0 3px 4px #000;transform:translate(-50%,-50%);animation:pgdn .9s cubic-bezier(.2,.9,.3,1) both}
#pgfx .ouch{position:absolute;inset:0;box-shadow:inset 0 0 min(90px,16vw) rgba(255,40,20,.6);animation:pgou .65s ease-out both}
@keyframes pgdn{0%{opacity:0;transform:translate(-50%,-50%) scale(2.3)}16%{opacity:1;transform:translate(-50%,-50%) scale(1)}65%{opacity:1}100%{opacity:0;transform:translate(-50%,-95%) scale(.9)}}@keyframes pgou{0%{opacity:0}15%{opacity:1}100%{opacity:0}}
@keyframes pgbn{0%{opacity:0;transform:scaleX(.7)}18%,70%{opacity:1;transform:none}100%{opacity:0}}@keyframes pglc{0%{opacity:0;margin-top:14px}20%{opacity:1;margin-top:0}100%{opacity:0;margin-top:-34px}}@keyframes pgcs{from{opacity:0;transform:translateY(-56%) scale(.8)}}
@media(max-height:700px){.pgo{--av:38px}.pgm .pav{--av:38px}}
@media(min-width:900px) and (min-height:600px){
#pg{--bw:clamp(74px,13vh,156px);--side:clamp(178px,17vw,240px)}#pg .in{max-width:none;position:relative}
.pgo{--av:clamp(50px,7.6vh,78px);gap:14px}#pg .pgt{flex:0 1 130px}
#pg .pgb{flex-direction:column;flex-wrap:nowrap;align-items:center;justify-content:flex-start;gap:8px;padding:14px var(--side);position:relative;scrollbar-width:none}#pg .pgb::-webkit-scrollbar{display:none}
#pg .pgb .pgrw{margin:0;gap:9px}.pgbk{justify-content:center;gap:6px 30px}
#pg .pgb .pgc{width:calc(var(--bw)*var(--k,1));height:calc(var(--bw)*var(--k,1)*1.29);font-size:calc(var(--bw)*var(--k,1)*.12)}#pg .pgb .pgc.lw{font-size:calc(var(--bw)*var(--k,1)*.108)}#pg .pgb .pgc.xw{font-size:calc(var(--bw)*var(--k,1)*.095)}#pg .pgb .pgc.lo{width:calc(var(--bw)*.98);height:calc(var(--bw)*.62);font-size:calc(var(--bw)*.105)}
#pg .pgb .pgh{position:absolute;left:14px;top:8px;width:calc(var(--side) - 26px);flex:none;flex-direction:column;align-items:flex-start;margin:0}
#pg .pgf{font-size:14px;padding:5px 12px}
#pg .pghand,#pg .pghand.fit{height:calc(var(--hw)*1.06 + 18px);min-height:0;margin:0 var(--side);padding:18px 6px 0}
#pg .pgm{position:absolute;left:14px;bottom:12px;width:calc(var(--side) - 22px);flex-wrap:wrap;padding:0;z-index:2}.pgm .pav{--av:clamp(64px,9.5vh,92px)}.pgm .st{flex:1 1 84px;font-size:12.5px}#pg .pgm .pgk{flex:1}.pav .l{font-size:20px!important;line-height:25px;min-width:42px}
#pg .pga{position:absolute;right:14px;bottom:14px;width:calc(var(--side) - 22px);flex-wrap:wrap;padding:0;z-index:2}#pg .pga button{flex:1 1 40%;min-height:42px;font-size:14px}#pg .pga .pri,#pg .pga .red{order:-1;flex:1 1 100%;min-height:58px;font-size:18px;border-radius:29px}#pg .pga .w{flex:1 1 100%;min-height:34px}
.phs{display:flex;order:-2;flex:1 1 100%;gap:4px}.phs i{flex:1;font-style:normal;font-size:11px;font-weight:700;text-align:center;padding:4px 0;border-radius:7px;background:rgba(16,23,38,.86);border:1px solid var(--line2);color:#aebbd3}.phs i.on{background:#ffb04a;border-color:#ffe0a8;color:#2a1000}
#pg #pgs{align-items:center}#pg #pgs .bx{border-radius:18px;border:1px solid #56688f;border-top:2px solid var(--gold)}#pg #pgs.low,#pg #pgs.peek{align-items:flex-end}#pg #pgs.low{background:none;pointer-events:none}#pg #pgs.low .bx{pointer-events:auto;max-height:46%}#pg #pgs.low .bx{border-radius:18px 18px 0 0}
}
@media(min-width:900px) and (min-height:600px) and (hover:hover){#pg .pghand .pgc:hover{transform:translateY(calc(var(--y,0px) - 20%)) rotate(var(--r,0deg)) scale(1.08)}}
@media(prefers-reduced-motion:reduce){#pgfx .hitn{animation:none}#pgfx .ouch{display:none}#pgfx .bn,#pgfx .lc,#pgfx .cs{animation-duration:.01s;animation-fill-mode:none}#pg .pgb .pgc{transition:none}}
`;
/* ---------- drawing ---------- */
const sym=s=>esc(s).replace(/\{([^}]+)\}/g,(m,k)=>{k=k.toUpperCase();return k==='T'?'<i class="sy">↷</i>':`<i class="sy ${'WUBRG'.includes(k[0])?k[0]:''}">${k.replace('/','')}</i>`});
const col=d=>isT(d,'Land')?'cL':d.colors.length>1?'cM':d.colors?'c'+d.colors:'';
/* "You casts" -> "You cast", "Du spielt" -> "Du spielst" */
const say=x=>{if(!H||H.lang()!=='de')return x.replace(/^You is /,'You are ').replace(/^(— )?You (\w+)/,(m,a,v)=>(a||'')+'You '+({searches:'search',copies:'copy',takes:'take'}[v]||(/s$/.test(v)?v.slice(0,-1):v))).replace(/ attacks You:/,' attacks you:').replace(/ damage to You\b/,' damage to you');
  return x.replace(/^Du (\w+|übernimmt)/,(m,v)=>'Du '+({ist:'bist',spielt:'spielst',zieht:'ziehst',aktiviert:'aktivierst',greift:'greifst',nimmt:'nimmst',opfert:'opferst',erzeugt:'erzeugst',gewinnt:'gewinnst',bringt:'bringst',sucht:'suchst',wirft:'wirfst',kopiert:'kopierst',schickt:'schickst','übernimmt':'übernimmst',bemannt:'bemannst'}[v]||v)).replace(/ greift Du an:/,' greift dich an:').replace(/ und darf es spielen$/,x.startsWith('Du ')?' und darfst es spielen':' und darf es spielen')};
const P=()=>G.s.pl[ME];const pname=i=>i===ME?t('You','Du'):G.s.pl[i].name;
const PV=new Map();
const SCENES=['enchanted-forest','arcane-vortex','aurora-citadel','crystal-temple','haunted-swamp','infernal-citadel','lone-wanderer','enchanted-academy','frozen-citadel','sunset-dragon-3'];
/* a player's portrait is their commander, wherever the card is right now */
function cmdOf(p){const id=p.cmdIds[0];for(const q of G.s.pl){for(const z of ['cz','lib','hand','gy','ex'])for(const c of q[z])if(c.id===id)return c;for(const m of q.bf)if(m.c.id===id)return m.c}return null}
function avatar(p){const c=cmdOf(p),a=c&&ART.tile(def(c));return `<span class="pav" data-av="${p.i}"><span class="im ${a&&a.html?'ha':''}" ${a?`data-art="${esc(a.key)}"`:''}>${a?a.html:''}</span><span class="l">${p.lost?'✕':p.life}</span></span>`}
/* short moments on top of the table */
let LIFE=null;const fx=(cls,html,ms)=>{const l=$('#pgfx');if(!l)return null;const e=document.createElement('div');e.className=cls;e.innerHTML=html;l.appendChild(e);setTimeout(()=>e.remove(),ms);return e};
function lifeFx(){const now=G.s.pl.map(p=>p.life);if(LIFE&&LIFE.length===now.length){const R=$('#pg').getBoundingClientRect();now.forEach((v,i)=>{const d=v-LIFE[i],a=d&&$(`#pg [data-av="${i}"]`);if(!a)return;const r=a.getBoundingClientRect(),e=fx('lc '+(d<0?'m':'p'),(d>0?'+':'−')+Math.abs(d),1300);if(e){e.style.left=r.left-R.left+r.width/2+'px';e.style.top=Math.max(26,r.top-R.top+r.height/2)+'px'}})}LIFE=now}
function tile(m,o={}){const c=m.c||m,d=def(c),pm=m.c?m:null;const pv=(pm?'p':'c')+(pm||c).id;PV.set(pv,{c,pm});let pt='',bd='';
  if(pm&&G.isC(pm)){const k=G.ch(pm),b=(d.p||0)+(d.t||0);pt=`<span class="pt ${k.p+k.t>b&&d.pe==null?'up':k.p+k.t<b||pm.dmg?'dn':''}">${k.p}/${pm.dmg?Math.max(0,k.t-pm.dmg):k.t}</span>`}else if(pm&&pm.ctr.loy)pt=`<span class="pt">${pm.ctr.loy}</span>`;else if(!pm&&d.p!=null)pt=`<span class="pt">${d.pe!=null?'*':d.p}/${d.te!=null?'*':d.t}</span>`;else if(!pm&&d.loy!=null)pt=`<span class="pt">${d.loy}</span>`;
  if(pm){const n=Object.entries(pm.ctr).filter(([k,v])=>v>0&&k!=='loy');for(const [k,v] of n)bd+=`<i>${k==='p1'?'+'+v:k==='m1'?'−'+v:v}</i>`;const k=G.isC(pm)?G.ch(pm).kw:{};if(k.flying)bd+=`<i class="k">${t('Fly','Flug')}</i>`;if(pm.sick&&G.isC(pm)&&!k.haste&&!pm.tap)bd+='<i class="k">zz</i>';if([...G.perms()].some(z=>z.att===pm.id))bd+='<i class="k">⚔</i>'}
  if(d.un&&d.un.length&&(pm?pm.ctrl===ME:c.owner===ME))bd+='<i class="w">✋</i>';
  const cost=!pm&&d.cs?`<span class="co">${sym(d.cs)}</span>`:'';
  const ar=ART.tile(d,o.real);const lw=Math.max(...dname(d).split(/[\s-]+/).map(w=>w.length));return `<button class="pgc ${o.real?'real':''} ${H.lang()==='de'?'de':''} ${ar&&ar.html?'ha':''} ${cost?'pghc':''} ${lw>10?'xw':lw>8?'lw':''} ${col(d)} ${o.lo?'lo':''} ${pm&&pm.tap?'tap':''} ${G.isCmd(c)?'cmd':''} ${pm&&pm.atk?'atk':''} ${pm&&SEL&&SEL.a===pm.id?'sel':''} ${o.cls||''}" ${o.at||`data-${pm?'pm':'cd'}="${pm?pm.id:c.id}"`} data-pv="${pv}" ${ar?`data-art="${esc(ar.key)}"`:''} aria-label="${esc(dname(d))}">${ar?ar.html:''}<span class="pgn">${cost}<span class="nm">${esc(dname(d))}</span></span>${o.n>1?`<span class="x">×${o.n}</span>`:''}${o.tag?`<span class="x tg">${esc(o.tag)}</span>`:''}<span class="bd">${bd}</span>${pt}</button>`}
function board(p,mine){
  const C=[],X=[],Ls={};const tk={};
  for(const m of p.bf){const d=def(m.c);if(G.isC(m)){const sel=SEL&&(SEL.at&&SEL.at[m.id]!=null||SEL.bl&&SEL.bl[m.id]!=null);
      // identical plain tokens share a tile, unless something is being chosen
      const plain=m.c.tok&&!SEL&&!Object.keys(m.ctr).length&&!m.tmp.length&&!m.atk;const key=plain&&d.name+'/'+G.ch(m).p+'/'+G.ch(m).t+m.tap+m.sick;if(plain&&tk[key]){tk[key].n++;continue}const e={m,n:1,sel};if(plain)tk[key]=e;C.push(e)}
    else if(isT(d,'Land')){const k=d.name+(m.tap?'t':'');(Ls[k]=Ls[k]||{m,n:0}).n++}else{const k='x'+d.name+m.tap;if(m.c.tok){if(tk[k]){tk[k].n++;continue}const e={m,n:1};tk[k]=e;X.push(e)}else X.push({m,n:1})}}
  const cls=e=>{const m=e.m;if(SEL&&SEL.items&&mine&&SEL.items.includes(m.id))return e.sel?'sel':'can';if(mine&&A&&A.q.t==='main'&&A.acts&&A.acts.has(m.id))return 'can';return ''};
  const tag=m=>SEL&&SEL.at&&SEL.at[m.id]?'→ '+G.s.pl[SEL.at[m.id].pl].name.slice(0,6):SEL&&SEL.bl&&SEL.bl[m.id]?'⛨ '+dname(def(G.perm(SEL.bl[m.id]).c)).slice(0,7):m.atk?'→ '+pname(m.atk.pl).slice(0,6):'';
  const row=l=>l.length?`<div class="pgrw">${l.map(e=>tile(e.m,{n:e.n,cls:cls(e),tag:tag(e.m)})).join('')}</div>`:'';
  const lands=Object.values(Ls);const bk=x=>x?`<div class="pgbk">${x}</div>`:'',big=C.length>16?.62:C.length>9?.8:1;return (C.length?row(C).replace('<div class="pgrw"',`<div class="pgrw" style="--k:${big}"`):'')+bk((lands.length?`<div class="pgrw" data-r="la">${lands.map(e=>tile(e.m,{n:e.n,lo:1,cls:cls(e)})).join('')}</div>`:'')+(X.length?`<div class="pgrw" data-r="ar">${X.map(e=>tile(e.m,{n:e.n,lo:1,cls:cls(e)})).join('')}</div>`:''))||`<p style="color:#7fa19c;margin:10px 2px">${t('Nothing on the battlefield yet.','Noch nichts im Spiel.')}</p>`}
/* updates the table in place: cards that stay where they are keep their element, so nothing restarts or jumps */
const keyOf=n=>n.nodeType!==1?'':n.dataset.pm?'p'+n.dataset.pm:n.dataset.cd?'c'+n.dataset.cd:n.dataset.op?'o'+n.dataset.op:n.dataset.r?'r'+n.dataset.r:n.nodeName==='IMG'?'i'+n.getAttribute('src'):'';
const kind=n=>n.nodeName+(n.nodeType===1?'.'+(n.classList[0]||''):'');
function morph(a,b){if(a.nodeType!==1){if(a.nodeValue!==b.nodeValue)a.nodeValue=b.nodeValue;return}
  for(const {name,value} of b.attributes)if(name!=='style'&&a.getAttribute(name)!==value)a.setAttribute(name,value);for(const {name} of [...a.attributes])if(name!=='style'&&!b.hasAttribute(name))a.removeAttribute(name);
  const st=b.getAttribute('style')||'';if(st!==(a._st??st)||st&&a._st==null&&a.getAttribute('style')!==st)a.style.cssText=st;a._st=st;
  const old=[...a.childNodes],by=new Map(),free={};for(const n of old){const k=keyOf(n);if(k)by.set(k,n);else(free[kind(n)]=free[kind(n)]||[]).push(n)}
  const want=[...b.childNodes].map(n=>{const k=keyOf(n);let m;if(k){m=by.get(k);by.delete(k)}else m=(free[kind(n)]||[]).shift();return [m,n]});const used=new Set(want.map(w=>w[0]));for(const n of old)if(!used.has(n))n.remove();
  let at=a.firstChild;for(const [m,n] of want){if(!m){a.insertBefore(n,at);continue}if(m===at)at=at.nextSibling;else a.insertBefore(m,at);morph(m,n)}}
function render(){
  if(!G||!OPEN)return;const s=G.s,me=P(),q=A&&A.q;const opp=s.pl.filter(p=>p.i!==ME);if(FOC==null||FOC===ME||!s.pl[FOC])FOC=opp[0].i;const f=s.pl[FOC];
  const hand=me.hand.slice().sort((a,b)=>{const x=def(a),y=def(b);return isT(y,'Land')-isT(x,'Land')||x.mv-y.mv||(x.name<y.name?-1:1)});
  const inMain=q&&q.t==='main';const playable=c=>{if(!inMain)return false;const d=def(c);if(isT(d,'Land')||d.backLand&&landOk())if(landOk())return true;return G.canCast(ME,c,zoneOf(c))};
  if(inMain){A.acts=new Set(G.acts(ME).filter(o=>o.m).map(o=>o.m.id))}
  const cz=me.cz.map(c=>tile(c,{real:1,cls:playable(c)?'can':'',tag:t('Cmd','Cmd')}));const may=me.ex.filter(c=>c.may&&c.may.p===ME).map(c=>tile(c,{real:1,cls:playable(c)?'can':'',tag:t('Exile','Exil')}));const fb=me.gy.filter(c=>def(c).fb||def(c).act.some(a=>a.cost.fromGy)).map(c=>tile(c,{real:1,cls:playable(c)?'can':'',tag:t('Grave','Friedh.')}));
  const step=s.turn===ME?(s.step==='main1'?t('Main phase 1','Hauptphase 1'):s.step==='main2'?t('Main phase 2','Hauptphase 2'):s.step==='combat'?t('Combat','Kampf'):''):'';
  const cd=Object.entries(me.cmd).filter(([,v])=>v>0).map(([id,v])=>{const o=s.pl.find(p=>p.cmdIds.includes(+id));return o?`${esc(o.name)} ${v}`:''}).join(', ');
  const root=$('#pg .in');const ob=root.querySelector('.pgb.opp'),low=!ob||ob.dataset.f!==String(f.i)||ob.scrollTop+ob.clientHeight>=ob.scrollHeight-6;const next=document.createElement('div');next.className='in';
  next.innerHTML=`<div class="pgo">${opp.map(p=>`<button class="pgt ${s.turn===p.i&&!s.over?'turn':''} ${FOC===p.i?'foc':''} ${p.lost?'out':''} ${SEL&&SEL.at&&SEL.to===p.i?'tgt':''}" data-op="${p.i}">${avatar(p)}<span class="n">${s.monarch===p.i?'♛ ':''}${esc(p.name)} <small title="${t('Cards in hand','Handkarten')}">🃏${p.hand.length}${p.poison?' ☠'+p.poison:''}</small></span></button>`).join('')}</div>
  <div class="pgb opp" data-f="${f.i}"><div class="pgh"><span><b>${esc(f.name)}</b> · ${t('Creatures','Kreaturen')} ${f.bf.filter(m=>G.isC(m)).length}${[f.cz.concat(f.bf.map(m=>m.c)).filter(c=>G.isCmd(c)).map(c=>dname(def(c))).join(' + ')].filter(Boolean).map(x=>' · '+esc(x)).join('')}</span><button class="pgk" data-z="${f.i}" style="min-height:32px">${t('Graveyard','Friedhof')} ${f.gy.length}</button></div>${f.lost?`<p>${esc(f.name)}: ${esc(f.why||'')}</p>`:board(f)}</div>
  <button class="pgf" data-log>${s.log.slice(-2).map(l=>`<div>${esc(say(l.t))}</div>`).join('')}</button>
  <div class="pgb">${board(me,true)}</div>
  <div class="pgm ${s.turn===ME&&!s.over?'turn':''}">${avatar(me)}<span class="st"><b>${step||(s.turn!=null&&!s.over?s.turn===ME?t('Your turn','Du bist am Zug'):esc(s.pl[s.turn].name)+t("'s turn",' ist am Zug'):'')}</b>${s.monarch===ME?' ♛':''}<br>${t('Mana','Mana')} ${G.avail(ME)} · ${t('Library','Bibl.')} ${me.lib.length}${me.poison?' · ☠ '+me.poison:''}${cd?' · ⚔ '+cd:''}</span><button class="pgk" data-z="${ME}">${t('Grave','Friedhof')} ${me.gy.length}</button><button class="pgk" data-menu aria-label="${t('Menu','Menü')}">☰</button></div>
  <div class="pghand">${cz.join('')}${may.join('')}${fb.join('')}${hand.map(c=>tile(c,{real:1,cls:playable(c)?'can':''})).join('')||''}</div>
  <div class="pga"><span class="phs">${[['main1',t('Main 1','Haupt 1')],['combat',t('Combat','Kampf')],['main2',t('Main 2','Haupt 2')],['end',t('End','Ende')]].map(x=>`<i class="${s.step===x[0]?'on':''}">${x[1]}</i>`).join('')}</span>${bar()}</div>`;
  morph(root,next);fan();fitBoards();if(low){const e=root.querySelector('.pgb.opp');e.scrollTop=e.scrollHeight}lifeFx();hear();dragMark();flyIn();airHide()}
/* on a big screen each side shrinks its cards until everything it controls is visible */
function fitBoards(){if(innerWidth<900||innerHeight<600)return;const base=Math.max(74,Math.min(156,innerHeight*.13));for(const b of document.querySelectorAll('#pg .pgb')){const set=v=>{if(b.style.getPropertyValue('--bw')!==v)v?b.style.setProperty('--bw',v):b.style.removeProperty('--bw')};
  // real heights only: a creature that leans forward to attack must not count as "too tall"
  const st=getComputedStyle(b),l=[...b.children].filter(e=>!e.classList.contains('pgh')),fits=()=>l.reduce((h,e)=>h+e.offsetHeight,0)+(l.length-1)*8+parseFloat(st.paddingTop)+parseFloat(st.paddingBottom)<=b.clientHeight+1;
  set('');for(const f of [.88,.77,.67,.58,.5,.43]){if(fits())break;set((base*f).toFixed(1)+'px')}}}
/* overlap and tilt the hand so it fits; with too many cards for the screen it scrolls */
function fan(){const h=$('#pg .pghand');if(!h)return;const l=[...h.children],n=l.length;if(!n)return;const w=l[0].offsetWidth,room=h.clientWidth-20-Math.min(60,l[0].offsetHeight*.26);let step=n>1?Math.min(w+6,(room-w)/(n-1)):w;const fit=step>=36;if(!fit)step=36;h.classList.toggle('fit',fit);const mid=(n-1)/2,a=fit?Math.min(2.2,14/n):0;
  l.forEach((e,i)=>{e.style.marginLeft=i?step-w+'px':'0';e.style.flex='none';e.style.setProperty('--r',((i-mid)*a).toFixed(2)+'deg');e.style.setProperty('--y',(fit?Math.min(12,Math.abs(i-mid)**2*.5):0).toFixed(1)+'px')})}
const landOk=()=>{const p=P();return G.s.turn===ME&&p.lands<1+G.flag(ME,'xland')+(p.xl||0)};
const zoneOf=c=>{const p=P();return p.hand.includes(c)?'hand':p.cz.includes(c)?'cz':p.gy.includes(c)?'gy':p.ex.includes(c)?'ex':null};
function bar(){const q=A&&A.q;if(!q)return `<span class="w">${G.s.over?t('Game over','Spiel vorbei'):P().lost?t('Watching…','Zuschauen…'):G.s.turn===ME?'…':esc(t(`${G.s.pl[G.s.turn??0].name} is playing…`,`${G.s.pl[G.s.turn??0].name} spielt…`))}</span><button data-speed>${FAST?'▶':'▶▶'} ${FAST?t('Normal','Normal'):t('Faster','Schneller')}</button>`;
  if(q.t==='main'){const atk=q.step==='main1'&&P().bf.some(m=>G.canAttack(m));return `<button data-undo ${UNDO.length>1?'':'disabled style="opacity:.4"'}>${t('Undo','Zurück')}</button><button class="${atk?'red':'pri'}" data-next>${atk?t('Attack…','Angreifen…'):t('End turn','Zug beenden')}</button>${atk?`<button data-end>${t('End turn','Zug beenden')}</button>`:''}`}
  if(q.t==='attack'){const n=Object.keys(SEL.at).length;return `<button data-all>${t('All','Alle')}</button><button class="${n?'red':'pri'}" data-ok>${n?t(`Attack with ${n}`,`Mit ${n} angreifen`):t('No attack','Kein Angriff')}</button>`}
  if(q.t==='block'){const n=Object.keys(SEL.bl).length;return `<button data-atkl>${t('Attackers','Angreifer')}</button><button class="pri" data-ok>${n?t(`Block with ${n}`,`Mit ${n} blocken`):t("Don't block",'Nicht blocken')}</button>`}
  return `<button class="pri" data-unpeek>${t('Back to the choice','Zurück zur Auswahl')}</button>`}

/* ---------- bottom sheet ---------- */
let SH=null;
function sheet(title,html,on,o={}){const e=$('#pgs');SH={on,o};e.hidden=false;e.classList.remove('peek');e.classList.toggle('low',!!o.low);e.innerHTML=`<div class="bx" role="dialog" aria-modal="true"><div class="hd"><h3>${title}</h3>${o.x===false?`<button class="pgk" data-peek>${t('Table','Tisch')}</button>`:`<button class="pgk" data-x aria-label="${t('Close','Schließen')}">✕</button>`}</div>${html}</div>`}
function closeSheet(){SH=null;const e=$('#pgs');e.hidden=true;e.innerHTML=''}
const done=v=>{if(v&&v.card&&(v.a==='land'||v.a==='cast')&&(!FLY||FLY.id!==v.card.id)){const e=$(`#pg .pghand [data-cd="${v.card.id}"]`);if(e)FLY={id:v.card.id,r:e.getBoundingClientRect(),at:Date.now()}}const a=A;A=null;SEL=null;closeSheet();if(a)a.res(v);if(!A)render()};
const btn=(k,l,c='',sm='')=>`<button class="b ${c}" data-k="${esc(k)}">${l}${sm?`<small>${sm}</small>`:''}</button>`;
const ctext=d=>d.token?(d.txt||''):String(d.raw||'').split(' | ').join('\n');
const cinfo=(c,pm)=>{const d=def(c),k=pm&&G.isC(pm)?G.ch(pm):null;const ty=(d.leg?t('Legendary ','Legendär '):'')+d.types.map(x=>TY[x]?t(...TY[x]):x).join(' ')+(d.sub.length?' — '+d.sub.join(' '):'');
  const kws=k?Object.keys(k.kw).filter(x=>!d.kw[x]&&!['nocnt'].includes(x)).map(x=>({unbl:t("can't be blocked",'nicht blockbar'),noatk:t("can't attack",'kann nicht angreifen'),noblk:t("can't block",'kann nicht blocken')}[x]||x)).join(', '):'';
  return `<p style="color:#a5c6c1">${d.cs?sym(d.cs)+' · ':''}${esc(ty)}${k?` · <b>${k.p}/${k.t}</b>${pm.dmg?` (${pm.dmg} ${t('damage','Schaden')})`:''}`:d.p!=null?` · ${d.pe!=null?'*':d.p}/${d.te!=null?'*':d.t}`:''}</p><p class="tx">${sym(ctext(d))}</p>${kws?`<p class="tx"><b>${t('Right now','Gerade')}:</b> ${esc(kws)}</p>`:''}`+
  (d.un&&d.un.length?`<div class="un"><b>✋ ${t('You do this part yourself:','Das machst du selbst:')}</b><div class="tx">${sym(d.un.join('\n'))}</div></div>`:'')};
const attached=pm=>[...G.perms()].filter(z=>z.att===pm.id);

/* ---------- reading a card: hover with a mouse, press and hold on a touch screen ---------- */
let pvKey=null,pvTimer=0,pvHold=null,pvEat=false,pvAt=[-99,-99],pvRest=null,pvOff=0; // pvRest: no previews under a resting mouse while damage plays
function pvHide(){clearTimeout(pvTimer);pvTimer=0;pvKey=null;pvHold=null;const e=$('#pgv');if(e&&!e.hidden){e.hidden=true;e.innerHTML=''}}
function pvShow(el,touch){const x=PV.get(el.dataset.pv);if(!x||!G||!el.isConnected)return;const {c,pm}=x,d=def(c),live=pm&&G.perm(pm.id)===pm,e=$('#pgv'),R=$('#pg').getBoundingClientRect(),r=el.getBoundingClientRect();
  const k=live&&G.isC(pm)?G.ch(pm):null,now=k?`${t('Right now','Gerade')}: <b>${k.p}/${k.t}</b>${pm.dmg?` · ${pm.dmg} ${t('damage','Schaden')}`:''}`:live&&pm.ctr.loy?`${t('Loyalty','Loyalität')}: <b>${pm.ctr.loy}</b>`:'';
  const w=Math.round(Math.max(180,Math.min(touch?380:330,R.width*(touch?.88:.9),(R.height-60)/1.42)));
  e.style.width=w+'px';e.innerHTML=`<div class="full" hidden></div><div class="ptx"><b>${esc(dname(d))}</b>${cinfo(c,live?pm:null)}</div>${now?`<div class="now">${now}</div>`:''}`;e.hidden=false;
  const place=()=>{const h=e.offsetHeight,right=r.right-R.left+12,left=r.left-R.left-w-12;let L=touch?(R.width-w)/2:right+w<=R.width-6?right:left>=6?left:Math.max(6,Math.min(R.width-w-6,right));let T=touch?(R.height-h)/2:r.top-R.top+r.height/2-h/2;if(!touch&&el.closest('.pghand')&&r.top-R.top-h-10>=6){T=r.top-R.top-h-10;L=Math.max(6,Math.min(R.width-w-6,r.left-R.left+r.width/2-w/2))}e.style.left=L+'px';e.style.top=Math.max(6,Math.min(R.height-h-6,T))+'px'};
  place();const key=pvKey;ART.full(d,e.querySelector('.full')).then(()=>{if(pvKey===key&&!e.hidden){const i=e.querySelector('.full img');if(i)(i.decode?i.decode().catch(()=>{}):Promise.resolve()).then(()=>{if(pvKey===key&&!e.hidden)place()})}})}
function pvWire(root){const at=ev=>ev.target.closest&&ev.target.closest('.pgc[data-pv]');
  const over=ev=>{if(ev.pointerType!=='mouse'||DRAG)return;pvAt=[ev.clientX,ev.clientY];if(pvRest){if(Date.now()<pvOff||Math.hypot(ev.clientX-pvRest[0],ev.clientY-pvRest[1])<4)return;pvRest=null}const el=at(ev);if(!el)return pvHide();if(el.dataset.pv===pvKey)return;const open=!$('#pgv').hidden;pvHide();pvKey=el.dataset.pv;pvTimer=setTimeout(()=>pvShow(el,false),open?60:180)};root.addEventListener('pointerover',over);
  root.addEventListener('pointerleave',ev=>{if(ev.pointerType==='mouse')pvHide()});
  let grab=null;const inHand=ev=>ev.target.closest&&ev.target.closest('.pghand .pgc[data-cd]');
  root.addEventListener('pointerdown',ev=>{if(DRAG)return;pvEat=false;pvHide();const hc=inHand(ev);grab=hc&&ev.button===0&&ev.isPrimary?{x:ev.clientX,y:ev.clientY,cd:hc.dataset.cd,id:ev.pointerId}:null;if(ev.pointerType==='mouse')return;const el=at(ev);if(!el)return;pvHold={x:ev.clientX,y:ev.clientY};pvKey=el.dataset.pv;pvTimer=setTimeout(()=>{pvEat=true;pvShow(el,true)},350)});
  root.addEventListener('pointermove',ev=>{if(DRAG){if(ev.pointerId===DRAG.id)dragMove(ev);return}if(ev.pointerType==='mouse'){if(pvRest)over(ev);else pvAt=[ev.clientX,ev.clientY]}
    if(grab&&ev.pointerId===grab.id){const dx=ev.clientX-grab.x,dy=ev.clientY-grab.y,go=ev.pointerType==='mouse'?Math.hypot(dx,dy)>7&&ev.buttons&1:dy<-12&&-dy>Math.abs(dx)*.8;if(go){const el=$(`#pg .pghand [data-cd="${grab.cd}"]`);grab=null;if(el)return dragStart(ev,el)}}
    if(pvHold&&!pvEat&&Math.hypot(ev.clientX-pvHold.x,ev.clientY-pvHold.y)>10)pvHide()});
  for(const n of ['pointerup','pointercancel'])root.addEventListener(n,ev=>{grab=null;if(DRAG&&ev.pointerId===DRAG.id)return dragEnd(ev,n==='pointercancel');if(ev.pointerType!=='mouse')pvHide()});
  root.addEventListener('contextmenu',ev=>{if(at(ev))ev.preventDefault()});
  // letting go after reading must not also play or pick the card
  root.addEventListener('click',ev=>{if(pvEat){pvEat=false;ev.stopPropagation();ev.preventDefault()}},true)}

/* ---------- sounds: made on the fly, so there are no files to load ---------- */
const SFX=(()=>{let C=null,M=null,hall=null,noise=null,last={},n=0;
  const rig=(c,vol)=>{const m=c.createGain(),lim=c.createDynamicsCompressor();m.gain.value=vol;lim.threshold.value=-14;lim.ratio.value=8;lim.attack.value=.002;lim.release.value=.18;m.connect(lim);
    // rounds off the peaks when many sounds meet, so nothing crackles
    const half=c.createGain(),soft=c.createWaveShaper(),cu=new Float32Array(1025);half.gain.value=.5;for(let i=0;i<1025;i++)cu[i]=.92*Math.tanh((i/512-1)*2);soft.curve=cu;lim.connect(half);half.connect(soft);soft.connect(c.destination);
    const L=c.sampleRate,nb=c.createBuffer(1,L*2,L),d=nb.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
    const ir=c.createBuffer(2,L*1.1,L);for(let k=0;k<2;k++){const q=ir.getChannelData(k);for(let i=0;i<q.length;i++)q[i]=(Math.random()*2-1)*(1-i/q.length)**3.2}const h=c.createConvolver();h.buffer=ir;const hg=c.createGain();hg.gain.value=.5;h.connect(hg);hg.connect(m);return {m,h,nb}};
  const env=(c,t,a,d,v)=>{const g=c.createGain();g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(Math.max(.0002,v),t+a);g.gain.exponentialRampToValueAtTime(.0001,t+a+d);return g};
  /* the two building blocks: a tone and a burst of filtered noise, both may slide from one pitch to another */
  const kit=(c,R,v0)=>{const t0=c.currentTime+.005,out=(g,wet)=>{g.connect(R.m);if(wet){const w=c.createGain();w.gain.value=wet;g.connect(w);w.connect(R.h)}};
    return {tone(f,f2,at,a,d,v,type,wet,lp){const o=c.createOscillator(),t=t0+at,g=env(c,t,a,d,v*v0);o.type=type||'sine';o.frequency.setValueAtTime(f,t);if(f2!==f)o.frequency.exponentialRampToValueAtTime(f2,t+a+d);if(lp){const q=c.createBiquadFilter();q.type='lowpass';q.frequency.value=lp;o.connect(q);q.connect(g)}else o.connect(g);out(g,wet);o.start(t);o.stop(t+a+d+.03)},
      hiss(kind,f,f2,at,a,d,v,q,wet){const s=c.createBufferSource(),b=c.createBiquadFilter(),t=t0+at,g=env(c,t,a,d,v*v0);s.buffer=R.nb;s.loop=true;b.type=kind;b.Q.value=q||.8;b.frequency.setValueAtTime(f,t);b.frequency.exponentialRampToValueAtTime(f2,t+a+d);s.connect(b);b.connect(g);out(g,wet);s.start(t,Math.random());s.stop(t+a+d+.03)}}};
  const bell=(k,f,at,v,d)=>{k.tone(f,f,at,.004,d||.7,v,'sine',.6);k.tone(f*2.01,f*2.01,at,.003,(d||.7)*.5,v*.35,'sine',.5);k.tone(f*3.98,f*3.98,at,.002,(d||.7)*.22,v*.16,'sine',.4)};
  const CH={R:[196,294],U:[440,659],B:[147,175],G:[262,392],W:[523,784],M:[330,494],C:[294,440],tox:[156,220]};
  const BANK={
    draw:k=>{k.hiss('bandpass',1800,4600,0,.02,.09,.5,1.1)},
    pick:k=>{k.hiss('bandpass',1500,2600,0,.008,.05,.4,1)},
    back:k=>{k.hiss('bandpass',3200,1100,0,.02,.11,.35,1)},
    no:k=>{k.tone(196,185,0,.008,.11,.3,'triangle');k.tone(147,139,.11,.008,.17,.32,'triangle')},
    put:k=>{k.hiss('lowpass',1700,260,0,.003,.1,.7);k.tone(150,58,0,.003,.17,.6)},
    land:k=>{k.hiss('lowpass',1300,180,0,.004,.16,.75);k.tone(120,46,0,.004,.26,.7);bell(k,392,.05,.09,.6);bell(k,587,.1,.07,.6)},
    cast:(k,o)=>{const c=CH[o.hue]||CH.C;k.hiss('bandpass',350,2400,0,.2,.26,.42,1.2,.4);bell(k,c[0]*2,.16,.13,.8);bell(k,c[1]*2,.23,.12,.9);k.tone(c[0],c[0],.05,.18,.5,.1,'triangle',.4)},
    act:k=>{bell(k,880,0,.1,.4);bell(k,1175,.06,.08,.4)},
    turn:k=>{bell(k,523,0,.2,.9);bell(k,784,.13,.2,1.1);k.tone(131,131,0,.03,.6,.14,'triangle',.3)},
    attack:k=>{for(const [at,v] of [[0,.8],[.17,.65],[.34,1]]){k.tone(112,44,at,.003,.24,v*.75);k.hiss('lowpass',900,140,at,.002,.09,v*.5)}k.tone(110,116,.05,.26,.4,.2,'sawtooth',.4,520);k.tone(165,174,.05,.26,.4,.14,'sawtooth',.4,620)},
    block:k=>{for(const [f,v] of [[830,.16],[1247,.13],[1873,.1],[2619,.07]])k.tone(f,f*.985,0,.002,.34,v,'triangle',.4);k.hiss('highpass',3600,5200,0,.002,.05,.4);k.tone(170,80,0,.002,.12,.5)},
    swing:k=>{k.hiss('bandpass',420,1900,0,.09,.1,.45,1.4)},
    hit:(k,o)=>{const p=Math.min(1,.42+o.n*.075);k.hiss('lowpass',3000,200,0,.002,.13+p*.14,p);k.tone(185,40,0,.002,.2+p*.2,p*1.05);k.hiss('highpass',4200,2600,0,.001,.06,p*.4);if(o.n>=5){k.tone(74,29,.015,.004,.6,.85);k.hiss('lowpass',700,70,.03,.01,.6,.6,.7,.5)}},
    bolt:(k,o)=>{if(o.hue==='U'){k.tone(2300,85,.02,.002,.24,.2,'sawtooth',.3,5200);k.hiss('highpass',2600,6500,0,.002,.19,.55);for(let i=0;i<5;i++)k.hiss('highpass',4200,5200,.04+i*.045,.001,.02,.4)}else if(o.hue==='W'){for(let i=0;i<5;i++)bell(k,[784,988,1175,1568,1976][i],i*.05,.08,.4)}else if(o.hue==='B'||o.hue==='tox'){k.tone(230,62,0,.05,.42,.34,'sawtooth',.4,620);k.hiss('bandpass',900,260,0,.08,.32,.5,2,.4)}else if(o.hue==='G'){k.hiss('bandpass',620,1500,0,.07,.28,.6,2.2);k.tone(98,196,0,.05,.28,.3,'triangle')}else{k.hiss('lowpass',420,2100,0,.1,.32,.8,.9,.2);k.tone(70,130,0,.08,.32,.45,'triangle')}},
    die:(k,o)=>{k.hiss('bandpass',1700,170,0,.03,.5,.6,.8,.4);k.tone(233,58,0,.02,.5,.24,'triangle',.4);for(let i=0;i<(o.n>3?13:7);i++)k.hiss('highpass',2600+Math.random()*2600,3000,.06+Math.random()*.4,.001,.014,.35)},
    gain:k=>{[659,784,988].forEach((f,i)=>bell(k,f,i*.08,.11,.5))},
    out:k=>{k.tone(92,24,0,.004,1.1,1);k.hiss('lowpass',2600,60,0,.004,1,.95,.7,.6);k.tone(220,55,.05,.02,.9,.2,'sawtooth',.5,700)},
    win:k=>{[[392,0],[523,.14],[659,.28],[784,.42]].forEach(([f,at])=>{bell(k,f,at,.17,.9);k.tone(f/2,f/2,at,.02,.45,.12,'sawtooth',.4,1100)});for(const f of [523,659,784,1047])bell(k,f,.62,.12,1.7)},
    lose:k=>{[[330,0],[294,.24],[262,.48],[196,.76]].forEach(([f,at])=>k.tone(f,f*.985,at,.03,.55,.2,'triangle',.7))}};
  const GAP={hit:55,die:120,swing:70,bolt:70,put:90,land:90,draw:80,gain:250,cast:150,act:120};
  /* loudness of each sound against the others: hits lead, card noises stay in the background but audible */
  const MIX={draw:3,pick:3.2,back:2.6,put:1.9,land:1.4,act:1.5,attack:.62,block:2.2,swing:2.8,hit:1.9,die:1.5,gain:1.3,out:.95,lose:1.6,turn:.9};const mix=(k,o)=>(MIX[k]||1)*(k==='bolt'?{R:1.1,U:1.2,W:1.9,B:1.5,tox:1.5,G:1.5}[o.hue]||1:1);
  const level=()=>[0,.32,.85][SET.snd]||0;
  return {names:Object.keys(BANK),
    /* browsers only allow sound after a tap or key press */
    wake(){if(!SET.snd)return;try{if(!C){const K=window.AudioContext||window.webkitAudioContext;if(!K)return;try{if(navigator.audioSession)navigator.audioSession.type='ambient'}catch(e){}C=new K({latencyHint:'interactive'});M=rig(C,level())}if(C.state!=='running')C.resume().catch(()=>{})}catch(e){C=null}},
    rest(){if(C&&C.state==='running')C.suspend().catch(()=>{})},
    vol(){if(M)M.m.gain.setTargetAtTime(level(),C.currentTime,.02)},
    play(name,o={}){if(!C||!SET.snd||C.state!=='running'||document.hidden)return;const now=performance.now();if(now-(last[name]||-1e4)<(GAP[name]||0))return;last[name]=now;n++;try{BANK[name](kit(C,M,(o.far?.45:1)*mix(name,o)),{n:1,hue:'C',...o})}catch(e){}},
    count:()=>n,
    /* renders one sound to memory, for checking its loudness */
    async probe(name,o={}){const c=new OfflineAudioContext(1,44100*3,44100);BANK[name](kit(c,rig(c,.85),mix(name,o)),{n:1,hue:'C',...o});return (await c.startRendering()).getChannelData(0)}}})();
const snd=(name,o)=>{if(OPEN)SFX.play(name,o)};
/* cards drawn, cards arriving on the table and life gained are heard by comparing with the last look */
let HEARD=null;function hear(){const s=G.s,now={hand:P().hand.length,ids:new Set(),life:s.pl.map(p=>p.life)};for(const m of G.perms())now.ids.add(m.id);const old=HEARD;HEARD=now;if(!old)return;if(now.hand>old.hand)snd('draw');
  let land=null,put=null;for(const m of G.perms())if(!old.ids.has(m.id)){if(isT(def(m.c),'Land'))land=land||m;else put=put||m;if(m.ctrl===ME){if(isT(def(m.c),'Land'))land=m;else put=m}}if(put)snd('put',{far:put.ctrl!==ME});if(land)snd('land',{far:land.ctrl!==ME});
  now.life.forEach((v,i)=>{if(v>old.life[i])snd('gain',{far:i!==ME})})}

/* ---------- damage effects: cards strike, spells fly, creatures burn away ---------- */
const HUE={R:['#fff2c0','#ff9a2e','#ff3b12'],U:['#ffffff','#7fd4ff','#2f7dff'],B:['#f0d6ff','#a94dff','#5a1aa0'],G:['#f2ffd0','#7ee04a','#1f8f3a'],W:['#ffffff','#ffe9a0','#ffc24a'],M:['#fff6d8','#ffcf5c','#e08a1e'],C:['#ffffff','#cfd8ea','#8fa0c0'],tox:['#e4ff8a','#86d62e','#2d6a12']};
const calm=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;
const hueOf=src=>{if(!src)return 'C';const pm=src.c?src:null;if(pm&&G.kw(pm,'deathtouch'))return 'tox';const c=(def(pm?pm.c:src).colors||'')+'';return c.length>1?'M':HUE[c]?c:'C'};
const CV={l:[],on:0,last:0,dots:{}};
/* one small glowing dot per colour, drawn once and then stamped */
function dot(c){if(CV.dots[c])return CV.dots[c];const e=document.createElement('canvas');e.width=e.height=64;const x=e.getContext('2d'),g=x.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'#fff');g.addColorStop(.22,c);g.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=g;x.fillRect(0,0,64,64);return CV.dots[c]=e}
function fire(...l){if(calm())return;for(const p of l)if(CV.l.length<700){p.a=-(p.wait||0);CV.l.push(p)}if(!CV.on){CV.on=1;CV.last=performance.now();requestAnimationFrame(frame)}}
function frame(now){const cv=$('#pgcv');if(!cv||!OPEN){CV.l=[];CV.on=0;return}const W=cv.clientWidth,H=cv.clientHeight,k=Math.min(2,devicePixelRatio||1);if(cv.width!==Math.round(W*k)||cv.height!==Math.round(H*k)){cv.width=Math.round(W*k);cv.height=Math.round(H*k)}
  const x=cv.getContext('2d'),dt=Math.min(48,now-CV.last);CV.last=now;x.setTransform(k,0,0,k,0,0);x.clearRect(0,0,W,H);x.globalCompositeOperation='lighter';x.lineCap='round';
  CV.l=CV.l.filter(p=>{p.a+=dt;if(p.a<0)return true;const f=p.a/p.ms;if(f>=1)return false;const s=dt/1000;
    if(p.k==='sp'){p.vy+=(p.g||0)*s;p.vx*=1-1.8*s;p.vy*=1-1.8*s;p.x+=p.vx*s;p.y+=p.vy*s;x.globalAlpha=1-f*f;x.strokeStyle=p.c;x.lineWidth=p.r*(1-f*.6);x.beginPath();x.moveTo(p.x,p.y);x.lineTo(p.x-p.vx*.035,p.y-p.vy*.035);x.stroke()}
    else if(p.k==='em'){p.x+=(p.vx+Math.sin(p.a/90+p.y)*14)*s;p.y+=p.vy*s;const r=p.r*(1-f*.5);x.globalAlpha=(1-f)*.9;x.drawImage(dot(p.c),p.x-r,p.y-r,r*2,r*2)}
    else if(p.k==='fl'){const r=p.r*(.55+f*.6);x.globalAlpha=(1-f)*(1-f);x.drawImage(dot(p.c),p.x-r,p.y-r,r*2,r*2)}
    else if(p.k==='ri'){const e=1-(1-f)**3;x.globalAlpha=(1-f)*.85;x.strokeStyle=p.c;x.lineWidth=p.w*(1-f)+.5;x.beginPath();x.arc(p.x,p.y,p.r*e,0,7);x.stroke()}
    else if(p.k==='sl'){const g=Math.min(1,f*3),q=Math.max(0,f*2-1),L=p.r;x.save();x.translate(p.x,p.y);x.rotate(p.rot);x.globalAlpha=1-q;for(const [w,c] of [[1,p.c],[.42,'#fff']]){x.fillStyle=c;x.beginPath();x.moveTo(-L,0);x.quadraticCurveTo(-L+L*g,-p.w*w-L*.2,-L+2*L*g,0);x.quadraticCurveTo(-L+L*g,p.w*w-L*.2,-L,0);x.fill()}x.restore()}
    else if(p.k==='bo'){const e=f*f*(3-2*f)*.4+f*.6,dx=p.x2-p.x,dy=p.y2-p.y,b=Math.sin(f*Math.PI)*p.bend,n=Math.hypot(dx,dy)||1,px=p.x+dx*e-dy/n*b,py=p.y+dy*e+dx/n*b;x.globalAlpha=1;const r=p.r*(1+Math.sin(p.a/30)*.12);x.drawImage(dot(p.h[1]),px-r*1.7,py-r*1.7,r*3.4,r*3.4);x.drawImage(dot(p.h[0]),px-r*.8,py-r*.8,r*1.6,r*1.6);
      for(let z=0;z<2;z++)if(CV.l.length<640)p.kids.push({k:'em',x:px+(Math.random()-.5)*r,y:py+(Math.random()-.5)*r,vx:-dx*.12,vy:-dy*.12-10,r:r*(.4+Math.random()*.5),c:p.h[1+(Math.random()*2|0)],ms:260+Math.random()*200,a:0})}
    else if(p.k==='li'){if(!p.pt||p.a-p.at>45){p.at=p.a;const N=11,dx=p.x2-p.x,dy=p.y2-p.y;p.pt=[...Array(N+1).keys()].map(i=>{const q=i/N,o=i&&i<N?(Math.random()-.5)*Math.min(70,Math.hypot(dx,dy)*.16):0,n=Math.hypot(dx,dy)||1;return [p.x+dx*q-dy/n*o,p.y+dy*q+dx/n*o]})}
      for(const [w,c,al] of [[13,p.h[2],.35],[5,p.h[1],.8],[2,'#fff',1]]){x.globalAlpha=al*(1-f*f);x.strokeStyle=c;x.lineWidth=w;x.beginPath();p.pt.forEach((q,i)=>i?x.lineTo(...q):x.moveTo(...q));x.stroke()}}
    return true});
  for(const p of CV.kids||[]){while(p.kids.length)CV.l.push(p.kids.pop())}CV.kids=CV.l.filter(p=>p.kids);
  x.globalAlpha=1;if(CV.l.length)requestAnimationFrame(frame);else{CV.on=0;x.clearRect(0,0,W,H)}}
const small=()=>innerWidth<900;
function burst(x,y,hue,n,o={}){const h=HUE[hue]||HUE.C,k=(small()?.72:1)*Math.min(1.9,.75+n*.09),w=o.wait||0,l=[{k:'fl',x,y,r:95*k,c:h[1],ms:260,wait:w},{k:'ri',x,y,r:80*k,w:7,c:h[1],ms:380,wait:w}];
  if(n>=6)l.push({k:'ri',x,y,r:135*k,w:4,c:h[2],ms:560,wait:w+60});const N=Math.min(46,12+n*3)*(o.few?.4:1);for(let z=0;z<N;z++){const a=Math.random()*6.3,v=(120+Math.random()*330)*k;l.push({k:'sp',x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-40,g:420,r:1.4+Math.random()*2.2,c:h[Math.random()*3|0],ms:300+Math.random()*380,wait:w})}
  if(o.cut!=null)for(const q of n>=5?[-.32,0,.32]:n>=3?[-.18,.18]:[0])l.push({k:'sl',x:x+q*46*k,y:y+q*30*k,r:62*k,w:11*k,rot:o.cut+q*.5,c:h[1],ms:300,wait:w+Math.abs(q)*90});fire(...l)}
function shake(n){if(calm())return;const e=$('#pg .in');if(!e||!e.animate)return;const a=Math.min(13,2+n);e.animate([0,1,-.8,.6,-.4,.2,0].map((q,i)=>({transform:`translate(${(q*a).toFixed(1)}px,${(i%2?-q*a*.6:q*a*.5).toFixed(1)}px)`})),{duration:300})}
/* where something is on screen: its card, a stack of equal tokens it belongs to, or its player's portrait */
function spot(o){const R=$('#pg').getBoundingClientRect(),av=i=>$(`#pg [data-av="${i}"]`);let e=null,card=false;if(o.pl!=null)e=av(o.pl);else if(o.c){e=$(`#pg .pgb [data-pm="${o.id}"]`);
    if(!e){const s=G.P(o.ctrl).bf.find(z=>z!==o&&def(z.c).name===def(o.c).name&&$(`#pg .pgb [data-pm="${z.id}"]`));if(s)e=$(`#pg .pgb [data-pm="${s.id}"]`)}
    if(e){const b=e.closest('.pgb').getBoundingClientRect(),r=e.getBoundingClientRect();card=r.top+r.height*.4<b.bottom&&r.bottom-r.height*.4>b.top}if(!card)e=av(o.ctrl)}
  if(!e)return null;const r=e.getBoundingClientRect();return {e,card,x:r.left-R.left+r.width/2,y:r.top-R.top+r.height/2,w:r.width,h:r.height,key:card?'c'+e.dataset.pm:'p'+(o.pl!=null?o.pl:o.ctrl)}}
const reveal=l=>{for(const o of l){const e=o&&o.c&&$(`#pg .pgb [data-pm="${o.id}"]`),b=e&&e.closest('.pgb');if(!b)continue;const r=e.getBoundingClientRect(),q=b.getBoundingClientRect();if(r.top<q.top)b.scrollTop-=q.top-r.top+6;else if(r.bottom>q.bottom)b.scrollTop+=r.bottom-q.bottom+6}};
/* a copy of a card that may cross the whole table; the original stays hidden meanwhile */
const AIR=new Map();
function lift(m,s){const c=s.e.cloneNode(true);c.className+=' ghost air';for(const a of ['data-pm','data-pv','aria-label'])c.removeAttribute(a);c.setAttribute('aria-hidden','true');c.tabIndex=-1;const w=s.e.offsetWidth,h=s.e.offsetHeight;c.style.cssText=`width:${w}px;height:${h}px;font-size:${getComputedStyle(s.e).fontSize};left:${s.x-w/2}px;top:${s.y-h/2}px`;$('#pgfx').appendChild(c);land(m.id);AIR.set(m.id,c);s.e.style.opacity=0;return c}
function land(id){const c=AIR.get(id);if(!c)return;AIR.delete(id);c.remove();const e=$(`#pg .pgb [data-pm="${id}"]`);if(e)e.style.opacity=''}
const airHide=()=>{for(const e of document.querySelectorAll('#pg .pgb [data-pm]')){const o=AIR.has(+e.dataset.pm)?'0':'';if(e.style.opacity!==o)e.style.opacity=o}};
const spared=(o,src)=>o.c&&src&&G.kw(o,'prot')&&G.prot(G.ch(o).kw.prot,src);
function pop(s,n,k){const e=fx('hitn '+(k||''),'−'+n,900);if(e){e.style.left=s.x+'px';e.style.top=s.y+'px'}}
function ouch(o,s,n,big){if(o.pl==null)return;if(s.e.animate&&!calm())s.e.animate([{transform:'none'},{transform:'translate(-5px,3px) scale(1.12)'},{transform:'translate(5px,-3px) scale(1.06)'},{transform:'translate(-3px,1px)'},{transform:'none'}],{duration:340});if(o.pl===ME){fx('ouch','',650);shake(big?n+3:n)}else if(n>=5&&big)shake(n*.7)}
/* creatures lunge at what they hit; resolves at the moment of impact */
function strike(hits,T){const lead=[],by=new Map();reveal(hits.flatMap(h=>[h[1],h[0]]));for(const h of hits){if(!by.has(h[0])){by.set(h[0],[]);lead.push(h[0])}by.get(h[0]).push(h)}
  const moves=new Map(),go=lead.filter(m=>m.atk).concat(lead.filter(m=>!m.atk));const gap=Math.min(120,T*.9/Math.max(1,go.length));let last=0,z=0;const end=new Map();
  for(const m of go){const hs=by.get(m),a=spot(m),tg=hs[0][1],b=spot(tg);if(!a||!b)continue;const hue=hueOf(m);const met=end.get(tg),at=met?met.at:z*gap+T*.45;if(!met)setTimeout(()=>snd('swing',{far:m.ctrl!==ME}),Math.max(0,at-T*.24));if(!met)z++;last=Math.max(last,at);
    const dx=b.x-a.x,dy=b.y-a.y,L=Math.hypot(dx,dy)||1;let cut=Math.atan2(dy,dx)+.9;
    if(!met&&a.card&&!calm()&&a.key!==b.key&&!(AIR.has(m.id))){const stop=Math.max(0,L-(b.card?b.h*.62:b.h*.5)),ex=dx/L*stop,ey=dy/L*stop,c=lift(m,a),rot=Math.max(-16,Math.min(16,dx/L*18)),tot=at+T*.55,f=q=>Math.min(1,Math.max(0,q/tot)),s0=at-T*.45;
      c.animate([{transform:'none',offset:0},{transform:'none',offset:f(s0)},{transform:`translate(${-dx/L*20}px,${-dy/L*20}px) scale(1.14)`,offset:f(s0+T*.24),easing:'cubic-bezier(.6,0,1,.6)'},{transform:`translate(${ex}px,${ey}px) rotate(${rot}deg) scale(1.16)`,offset:f(at)},{transform:`translate(${ex*.93}px,${ey*.93}px) rotate(${-rot*.3}deg) scale(1.1)`,offset:f(at+T*.12),easing:'ease-in-out'},{transform:'none',offset:1}],{duration:tot,fill:'both'});
      setTimeout(()=>{if(AIR.get(m.id)===c)land(m.id)},tot);end.set(m,{at,x:a.x+ex,y:a.y+ey})}
    else if(!met&&!calm()&&a.key!==b.key)fire({k:'bo',x:a.x,y:a.y,x2:b.x,y2:b.y,h:HUE[hue],r:13,bend:20,ms:T*.45,kids:[],wait:at-T*.45});
    for(const [,o,n] of hs){const p=spot(o);if(!p)continue;const e=end.get(o),x=e?e.x:p.x,y=e?e.y:p.y;setTimeout(()=>{if(!OPEN)return;snd('hit',{n,far:m.ctrl!==ME&&o.pl!==ME&&o.ctrl!==ME});burst(x,y,hue,n,{cut,few:hits.length>10});if(o.c&&!spared(o,m))pop({x,y},n);ouch(o,p,n,1);if(G.kw(m,'lifelink')){const v=spot({pl:m.ctrl});if(v)for(let i=0;i<Math.min(6,n);i++)fire({k:'bo',x,y,x2:v.x,y2:v.y,h:HUE.W,r:6,bend:(i-2.5)*30,ms:420+i*40,kids:[]})}},at)}}
  return last}
/* a spell or ability that deals damage: fire, lightning, shadow, thorns or light */
let BOLT={};
function bolt(d,T){reveal(d.l);const src=d.src,hue=hueOf(src),a=(src&&src.c&&G.on(src)?spot(src):null)||spot({pl:d.p});if(!a)return 0;const many=d.l.length>8;
  d.l.forEach((o,i)=>{const b=spot(o);if(!b)return;const same=a.key===b.key,wait=many?0:Math.min(i*45,T*.5),far=d.p!==ME&&o.pl!==ME&&o.ctrl!==ME;if(!same)setTimeout(()=>snd('bolt',{hue,far}),wait+(hue==='U'?T*.5:0));if(!same&&i<14)fire(hue==='U'?{k:'li',x:a.x,y:a.y,x2:b.x,y2:b.y,h:HUE.U,ms:260,wait:wait+T*.55}:{k:'bo',x:a.x,y:a.y,x2:b.x,y2:b.y,h:HUE[hue],r:(small()?13:17)*Math.min(1.8,.8+d.n*.09),bend:(i%2?-1:1)*Math.min(70,Math.hypot(b.x-a.x,b.y-a.y)*.18),ms:T*.75,kids:[],wait});
    setTimeout(()=>{if(!OPEN)return;snd('hit',{n:d.n,far});burst(b.x,b.y,hue,d.n,{few:many});if(o.c&&!spared(o,src))pop(b,d.n);ouch(o,b,d.n)},wait+T*.75)});return T*.75+(many?0:Math.min((d.l.length-1)*45,T*.5))}
/* a dying card flares up and falls apart into embers */
function perish(l,T){reveal(l);snd('die',{n:l.length,far:!l.some(m=>m.ctrl===ME)});const few=l.length>6;for(const m of l){const air=AIR.get(m.id),R=$('#pg').getBoundingClientRect();let s=spot(m);if(!s||!s.card)continue;if(s.e.dataset.pm!==String(m.id)){burst(s.x,s.y,hueOf(m),1,{few:1});continue}
    if(air){const r=air.getBoundingClientRect();s={...s,x:r.left-R.left+r.width/2,y:r.top-R.top+r.height/2};land(m.id)}const h=HUE[hueOf(m)];if(calm())continue;const c=lift(m,s),ms=Math.max(260,T);
    c.animate([{transform:'none',filter:'brightness(1)',opacity:1},{transform:'scale(1.07) rotate(-1.5deg)',filter:'brightness(2.1) saturate(.6)',opacity:1,offset:.32},{transform:'scale(.86) translateY(16px) rotate(4deg)',filter:'brightness(.35) blur(2px)',opacity:0}],{duration:ms,fill:'both',easing:'ease-in'});
    const p=[{k:'fl',x:s.x,y:s.y,r:s.w*1.1,c:h[1],ms:300,wait:ms*.2}];for(let i=0;i<(few?9:26);i++)p.push({k:'em',x:s.x+(Math.random()-.5)*s.w,y:s.y+(Math.random()-.5)*s.h,vx:(Math.random()-.5)*50,vy:-30-Math.random()*110,r:4+Math.random()*8,c:h[1+(Math.random()*2|0)],ms:420+Math.random()*560,wait:ms*.22+Math.random()*ms*.4});fire(...p);
    setTimeout(()=>{if(AIR.get(m.id)===c){AIR.delete(m.id);c.remove()}},ms+30)}}

/* plays the effect for one moment of the game and waits until the damage should count */
async function hitFx(k,d){if(!OPEN||P().lost&&FAST)return;if(!DRAG)pvHide();pvRest=pvAt;const mine=k==='die'?d.some(m=>m.ctrl===ME):k==='bolt'?d.p===ME||d.l.some(o=>o.pl===ME||o.ctrl===ME):d.some(h=>h[0].ctrl===ME||h[1].pl===ME||h[1].ctrl===ME);
  let T={strike:760,bolt:620,die:480}[k]*(FAST?.3:1)*([0,.62,1,1.6][SET.sp]||1);if(mine)T=Math.max(T,k==='die'?260:340);
  if(k==='bolt'){const id=d.src&&d.src.id,now=Date.now();BOLT=BOLT.id===id&&now-BOLT.at<2500?{id,at:now,n:BOLT.n+1}:{id,at:now,n:1};T*=[1,1,.7,.45][Math.min(3,BOLT.n)]}
  pvOff=Date.now()+T*1.3;let ms=0;try{ms=k==='strike'?strike(d,T):k==='bolt'?bolt(d,T):(perish(d,T),T*.8)}catch(e){console.error(e)}
  if(ms)await new Promise(r=>setTimeout(r,ms+10))}

/* ---------- pulling a card from the hand onto the table ---------- */
let DRAG=null,FLY=null;
/* what playing this card by dropping it means: an answer, 'ask' if there is a choice, or the reason why not */
function dropPlay(c){if(!A||A.q.t!=='main')return {why:G.s.turn===ME?t('Finish the current choice first.','Beende zuerst die aktuelle Auswahl.'):t("It's not your turn.",'Du bist nicht am Zug.')};
  const d=def(c),z=zoneOf(c);if(!z)return {why:''};
  if(isT(d,'Land')&&z!=='gy')return landOk()?{v:{a:'land',card:c}}:{why:t('You already played a land this turn.','Du hast diesen Zug schon ein Land gespielt.')};
  const cast=(z!=='gy'||d.fb)&&G.canCast(ME,c,z),back=d.backLand&&landOk()&&z==='hand';
  if(cast&&back)return {ask:1};if(cast)return {v:{a:'cast',card:c,from:z}};if(back)return {v:{a:'land',card:c,back:true}};if(z==='gy'&&!d.fb)return {ask:1};
  return {why:G.hasTargets(ME,d)?t('Not enough mana right now.','Gerade nicht genug Mana.'):t('No legal target right now.','Gerade kein gültiges Ziel.')}}
const tip=x=>{if(!x)return;document.querySelectorAll('#pgfx .tip').forEach(e=>e.remove());snd('no');fx('tip',esc(x),1900)};
function dragStart(ev,el){const c=findC(+el.dataset.cd);if(!c)return;const root=$('#pg'),r0=el.offsetWidth,g=el.cloneNode(true);pvHide();pvEat=true;snd('pick');
  g.className+=' ghost';g.removeAttribute('data-cd');g.removeAttribute('data-pv');g.style.cssText=`width:${r0}px;height:${el.offsetHeight}px`;$('#pgfx').appendChild(g);
  const h=$('#pg .pghand').getBoundingClientRect();DRAG={c,g,id:ev.pointerId,from:el.getBoundingClientRect(),top:h.top+h.height*.12,play:dropPlay(c)};if(DRAG.play.v||DRAG.play.ask)g.classList.add('ok');
  root.classList.add('drag');try{root.setPointerCapture(ev.pointerId)}catch(e){}dragMark();dragMove(ev)}
const dragMark=()=>{const e=DRAG&&$(`#pg .pghand [data-cd="${DRAG.c.id}"]`);if(e)e.classList.add('held')};
function dragMove(ev){const D=DRAG,R=$('#pg').getBoundingClientRect(),w=D.g.offsetWidth,h=D.g.offsetHeight;const dx=D.x==null?0:ev.clientX-D.x;D.x=ev.clientX;D.y=ev.clientY;D.tilt=(D.tilt||0)*.7+Math.max(-14,Math.min(14,dx*.9))*.3;
  D.g.style.transform=`translate(${ev.clientX-R.left-w/2}px,${ev.clientY-R.top-h*.55}px) rotate(${D.tilt.toFixed(1)}deg) scale(1.06)`;const over=ev.clientY<D.top;if(over!==D.over){D.over=over;$('#pg').classList.toggle('over',over&&!!(D.play.v||D.play.ask));D.g.classList.toggle('no',over&&!(D.play.v||D.play.ask))}}
function dragEnd(ev,cancel){const D=DRAG;if(!D)return;DRAG=null;const root=$('#pg');root.classList.remove('drag','over');const held=$('#pg .pghand .held'),home=()=>{const R=root.getBoundingClientRect(),e=$(`#pg .pghand [data-cd="${D.c.id}"]`),r=e?e.getBoundingClientRect():D.from;D.g.classList.add('back');D.g.style.transform=`translate(${r.left-R.left+(r.width-D.g.offsetWidth)/2}px,${r.top-R.top+(r.height-D.g.offsetHeight)/2}px)`;setTimeout(()=>{D.g.remove();const q=$('#pg .pghand .held');if(q&&!DRAG)q.classList.remove('held')},190)};
  if(cancel||!D.over){snd('back');return home()}
  const now=dropPlay(D.c); // the game may have moved on while the card was in the air
  if(now.v){FLY={id:D.c.id,r:D.g.getBoundingClientRect(),at:Date.now()};D.g.classList.add('gone');setTimeout(()=>D.g.remove(),170);done(now.v)}
  else if(now.ask){home();const c=findC(D.c.id);if(c)openCard(c)}else{home();tip(now.why)}}
/* a card that was just played glides to its place on the table */
function flyIn(){const F=FLY;if(!F)return;if(Date.now()-F.at>4000||matchMedia('(prefers-reduced-motion:reduce)').matches){FLY=null;return}
  const m=P().bf.find(x=>x.c.id===F.id);if(!m)return;let e=$(`#pg .pgb [data-pm="${m.id}"]`);if(!e){const same=P().bf.find(x=>x!==m&&def(x.c).name===def(m.c).name&&x.tap===m.tap&&$(`#pg .pgb [data-pm="${x.id}"]`));e=same&&$(`#pg .pgb [data-pm="${same.id}"]`)}if(!e){FLY=null;return}
  if(F.el===e)return;F.el=e;if(!F.t0)F.t0=Date.now();const gone=Date.now()-F.t0;if(gone>300){FLY=null;return}
  const r=e.getBoundingClientRect(),dx=F.r.left+F.r.width/2-r.left-r.width/2,dy=F.r.top+F.r.height/2-r.top-r.height/2,k=Math.max(1,Math.min(2.2,F.r.width/Math.max(1,r.width)));
  const an=e.animate([{transform:`translate(${dx}px,${dy}px) scale(${k})`,zIndex:5},{transform:getComputedStyle(e).transform==='none'?'translate(0,0) scale(1)':getComputedStyle(e).transform,zIndex:5}],{duration:300,easing:'cubic-bezier(.2,.8,.3,1)'});an.currentTime=gone}

/* ---------- tapping cards ---------- */
function findC(id){for(const p of G.s.pl)for(const z of ['hand','cz','gy','ex'])for(const c of p[z])if(c.id===id)return c;return null}
function openCard(c,pm){
  const d=def(c),q=A&&A.q,main=q&&q.t==='main';let b='';const h={};
  if(main&&!pm){const z=zoneOf(c);if(z){
      if(isT(d,'Land')){if(z!=='gy')b+=landOk()?btn('land',t('Play this land','Land spielen'),'pri'):`<p class="tx">${t('You already played a land this turn.','Du hast diesen Zug schon ein Land gespielt.')}</p>`;h.land=()=>done({a:'land',card:c})}
      else{const ok=G.canCast(ME,c,z);const co=G.castCost(ME,c,{from:z,fb:z==='gy'});const cs=(co.x?'{X}'.repeat(co.x):'')+(co.g||!co.pips.length?`{${co.g}}`:'')+co.pips.map(k=>`{${k.length>1?[...k].join('/'):k}}`).join('');
        if(z!=='gy'||d.fb)b+=ok?btn('cast',`${t('Cast','Spielen')} ${sym(cs)}`,'pri'):`<p class="tx">${G.hasTargets(ME,d)?t('Not enough mana right now:','Gerade nicht genug Mana:')+' '+sym(cs):t('No legal target right now.','Gerade kein gültiges Ziel.')}</p>`;h.cast=()=>done({a:'cast',card:c,from:z});
        if(d.backLand&&landOk()&&z==='hand'){b+=btn('back',t('Play as a land','Als Land spielen'));h.back=()=>done({a:'land',card:c,back:true})}}
      if(z==='hand'&&d.cyc&&G.solve(ME,d.cyc)){b+=btn('cyc',t('Cycle','Umwandlung'));h.cyc=()=>done({a:'cycle',card:c})}
      if(z==='gy')d.act.forEach((a,k)=>{if(a.cost.fromGy&&G.acts(ME).some(o=>o.c===c&&o.a===a)){b+=btn('ga'+k,sym(a.txt));h['ga'+k]=()=>done({a:'act',c,ab:a})}})}}
  if(main&&pm&&pm.ctrl===ME){for(const o of G.acts(ME))if(o.m===pm){const k='ac'+(o.k??'c');b+=btn(k,o.crew?t(`Crew ${d.crew}`,`Bemannen ${d.crew}`):sym(o.a.txt),'pri');h[k]=()=>done(o.crew?{a:'crew',m:pm}:{a:'act',m:pm,ab:o.a})}
    if(d.un.length&&d.un.some(u=>/create|draw|add|deal|put|gain/i.test(u))){}}
  if((main||q&&q.t==='manual')&&pm){b+=btn('adj',t('Change by hand…','Von Hand ändern…'),'c');h.adj=()=>adjust(pm)}
  if(main&&!pm&&c.owner===ME&&zoneOf(c)){b+=btn('mv',t('Move by hand…','Von Hand verschieben…'),'c');h.mv=()=>moveCard(c)}
  const at=pm?attached(pm):[];
  const re=SH&&SH.o.x===false?null:0;if(re===null&&q.t!=='manual')return; // a choice is open: don't replace it
  sheet(esc(dname(d)),'<div class="full" hidden></div>'+cinfo(c,pm)+'<div class="cr"></div>'+(at.length?`<p class="tx">${t('Attached','Angelegt')}: ${esc(at.map(z=>dname(def(z.c))).join(', '))}</p>`:'')+(b?`<div class="bt">${b}</div>`:''),k=>h[k]&&h[k]());const fe=$('#pgs .full'),cr=$('#pgs .cr');fe.onclick=()=>fe.classList.toggle('big');ART.full(d,fe).then(by=>{if(by&&cr.isConnected)cr.textContent=`${t('Art','Illustration')}: ${by} · ™ & © Wizards of the Coast · Scryfall`})}

/* ---------- doing things by hand ---------- */
const act=fn=>{if(!A)return;if(A.q.t==='main')return done({a:'tool',fn});if(A.q.t==='manual')return fn(G).then(()=>G.sba()).then(()=>{G.dirty();manual(A.q)})};
const back=()=>{if(A&&A.q.t==='manual')manual(A.q);else closeSheet()};
function adjust(pm){const T2=[['tap',pm.tap?t('Untap','Enttappen'):t('Tap','Tappen'),async()=>{pm.tap=!pm.tap}],['p','+1/+1',async g=>g.addCtr(pm,'p1',1)],['m','−1/−1',async g=>{if(pm.ctr.p1)pm.ctr.p1--;else g.addCtr(pm,'m1',1)}],['pu',t('+3/+3 this turn','+3/+3 diesen Zug'),async()=>{pm.tmp.push({p:3,t:3,kw:{}})}],
    ['hs',t('Give haste','Eile geben'),async()=>{pm.tmp.push({p:0,t:0,kw:{haste:1}})}],['fl',t('Flying this turn','Fliegend diesen Zug'),async()=>{pm.tmp.push({p:0,t:0,kw:{flying:1}})}],['des',t('Destroy','Zerstören'),async g=>g.leave(pm,'gy')],['ex',t('Exile','Ins Exil'),async g=>g.leave(pm,'ex')],['hd',t('To hand','Auf die Hand'),async g=>g.leave(pm,'hand')],['lb',t('Library top','Oben auf Bibl.'),async g=>g.leave(pm,'top')],
    ['cp',t('Make a copy (token)','Kopie erzeugen (Spielstein)'),async g=>{await g.enter({id:g.id(),owner:ME,tok:{...def(pm.c),leg:0,token:1}},ME,{})}],['ct',pm.ctrl===ME?t('Give away…','Abgeben…'):t('Take control','Kontrolle übernehmen'),async g=>{g.control(pm,pm.ctrl===ME?FOC:ME)}]];
  if(pm.ctr.loy!=null){T2.unshift(['l+',t('Loyalty +1','Loyalität +1'),async()=>{pm.ctr.loy++}],['l-',t('Loyalty −1','Loyalität −1'),async()=>{pm.ctr.loy--}])}
  sheet(esc(dname(def(pm.c))),`<div class="bt g2">${T2.map(x=>btn(x[0],x[1],'c')).join('')}</div>`,k=>{const x=T2.find(z=>z[0]===k);if(x)act(x[2])})}
function moveCard(c){const Z=[['hand',t('To hand','Auf die Hand')],['bf',t('Onto the battlefield','Ins Spiel')],['gy',t('Graveyard','Friedhof')],['ex',t('Exile','Exil')],['top',t('Top of library','Oben auf die Bibliothek')],['bot',t('Bottom of library','Unter die Bibliothek')]];
  sheet(esc(dname(def(c))),`<div class="bt g2">${Z.map(z=>btn(z[0],z[1],'c')).join('')}</div>`,k=>act(async g=>{const p=P();g.take(g.s.pl[c.owner],c);const o=g.s.pl[c.owner];if(k==='bf')await g.enter(c,ME,{});else if(k==='top')o.lib.unshift(c);else if(k==='bot')o.lib.push(c);else (k==='hand'?o.hand:k==='gy'?o.gy:o.ex).push(c)}))}
function tools(){
  const who=()=>G.s.pl.filter(p=>!p.lost);const step=(k,l)=>`<div class="pgrow" style="grid-template-columns:minmax(0,1fr) auto auto;margin-bottom:6px"><span>${l}</span>${btn(k+'-','−','c')}${btn(k+'+','+','c')}</div>`;
  sheet(t('Do it by hand','Von Hand machen'),`<div class="gr">${t('Life','Leben')}</div>${who().map(p=>step('L'+p.i,`${esc(pname(p.i))} <b>${p.life}</b>`)).join('')}
  <div class="gr">${t('Cards','Karten')}</div><div class="bt g2">${btn('draw',t('Draw a card','Karte ziehen'),'c')}${btn('disc',t('Discard…','Abwerfen…'),'c')}${btn('srch',t('Search library…','Bibliothek durchsuchen…'),'c')}${btn('scry',t('Scry 1','Hellsicht 1'),'c')}${btn('mill',t('Mill 1','1 Karte millen'),'c')}${btn('imp',t('Exile top, may play','Oberste ins Exil, spielbar'),'c')}${btn('odr',t('Opponents discard 1','Gegner werfen 1 ab'),'c')}${btn('osac',t('Opponents sacrifice a creature','Gegner opfern eine Kreatur'),'c')}</div>
  <div class="gr">${t('Create','Erzeugen')}</div><div class="bt g2">${btn('tr',t('Treasure','Schatz'),'c')}${btn('fo',t('Food','Nahrung'),'c')}${btn('cl',t('Clue','Hinweis'),'c')}${btn('tk',t('Creature token…','Kreatur-Spielstein…'),'c')}</div>
  <div class="gr">${t('Mana this phase','Mana in dieser Phase')}</div><div class="bt" style="grid-template-columns:repeat(6,1fr)">${[...'WUBRGC'].map(k=>btn('M'+k,sym('{'+k+'}'),'c')).join('')}</div>
  <div class="gr">${t('More','Mehr')}</div><div class="bt g2">${btn('land',t('Extra land this turn','Extra Land diesen Zug'),'c')}${btn('unt',t('Untap my cards','Meine Karten enttappen'),'c')}${btn('wipe',t('Destroy all creatures','Alle Kreaturen zerstören'),'c')}${btn('xt',t('Extra turn','Extra-Zug'),'c')}${btn('mon',t('Become the monarch','Monarch werden'),'c')}</div>
  <p class="tx" style="color:#a5c6c1">${t('To change a card on the table, tap it and choose “Change by hand”.','Um eine Karte im Spiel zu ändern, tippe sie an und wähle „Von Hand ändern“.')}</p>`,async k=>{let m;
    if(m=k.match(/^L(\d)([+-])$/))return act(async g=>{const p=g.s.pl[+m[1]];m[2]==='+'?p.life++:g.loseLife(p.i,1)});
    if(m=k.match(/^M(.)$/))return act(async()=>{P().pool[m[1]]=(P().pool[m[1]]||0)+1});
    if(k==='tk')return tokenForm();const fx=(op,o)=>act(async g=>{await g.op({op,...o},{ctrl:ME,tg:new Map(),it:[],x:0,src:null})});const you={pl:'you'},opps={pl:'opps'},any={any:[{t:[],s:[],not:[]}]};
    ({draw:()=>act(g=>g.draw(ME,1)),disc:()=>sub(g=>g.discard(ME,1)),srch:()=>sub(async g=>g.op({op:'srch',f:any,n:1,to:'hand',who:you},{ctrl:ME,tg:new Map(),it:[]})),scry:()=>sub(async g=>g.op({op:'scry',n:1},{ctrl:ME,tg:new Map(),it:[]})),mill:()=>fx('mill',{n:1,who:you}),imp:()=>fx('imp',{n:1}),odr:()=>fx('disc',{n:1,who:opps}),osac:()=>fx('sac',{n:1,f:{any:[{t:['Creature'],s:[],not:[]}]},who:opps}),
      tr:()=>fx('tok',{d:'treasure',n:1}),fo:()=>fx('tok',{d:'food',n:1}),cl:()=>fx('tok',{d:'clue',n:1}),land:()=>act(async()=>{P().xl=(P().xl||0)+1}),unt:()=>act(async()=>{P().bf.forEach(m=>m.tap=false)}),wipe:()=>act(async g=>{for(const m of [...g.perms()])if(g.isC(m))await g.destroy(m)}),xt:()=>act(async g=>{g.s.extra.push(ME)}),mon:()=>act(async g=>{g.s.monarch=ME})}[k]||back)()})}
// tools that ask something themselves: from the main phase they run as an action, inside a manual step they nest
function sub(fn){if(A.q.t==='main')return done({a:'tool',fn});const outer=A;A=null;fn(G).then(()=>{A=outer;G.dirty();render();manual(outer.q)})}
function tokenForm(){sheet(t('Creature token','Kreatur-Spielstein'),`<div class="bt g2"><input id="tkp" type="number" inputmode="numeric" value="1" aria-label="${t('Power','Stärke')}"><input id="tkt" type="number" inputmode="numeric" value="1" aria-label="${t('Toughness','Widerstand')}"></div><p><input id="tkn" placeholder="${t('Name, e.g. Goblin','Name, z. B. Goblin')}"></p><div class="bt g2"><input id="tkc" type="number" inputmode="numeric" value="1" min="1" aria-label="${t('How many','Wie viele')}"><select id="tkk" style="min-height:46px;border-radius:12px;background:#0a1a1b;color:#e6f3f0"><option value="">${t('No keyword','Ohne Fähigkeit')}</option>${['flying','haste','trample','vigilance','lifelink','deathtouch'].map(k=>`<option>${k}</option>`).join('')}</select></div><div class="bt">${btn('go',t('Create','Erzeugen'),'pri')}</div>`,()=>{const v=s=>$(s).value;const n=Math.max(1,Math.min(50,+v('#tkc')||1)),nm=v('#tkn').trim()||'Token',kk=v('#tkk'),pw=+v('#tkp')||0,tg=+v('#tkt')||1;const d=E.blank({name:nm,sub:[nm],types:['Creature'],p:pw,t:tg,kw:kk?{[kk]:1}:{},token:1,txt:kk});act(g=>g.op({op:'tok',d,n,who:{pl:'you'}},{ctrl:ME,tg:new Map(),it:[],x:0}))})}
function manual(q){const d=q.d;sheet('✋ '+esc(dname(d)),`<p class="tx">${t('Manabrew plays the rest of this card, but this part is yours:','Den Rest der Karte spielt Manabrew, diesen Teil machst du selbst:')}</p><div class="un tx">${sym(d.un.join('\n'))}</div><div class="bt">${btn('ok',t('Done','Fertig'),'pri')}${btn('tools',t('Tools: life, cards, tokens, mana…','Werkzeuge: Leben, Karten, Spielsteine, Mana…'),'c')}${btn('look',t('Pick a card on the table','Karte auf dem Tisch wählen'),'c')}</div>`,k=>{if(k==='ok')done(null);else if(k==='tools')tools();else{$('#pgs').classList.add('peek')}},{x:false})}

/* ---------- questions from the engine ---------- */
const UI={
  log(l){},
  async pause(k,d){if(k==='turn'){FOC=d.i!==ME?d.i:FOC;if(d.i===ME){PASS=false;snd('turn');fx('bn',t('Your turn','Dein Zug'),1250)}}else if(k==='attack'&&d[0].atk.pl===ME)FOC=d[0].ctrl;else if(k==='strike'||k==='bolt'){const l=k==='bolt'?d.l:d.flatMap(h=>[h[0],h[1]]),mine=l.some(o=>o.pl===ME||o.ctrl===ME)||k==='bolt'&&d.p===ME,o=mine&&l.find(o=>o.c&&o.ctrl!==ME);if(o)FOC=o.ctrl}render();if(k==='cast')snd('cast',{hue:hueOf(d.card),far:d.p!==ME&&FAST});else if(k==='act'&&d.m)snd('act',{far:d.m.ctrl!==ME});else if(k==='attack')snd('attack',{far:d[0].ctrl!==ME&&!d.some(m=>m.atk&&m.atk.pl===ME)});else if(k==='blocks'&&[...G.perms()].some(m=>m.blk))snd('block',{far:![...G.perms()].some(m=>m.blk&&(m.ctrl===ME||(G.perm(m.blk)||{}).ctrl===ME))});if(k==='strike'||k==='bolt'||k==='die')return hitFx(k,d);const mine=G.s.turn===ME;let ms={turn:mine?250:420,cast:mine?60:950,act:mine?60:650,attack:mine?200:850,blocks:350,damage:520,hurt:BOLT.n>2?60:260,step:mine?0:130}[k]||0;if(FAST)ms*=.25;if(P().lost&&FAST)ms=0;ms*=[0,.55,1,1.7][SET.sp]||1;const g=G;if(k==='cast'&&d&&d.d&&d.p!==ME&&ms>200){const e=fx('cs','<div class="full" hidden></div><span class="cap"></span>',ms+80);if(e){e.querySelector('.cap').textContent=`${pname(d.p)}: ${dname(d.d)}`;ART.full(d.d,e.querySelector('.full'))}}if(ms)await new Promise(r=>setTimeout(r,ms));while(!OPEN&&G===g)await new Promise(r=>setTimeout(r,200))},
  out(p){const s=OPEN&&spot({pl:p.i});if(s){snd('out');burst(s.x,s.y,'R',12);shake(8)}if(p.i===ME&&!G.s.over){setTimeout(()=>{if(!G||G.s.over)return;sheet(t('You are out','Du bist raus'),`<p class="tx">${esc(p.why)}</p><div class="bt">${btn('new',t('New game','Neues Spiel'),'pri')}${btn('watch',t('Watch the rest','Rest anschauen'),'c')}</div>`,k=>{closeSheet();if(k==='new')quit(true);else FAST=true})},600)}},
  async over(w){store(null);render();const p=w==null?null:G.s.pl[w];const win=w===ME;setTimeout(()=>snd(win?'win':'lose'),700);sheet(win?t('You win!','Du gewinnst!'):p?esc(t(`${p.name} wins`,`${p.name} gewinnt`)):t('Draw','Unentschieden'),`<p class="tx">${t(`Turn ${P().turns||0} · your life: ${P().life}`,`Zug ${P().turns||0} · dein Leben: ${P().life}`)}</p><div class="bt">${btn('re',t('Rematch','Revanche'),'pri')}${btn('new',t('Back to setup','Zurück zur Auswahl'),'c')}</div>`,k=>{closeSheet();if(k==='re')start(true);else quit(true)},{x:false})},
  ask(i,q){return new Promise(res=>{A={q,res};show(q)})}};
function show(q){
  if(q.t==='main'){if(A.q.step==='main2'&&UI.skip2){UI.skip2=UI.skipA=false;return done({a:'next'})}UI.skip2=UI.skipA=false;snap();SEL=null;return render()}
  if(q.t==='attack'){if(UI.skipA){UI.skipA=false;return done([])}SEL={items:q.items.map(m=>m.id),at:{},to:(G.opps(ME).some(p=>p.i===FOC)?FOC:G.opps(ME)[0].i)};FOC=SEL.to;return render()}
  if(q.t==='block'){SEL={items:q.blockers.map(m=>m.id),bl:{},a:q.attackers[0].id};FOC=q.attackers[0].ctrl;render();return blockSheet()}
  if(q.t==='respond'&&(PASS||P().lost))return done(null);
  render();
  const tl=(l,sel,real)=>`<div class="pgrw">${l.map(({k,m,cls,tag})=>tile(m,{real,at:`data-k="${k}"`,cls:(sel&&sel.has(k)?'sel ':'')+(cls||''),tag})).join('')}</div>`;
  const multi=(title,items,min,max,conv,extra)=>{const S=new Set();const draw=()=>sheet(title,`${extra||''}${items.map(g=>`${g.h?`<div class="gr">${esc(g.h)}</div>`:''}${g.pl?`<div class="bt g2">${g.pl.map(z=>`<button class="b c ${S.has(z.k)?'on':''}" data-k="${z.k}">${esc(z.n)} · ${z.l}</button>`).join('')}</div>`:tl(g.l,S)}`).join('')}<div class="bt">${max>1||min===0||max===0?btn('ok',S.size?t(`OK (${S.size})`,`OK (${S.size})`):t('Nothing','Nichts'),'pri'):''}${q.cancel?btn('no',t('Cancel','Abbrechen'),'c'):''}</div>`,k=>{if(k==='no')return done(null);if(k==='ok'){if(S.size>=min)done(conv([...S]));return}if(max===1&&min===1)return done(conv([k]));if(S.has(k))S.delete(k);else{if(S.size>=max)S.delete([...S][0]);S.add(k)}const sc=$('#pgs .bx').scrollTop;draw();$('#pgs .bx').scrollTop=sc;const b=$('#pgs [data-k=ok]');if(b&&S.size<min)b.disabled=true},{x:false});draw();const b=$('#pgs [data-k=ok]');if(b&&min>0)b.disabled=true};
  const srcN=q.src?dname(def(q.src.c||q.src)):q.card?dname(def(q.card)):'';
  const srcT=q.src?`<p class="tx" style="color:#a5c6c1">${sym(ctext(def(q.src.c||q.src)).slice(0,400))}</p>`:'';
  switch(q.t){
  case 'target':{const gr=[];const pls=q.items.map((z,k)=>({z,k})).filter(x=>x.z.pl!=null);if(pls.length)gr.push({h:t('Players','Spieler'),pl:pls.map(x=>({k:'t'+x.k,n:pname(x.z.pl),l:G.s.pl[x.z.pl].life}))});for(const p of G.s.pl){const l=q.items.map((z,k)=>({z,k})).filter(x=>x.z.id&&G.perm(x.z.id).ctrl===p.i).map(x=>({k:'t'+x.k,m:G.perm(x.z.id)}));if(l.length)gr.push({h:pname(p.i),l})}if(q.harm>0)gr.sort((a,b)=>(a.h===pname(ME))-(b.h===pname(ME)));else gr.sort((a,b)=>(b.h===pname(ME))-(a.h===pname(ME)));
    return multi(`${esc(q.text||srcN)}: ${q.max>1?t(`up to ${q.max} targets`,`bis zu ${q.max} Ziele`):t('choose a target','Ziel wählen')}`,gr,q.min,q.max,l=>l.map(k=>q.items[+k.slice(1)]),srcT)}
  case 'pick':{const it=q.items.map((z,k)=>({k:'t'+k,m:z.id?G.perm(z.id):z.card}));if(q.search)it.sort((a,b)=>dname(def(a.m)).localeCompare(dname(def(b.m))));return multi(esc(q.text||srcN)+(q.max>1&&q.min!==q.max?` (${t('up to','bis zu')} ${q.max})`:''),[{l:it}],q.min,q.max,l=>l.map(k=>+k.slice(1)),srcT)}
  case 'scry':return multi(q.gy?t('Put into the graveyard?','In den Friedhof legen?'):t('Put on the bottom?','Unter die Bibliothek legen?'),[{l:q.items.map((z,k)=>({k:'t'+k,m:z.card}))}],0,q.items.length,l=>l.map(k=>+k.slice(1)),`<p class="tx">${t('Tap the cards you do not want. The rest stay on top.','Tippe die Karten an, die du nicht willst. Der Rest bleibt oben.')}</p>`);
  case 'modes':{const S=new Set();const draw=()=>sheet(`${esc(srcN)}: ${q.max>1?t(`choose ${q.min===q.max?q.min:'up to '+q.max}`,`wähle ${q.min===q.max?q.min:'bis zu '+q.max}`):t('choose one','wähle eins')}`,`<div class="bt">${q.opts.map(o=>btn('m'+o.z,sym(o.tx.replace(/~/g,srcN)),S.has(o.z)?'on':'')).join('')}${q.max>1?btn('ok','OK','pri'):''}${q.cancel?btn('no',t('Cancel','Abbrechen'),'c'):''}</div>`,k=>{if(k==='no')return done(null);if(k==='ok'){if(S.size>=q.min)done(q.opts.map(o=>o.z).filter(z=>S.has(z)));return}const z=+k.slice(1);if(q.max===1)return done([z]);S.has(z)?S.delete(z):S.size<q.max&&S.add(z);draw()},{x:false});return draw()}
  case 'yes':return sheet(esc(q.text),`${srcN&&!q.text.includes(srcN)?`<p><b>${esc(srcN)}</b></p>`:''}${srcT}<div class="bt g2">${btn('y',t('Yes','Ja'),'pri')}${btn('n',t('No','Nein'),'c')}</div>`,k=>done(k==='y'),{x:false});
  case 'num':{let v=q.max;const draw=()=>{sheet(`X = ${v}`,`<p class="tx">${esc(srcN)} · max ${q.max}</p><div class="bt" style="grid-template-columns:1fr 1fr 1fr">${btn('-','−','c')}${btn('+','+','c')}${btn('mx','max','c')}</div><div class="bt">${btn('ok','OK','pri')}${btn('no',t('Cancel','Abbrechen'),'c')}</div>`,k=>{if(k==='ok')return done(v);if(k==='no')return done(null);v=k==='mx'?q.max:Math.max(q.min,Math.min(q.max,v+(k==='+'?1:-1)));draw()},{x:false})};return draw()}
  case 'list':return sheet(esc(q.text),`<div class="bt g2">${q.opts.map((o,k)=>btn('o'+k,esc(o),'c')).join('')}</div>`,k=>done(q.opts[+k.slice(1)]),{x:false});
  case 'color':return sheet(t('Which colour?','Welche Farbe?'),`<div class="bt" style="grid-template-columns:repeat(${q.opts.length},1fr)">${[...q.opts].map(k=>btn('c'+k,sym('{'+k+'}'),'c')).join('')}</div>`,k=>done(k[1]),{x:false});
  case 'mull':{const l=P().hand.filter(c=>isT(def(c),'Land')).length;return sheet(t('Your opening hand','Deine Starthand'),`<p class="tx">${l} ${t('lands','Länder')}${q.n?` · ${t(`you will put ${q.n} on the bottom`,`du legst ${q.n} unter die Bibliothek`)}`:''}</p>${tl(P().hand.map((c,k)=>({k:'v'+c.id,m:c})),null,1)}<div class="bt g2">${btn('y',t('Keep','Behalten'),'pri')}${btn('n','Mulligan','c')}</div>`,k=>{if(k[0]==='v'){const d=def(findC(+k.slice(1)));$('#pgs .tx').innerHTML=`<b>${esc(dname(d))}</b> ${sym(d.cs||'')}\n${sym(ctext(d))}`}else done(k==='y')},{x:false})}
  case 'respond':{let h='';if(q.item){const d=q.item.d;h=`<p class="tx"><b>${esc(pname(q.item.p))}</b> ${t('casts','spielt')} <b>${esc(dname(d))}</b> ${sym(d.cs||'')}${esc(G.tgtText(q.item.ctx,' → '))}</p><p class="tx" style="color:#a5c6c1">${sym(ctext(d))}</p>`}else if(q.atk)h=`<p class="tx">${t('You are being attacked:','Du wirst angegriffen:')}</p>${tl(q.atk.map(m=>({k:'v',m})))}`;else h=`<p class="tx">${t('Last chance before your turn.','Letzte Gelegenheit vor deinem Zug.')}</p>`;
    return sheet(t('Respond?','Antworten?'),h+`<div class="bt">${btn('no',t('No, continue','Nein, weiter'),'pri')}${q.opts.map((o,k)=>o.card?btn('r'+k,`${esc(dname(def(o.card)))} ${sym(def(o.card).cs||'')}`,'',sym(ctext(def(o.card)).slice(0,120))):btn('r'+k,`${esc(dname(def(o.m.c)))}`,'',sym(o.act.txt))).join('')}${btn('pass',t("Don't ask again until my turn",'Bis zu meinem Zug nicht mehr fragen'),'c')}</div>`,k=>{if(k==='pass'){PASS=true;return done(null)}if(k==='no')return done(null);if(k[0]==='r')done(q.opts[+k.slice(1)])},{x:false})}
  case 'manual':return manual(q)}
  done(null)}
function blockSheet(){const q=A.q;const P2=q.attackers.filter(a=>!Object.values(SEL.bl).includes(a.id)).reduce((s,a)=>s+Math.max(0,G.ch(a).p),0);
  sheet(t(`${P2} damage is coming in`,`${P2} Schaden kommen auf dich zu`),`<p class="tx">${t('Pick an attacker, then tap your creatures on the table to block it.','Wähle einen Angreifer und tippe dann deine Kreaturen auf dem Tisch an, um ihn zu blocken.')}</p><div class="pgrw">${q.attackers.map(m=>tile(m,{at:`data-k="${m.id}"`,cls:SEL.a===m.id?'sel':''})).join('')}</div><div class="bt">${btn('ok',Object.keys(SEL.bl).length?t('Confirm blocks','Blocks bestätigen'):t("Don't block",'Nicht blocken'),'pri')}</div>`,k=>{if(k==='ok')return finish();SEL.a=+k;closeSheet();render()},{x:true,low:true})}
function finish(){const q=A&&A.q;if(!q)return;if(q.t==='attack')return done(Object.entries(SEL.at).map(([id,o])=>({id:+id,...o})));if(q.t==='block'){return done(Object.entries(SEL.bl).map(([b,a])=>({b:+b,a})))}}

/* ---------- saving, undo ---------- */
function store(j){try{j?localStorage.setItem('mb-play',j):localStorage.removeItem('mb-play')}catch(e){}}
function snap(){const j=JSON.stringify(G.s);if(UNDO[UNDO.length-1]!==j){UNDO.push(j);if(UNDO.length>25)UNDO.shift()}store(j)}
function load(j){if(G)G.dead=true;A=null;SEL=null;closeSheet();G=new E.Game(JSON.parse(j),UI);ME=Math.max(0,G.s.pl.findIndex(p=>!p.bot));run(G,()=>G.loop())}
function run(g,f){LIFE=null;HEARD=null;FLY=null;AIR.clear();CV.l=[];BOLT={};if(DRAG)dragEnd(null,true);const fxl=$('#pgfx');if(fxl)fxl.innerHTML='';if(!g.s.scene)g.s.scene=SCENES[Math.floor(Math.random()*SCENES.length)];$('#pg').style.setProperty('--scene',`url("${new URL('assets/bg/'+g.s.scene+'.webp',document.baseURI).href}")`);ART.ahead([...new Map([...g.s.pl].sort((a,b)=>!!a.bot-!!b.bot).flatMap(p=>[...p.lib,...p.hand,...p.cz,...p.gy,...p.ex]).concat(...g.s.pl.map(p=>p.bf.map(m=>m.c))).filter(c=>!c.tok).map(c=>[c.i,def(c)])).values()]);f().catch(e=>{console.error(e);if(g!==G)return;A=null;sheet(t('Something went wrong','Etwas ist schiefgelaufen'),`<p class="tx">${t('The game hit a card it could not handle. You can go back to your last step.','Das Spiel ist über eine Karte gestolpert. Du kannst zum letzten Schritt zurück.')}</p><div class="bt">${UNDO.length?btn('u',t('Back to my last step','Zum letzten Schritt'),'pri'):''}${btn('q',t('Leave the game','Spiel verlassen'),'c')}</div>`,k=>{if(k==='u'){const j=UNDO.pop();load(j)}else quit(true)},{x:false})})}

/* ---------- setup screen ---------- */
async function ready(){if(READY)return READY;READY=(async()=>{await H.loadDB();await H.loadText();E.init(H.rows(),H.txt());E.setLang(t,dname);return true})();return READY}
function toDeck(d){const cmd=[],cards=[],miss=[];const names=String(d.commander||'').split(' + ').map(x=>H.norm(x));for(const c of d.cards){const f=H.findCard(c.name);if(!f){miss.push(c.name);continue}const isc=c.cat==='Commander'||names.includes(H.norm(c.name));if(isc&&cmd.length<2)cmd.push(f.i);else for(let k=0;k<c.qty;k++)cards.push(f.i)}return {name:t('You','Du'),cmd,cards,miss}}
const auto=k=>{const l=[...k.cmd,...k.cards];return {n:l.length,a:l.filter(i=>E.rowDef(i).auto).length,un:[...new Set(l.filter(i=>!E.rowDef(i).auto))]}};
async function decks(){const mine=H.decks().filter(d=>d.format==='commander').map(d=>({id:d.id,name:d.name,d}));if(SET.src==='mine')return mine;return (await H.precons()).map(p=>({id:'pre-'+p.id,name:p.name,d:null,p}))}
async function chosen(){if(SET.src==='quick')return null;const l=await decks();const x=l.find(z=>z.id===SET.id)||l[0];return x&&{...x,d:x.d||H.preDeck(x.p)}}
async function setup(){
  const e=$('#v-play');if(!e)return;const saved=(()=>{try{return localStorage.getItem('mb-play')}catch(x){return null}})();const mineN=H.decks().filter(d=>d.format==='commander').length;if(SET.src==='mine'&&!mineN){SET.src='pre';SET.fb=1}else if(SET.fb&&mineN){SET.src='mine';SET.id=null;SET.fb=0}
  const chip=(n,v,l,on)=>`<label class="chip"><input type="radio" name="${n}" value="${v}" ${on?'checked':''}>${l}</label>`;
  e.innerHTML=`<div data-n><p class="eyebrow">${t('No time to meet up?','Keine Zeit für eine Runde?')}</p><h2 class="vh">${t('Play Commander','Commander spielen')}</h2><p class="lede">${t('Play your deck against 1 to 5 bots. It works offline, and you can stop and continue at any time.','Spiel dein Deck gegen 1 bis 5 Bots. Geht offline, und du kannst jederzeit pausieren und weiterspielen.')}</p>
  ${saved?`<div class="panel" style="margin-top:14px"><strong>${t('You have a game running','Du hast ein laufendes Spiel')}</strong><div class="row" style="margin-top:8px"><button class="btn pri" id="plres">${t('Continue game','Weiterspielen')}</button><button class="btn" id="pldrop">${t('Discard it','Verwerfen')}</button></div></div>`:''}
  <div class="form"><div><span class="lab">${t('Your deck','Dein Deck')}</span><div class="chips">${chip('plsrc','mine',t('My decks','Meine Decks'),SET.src==='mine')}${chip('plsrc','pre',t('Official precons','Offizielle Precons'),SET.src==='pre')}${chip('plsrc','quick',t('Surprise me','Überrasch mich'),SET.src==='quick')}</div><div id="pldk" class="pldk"></div></div>
  <div><span class="lab">${t('Opponents','Gegner')}</span><div class="chips">${[1,2,3,4,5].map(n=>chip('pln',n,n,SET.n===n)).join('')}</div></div>
  <div><span class="lab">${t('Difficulty','Schwierigkeit')}</span><div class="chips">${chip('pllv',1,t('Easy','Leicht'),SET.lv===1)}${chip('pllv',2,t('Normal','Normal'),SET.lv===2)}${chip('pllv',3,t('Hard','Schwer'),SET.lv===3)}</div></div>
  <div><span class="lab">${t('Bot speed','Tempo der Bots')}</span><div class="chips">${chip('plsp',3,t('Slow','Langsam'),SET.sp===3)}${chip('plsp',2,t('Normal','Normal'),SET.sp===2)}${chip('plsp',1,t('Fast','Schnell'),SET.sp===1)}</div></div>
  <div><span class="lab">${t('Sounds','Töne')}</span><div class="chips">${chip('plsnd',2,t('On','An'),SET.snd===2)}${chip('plsnd',1,t('Quiet','Leise'),SET.snd===1)}${chip('plsnd',0,t('Off','Aus'),!SET.snd)}</div></div>
  <div><span class="lab">${t('Card art','Kartenbilder')}</span><div class="chips">${chip('plart',1,t('On','An'),!!SET.art)}${chip('plart',0,t('Off','Aus'),!SET.art)}</div><p class="small mute">${t('Pictures load from Scryfall and stay on your device. New ones need internet; without it you see plain cards.','Bilder werden von Scryfall geladen und bleiben auf deinem Gerät. Neue brauchen Internet, ohne siehst du einfache Karten.')}</p><p class="small mute">${t('Pull a card from your hand onto the table to play it, or tap it to see all options.','Zieh eine Karte aus der Hand auf den Tisch, um sie zu spielen, oder tippe sie an, um alle Möglichkeiten zu sehen.')}</p><p class="small mute">${t('To read a card during the game, hover over it with the mouse, or press and hold it on a phone.','Um eine Karte im Spiel zu lesen, fahre mit der Maus darüber oder halte sie auf dem Handy gedrückt.')}</p></div>
  <button class="btn pri big" id="plgo">${t('Start game','Spiel starten')}</button></div></div>`;await deckBox()}
async function deckBox(){const b=$('#pldk');if(!b)return;b.innerHTML=`<p class="small mute">${t('Loading the cards…','Karten werden geladen…')}</p>`;await ready();
  if(SET.src==='quick'){b.innerHTML=`<p class="plinfo mute">${t('You get a random, fully automatic 100-card deck.','Du bekommst ein zufälliges Deck mit 100 Karten, das komplett automatisch läuft.')}</p>`;return}
  const l=await decks();if(!l.length){b.innerHTML=`<p class="plinfo mute">${t('No Commander deck saved yet.','Noch kein Commander-Deck gespeichert.')}</p>`;return}
  if(!l.some(x=>x.id===SET.id))SET.id=l[0].id;const x=await chosen();const k=toDeck(x.d),a=auto(k),pc=Math.round(a.a/Math.max(1,a.n)*100);
  b.innerHTML=`<select class="field" id="plsel" aria-label="${t('Deck','Deck')}">${l.map(z=>`<option value="${esc(z.id)}" ${z.id===SET.id?'selected':''}>${esc(z.name)}</option>`).join('')}</select><div class="panel plinfo"><strong>${esc(x.d.commander||t('No commander','Kein Commander'))}</strong><div class="plbar"><i style="width:${pc}%"></i></div>${t(`${a.a} of ${a.n} cards play automatically.`,`${a.a} von ${a.n} Karten laufen automatisch.`)} ${a.a<a.n?t('For the others, the app shows you which part to do by hand.','Bei den anderen zeigt dir die App, welchen Teil du von Hand machst.'):''}${a.un.length?`<details style="margin-top:8px"><summary>${t('Show those cards','Diese Karten zeigen')}</summary><p class="small mute">${a.un.map(i=>esc(H.dn(H.rows()[i][0]))).join(', ')}</p></details>`:''}${k.miss.length?`<p class="small">${t('Not in the database, left out','Nicht in der Datenbank, weggelassen')}: ${esc(k.miss.join(', '))}</p>`:''}${!k.cmd.length?`<p class="small" style="color:var(--warn)">${t('This deck has no commander, so it cannot be played.','Dieses Deck hat keinen Commander und kann nicht gespielt werden.')}</p>`:a.n!==100?`<p class="small" style="color:var(--warn)">${t(`This deck has ${a.n} cards instead of 100. You can still play it.`,`Dieses Deck hat ${a.n} statt 100 Karten. Du kannst trotzdem spielen.`)}</p>`:''}</div>`;const go=$('#plgo');if(go)go.disabled=!k.cmd.length||a.n<20}
function saveSet(){try{localStorage.setItem('mb-playset',JSON.stringify(SET))}catch(e){}}
let LASTD=null;
async function start(re){await ready();let k=re&&LASTD;if(!k){const x=await chosen();if(x){k=toDeck(x.d);if(!k.cmd.length)return}else k=null}LASTD=k;saveSet();
  const s=k?E.newGame({decks:[k],bots:SET.n,level:SET.lv}):quick();if(G)G.dead=true;UNDO=[];A=null;SEL=null;FAST=false;PASS=false;FOC=null;UI.skip2=UI.skipA=false;G=new E.Game(s,UI);ME=s.pl.findIndex(p=>!p.bot);closeSheet();open();run(G,()=>G.start())}
function quick(){const s=E.newGame({bots:SET.n+1,level:SET.lv});const p=s.pl[0];p.bot=null;p.name=t('You','Du');return s}
function open(){OPEN=true;$('#pg').hidden=false;document.body.classList.add('lifeon');if(location.hash!=='#play-table')location.hash='play-table';render();try{navigator.wakeLock&&navigator.wakeLock.request('screen').then(w=>UI.lock=w).catch(()=>{})}catch(e){}}
function hide(){if(!OPEN)return;if(DRAG)dragEnd(null,true);pvHide();PV.clear();OPEN=false;SFX.rest();$('#pg').hidden=true;document.body.classList.remove('lifeon');try{UI.lock&&UI.lock.release()}catch(e){}UI.lock=null;setup()}
function quit(drop){if(drop){store(null);if(G)G.dead=true;G=null;A=null;closeSheet()}if(location.hash==='#play-table')location.hash='play';hide()}
function resume(){if(G&&!G.dead&&!G.s.over){open();return}const j=localStorage.getItem('mb-play');if(!j)return;ready().then(()=>{UNDO=[];load(j);open()})}
function menu(){sheet(t('Menu','Menü'),`<div class="bt">${A&&(A.q.t==='main')?btn('tools',t('Do it by hand…','Von Hand machen…'),'',t('Life, cards, tokens, mana','Leben, Karten, Spielsteine, Mana')):''}${btn('snd',`${t('Sounds','Töne')}: ${[t('Off','Aus'),t('Quiet','Leise'),t('On','An')][SET.snd]}`,'',t('Tap to change','Zum Ändern antippen'))}${btn('log',t('Game log','Spielverlauf'))}${btn('leave',t('Pause and leave','Pausieren und verlassen'),'',t('Your game is kept','Dein Spiel bleibt gespeichert'))}${btn('conc',t('Give up this game','Spiel aufgeben'))}</div>`,k=>{if(k==='tools')tools();else if(k==='snd'){SET.snd=(SET.snd+2)%3;saveSet();SFX.wake();SFX.vol();setTimeout(()=>snd('turn'),120);menu()}else if(k==='log')logSheet();else if(k==='leave'){closeSheet();quit(false)}else if(k==='conc')sheet(t('Give up?','Aufgeben?'),`<div class="bt g2">${btn('y',t('Yes, give up','Ja, aufgeben'),'pri')}${btn('n',t('Keep playing','Weiterspielen'),'c')}</div>`,z=>{closeSheet();if(z==='y')quit(true)})})}
function logSheet(){sheet(t('Game log','Spielverlauf'),`<div class="lg">${G.s.log.slice().reverse().map(l=>`<div class="${l.k}">${esc(say(l.t))}</div>`).join('')}</div>`,()=>{})}

/* ---------- wiring ---------- */
function click(ev){
  const sh=ev.target.closest('#pgs');
  if(sh){if(ev.target===sh&&SH&&SH.o.x!==false&&!(A&&A.q.t==='block'))return closeSheet();const b=ev.target.closest('button');if(!b)return;if(b.dataset.x!=null)return A&&A.q.t==='manual'?manual(A.q):closeSheet();if(b.dataset.peek!=null){sh.classList.toggle('peek');return}if(b.dataset.k!=null&&SH)SH.on(b.dataset.k);return}
  const b=ev.target.closest('button');if(!b)return;const D=b.dataset,q=A&&A.q;
  if(D.op!=null){FOC=+D.op;if(SEL&&SEL.at&&!G.s.pl[FOC].lost)SEL.to=FOC;return render()}
  if(D.log!=null)return logSheet();if(D.menu!=null)return menu();if(D.speed!=null){FAST=!FAST;return render()}
  if(D.unpeek!=null){$('#pgs').classList.remove('peek');return}
  if(D.z!=null){const p=G.s.pl[+D.z];const l=(h,a)=>a.length?`<div class="gr">${h} (${a.length})</div><div class="pgrw">${a.slice().reverse().map(c=>tile(c)).join('')}</div>`:'';sheet(esc(pname(p.i)),(l(t('Graveyard','Friedhof'),p.gy)+l(t('Exile','Exil'),p.ex))||`<p class="tx">${t('Empty.','Leer.')}</p>`,()=>{});return}
  if(D.undo!=null){if(UNDO.length>1){UNDO.pop();const j=UNDO.pop();load(j)}return}
  if(D.next!=null){if(q.step==='main1'&&!P().bf.some(m=>G.canAttack(m)))UI.skip2=true;return done({a:'next'})}if(D.end!=null){UI.skipA=UI.skip2=true;return done({a:'next'})}
  if(D.ok!=null)return finish();if(D.atkl!=null)return blockSheet();
  if(D.all!=null){const n=SEL.items.length===Object.keys(SEL.at).length;SEL.at={};if(!n)for(const i of SEL.items)SEL.at[i]={pl:SEL.to,pw:SEL.pw||null};return render()}
  if(D.pm!=null){const m=G.perm(+D.pm);if(!m)return;
    if(q&&q.t==='attack'){if(m.ctrl===ME&&SEL.items.includes(m.id)){if(SEL.at[m.id])delete SEL.at[m.id];else SEL.at[m.id]={pl:SEL.to,pw:SEL.pw&&G.perm(SEL.pw).ctrl===SEL.to?SEL.pw:null};return render()}if(m.ctrl!==ME&&m.ctr.loy>0){SEL.to=m.ctrl;SEL.pw=SEL.pw===m.id?null:m.id;sheet(esc(dname(def(m.c))),`<p class="tx">${SEL.pw?t('New attackers now attack this planeswalker.','Neue Angreifer greifen jetzt diesen Planeswalker an.'):t('New attackers now attack the player again.','Neue Angreifer greifen wieder den Spieler an.')}</p>`,()=>{});return}}
    if(q&&q.t==='block'&&q.attackers.includes(m)){SEL.a=m.id;return render()}
    if(q&&q.t==='block'&&m.ctrl===ME&&SEL.items.includes(m.id)){const a=G.perm(SEL.a);if(SEL.bl[m.id]===SEL.a)delete SEL.bl[m.id];else if(a&&G.canBlock(m,a))SEL.bl[m.id]=SEL.a;else{sheet(t("Can't block that",'Kann das nicht blocken'),`<p class="tx">${esc(dname(def(m.c)))} → ${esc(dname(def(a.c)))}</p>`,()=>{});return}return render()}
    return openCard(m.c,m)}
  if(D.cd!=null){const c=findC(+D.cd);if(c)openCard(c)}}
function init(h){H=h;try{Object.assign(SET,JSON.parse(localStorage.getItem('mb-playset')||'{}'))}catch(e){}
  ART.init(h.norm);ART.set(SET.art);
  for(const n of ['pointerdown','pointerup','click','keydown'])document.addEventListener(n,ev=>{if(OPEN||ev.target.closest&&ev.target.closest('#v-play'))SFX.wake()},true);document.addEventListener('visibilitychange',()=>{if(document.hidden)SFX.rest();else if(OPEN)SFX.wake()});
  const st=document.createElement('style');st.textContent=css;document.head.appendChild(st);const d=document.createElement('div');d.id='pg';d.hidden=true;d.setAttribute('data-n','');d.innerHTML='<div class="in"></div><div id="pgs" hidden></div><div id="pgfx"></div><canvas id="pgcv" aria-hidden="true"></canvas><div id="pgv" hidden></div>';document.body.appendChild(d);pvWire(d);d.addEventListener('click',ev=>{
    // cards shown inside a graveyard sheet open their text
    const c=ev.target.closest('#pgs [data-cd]');if(c){const x=findC(+c.dataset.cd);if(x)openCard(x);return}click(ev)});
  const v=$('#v-play');v.addEventListener('change',async e=>{const n=e.target.name,x=e.target.value;if(n==='plsrc'){SET.src=x;SET.id=null;SET.fb=0;await deckBox()}else if(n==='pln')SET.n=+x;else if(n==='pllv')SET.lv=+x;else if(n==='plsp')SET.sp=+x;else if(n==='plart'){SET.art=+x;ART.set(SET.art)}else if(n==='plsnd'){SET.snd=+x;SFX.wake();SFX.vol();setTimeout(()=>SFX.play('turn'),120)}else if(e.target.id==='plsel'){SET.id=x;await deckBox()}saveSet()});
  v.addEventListener('click',e=>{const i=e.target.id;if(i==='plgo')start();else if(i==='plres')resume();else if(i==='pldrop'){store(null);if(G)G.dead=true;G=null;setup()}});
  addEventListener('resize',()=>{if(OPEN){fan();fitBoards()}});addEventListener('hashchange',()=>{if(location.hash!=='#play-table')hide();else if(!OPEN)resume()})}
window.MBTable={init,setup,lang(){if(G)G.dirty();setup();render()},state:()=>G&&G.s,ask:()=>A&&A.q.t,sound:SFX};
})();
