import {readFileSync,writeFileSync,readdirSync} from 'node:fs';
import {join,resolve} from 'node:path';
const root=resolve(import.meta.dirname,'../src/app');
function files(directory){return readdirSync(directory,{withFileTypes:true}).flatMap(entry=>entry.isDirectory()?files(join(directory,entry.name)):[join(directory,entry.name)]);}
const names={
 'font-size:30px':'section-title',
 'font-size:48px':'order-title',
 'margin:0 0 10px':'order-item-title',
 'margin-top:35px':'subsection',
 'margin-top:20px':'spaced-content',
 'margin-top:15px':'cancel-action',
 'margin-top:25px':'page-title',
 'margin-bottom:20px':'default-address',
 'max-width:620px':'profile-panel',
 'max-width:300px':'status-filter',
 'max-width:750px;margin:30px auto':'payment-panel',
 'margin-top:25px;font-size:48px':'payment-title',
 'justify-content:center;margin-top:30px':'payment-actions',
 'display:flex;gap:15px;align-items:start;cursor:pointer':'address-choice',
 'width:auto;min-height:auto;margin-top:3px':'address-radio',
 'line-height:1.8':'address-lines',
 'margin:5px 0 25px':'address-toggle',
 'font-size:10px;margin-top:18px':'payment-note',
 'font-size:10px;margin-top:8px':'password-help',
 'margin-top:30px;font-size:10px':'demo-note',
 'cursor:pointer;font-size:16px;font-family:Georgia,serif':'category-heading',
 'cursor:pointer':'expand-heading',
 'margin:18px 0 0':'stock-summary',
 'max-width:760px;margin:auto':'information-content',
 'font-size:30px;margin-top:40px':'information-subtitle',
 'padding-top:0':'collection-section',
 'display:block':'visible-content',
};
let total=0;
for(const path of files(root).filter(path=>path.endsWith('.html'))){
 let html=readFileSync(path,'utf8');let css=readFileSync(path.replace(/\.html$/,'.css'),'utf8');const emitted=new Set();
 html=html.replace(/<[^>]+>/g,tag=>{
   const style=tag.match(/\sstyle="([^"]*)"/);if(!style)return tag;
   const declarations=style[1];const name=names[declarations];
   if(!name)throw new Error('Nom CSS sémantique manquant : '+path+' — '+declarations);
   if(!emitted.has(name)){css+='\n.'+name+' { '+declarations+'; }\n';emitted.add(name);}
   const without=tag.replace(style[0],'');total++;
   return /\sclass="[^"]*"/.test(without)?without.replace(/\sclass="([^"]*)"/,(_match,classes)=>` class="${classes} ${name}"`):without.replace(/^(<[^\s>]+)/,`$1 class="${name}"`);
 });
 writeFileSync(path,html);writeFileSync(path.replace(/\.html$/,'.css'),css);
}
console.log(total+' styles statiques déplacés dans les CSS des composants.');
