import {readFileSync,writeFileSync,readdirSync} from 'node:fs';
import {join,relative,dirname,resolve} from 'node:path';
const root=resolve(import.meta.dirname,'..');
function files(directory){return readdirSync(directory,{withFileTypes:true}).flatMap(entry=>entry.isDirectory()?files(join(directory,entry.name)):[join(directory,entry.name)]);}
for(const path of files(join(root,'src/app')).filter(path=>path.endsWith('.spec.ts'))){
 const source=readFileSync(path,'utf8');
 if(!source.includes('ComponentFixture')&& !path.endsWith('app.spec.ts'))continue;
 const component=source.match(/import \{ (\w+) \} from '(\.\/[^']+)';/)?.slice(1);
 if(!component)continue;
 const helper=relative(dirname(path),join(root,'src/testing')).replaceAll('\\','/');
 const [name,module]=component;
 const card=name==='ProductCard';
 writeFileSync(path,`import { TestBed } from '@angular/core/testing';\nimport { ${name} } from '${module}';\nimport { testDoubles${card?', sampleProduct':''} } from '${helper.startsWith('.')?helper:'./'+helper}';\n\ndescribe('${name}',()=>{\n  it('affiche un état accessible sans erreur',async()=>{\n    const doubles=testDoubles();\n    await TestBed.configureTestingModule({imports:[${name}],providers:doubles.providers}).compileComponents();\n    const fixture=TestBed.createComponent(${name});\n    ${card?"fixture.componentRef.setInput('product',sampleProduct);":''}\n    await fixture.whenStable();\n    expect(fixture.componentInstance).toBeTruthy();\n    expect(fixture.nativeElement.textContent.trim().length).toBeGreaterThan(0);\n  });\n});\n`);
}
