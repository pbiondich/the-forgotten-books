import ts from 'typescript';import fs from 'fs';
const dir=new URL('../../../src/',import.meta.url).pathname;const out=[];
for(const f of fs.readdirSync(dir).filter(f=>f.endsWith('.ts')&&!f.endsWith('.d.ts'))){
 const s=ts.createSourceFile(f,fs.readFileSync(dir+f,'utf8'),99,true);
 const rec=(n,t)=>{const p=s.getLineAndCharacterOfPosition(n.getStart());out.push({f,line:p.line+1,pos:n.getStart(),end:n.end,t,k:ts.SyntaxKind[n.parent.kind]})};
 const v=n=>{if(ts.isImportDeclaration(n)||ts.isExportDeclaration(n)||ts.isTypeNode(n))return;
  if(ts.isStringLiteral(n)||ts.isNoSubstitutionTemplateLiteral(n))rec(n,n.text);
  else if(ts.isTemplateExpression(n))rec(n,n.getText().slice(1,-1));
  ts.forEachChild(n,v)};v(s)}
fs.writeFileSync('all.json',JSON.stringify(out));
const by={};for(const o of out){const b=by[o.f]??={n:0,sp:0,w:0};b.n++;if(/[a-z] /i.test(o.t)&&o.t.length<3000){b.sp++;b.w+=o.t.split(/\s+/).length}}
console.table(by)
