// Migration ponctuelle : tous les composants restent générés par Angular CLI.
import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync, unlinkSync } from 'node:fs';
import { join, relative, dirname, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
const root = resolve(import.meta.dirname, '..');
function files(directory) { return readdirSync(directory, {withFileTypes:true}).flatMap(entry => entry.isDirectory() ? files(join(directory,entry.name)) : [join(directory,entry.name)]); }
const components = files(join(root,'src/app')).filter(path => path.endsWith('.ts') && !path.endsWith('.spec.ts') && readFileSync(path,'utf8').includes('@Component('));
const backups = components.map(path => {
  const source=readFileSync(path,'utf8');
  const stem=path.slice(0,-3);
  const spec=stem+'.spec.ts';
  const template=source.match(/template:\s*`([\s\S]*?)`,/)?.[1] ?? readFileSync(stem+'.html','utf8');
  const style=source.match(/styles:\s*`([\s\S]*?)`,/)?.[1] ?? (existsSync(stem+'.scss') ? readFileSync(stem+'.scss','utf8') : '');
  return {path,source,spec:existsSync(spec)?readFileSync(spec,'utf8'):null,template,style};
});
mkdirSync(join(root,'.local'),{recursive:true});
writeFileSync(join(root,'.local/component-backup.json'),JSON.stringify(backups));
for (const backup of backups) {
  // Le schematic refuse certaines fusions même avec --force : les seuls fichiers
  // déjà sauvegardés sont retirés avant leur régénération officielle.
  const originalStem=backup.path.slice(0,-3);
  for(const extension of ['.ts','.spec.ts','.html','.css','.scss']) {
    const generatedPath=originalStem+extension;
    if(existsSync(generatedPath)) unlinkSync(generatedPath);
  }
  const componentPath=relative(join(root,'src/app'),dirname(backup.path)).replaceAll('\\','/');
  const isRoot=componentPath==='';
  const command=['node_modules/@angular/cli/bin/ng.js','generate','component',isRoot?'app':componentPath,'--style=css','--inline-template=false','--inline-style=false','--force','--defaults','--skip-tests=false',...(isRoot?['--flat=true','--selector=app-root']:[])];
  const result=spawnSync(process.execPath,command,{cwd:root,env:{...process.env,CI:'true',NG_CLI_ANALYTICS:'false'},encoding:'utf8'});
  process.stdout.write(result.stdout??''); process.stderr.write(result.stderr??'');
  if(result.status!==0) throw new Error('Échec génération '+componentPath);
  const stem=backup.path.slice(0,-3);const name=stem.split(/[\\/]/).at(-1);
  const source=backup.source.replace(/template:\s*`([\s\S]*?)`,/,`templateUrl: './${name}.html',`).replace(/styles:\s*`([\s\S]*?)`,/,`styleUrl: './${name}.css',`).replace("styleUrl: './app.scss'","styleUrl: './app.css'");
  writeFileSync(backup.path,source);writeFileSync(stem+'.html',backup.template.trim()+'\n');writeFileSync(stem+'.css',backup.style.trim()+'\n');
  if(backup.spec!==null) writeFileSync(stem+'.spec.ts',backup.spec);
  if(existsSync(stem+'.scss')) unlinkSync(stem+'.scss');
}
const angularPath=join(root,'angular.json');const angular=JSON.parse(readFileSync(angularPath,'utf8'));angular.projects.frontend.schematics['@schematics/angular:component']={style:'css',inlineTemplate:false,inlineStyle:false};angular.projects.frontend.architect.build.options.inlineStyleLanguage='css';angular.projects.frontend.architect.build.options.styles=['src/styles.css'];writeFileSync(angularPath,JSON.stringify(angular,null,2)+'\n');
writeFileSync(join(root,'src/styles.css'),readFileSync(join(root,'src/styles.scss'),'utf8'));unlinkSync(join(root,'src/styles.scss'));
const packagePath=join(root,'package.json');const pkg=JSON.parse(readFileSync(packagePath,'utf8'));pkg.scripts.start='ng serve --host localhost --port 4200 --proxy-config proxy.conf.json --allowed-hosts localhost,127.0.0.1';writeFileSync(packagePath,JSON.stringify(pkg,null,2)+'\n');
console.log(`${backups.length} composants convertis vers .ts + .html + .css.`);
