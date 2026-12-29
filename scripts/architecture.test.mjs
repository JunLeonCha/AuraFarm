import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { basename, dirname, relative, resolve, sep } from 'node:path';
import { root } from './process.mjs';

const backendRequire = createRequire(resolve(root, 'backend/package.json'));
const ts = backendRequire('typescript');
const domainDir = resolve(root, 'backend/src/domain');

function sourceFiles(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const file = resolve(directory, entry.name);
    return entry.isDirectory() ? sourceFiles(file) : entry.name.endsWith('.ts') && !entry.name.endsWith('.spec.ts') ? [file] : [];
  });
}

function imports(file) {
  const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
  const modules = [];
  function visit(node) {
    if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier && ts.isStringLiteralLike(node.moduleSpecifier)) modules.push(node.moduleSpecifier.text);
    if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument) && ts.isStringLiteralLike(node.argument.literal)) modules.push(node.argument.literal.text);
    if (ts.isCallExpression(node) && (node.expression.kind === ts.SyntaxKind.ImportKeyword || node.expression.getText(source) === 'require')) {
      assert.ok(node.arguments.length === 1 && ts.isStringLiteralLike(node.arguments[0]), `${relative(root, file)} : import dynamique non analysable`);
      modules.push(node.arguments[0].text);
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
  return modules;
}

test('le domaine ne dépend ni des frameworks, ni des adaptateurs, ni des ports applicatifs', () => {
  const files = sourceFiles(domainDir);
  assert.ok(files.length > 0, 'Le domaine doit contenir des règles métier réelles.');
  for (const file of files) for (const module of imports(file)) {
    assert.ok(module.startsWith('.'), `${relative(root, file)} importe une dépendance externe : ${module}`);
    const target = resolve(dirname(file), module);
    assert.ok(target.startsWith(domainDir + sep), `${relative(root, file)} sort du domaine : ${module}`);
  }
});

test('les ports de commande et paiement ignorent NestJS, Prisma et les adaptateurs concrets', () => {
  for (const name of ['order-store.ts', 'payment-gateway.ts']) {
    const file = resolve(root, 'backend/src/application', name);
    assert.ok(existsSync(file), `Le port ${name} est obligatoire.`);
    for (const module of imports(file)) {
      assert.doesNotMatch(module, /@nestjs|@prisma|prisma|generated|(?:^|\/)modules(?:\/|$)|infrastructure/i, `${name} dépend d'une implémentation : ${module}`);
      if (module.startsWith('.')) {
        const target = resolve(dirname(file), module);
        const srcDir = resolve(root, 'backend/src');
        assert.ok(target.startsWith(resolve(srcDir, 'domain') + sep) || target.startsWith(resolve(srcDir, 'application') + sep), `${name} importe hors domaine/application : ${module}`);
      }
    }
  }
});

test('chaque composant Angular sépare TypeScript, template HTML et styles CSS', () => {
  let componentCount = 0;
  for (const file of sourceFiles(resolve(root, 'frontend/src'))) {
    const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
    const visit = node => {
      if (ts.isClassDeclaration(node)) {
        for (const decorator of ts.getDecorators(node) || []) {
          const call = decorator.expression;
          if (!ts.isCallExpression(call) || !/(?:^|\.)Component$/.test(call.expression.getText(source))) continue;
          componentCount++;
          const metadata = call.arguments[0];
          assert.ok(metadata && ts.isObjectLiteralExpression(metadata), `${relative(root, file)} : métadonnées @Component non analysables`);
          const properties = new Map(metadata.properties.filter(ts.isPropertyAssignment).map(property => [property.name.getText(source).replace(/^['"]|['"]$/g, ''), property.initializer]));
          assert.ok(!properties.has('template'), `${relative(root, file)} contient un template inline`);
          assert.ok(!properties.has('styles'), `${relative(root, file)} contient des styles inline`);
          const stem = basename(file, '.ts');
          const template = properties.get('templateUrl');
          assert.ok(template && ts.isStringLiteralLike(template) && template.text === `./${stem}.html`, `${relative(root, file)} doit référencer ./${stem}.html`);
          const style = properties.get('styleUrl');
          const styles = properties.get('styleUrls');
          const urls = style && ts.isStringLiteralLike(style) ? [style.text] : styles && ts.isArrayLiteralExpression(styles) ? styles.elements.filter(ts.isStringLiteralLike).map(item => item.text) : [];
          assert.deepEqual(urls, [`./${stem}.css`], `${relative(root, file)} doit référencer uniquement ./${stem}.css`);
          assert.ok(existsSync(resolve(dirname(file), `${stem}.html`)), `${stem}.html manque`);
          assert.ok(existsSync(resolve(dirname(file), `${stem}.css`)), `${stem}.css manque`);
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(source);
  }
  assert.ok(componentCount > 0, 'Aucun composant Angular trouvé.');
});

test('Angular CLI génère par défaut les composants avec HTML et CSS externes', () => {
  const configuration = JSON.parse(readFileSync(resolve(root, 'frontend/angular.json'), 'utf8'));
  const globalDefaults = configuration.schematics?.['@schematics/angular:component'] || {};
  assert.ok(Object.keys(configuration.projects || {}).length > 0, 'Aucun projet Angular déclaré.');
  for (const [name, project] of Object.entries(configuration.projects || {})) {
    const defaults = { ...globalDefaults, ...project.schematics?.['@schematics/angular:component'] };
    assert.equal(defaults.style, 'css', `${name} doit générer du CSS`);
    assert.equal(defaults.inlineTemplate, false, `${name} doit générer un template externe`);
    assert.equal(defaults.inlineStyle, false, `${name} doit générer un fichier de styles externe`);
  }
});
