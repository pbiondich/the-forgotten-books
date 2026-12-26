import ts from 'typescript';import fs from 'fs';
export const dir=process.env.SRC||new URL('../../../src/',import.meta.url).pathname;
const K=ts.SyntaxKind;
export const unknown=new Map();
import {NAMES} from './names.mjs';
let curFile='',src;
const isStr=n=>ts.isStringLiteral(n)||ts.isNoSubstitutionTemplateLiteral(n);
const hasStr=n=>{let y=false;const v=m=>{if((isStr(m)||ts.isTemplateHead(m)||ts.isTemplateMiddle(m)||ts.isTemplateTail(m))&&/[A-Za-z]/.test(m.text))y=true;if(!y)ts.forEachChild(m,v)};v(n);return y};
const alt=(...xs)=>{xs=xs.flatMap(x=>/^\{(?!maybe:)[^{}]*\|[^{}]*\}$/.test(x)?x.slice(1,-1).split(' | '):[x]);const y=xs.filter(x=>x!=='');return y.length===1&&xs.length>1?`{maybe:${/^\s/.test(y[0])?'':' '}${y[0]}}`:'{'+xs.join(' | ')+'}'};
function wordsRef(n){const t=n.getText();let m=t.match(/^WORDS\.(\w+)\[(\d+)\]/);if(!m){m=t.match(/^W\[(\d+)\]/);if(m)m=[0,curFile==='fortress.ts'?'fortress':'rivercrestTomb',m[1]]}return m?`{{W:${m[1]}:${m[2]}}}`:null}
export function rs(n){
 if(isStr(n))return n.text;
 if(ts.isParenthesizedExpression(n)||ts.isAsExpression(n)||ts.isNonNullExpression(n))return rs(n.expression);
 if(ts.isTemplateExpression(n))return n.head.text+n.templateSpans.map(s=>rs(s.expression)+s.literal.text).join('');
 if(ts.isConditionalExpression(n)&&(strish(n.whenTrue)||strish(n.whenFalse)))return alt(rs(n.whenTrue),rs(n.whenFalse));
 if(ts.isBinaryExpression(n)){const o=n.operatorToken.kind;
  if(o===K.PlusToken&&(hasStr(n.left)||hasStr(n.right)))return rs(n.left)+rs(n.right);
  if(o===K.AmpersandAmpersandToken&&hasStr(n.right))return alt(rs(n.right),'');
  if((o===K.BarBarToken||o===K.QuestionQuestionToken)&&hasStr(n.right))return alt(rs(n.left),rs(n.right));}
 if(ts.isElementAccessExpression(n)){let e=n.expression;while(ts.isParenthesizedExpression(e)||ts.isAsExpression(e))e=e.expression;
  if(ts.isArrayLiteralExpression(e)&&hasStr(e))return alt(...e.elements.map(rs));
  if(ts.isObjectLiteralExpression(e)&&hasStr(e))return alt(...e.properties.map(p=>rs(p.initializer)));}
 const w=wordsRef(n);if(w)return w;
 const t=n.getText().replace(/\s+/g,' ');
 if(ts.isCallExpression(n)){const f=n.expression.getText();
  if((f==='R.count'||f==='count')&&n.arguments[1]&&isStr(n.arguments[1]))return `{number} ${n.arguments[1].text}(s)`;
  if((f==='R.count'||f==='count'))return `{number}`;
  if(f==='tidy')return rs(n.arguments[0]);
  if(f==='num'&&NAMES(curFile,t)===undefined)return rs(n.arguments[0]);
  if(f.endsWith('.toLocaleString')&&NAMES(curFile,t)===undefined)return rs(n.expression.expression);
  if(f.endsWith('.replace')&&(wordsRef(n.expression.expression)||/^LANDS/.test(t)))return rs(n.expression.expression);
 }
 const v=NAMES(curFile,t,src.getLineAndCharacterOfPosition(n.getStart()).line+1);if(v!==undefined)return v===''?'':v.startsWith('=')?v.slice(1):`{${v}}`;
 unknown.set(`${curFile}:${t}`,src.getLineAndCharacterOfPosition(n.getStart()).line+1);return `{?${t}?}`;
}
const strish=n=>{if(hasStr(n))return true;if(ts.isParenthesizedExpression(n))return strish(n.expression);return ts.isTemplateExpression(n)||!!wordsRef(n)||ts.isBinaryExpression(n)&&n.operatorToken.kind===K.PlusToken&&(isStr(n.left)||isStr(n.right))};
const joins=p=>ts.isParenthesizedExpression(p)||ts.isAsExpression(p)||ts.isTemplateSpan(p)||ts.isTemplateExpression(p)||ts.isConditionalExpression(p)||ts.isBinaryExpression(p)&&[K.PlusToken,K.AmpersandAmpersandToken,K.BarBarToken,K.QuestionQuestionToken].includes(p.operatorToken.kind);
export function entries(f){
 curFile=f;src=ts.createSourceFile(f,fs.readFileSync(dir+f,'utf8'),99,true);const out=[];
 const path=n=>{const p=[];for(let x=n.parent;x;x=x.parent)if(ts.isPropertyAssignment(x))p.unshift(x.name.getText().replace(/["']/g,''));else if(ts.isVariableDeclaration(x))p.unshift(x.name.getText());return p};
 const line=p=>src.getLineAndCharacterOfPosition(p).line+1;
 // outermost text node containing a literal: a template or + chain; bare conditionals split into their arms
 const v=n=>{
  if(ts.isImportDeclaration(n)||ts.isExportDeclaration(n)||ts.isTypeNode(n)||ts.isLiteralTypeNode(n))return;
  if(ts.isPropertyAssignment(n)){v(n.initializer);return}
  const plus=ts.isBinaryExpression(n)&&n.operatorToken.kind===K.PlusToken&&hasStr(n);
  if(isStr(n)||ts.isTemplateExpression(n)||plus){
   out.push({f,line:line(n.getStart()),pos:n.getStart(),end:n.end,raw:n.getText(),node:n,path:path(n),parent:K[n.parent.kind],
     cmp:ts.isBinaryExpression(n.parent)&&/Equals/.test(K[n.parent.operatorToken.kind])||ts.isCaseClause(n.parent),
     text:()=>{curFile=f;src=n.getSourceFile();return rs(n)}});return}
  ts.forEachChild(n,v)};
 v(src);return out}
