export const wordsUsed=['fortress:7','fortress:8','fortress:6','fortress:4','fortress:1','fortress:9','fortress:2','fortress:3','cathedral:0','cathedral:1','cathedral:10','cathedral:2','cathedral:3',...[20,21,19,10,24,17,18,22,23,15,16,12,11,25,13,14].map(i=>'rivercrestTomb:'+i),'twilightTomb:10','twilightTomb:11'];
export const SKIP=e=>{const t=e.raw.replace(/^[`'"]|[`'"]$/g,'');
 // class names, keys and other code
 if(e.parent==='CallExpression'&&/^(cz-|btn |leaf |row |face |quiet |pill |mug |bust |stack |folds|booth |ware |meter |bar |on calm|words |tome |sheet |task )/.test(t))return true;

 const at=(f,l,...xs)=>e.f===f+'.ts'&&(l===0||e.line===l)&&xs.includes(t);
 if(/^(cz-|btn |words |on calm|sheet )/.test(t))return true;
 if(e.f==='rumours.ts'&&/^(copper|agate)$/.test(t)||e.f==='rumours.ts'&&e.line===35||/^old\$/.test(t))return true;
 if(e.f==='dungeon.ts'&&/^(strength|agility|stamina|intelligence)$/.test(t))return true;
 if(['prologue.ts'].includes(e.f)&&t==='dawn'||e.f==='light.ts'&&e.line>100)return true;
 if(e.f==='ui.ts'&&/^(day|dusk|dawn|night|storm|rain)$/.test(t))return true;
 if(at('ui',251,'The')||at('ui',311,'The')||at('game',658,'The ','the ')||at('game',289,'The','the')||at('game',674,'the ')||e.f==='game.ts'&&e.line===676||at('places',178,'He turns','\\nHe turns','\\nThere')||at('rules',13)||e.f==='rules.ts'&&e.line===13)return true;
 if(e.f==='ui.ts'&&(e.line===1170&&/^keeper/.test(t)||e.line===213&&/old/.test(t)||e.line>=1095&&/^Arrow/.test(t)||/^(foe\$|inred|under\$|castdark)/.test(t)))return true;
 if(e.f==='relics.ts'&&/^relic\$/.test(t)||e.f==='finale.ts'&&/^w\$/.test(t)||/^(LB RB|LT RT)$/.test(t))return true;
 if(/^page\$/.test(t))return true;
 return false};
