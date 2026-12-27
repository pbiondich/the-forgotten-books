import fs from 'fs';import {entries,unknown} from './lib.mjs';import {SECTIONS} from './sections.mjs';
const LOW=new Set('north east south west northeast northwest southeast southwest gold iron brass copper ruby agate sapphire townsperson merchant demon sorcerer diamonds hearts clubs spades ace jack queen king strength agility stamina charisma intelligence night dawn day dusk storm rain wait stop wear wield'.split(' '));
export function candidate(e){const t=e.raw.replace(/^[`'"]|[`'"]$/g,'');
 if(e.cmp||!/[A-Za-z]/.test(t))return false;
 if(/^#[0-9a-f]+$/i.test(t)||t.length>2500&&!/ /.test(t)||/^[A-Za-z0-9+\/=]{60,}$/.test(t))return false;
 if(/gl_Position|gl_Frag|vec[234]|uniform |float |#include|transformed|uv0|px\b.*(sans|serif)|px \"|:not\(|\[data-|rotate\(|scale\(|translate|brightness\(|saturate|cubic-bezier|^width:|^left:|^margin|background-position|^color:|prefers-reduced|pointer: |max-width: |^art\/|^data\/|^http|^\.|^#/.test(t))return false;
 if(e.path.some(p=>['cls','k','key','grid','bits','map','floor','rooms','walk'].includes(p)&&e.path.at(-1)===p))return false;
 if(/^(Escape|Enter|Arrow\w*|Home|End|Tab|Backspace|BUTTON|A|I)$/.test(t)&&!e.path.length)return false;
 if(/^[a-z0-9_:.#\/-]+$/i.test(t)&&!/^[A-Z][a-z]/.test(t))return LOW.has(t);
 return true}

const V=process.argv.includes('-v');
const files=[...new Set(SECTIONS.flatMap(s=>s.from.map(x=>x.f.replace(/:.*/,'').replace(/\.ts$/,''))))].filter(f=>f!=='html');
const data=f=>['data','data2','words','citadel-data','dungeon-data'].includes(f);
import {SKIP,wordsUsed} from './skip.mjs';
const all=[],dropped=[];for(const f of files)for(const e of entries(f+'.ts')){
 e.base=f;
 if(data(f)){const p=e.path,t=e.raw.slice(1,-1);let tag=null;
  if(f==='data'){if(p.includes('mesron'))tag='mesron';else if(p.includes('elfron'))tag='elfron';else if(p.includes('moral'))continue;else if(p.includes('hints'))tag='hints';else if(p.includes('monsters')&&p.at(-1)==='name')tag='monsters';else if(p.at(-1)==='name')tag='name'}
  else if(f==='data2'||f==='citadel-data'){if(p.at(-1)==='name')tag='name'}
  else if(f==='dungeon-data'){tag=p.includes('names')?'names':/ /.test(t)?'words':null}
  else if(p[0]==='WORDS')tag=p[1];else if(p[0]==='TOMB_CREATURES')tag='beasts';
  if(!tag)continue;e.tag=tag;
  const idx=e.node.parent.elements?.indexOf(e.node);e.idx=idx;
  if((tag==='mesron'||tag==='elfron')&&idx===0)continue;
  if(f==='words'&&tag!=='beasts'&&!wordsUsed.includes(tag+':'+idx))continue;
 }else if(!candidate(e)||SKIP(e))continue;
 e.t=e.text();if(/\{\?/.test(e.t)||!/[A-Za-z]/.test(e.t.replace(/\{(?!maybe:)[^{}|]*\}/g,'').replace(/maybe:/g,''))){dropped.push(e);continue}all.push(e)}
const secs=SECTIONS.map(s=>({...s,items:[]}));const lost=[];
for(const e of all){const S=secs.find(s=>s.from.some(x=>{const [n,tag]=x.f.replace(/\.ts$/,'').split(':');return n===e.base&&(tag?tag===e.tag:!e.tag)&&e.line>=x.a&&e.line<=x.b}));
 if(!S){lost.push(e);continue}
 const o=S.from.findIndex(x=>{const [n,tag]=x.f.replace(/\.ts$/,'').split(':');return n===e.base&&(!tag||tag===e.tag)&&e.line>=x.a&&e.line<=x.b});S.items.push({...e,o})}
for(const S of secs)S.items.sort((a,b)=>a.o-b.o||a.pos-b.pos);
// page shell
const html=fs.readFileSync(process.env.HTML||new URL('../../../web/index.html',import.meta.url).pathname,'utf8');
{const S=secs.find(s=>s.code==='PAGE');for(const m of html.matchAll(/(?:aria-label|alt|title)="([^"]+)"|<(?:title|p)>([^<]+)</g))S.items.push({f:'index.html',pos:m.index,end:m.index+m[0].length,raw:m[0],t:m[1]??m[2],base:'html'})}
// merge duplicates
const seen=new Map(),ids=new Map();
const TOP=['NAME','THING','PLACE','BEAST'];
for(const S of [...secs.filter(s=>TOP.includes(s.code)),...secs.filter(s=>!TOP.includes(s.code))]){let n=0;const keep=[];for(const e of S.items){const key=e.t==='Normal'&&e.base==='menu'?'Normal (size)':e.t,old=seen.get(key);if(old){old.at.push(e);if(S.code==='TASK')keep.push({...e,same:old});continue}
 e.id=`${S.code}-${++n}`;e.at=[e];seen.set(key,e);keep.push(e)}S.items=keep}
for(const e of all)if(e.base==='words'&&e.tag)ids.set(e.tag+':'+e.idx,seen.get(e.t)?.id);
const W=t=>t.replace('Moral the Magician\n\n','').replace(/life\.\s+you cannot/,'life.\nYou cannot').replace(/\{\{W:(\w+):(\d+)\}\}/g,(_, a,b)=>`{text of ${ids.get(a+':'+b)??'??'+a+b}}`);
const NEW=[["As in 1988","Normal"],["Gentler","Casual"]];
export const fin=e=>{let t=W(e.t);return t.trim()===''?t:t};
let out='';for(const S of secs){out+=`\n## ${S.title}\n\n`+(S.note?`*${S.note}*\n\n`:'');for(const e of S.items){if(e.same){out+=`*${e.t}* (same as ${e.same.id})\n\n`;continue}let t=fin(e);for(const [a,b] of NEW)t=t.replaceAll(a,b);
 out+=`\`${e.id}\` `+t.trim().replace(/\r?\n/g,'  \n')+(V?`   <<${e.f}:${e.line}>>`:'')+'\n\n'}}
export {secs,lost,out};
if(lost.length){console.log('UNASSIGNED');for(const e of lost)console.log(e.f+':'+e.line+'|'+e.t.slice(0,200))}
fs.writeFileSync('body.md',out);console.log(secs.map(s=>s.code+' '+s.items.length).join(', '));
console.log('unknown left:',[...out.matchAll(/\{\?[^}]*\?\}?|\?\?\w+/g)].map(m=>m[0]).join('\n'))

if(process.argv.includes('-d'))for(const e of dropped)console.log('DROP',e.f+':'+e.line+'|'+e.t.slice(0,160));
if(process.argv.includes('-c')){ // coverage: literals no entry holds
 const span={};for(const S of secs)for(const e of S.items)for(const a of (e.same?[]:e.at))(span[a.f]??=[]).push([a.pos,a.end]);
 const raw=JSON.parse(fs.readFileSync('all.json'));for(const o of raw){let t=o.t.replace(/\s+/g,' ');if(!/[A-Za-z]{2}/.test(t)||t.length>1500)continue;
 if(!/^[A-Z][a-z]|[a-z] [a-z]/i.test(t)||/^[a-z0-9_:.#\/-]+$/.test(t))continue;if((span[o.f]??[]).some(([a,b])=>o.pos>=a&&o.end<=b))continue;
 if(/#include|vec[234]|uniform|px |rgba?\(|hsl|:not\(|data-k|translate\(|scale\(|brightness|gl_/.test(t))continue;console.log('MISS',o.f+':'+o.line+'|'+t.slice(0,150))}}

if(process.argv.includes('-w')){
 const COMMIT=process.env.COMMIT,n=secs.reduce((a,S)=>a+S.items.filter(e=>!e.same).length,0),words=out.replace(/`[A-Z]+-\d+`/g,'').split(/\s+/).length;
 const head=`# The Book of Landor: all the text in the game

Every piece of text in the game, ${n.toLocaleString('en')} entries, in roughly the order a player meets them. Names come near the end.

**How to edit**

- Change the words after each code and leave the code itself, such as \`TASK-9\`. The code says where the words belong.
- Text in {curly brackets} is filled in by the game. {number} or {hero} becomes the real thing. Move or remove brackets freely, and keep their wording.
- {this | that} means the game shows one or the other. {maybe: words} means those words appear only sometimes. The words inside both can be edited.
- (s) means the game adds an s when there is more than one.
- Text used in several places is listed once, and your edit changes it everywhere. To change it in one place only, add a note.
- To cut something, delete its words and leave the code. For a comment to Claude, write it in <<double angle brackets>>.

The title lettering is part of the paintings, so it isn't here. Single key names, such as Space, are left out too.

**Contents**

${secs.map(S=>`- ${S.title} (\`${S.code}\`, ${S.items.filter(e=>!e.same).length})`).join('\n')}
`;
 const O=process.env.OUT;fs.mkdirSync(O+'',{recursive:true});const full=head+out;
 fs.writeFileSync(O+'/book-of-landor-text.md',full);fs.writeFileSync(O+'/text-as-sent.md',full);
 const map={commit:COMMIT,note:'Each code in book-of-landor-text.md, with every literal in src/ (or web/index.html) that holds it, verbatim. Diff the edited file against text-as-sent.md, then change these literals by their raw text, since line numbers move. Entries under "same" were shown as repeated titles.',entries:Object.fromEntries(secs.flatMap(S=>S.items.filter(e=>!e.same).map(e=>[e.id,e.at.map(a=>({file:a.f==='index.html'?'web/index.html':'src/'+a.f,line:a.line,raw:a.raw}))])))};
 fs.writeFileSync(O+'/source-map.json',JSON.stringify(map,null,1));console.log(n,words)}
