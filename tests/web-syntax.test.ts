import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

// As telas (web/*.js) e o pacote final não passam por compilador: um erro de sintaxe só aparecia ao abrir o app no navegador
// (tela travada em "Carregando..."). Estes testes pegam isso antes de publicar.

test('HARD: todo arquivo de tela em web/ tem sintaxe válida', () => {
  const bad: string[] = [];
  for (const f of readdirSync('web').filter((n) => n.endsWith('.js'))) {
    const r = spawnSync(process.execPath, ['--check', '--input-type=module'], { input: readFileSync(join('web', f)), encoding: 'utf8' });
    if (r.status !== 0) bad.push(`${f}: ${r.stderr.split('\n').find((l) => /Error/.test(l)) ?? 'erro'}`);
  }
  assert.deepEqual(bad, []);
});

test('HARD: o pacote final (dist/app.js) montado pelo build tem sintaxe válida', () => {
  const build = spawnSync(process.execPath, ['scripts/build.mjs'], { encoding: 'utf8' });
  assert.equal(build.status, 0, build.stderr);
  const r = spawnSync(process.execPath, ['--check', 'dist/app.js'], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
});

// A publicação no GitHub Pages descarta arquivos e pastas que começam com ponto. Um só arquivo da lista dando 404 faz o
// navegador descartar a instalação inteira, e o app deixa de abrir sem internet. Usa o dist/ gerado pelo teste acima.
test('HARD: a lista de arquivos do modo sem internet só tem o que a publicação entrega', () => {
  const list = /const APP_FILES = (\[.*?\]);/.exec(readFileSync('dist/sw.js', 'utf8'))?.[1];
  assert.ok(list, 'lista não encontrada em dist/sw.js');
  const files = JSON.parse(list) as string[];
  assert.deepEqual(files.filter((f) => /(^|\/)\./.test(f)), [], 'arquivo com ponto não é publicado');
  assert.deepEqual(files.filter((f) => !existsSync(join('dist', f))), [], 'arquivo da lista não existe');
  for (const f of ['index.html', 'app.js', 'styles.css', 'components.css', 'guard.js', 'vendor/sql-wasm.js', 'vendor/sql-wasm.wasm']) assert.ok(files.includes(f), `falta ${f}`);
});

test('HARD: o app procura versão nova assim que abre, e não só ao voltar de outro app', () => {
  const app = readFileSync('web/app.js', 'utf8');
  const lines = app.split(/\r?\n/).map((l) => l.trim());
  const i = lines.findIndex((l) => l.startsWith('setInterval(check,'));
  assert.ok(i > 0 && lines[i + 1]?.startsWith('check();'), 'depois do setInterval deve haver uma chamada imediata de check()');
});

test('HARD: a pessoa é avisada quando o app não consegue ser guardado para uso sem internet', () => {
  const app = readFileSync('web/app.js', 'utf8');
  assert.match(readFileSync('web/index.html', 'utf8'), /id="offline"[^>]*role="alert"[^>]*hidden/);
  assert.match(app, /'serviceWorker' in navigator\)\) \{ offlineProblem\(true\)/, 'navegador sem suporte');
  assert.match(app, /state === 'redundant' && !reg\.active\) offlineProblem\(true\)/, 'instalação descartada');
  assert.match(app, /if \(!old\?\.active\) offlineProblem\(true\)/, 'registro recusado');
});

test('HARD: a página de privacidade cita todo serviço de fora que o app usa e pode ser aberta pelo app', () => {
  const page = readFileSync('web/privacidade.html', 'utf8');
  const csp = /content="(default-src 'self'[^"]*)"/.exec(readFileSync('web/index.html', 'utf8'))?.[1] ?? '';
  const nomes: Record<string, RegExp> = { 'api.open-meteo.com': /Open-Meteo/, 'tile.openstreetmap.org': /OpenStreetMap/ };
  const hosts = [...csp.matchAll(/https:\/\/([^\s;]+)/g)].map((m) => m[1] as string);
  assert.equal(hosts.length, 2);
  for (const host of hosts) assert.match(page, nomes[host] ?? /servico-novo-nao-citado/, `${host} não está na página de privacidade`);
  assert.match(page, /default-src 'none'/);
  assert.match(readFileSync('web/ui.js', 'utf8'), /href: 'privacidade\.html'/);
  assert.ok(existsSync('dist/privacidade.html'));
});

test('HARD: a barra lateral vazia (tela de boas-vindas) não deixa um quadro sobrando no computador', () => {
  const css = readFileSync('web/styles.css', 'utf8');
  assert.match(css, /\.dock:empty\s*\{\s*display:\s*none/);
  assert.match(css, /\.shell:has\(> \.dock:empty\)\s*\{\s*grid-template-columns:\s*minmax\(0,\s*1fr\)/);
});
