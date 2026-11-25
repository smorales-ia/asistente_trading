#!/usr/bin/env node
// verificar-brain.mjs — verificador del «brain» (CLAUDE.md, docs/brain, bitácora). Sin dependencias.
//
// Uso:  pnpm brain:check   (= node scripts/brain/verificar-brain.mjs; DF-011)
//       opciones: [--repo <ruta>] [--hoy AAAA-MM-DD] [--dias N] [--historicos] [--json] [--estricto] [--duplicados]
//       sin --repo revisa el repo donde está este script (dos carpetas arriba), no la carpeta actual;
//       la primera línea de la salida dice qué carpeta y qué rama revisó.
//       --dias N fuerza un umbral único para todas las fechas (sin él: vencimientos por clase, ver (d)).
//       --historicos también avisa fechas viejas en docs/diseno.md y docs/construccion.md (historia).
// Salida: código 0 si no hay ERRORES (los AVISOS no cortan); 1 si hay errores
//         (o avisos, con --estricto); 2 si el propio verificador falla.
//
// Severidad: en archivos VIVOS (CLAUDE.md, docs/brain/** —incluidas las reglas RO de docs/brain/reglas/—
// y agentes) un puntero roto es ERROR; en archivos EXTENDIDOS (diseno, construccion, aprendizajes) es
// AVISO. La bitácora fechada (desde «## Bitácora reciente») es historia: no se revisan sus rutas.
// Reglas RO (desde el 29-oct-2026): se definen en docs/brain/reglas/<tema>.md; se revisan duplicados y
// saltos entre todos los archivos, el orden ascendente dentro de cada uno, las lápidas («retirada»,
// «fundida en RO-yy») y la tabla «movidas» de docs/aprendizajes.md.
// RO en otras ramas (ro-otras-ramas.mjs): una regla nueva (no está en el merge-base con origin/<integración>) cuyo
// número ya define otra rama origin/* o ya está como «propuesta RO-nn» en su registro de aprendizajes es AVISO.
// Lee las ramas origin/* tal como están en el clon: no hace git fetch; sin git o sin ramas, se omite.
// Cerebro de la fábrica (FB-05 · #894): las reglas FA se definen en .fabrica/brain/reglas.md (`- **FA-nn** …`, por tema
// `## `) y las decisiones DF en .fabrica/brain/decisiones/DF-nnn-<slug>.md. Una cita a una FA o DF que no existe es
// ERROR (fa-ref, df-ref), en los archivos de siempre y en los del manifiesto; en un archivo del manifiesto una cita a
// una regla o decisión del proyecto es ERROR (manifiesto-cita), salvo en los exceptuados por ruta (el núcleo de la
// llave y los de EXCEPCIONES_CITAS de scripts/fabrica/cerebro.mjs, más el README del cerebro): ahí, lo que apunta al
// cerebro del proyecto y no existe es AVISO (excepcion-nucleo). La lápida «RO-xx · pasó a FA-yy» cuenta como definida
// (ro-paso si FA-yy no existe) y un tema de reglas.md de más de 150 líneas es AVISO (fa-tema).

import fs from 'node:fs';
import path from 'node:path';

import { EXCEPCIONES_CITAS, esExcepcionCita, lineasCitables } from '../fabrica/cerebro.mjs';
import { leerConfig } from '../fabrica/config.mjs';
import { raizDelScript, textoRama } from './repo-revisado.mjs';
import { roEnOtrasRamas } from './ro-otras-ramas.mjs';

// ───────────────────────── argumentos ─────────────────────────
const args = process.argv.slice(2);
const arg = (n, d) => { const i = args.indexOf(n); return i >= 0 && args[i + 1] ? args[i + 1] : d; };
const flag = (n) => args.includes(n);
const REPO = path.resolve(arg('--repo', raizDelScript(import.meta.url)));
const HOY = new Date(arg('--hoy', new Date().toISOString().slice(0, 10)) + 'T12:00:00Z');
const DIAS_FIJO = args.includes('--dias') ? Number(arg('--dias', '30')) : null; // umbral único opcional
const HISTORICOS = flag('--historicos');
const JSON_OUT = flag('--json');
const ESTRICTO = flag('--estricto');
const DUPLICADOS = flag('--duplicados');
// Ruta de la Spec y fuentes canónicas salen de factory.config.json del repo revisado (AA11 · DF-031).
let CFG;
try { CFG = leerConfig({ raiz: REPO }).config; } catch (e) { console.error(`verificar-brain: ${e.message}`); process.exit(2); }
const SPEC_DIR = CFG.rutas.spec.split('/').slice(0, -1).join('/');

// ───────────────────────── configuración ─────────────────────────
const LIMITES = {
  raiz: { error: 200, aviso: 180 },     // líneas de CLAUDE.md raíz
  carpeta: { error: 40, aviso: 30 },    // líneas de cada CLAUDE.md de carpeta
  agente: { error: 60, aviso: 45 },     // líneas de .claude/agents/*.md
};
const EXCLUIR_DIRS = new Set(['node_modules', '.git', '.next', '.turbo', 'coverage', '.vercel']);
const EXCLUIR_CLAUDE_MD = /^docs\/(_archivo|_backups|_paste|_sync_|_evidencia|_referencias)/;
// Palabras que indican que la línea habla de algo que NO debe existir o que es historia.
const NEGACION = /\b(no existe|no hay|nunca|no crear|sin |prohib|retirad|eliminad|borrad|obsolet|hist[oó]ric|no se crean|ya no|huérfano|huerfano|NO |ni )/i;
const HISTORICO = /hist[oó]ric|hasta v|desde v|→|->|anterior|SUPERSEDED|cambios v|nueva en v|era |antes de|bump|renombr/i;
const TOKENS_POR_CARACTER = 1 / 3.5;
const MESES = { ene: 0, feb: 1, mar: 2, abr: 3, may: 4, jun: 5, jul: 6, ago: 7, sep: 8, set: 8, oct: 9, nov: 10, dic: 11 };
// Etiquetas de versión en prosa → paquete de package.json
const PAQUETES = [
  [/Next\.js\s*\**\s*v?(\d+(?:\.\d+)*)/g, 'next'],
  [/\bReact\s*\**\s*v?(\d+\.\d+(?:\.\d+)*)/g, 'react'],
  [/TypeScript\s*\**\s*v?(\d+(?:\.\d+)*)/g, 'typescript'],
  [/`?vitest`?\s*\**\s*v?(\d+\.\d+(?:\.\d+)*)/gi, 'vitest'],
  [/`?@base-ui\/react`?\s*\**\s*v?(\d+(?:\.\d+)*)/g, '@base-ui/react'],
  [/`?react-hook-form`?\s*\**\s*v?(\d+(?:\.\d+)*)/g, 'react-hook-form'],
  [/`?@hookform\/resolvers`?\s*\**\s*v?(\d+(?:\.\d+)*)/g, '@hookform/resolvers'],
  [/\*\*zod\s+(\d+(?:\.\d+)*)\*\*|\bzod\s+v?(\d+(?:\.\d+)*)/g, 'zod'],
  [/`?sonner`?\s+v?(\d+(?:\.\d+)*)/g, 'sonner'],
  [/`?cmdk`?\s+v?(\d+(?:\.\d+)*)/g, 'cmdk'],
  [/ESLint\s+v?(\d+(?:\.\d+)*)/g, 'eslint'],
  [/`?hono@(\d+(?:\.\d+)*)/g, 'hono'],
];
// Fuentes canónicas de docs/_md citadas en prosa: alias → raíz del nombre de archivo
const ALIAS_MD = CFG.rutas.alias_fuentes.map((a) => [new RegExp(a.patron, 'g'), a.raiz]);
// Artefactos que genera el build dentro de .next (ignorado por git): se nombran sin ruta en las reglas.
const GENERADOS = new Set(['build_id', 'prerender-manifest.json', 'export-marker.json']);
const REGLAS_DIR = 'docs/brain/reglas/';
const COMANDOS_MD = REGLAS_DIR + 'comandos.md';
const PNPM_NATIVOS = new Set(['install', 'i', 'add', 'remove', 'update', 'exec', 'dlx', 'why', 'store', 'approve-builds', 'run', 'outdated', 'list', 'ls', 'audit', 'import', 'prune', 'link', 'unlink', 'create', 'init', 'setup', 'env', 'fetch', 'rebuild', 'patch', 'config', 'self-update']);
// Cerebro de la fábrica y su manifiesto.
const CEREBRO_REGLAS = '.fabrica/brain/reglas.md';
const CEREBRO_DECISIONES = '.fabrica/brain/decisiones';
const CEREBRO_README = '.fabrica/brain/README.md';
const MANIFIESTO_FABRICA = '.fabrica/manifiesto.json';
const MAX_LINEAS_TEMA_FA = 150;
/** Archivos del manifiesto que pueden citar el cerebro del proyecto: ruta (o patrón) → motivo. */
const EXCEPCIONES = { ...EXCEPCIONES_CITAS, [CEREBRO_README]: 'su tabla de equivalencias nombra las reglas y decisiones del proyecto por definición' };
const exceptuado = (r) => esExcepcionCita(r) || r === CEREBRO_README;
const A_CEREBRO_PROYECTO = /docs\/brain\/(decisiones|reglas)\//;

// ───────────────────────── utilidades ─────────────────────────
const hallazgos = [];
const info = {};
const rel = (abs) => path.relative(REPO, abs).split(path.sep).join('/');
const leer = (abs) => fs.readFileSync(abs, 'utf8').replace(/^﻿/, '');
function reportar(sev, regla, archivo, linea, msg) {
  // Un archivo exceptuado (el núcleo, entre otros) sigue citando el cerebro del proyecto: lo que de eso falta en el repo
  // revisado (una copia de la fábrica sin docs/brain/) es AVISO, no ERROR.
  // La cabecera de un agente (entre los dos `---`) también es excepción: la llave no la abre (FB-04).
  const alProyecto = regla === 'ro-ref' || regla === 'adr-ref' || ((regla === 'enlace' || regla === 'ruta') && A_CEREBRO_PROYECTO.test(msg));
  if (sev === 'ERROR' && alProyecto && (exceptuado(archivo) || enCabeceraDeAgente(archivo, linea))) {
    const motivo = exceptuado(archivo) ? EXCEPCIONES[archivo] ?? 'núcleo de la llave de tanda' : 'cabecera de un agente: la llave de tanda no la abre';
    hallazgos.push({ sev: 'AVISO', regla: 'excepcion-nucleo', archivo, linea, msg: `${msg} (archivo exceptuado: ${motivo})` });
    return;
  }
  hallazgos.push({ sev, regla, archivo, linea, msg });
}
/** ¿La línea `n` de `r` está en la cabecera de un agente? (la parte que lineasCitables de cerebro.mjs no cuenta) */
function enCabeceraDeAgente(r, n) {
  if (!/^\.claude\/agents\/[^/]+\.md$/.test(r) || !(n > 0)) return false;
  let texto;
  try { texto = leer(path.join(REPO, r)); } catch { return false; }
  const primera = lineasCitables(r, texto)[0]?.n ?? 1;
  return n < primera;
}

const TODOS = new Set();      // rutas relativas (archivos y carpetas)
const BASENAMES = new Map();  // basename → [rutas]
(function caminar(dirAbs) {
  let ents; try { ents = fs.readdirSync(dirAbs, { withFileTypes: true }); } catch { return; }
  for (const e of ents) {
    if (EXCLUIR_DIRS.has(e.name)) continue;
    const abs = path.join(dirAbs, e.name); const r = rel(abs);
    TODOS.add(r);
    if (e.isDirectory()) { TODOS.add(r + '/'); caminar(abs); }
    else { const b = e.name.toLowerCase(); if (!BASENAMES.has(b)) BASENAMES.set(b, []); BASENAMES.get(b).push(r); }
  }
})(REPO);
const existe = (r) => TODOS.has(r) || TODOS.has(r.replace(/\/$/, '')) ;
// Rutas de .gitignore: pueden no existir (ni en CI) y aun así ser una mención correcta.
const IGNORADOS = existe('.gitignore')
  ? leer(path.join(REPO, '.gitignore')).split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith('#') && !l.startsWith('!') && !/[*]/.test(l)).map((l) => l.replace(/^\//, ''))
  : [];

// Cerebro de la fábrica: FA definidas (nº → línea), temas de reglas.md y DF definidas; y los archivos del manifiesto.
const FA = new Map();
const TEMAS_FA = []; // { titulo, n, lineas }
if (existe(CEREBRO_REGLAS)) {
  const lineas = leer(path.join(REPO, CEREBRO_REGLAS)).split(/\r?\n/);
  if (lineas[lineas.length - 1] === '') lineas.pop();
  let tema = null;
  lineas.forEach((txt, i) => {
    if (/^##\s/.test(txt)) { tema = { titulo: txt.replace(/^##\s+/, '').trim(), n: i + 1, lineas: 0 }; TEMAS_FA.push(tema); }
    if (tema) tema.lineas++;
    const m = /^\s*-\s+\*\*FA-(\d+)\b/.exec(txt);
    if (m && !FA.has(Number(m[1]))) FA.set(Number(m[1]), i + 1);
  });
}
const DF = new Set([...TODOS].map((t) => /^\.fabrica\/brain\/decisiones\/DF-(\d{3})-[^/]+\.md$/.exec(t)).filter(Boolean).map((m) => Number(m[1])));
const MANIFIESTO = (() => {
  if (!existe(MANIFIESTO_FABRICA)) return null;
  try { return Object.keys(JSON.parse(leer(path.join(REPO, MANIFIESTO_FABRICA))).archivos ?? {}).sort(); } catch { return null; }
})();

// ───────────────────────── conjunto de archivos ─────────────────────────
// 1.1.0 · En el repo de la fábrica, la carpeta de la fuente (`rutas.fuente`) guarda el producto, no el brain de este
// repo: sus CLAUDE.md citan el brain del proyecto donde se instalan y se revisan ahí (probar-fuente.mjs corre el
// brain:check de un proyecto armado desde la fuente). Sin `rutas.fuente`, nada cambia.
const FUENTE = typeof CFG.rutas.fuente === 'string' ? CFG.rutas.fuente.replace(/\\/g, '/').replace(/^\.\//, '').replace(/\/+$/, '') : null;
const enFuente = (r) => !!FUENTE && (r === FUENTE || r.startsWith(`${FUENTE}/`));
const claudeMds = [...TODOS].filter((r) => /(^|\/)CLAUDE\.md$/.test(r) && !EXCLUIR_CLAUDE_MD.test(r) && !enFuente(r)).sort();
// El mapa de la Spec (rutas.spec_mapa) lo genera spec-mapa.mjs con texto de la Spec: no es un archivo vivo del brain y
// sus rutas son las de la Spec (FB-03 · C3); su vigencia la revisa `spec:check`.
const MAPA_SPEC = CFG.rutas.spec_mapa.replace(/\\/g, '/').replace(/^\.\//, '');
const vivos = [
  ...claudeMds,
  ...[...TODOS].filter((r) => /^docs\/brain\/.*\.md$/.test(r) && r !== MAPA_SPEC).sort(),
  ...[...TODOS].filter((r) => /^\.claude\/agents\/.*\.md$/.test(r)).sort(),
  ...[...TODOS].filter((r) => /^\.claude\/skills\/.*\.md$/.test(r)).sort(),
];
const extendidos = ['docs/aprendizajes.md', 'docs/diseno.md', 'docs/construccion.md'].filter(existe);
const archivos = [...vivos.map((r) => ({ r, tier: 'vivo' })), ...extendidos.map((r) => ({ r, tier: 'extendido' }))];
const contenido = new Map(archivos.map(({ r }) => [r, leer(path.join(REPO, r))]));

// Versión vigente de la Spec y de las fuentes canónicas de docs/_md
const fuentesMd = new Map(); // raíz → versión «1.9.20»
for (const r of TODOS) {
  if (!r.startsWith(`${SPEC_DIR}/`)) continue;
  const m = /^(.+?)_v(\d+(?:[._]\d+)*)\.md$/.exec(r.slice(SPEC_DIR.length + 1));
  if (m) fuentesMd.set(m[1], m[2].replace(/_/g, '.'));
}
const SPEC_RAIZ = CFG.rutas.spec.split('/').pop().replace(/_v\*\.md$/, '');
const SPEC_V = fuentesMd.get(SPEC_RAIZ);
const specTexto = SPEC_V ? leer(path.join(REPO, SPEC_DIR, `${SPEC_RAIZ}_v${SPEC_V.replace(/\./g, '_')}.md`)) : '';
if (!SPEC_V) reportar('ERROR', 'spec', SPEC_DIR, 0, `No se encontró la Spec vigente (${CFG.rutas.spec})`);
if ([...TODOS].filter((r) => r.startsWith(`${SPEC_DIR}/${SPEC_RAIZ}_v`)).length > 1)
  reportar('ERROR', 'spec', SPEC_DIR, 0, `Hay más de una Spec en ${SPEC_DIR} (debe haber una sola)`);

const pkg = existe('package.json') ? JSON.parse(leer(path.join(REPO, 'package.json'))) : {};
const deps = { ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}), ...((pkg.pnpm || {}).overrides || {}) };
const scripts = pkg.scripts || {};

// Líneas «revisables» de cada archivo: fuera de bloques de código y, en la bitácora, antes de la bitácora fechada.
function lineasRevisables(r) {
  const out = []; let enCodigo = false; let corte = false;
  contenido.get(r).split(/\r?\n/).forEach((txt, i) => {
    if (/^\s*```/.test(txt)) { enCodigo = !enCodigo; return; }
    if (r === 'docs/aprendizajes.md' && /^## Bit[aá]cora/.test(txt)) corte = true;
    if (!enCodigo && !corte) out.push({ n: i + 1, txt });
  });
  return out;
}

// ───────────────────────── (a) enlaces y rutas ─────────────────────────
function slug(h) { return h.trim().toLowerCase().replace(/[`*_~]/g, '').replace(/[^\p{L}\p{N}\s-]/gu, '').replace(/\s/g, '-'); }
const anclasCache = new Map();
function anclas(r) {
  if (!anclasCache.has(r)) {
    const s = new Set();
    try { for (const l of leer(path.join(REPO, r)).split(/\r?\n/)) { const m = /^#{1,6}\s+(.*)$/.exec(l); if (m) s.add(slug(m[1])); } } catch {}
    anclasCache.set(r, s);
  }
  return anclasCache.get(r);
}

function resolverRuta(token, desdeArchivo) {
  const dir = path.posix.dirname(desdeArchivo);
  const candidatos = [token, path.posix.normalize(path.posix.join(dir, token)), 'docs/' + token, 'app/api/' + token];
  for (const c of candidatos) if (existe(c)) return { ok: true, como: c };
  // sufijo único en el repo (p. ej. «solicitudes/[id]/asignar/route.test.ts»)
  const suf = '/' + token.replace(/\/$/, '');
  const hits = [...TODOS].filter((t) => t.endsWith(suf));
  if (hits.length) return { ok: true, como: hits[0], relativo: true };
  return { ok: false };
}

const RAICES = new Set([...TODOS].filter((t) => !t.includes('/') || /^[^/]+\/$/.test(t)).map((t) => t.replace(/\/$/, '')));
for (const d of ['_md', '_artefactos', '_evidencia', '_notas', '_planes', '_archivo', '_sync_ifVisador_v1', '_sync_ifTasador_v2', 'brain', 'decisiones', 'solicitudes', 'tasaciones']) RAICES.add(d);
const EXT = /\.(md|mdx|ts|tsx|mts|js|mjs|cjs|json|py|docx|xlsx|xlsm|pdf|txt|css|sh|ps1|yml|yaml|toml)$/i;
const PLACEHOLDER = /[*<>{}$%|=()…]|\.\.\.|AAAA|YYYY|MMDD|\bvN\b|v\(N|\bX\.Y\b|vX|<id>|_backup_/;

function revisarRutas(r, tier) {
  const sev = tier === 'vivo' ? 'ERROR' : 'AVISO';
  for (const { n, txt } of lineasRevisables(r)) {
    // Enlaces markdown
    for (const m of txt.matchAll(/\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)) {
      let destino = m[2];
      if (/^(https?:|mailto:|#)/.test(destino)) continue;
      const [rutaCruda, ancla] = destino.split('#');
      const objetivo = path.posix.normalize(path.posix.join(path.posix.dirname(r), decodeURI(rutaCruda)));
      if (!existe(objetivo)) { reportar(sev, 'enlace', r, n, `enlace roto → ${destino}`); continue; }
      if (ancla && objetivo.endsWith('.md') && !anclas(objetivo).has(slug(decodeURIComponent(ancla))))
        reportar('AVISO', 'ancla', r, n, `ancla inexistente → ${destino}`);
    }
    // Rutas en backticks
    for (const m of txt.matchAll(/`([^`\n]+)`/g)) {
      let tok = m[1].trim().replace(/^\.\//, '').replace(/:\d+(-\d+)?$/, '').replace(/#.*$/, '');
      if (!tok || /^(https?:|\/|~|@|-|pnpm |node |git |npm |curl )/.test(tok) || PLACEHOLDER.test(tok)) continue;
      if (/^\.\w+$/.test(tok) || /(^|\/)x([.-]|$)/.test(tok) || IGNORADOS.some((g) => tok.startsWith(g)) || GENERADOS.has(tok.toLowerCase())) continue;
      if (/\s/.test(tok) && !(EXT.test(tok) && tok.includes('/'))) continue;
      const primer = tok.split('/')[0];
      const pareceRuta = tok.includes('/') ? (RAICES.has(primer) || EXT.test(tok)) : EXT.test(tok);
      if (!pareceRuta) continue;
      if (/^[\w.-]+\/[\w.-]+$/.test(tok) && !EXT.test(tok) && !RAICES.has(primer)) continue; // «scope/paquete»
      let ok;
      if (tok.includes('/')) ok = resolverRuta(tok, r).ok;
      else ok = BASENAMES.has(tok.toLowerCase()) || existe(path.posix.join(path.posix.dirname(r), tok));
      if (ok) continue;
      if (NEGACION.test(txt)) { info.rutasOmitidasPorNegacion = (info.rutasOmitidasPorNegacion || 0) + 1; continue; }
      reportar(sev, 'ruta', r, n, `ruta inexistente → \`${m[1]}\``);
    }
    // Rutas en texto plano (los agentes y prompts las escriben sin backticks)
    if (tier === 'vivo') {
      const sinCodigo = txt.replace(/`[^`]*`/g, '').replace(/\]\([^)]*\)/g, ']');
      for (const m of sinCodigo.matchAll(/(?<![\w/.-])((?:docs|app|lib|components|scripts|\.claude)\/[\w./\[\]-]+\.[a-z]{2,4})\b/g)) {
        if (!resolverRuta(m[1], r).ok && !NEGACION.test(txt)) reportar(sev, 'ruta', r, n, `ruta inexistente (texto plano) → ${m[1]}`);
      }
    }
  }
}

// ───────────────────────── (b) versiones y nombres ─────────────────────────
function revisarVersiones(r, tier) {
  const sev = tier === 'vivo' ? 'ERROR' : 'AVISO';
  for (const { n, txt } of lineasRevisables(r)) {
    const hist = HISTORICO.test(txt);
    if (SPEC_V) {
      for (const m of txt.matchAll(/\b(?:Spec|Especificaci[oó]n)\**:?\**\s+\**v(\d+\.\d+(?:\.\d+)?)/gi))
        if (m[1] !== SPEC_V && !hist) reportar(sev, 'version-spec', r, n, `cita «Spec v${m[1]}»; la vigente es v${SPEC_V}`);
    }
    for (const m of txt.matchAll(/\b([A-Za-z][\w]*?)_v(\d+(?:_\d+)+)\b/g)) {
      const vig = fuentesMd.get(m[1]);
      if (vig && m[2].replace(/_/g, '.') !== vig && !hist)
        reportar(sev, 'version-fuente', r, n, `«${m[1]}_v${m[2]}» no existe; vigente v${vig}`);
    }
    for (const [re, raiz] of ALIAS_MD) {
      const vig = fuentesMd.get(raiz);
      for (const m of txt.matchAll(re)) if (vig && m[1] !== vig && !hist)
        reportar('AVISO', 'version-fuente', r, n, `cita ${m[0]}; en docs/_md está v${vig}`);
    }
    for (const [re, nombre] of PAQUETES) {
      const real = (deps[nombre] || '').replace(/^[\^~]/, '');
      if (!real) continue;
      for (const m of txt.matchAll(re)) {
        const v = m[1] || m[2]; if (!v) continue;
        if (!(real === v || real.startsWith(v + '.'))) reportar(sev, 'version-paquete', r, n, `dice ${nombre} ${v}; package.json tiene ${deps[nombre]}`);
      }
    }
    for (const m of txt.matchAll(/`pnpm (?:run )?([a-z][\w:-]*)/g)) {
      const s = m[1];
      if (!PNPM_NATIVOS.has(s) && !scripts[s]) reportar(sev, 'script-pnpm', r, n, `\`pnpm ${s}\` no existe en package.json`);
    }
  }
}

// ───────────────────────── (c) numeración RO / ADR / CI ─────────────────────────
function revisarNumeracion() {
  // Fuentes de reglas: docs/brain/reglas/<tema>.md (README excluido) y, por compatibilidad, la parte
  // no histórica de docs/aprendizajes.md (una regla que aparezca ahí se avisa: va en su archivo de tema).
  const fuentesRo = [...TODOS].filter((t) => t.startsWith(REGLAS_DIR) && /\.md$/.test(t) && !/README\.md$/.test(t)).sort();
  if (existe('docs/aprendizajes.md')) fuentesRo.push('docs/aprendizajes.md');
  const definicionesReglas = []; // RO definidas en docs/brain/reglas/ (no las de la bitácora): para ro-otras-ramas
  if (fuentesRo.length) {
    const defs = new Map();        // num → «archivo:línea»
    const defArchivo = new Map();  // num → archivo (definidas, retiradas y fundidas)
    const retiradas = new Set(); const fundidas = new Map(); // num → destino
    const pasadas = new Map(); // num → FA de destino (la regla pasó al cerebro de la fábrica)
    for (const r of fuentesRo) {
      const orden = [];
      const lineas = r === 'docs/aprendizajes.md' ? lineasRevisables(r) : leer(path.join(REPO, r)).split(/\r?\n/).map((txt, i) => ({ n: i + 1, txt }));
      for (const { n, txt } of lineas) {
        const m = /^\s*-\s+(?:\S+\s+)?\*\*RO-(\d+)\b(.*)/.exec(txt);
        if (!m) continue;
        const num = Number(m[1]); const donde = `${r}:${n}`;
        if (r.startsWith(REGLAS_DIR)) definicionesReglas.push({ num, archivo: r, linea: n, texto: txt });
        if (r === 'docs/aprendizajes.md') reportar('AVISO', 'ro-fuera', r, n, `RO-${m[1]} está definida en la bitácora: va en su archivo de ${REGLAS_DIR}`);
        if (defArchivo.has(num)) { reportar('ERROR', 'ro-duplicada', r, n, `RO-${m[1]} aparece dos veces (antes en ${defArchivo.get(num).donde})`); continue; }
        defArchivo.set(num, { r, donde });
        orden.push({ num, n });
        // Lápida: el título mismo empieza por «retirada/anulada» o «fundida en RO-yy» (no basta con mencionarlo).
        const f = /^[\s·*]*fundida en \**RO-(\d+)/i.exec(m[2]);
        const p = /^[\s·*]*pas[oó] a \**FA-(\d+)/i.exec(m[2]);
        if (f) fundidas.set(num, { destino: Number(f[1]), r, n });
        else if (p) {
          pasadas.set(num, Number(p[1]));
          if (!FA.has(Number(p[1]))) reportar('ERROR', 'ro-paso', r, n, `RO-${m[1]} dice que pasó a FA-${p[1]}, que no está definida en ${CEREBRO_REGLAS}`);
        }
        else if (/^[\s·*]*(retirad|anulad)/i.test(m[2])) retiradas.add(num);
        else defs.set(num, donde);
      }
      for (let k = 1; k < orden.length; k++) if (orden[k].num < orden[k - 1].num)
        reportar('AVISO', 'ro-orden', r, orden[k].n, `RO-${orden[k].num} aparece después de RO-${orden[k - 1].num} (cada archivo va en orden ascendente)`);
    }
    for (const [num, { destino, r, n }] of fundidas)
      if (!defs.has(destino) && !pasadas.has(destino)) reportar('ERROR', 'ro-fundida', r, n, `RO-${num} dice estar fundida en RO-${destino}, que no está definida`);
    const max = Math.max(0, ...defArchivo.keys());
    for (let k = 1; k <= max; k++) if (!defArchivo.has(k))
      reportar('AVISO', 'ro-salto', REGLAS_DIR, 0, `falta RO-${String(k).padStart(2, '0')} (ni definida ni con lápida de retirada, fusión o paso a FA)`);
    info.ro = { definidas: defs.size, retiradas: [...retiradas], fundidas: [...fundidas].map(([a, { destino }]) => `${a}→${destino}`), pasadas: [...pasadas].map(([a, fa]) => `${a}→FA-${String(fa).padStart(2, '0')}`), maxima: max, archivos: fuentesRo.length };
    // Tabla «movidas» de docs/aprendizajes.md: cada RO apunta al archivo donde está de verdad.
    const apr = contenido.get('docs/aprendizajes.md') || '';
    const enTabla = new Map();
    apr.split(/\r?\n/).forEach((l, i) => {
      const m = /^\|\s*\[[^\]]*\]\((?:\.\/)?brain\/reglas\/([\w-]+\.md)\)\s*\|(.*)\|\s*$/.exec(l);
      if (!m) return;
      for (const x of m[2].matchAll(/\bRO-(\d+)\b(?!\))/g)) {
        const num = Number(x[1]); const prev = l.slice(0, x.index + m[0].indexOf(m[2]));
        if (/fundida en\s*$/.test(prev)) continue; // «(fundida en RO-yy)» no es una entrada
        enTabla.set(num, { archivo: REGLAS_DIR + m[1], n: i + 1 });
      }
    });
    if (enTabla.size) {
      for (const [num, { archivo, n }] of enTabla) {
        const real = defArchivo.get(num);
        if (!real) reportar('ERROR', 'ro-movidas', 'docs/aprendizajes.md', n, `la tabla «movidas» lista RO-${num}, que no existe`);
        else if (real.r !== archivo) reportar('ERROR', 'ro-movidas', 'docs/aprendizajes.md', n, `la tabla «movidas» manda RO-${num} a ${archivo}, pero está en ${real.r}`);
      }
      for (const [num, { r }] of defArchivo) if (r !== 'docs/aprendizajes.md' && !enTabla.has(num))
        reportar('AVISO', 'ro-movidas', 'docs/aprendizajes.md', 0, `RO-${num} (${r}) no figura en la tabla «movidas»`);
    }
    // Referencias a RO inexistentes o retiradas desde los archivos revisados (las fundidas se aceptan: su lápida apunta al destino)
    for (const { r, tier } of archivos) for (const { n, txt } of lineasRevisables(r)) for (const m of txt.matchAll(/\bRO-(\d+)\b/g)) {
      const k = Number(m[1]);
      if (retiradas.has(k) && !/retirad|anulad|lecci[oó]n de/i.test(txt)) reportar('AVISO', 'ro-ref', r, n, `cita RO-${m[1]}, que está retirada`);
      else if (!defArchivo.has(k)) reportar(tier === 'vivo' ? 'ERROR' : 'AVISO', 'ro-ref', r, n, `cita RO-${m[1]}, que no existe`);
    }
  }
  // Números de reglas nuevas que ya tomó otra rama origin/* (solo AVISO; sin git o sin ramas, «omitido»).
  info.roOtrasRamas = roEnOtrasRamas({ dir: REPO, integracion: CFG.repo?.rama_integracion, definiciones: definicionesReglas });
  for (const a of info.roOtrasRamas.avisos || []) reportar('AVISO', a.regla, a.archivo, a.linea, a.msg);
  // ADR
  const adrs = [...TODOS].filter((t) => /^docs\/brain\/decisiones\/ADR-\d+/.test(t)).map((t) => [Number(/ADR-(\d+)/.exec(t)[1]), t]);
  const porNum = new Map();
  for (const [k, t] of adrs) { if (porNum.has(k)) reportar('ERROR', 'adr-duplicado', t, 0, `ADR-${k} duplicado (también ${porNum.get(k)})`); porNum.set(k, t); }
  const maxAdr = Math.max(0, ...porNum.keys());
  for (let k = 1; k <= maxAdr; k++) if (!porNum.has(k)) reportar('AVISO', 'adr-salto', 'docs/brain/decisiones', 0, `falta ADR-${String(k).padStart(3, '0')}`);
  const readme = contenido.get('docs/brain/decisiones/README.md') || '';
  for (const [k, t] of porNum) if (!readme.includes(path.posix.basename(t))) reportar('ERROR', 'adr-indice', 'docs/brain/decisiones/README.md', 0, `${path.posix.basename(t)} no está en la tabla del README`);
  for (const [k, t] of porNum) {
    const txt = leer(path.join(REPO, t));
    if (!/\*\*Estado/i.test(txt) && !/^Estado:/im.test(txt)) reportar('AVISO', 'adr-formato', t, 0, 'sin campo «Estado»');
  }
  for (const { r, tier } of archivos) for (const { n, txt } of lineasRevisables(r)) for (const m of txt.matchAll(/\bADR-(\d{3})\b/g))
    if (!porNum.has(Number(m[1]))) reportar(tier === 'vivo' ? 'ERROR' : 'AVISO', 'adr-ref', r, n, `cita ADR-${m[1]}, que no existe`);
  info.adr = { cantidad: porNum.size, maximo: maxAdr };
  // CI
  if (existe('docs/CODE_INCONSISTENCIES.md')) {
    const ci = leer(path.join(REPO, 'docs/CODE_INCONSISTENCIES.md'));
    const definidas = new Set([...ci.matchAll(/^#{1,4}[^\n]*?\b(CI-\d+[a-z]?)\b/gm)].map((m) => m[1]));
    info.ci = definidas.size;
    for (const { r, tier } of archivos) for (const { n, txt } of lineasRevisables(r)) for (const m of txt.matchAll(/\b(CI-\d+[a-z]?)\b/g))
      if (!definidas.has(m[1]) && !definidas.has(m[1].replace(/[a-z]$/, ''))) reportar('AVISO', 'ci-ref', r, n, `cita ${m[1]}, sin ficha en CODE_INCONSISTENCIES.md`);
  }
  // D-xx / RN-xx contra la Spec
  if (specTexto) for (const { r } of archivos.filter((a) => a.tier === 'vivo')) for (const { n, txt } of lineasRevisables(r))
    for (const m of txt.matchAll(/\b(D-\d{2}|RN-\d{2,3})\b/g)) if (!specTexto.includes(m[1]))
      reportar('AVISO', 'id-spec', r, n, `cita ${m[1]}, que no aparece en la Spec v${SPEC_V}`);
}

// ───────────────────────── (c2) cerebro de la fábrica: FA, DF y citas del manifiesto ─────────────────────────
function revisarCerebro() {
  for (const t of TEMAS_FA) if (t.lineas > MAX_LINEAS_TEMA_FA)
    reportar('AVISO', 'fa-tema', CEREBRO_REGLAS, t.n, `el tema «${t.titulo}» tiene ${t.lineas} líneas (más de ${MAX_LINEAS_TEMA_FA}): pártelo en dos temas`);
  const citasRotas = (r, lineas) => {
    for (const { n, txt } of lineas) {
      for (const m of txt.matchAll(/\bFA-(\d+)\b/g))
        if (!FA.has(Number(m[1]))) reportar('ERROR', 'fa-ref', r, n, `cita FA-${m[1]}, que no está definida en ${CEREBRO_REGLAS}`);
      for (const m of txt.matchAll(/\bDF-(\d{3})\b/g))
        if (!DF.has(Number(m[1]))) reportar('ERROR', 'df-ref', r, n, `cita DF-${m[1]}, que no está en ${CEREBRO_DECISIONES}`);
    }
  };
  const delManifiesto = new Set(MANIFIESTO ?? []);
  for (const { r } of archivos) if (!delManifiesto.has(r)) citasRotas(r, lineasRevisables(r));
  info.manifiesto = { archivos: MANIFIESTO?.length ?? 0, citas: 0, exceptuados: [] };
  if (!MANIFIESTO) { info.manifiesto.omitido = `sin ${MANIFIESTO_FABRICA}`; return; }
  const CITA = /\b(?:RO-\d+|ADR-\d{3})\b/g;
  for (const r of MANIFIESTO) {
    let texto;
    try { texto = leer(path.join(REPO, r)); } catch { continue; } // un archivo que falta lo informa manifiesto.mjs
    const lineas = lineasCitables(r, texto);
    if (exceptuado(r)) {
      if (lineas.some(({ txt }) => txt.match(CITA))) info.manifiesto.exceptuados.push(r);
      continue;
    }
    for (const { n, txt } of lineas) for (const m of txt.matchAll(CITA)) {
      info.manifiesto.citas++;
      reportar('ERROR', 'manifiesto-cita', r, n, `cita ${m[0]}, del cerebro del proyecto: un archivo de la fábrica cita su FA o su DF (tabla en ${CEREBRO_README})`);
    }
    citasRotas(r, lineas);
  }
}

// ───────────────────────── (d) datos «verificado el <fecha>» viejos ─────────────────────────
// Marca canónica (docs/brain/reglas/README.md §Datos que vencen · DF-012):
//   (verificado AAAA-MM-DD · <ambiente> [· <clase>] [· <nota>])   o   (sin verificar en vivo desde AAAA-MM-DD · <clase>)
// El plazo sale de la clase (registro.json → «vencimientos»); sin clase reconocida vale «otro» (90 días).
// Una fecha en prosa sin marca («inventario 24-sep») hereda la clase que sugiere la línea (ACTIVO/escenario →
// estado-make; TABLE_ID/FIELD_ID/schema → schema-airtable; si no, otro). Los documentos históricos no se
// revisan salvo con --historicos.
const VENC_DEFECTO = { 'estado-make': 30, 'schema-airtable': 60, 'entorno-maquina': 30, 'cuentas-y-accesos': 90, otro: 90 };
const VENC = { ...VENC_DEFECTO };
try {
  const reg = JSON.parse(leer(path.join(REPO, '.fabrica/aprendizajes/registro.json')));
  for (const [k, v] of Object.entries((reg && reg.vencimientos) || {})) if (Number(v) > 0) VENC[k] = Number(v);
} catch { /* sin registro: valores por defecto */ }
const DOCS_HISTORICOS = new Set(['docs/diseno.md', 'docs/construccion.md']);
const plazoDe = (clase) => DIAS_FIJO ?? VENC[clase] ?? VENC.otro ?? 90;
function claseInferida(txt) {
  if (/\b(IN)?ACTIV[OA]S?\b|DRY_RUN|escenario|estado en make/i.test(txt)) return 'estado-make';
  if (/TABLE_ID|FIELD_ID|schema|\b(tbl|fld)[A-Za-z0-9]{14}\b/.test(txt)) return 'schema-airtable';
  return 'otro';
}
function aFecha(s) {
  let m = /(\d{4})-(\d{2})-(\d{2})/.exec(s); if (m) return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], 12));
  m = /(\d{1,2})-(ene|feb|mar|abr|may|jun|jul|ago|sep|set|oct|nov|dic)[a-z]*(?:-(\d{4}))?/i.exec(s);
  if (!m) return null;
  let anio = m[3] ? +m[3] : HOY.getUTCFullYear();
  let d = new Date(Date.UTC(anio, MESES[m[2].toLowerCase()], +m[1], 12));
  if (!m[3] && d > HOY) d = new Date(Date.UTC(anio - 1, MESES[m[2].toLowerCase()], +m[1], 12));
  return d;
}
function revisarFechas(r) {
  if (DOCS_HISTORICOS.has(r) && !HISTORICOS) return;
  const marca = /\((verificad[oa]s?|sin verificar en vivo desde)\s+(\d{4}-\d{2}-\d{2})((?:\s*·\s*[^·()]+)*)\)/gi;
  const re = /\b(verificad[oa]s?|inventario|snapshot|confirmad[oa]|seg[uú]n|estado al|al)\b[^.\n|]{0,45}?(\d{4}-\d{2}-\d{2}|\d{1,2}-(?:ene|feb|mar|abr|may|jun|jul|ago|sep|set|oct|nov|dic)[a-z]*(?:-\d{4})?)/gi;
  const dias = (f) => Math.floor((HOY - f) / 86400000);
  for (const { n, txt } of lineasRevisables(r)) {
    const tramos = [];
    for (const m of txt.matchAll(marca)) {
      tramos.push([m.index, m.index + m[0].length]);
      const segs = m[3].split('·').map((s) => s.trim()).filter(Boolean);
      const clase = segs.find((s) => Object.hasOwn(VENC, s)) || 'otro';
      const d = dias(aFecha(m[2])); const p = plazoDe(clase);
      if (d <= p) continue;
      const sinVivo = /^sin/i.test(m[1]);
      reportar('AVISO', 'dato-viejo', r, n, sinVivo
        ? `«${m[0]}» lleva ${d} días sin verificar en vivo (plazo ${clase}: ${p}): verificar y poner (verificado AAAA-MM-DD · ambiente · ${clase})`
        : `«${m[0]}» tiene ${d} días (plazo ${clase}: ${p}): reverificar y actualizar la marca`);
    }
    for (const m of txt.matchAll(re)) {
      if (tramos.some(([a, b]) => m.index >= a && m.index < b)) continue; // ya evaluado como marca
      if (/^(al|seg[uú]n)$/i.test(m[1]) && !/(ACTIV|INACTIV|existe|estado|fila|verific)/i.test(txt)) continue;
      const f = aFecha(m[2]); if (!f) continue;
      const clase = claseInferida(txt); const d = dias(f); const p = plazoDe(clase);
      if (d > p) reportar('AVISO', 'dato-viejo', r, n, `«${m[0].trim()}» tiene ${d} días (plazo ${clase}: ${p}; fecha sin marca): reverificar y marcar «(verificado AAAA-MM-DD · ambiente · clase)»`);
    }
  }
}

// ───────────────────────── (e) tamaños y costo ─────────────────────────
function x_tipo(r) { return r.startsWith(REGLAS_DIR) ? 'reglas (al tocar el tema)' : 'brain (a demanda)'; }
function revisarTamanos() {
  const filas = [];
  const medir = (r) => { const t = leer(path.join(REPO, r)); return { r, lineas: t.split(/\r?\n/).length - (t.endsWith('\n') ? 1 : 0), car: t.length, tokens: Math.round(t.length * TOKENS_POR_CARACTER) }; };
  for (const r of claudeMds) {
    const m = medir(r); filas.push({ ...m, tipo: r === 'CLAUDE.md' ? 'siempre (raíz)' : 'al tocar la carpeta' });
    const lim = r === 'CLAUDE.md' ? LIMITES.raiz : LIMITES.carpeta;
    if (m.lineas > lim.error) reportar('ERROR', 'tamano', r, 0, `${m.lineas} líneas (máximo ${lim.error})`);
    else if (m.lineas > lim.aviso) reportar('AVISO', 'tamano', r, 0, `${m.lineas} líneas (cerca del máximo ${lim.error})`);
  }
  for (const r of vivos.filter((x) => x.startsWith('.claude/agents/'))) {
    const m = medir(r); filas.push({ ...m, tipo: 'agente' });
    if (m.lineas > LIMITES.agente.error) reportar('AVISO', 'tamano', r, 0, `${m.lineas} líneas (máximo ${LIMITES.agente.error})`);
  }
  if (existe('docs/brain/INDICE.md')) filas.push({ ...medir('docs/brain/INDICE.md'), tipo: 'se manda leer al inicio' });
  if (existe(COMANDOS_MD)) filas.push({ ...medir(COMANDOS_MD), tipo: 'se lee antes del primer comando' });
  for (const r of vivos.filter((x) => /^docs\/brain\/(?!INDICE)/.test(x) && x !== COMANDOS_MD)) filas.push({ ...medir(r), tipo: x_tipo(r) });
  if (existe('docs/aprendizajes.md')) filas.push({ ...medir('docs/aprendizajes.md'), tipo: 'bitácora (a demanda)' });
  info.tamanos = filas;
  const cmd = filas.find((f) => f.r === COMANDOS_MD);
  if (cmd && cmd.lineas > 150) reportar('AVISO', 'tamano', COMANDOS_MD, 0, `${cmd.lineas} líneas (> 150) y se lee antes de cada primer comando: mover reglas a su tema`);
  if (!cmd && existe(REGLAS_DIR)) reportar('ERROR', 'tamano', COMANDOS_MD, 0, `no existe ${COMANDOS_MD}, que se lee antes del primer comando`);
  const apr = filas.find((f) => f.r === 'docs/aprendizajes.md');
  if (apr && apr.lineas > 1500) reportar('ERROR', 'tamano', 'docs/aprendizajes.md', 0, `${apr.lineas} líneas: toca archivar (docs/CLAUDE.md §Bitácora)`);
}

// ───────────────────────── (f) duplicación entre archivos (informativo) ─────────────────────────
function revisarDuplicados() {
  const unidades = [];
  for (const { r } of archivos) {
    let buf = []; let ini = 0;
    const flush = () => { const t = buf.join(' ').trim(); if (t.split(/\s+/).length >= 12) unidades.push({ r, n: ini, t }); buf = []; };
    lineasRevisables(r).forEach(({ n, txt }) => {
      if (/^\s*(- |\d+\. |#|\|)/.test(txt) || !txt.trim()) { flush(); ini = n; }
      if (txt.trim() && !/^\s*#/.test(txt)) buf.push(txt.replace(/^\s*(- |\d+\. )/, ''));
    });
    flush();
  }
  const norm = (t) => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9@./_-]+/g, ' ').trim().split(' ');
  const SH = 5; const idx = new Map(); const tams = [];
  unidades.forEach((u, i) => {
    const w = norm(u.t); const s = new Set();
    for (let k = 0; k + SH <= w.length; k++) s.add(w.slice(k, k + SH).join(' '));
    tams[i] = s.size;
    for (const sh of s) { if (!idx.has(sh)) idx.set(sh, []); idx.get(sh).push(i); }
  });
  const comun = new Map();
  for (const lista of idx.values()) if (lista.length > 1 && lista.length < 8)
    for (let a = 0; a < lista.length; a++) for (let b = a + 1; b < lista.length; b++) {
      const i = lista[a], j = lista[b]; if (unidades[i].r === unidades[j].r) continue;
      const k = i + ',' + j; comun.set(k, (comun.get(k) || 0) + 1);
    }
  const pares = [];
  for (const [k, c] of comun) {
    const [i, j] = k.split(',').map(Number);
    const sim = c / Math.min(tams[i], tams[j]);
    if (sim >= 0.35 && c >= 4) pares.push({ sim: +sim.toFixed(2), a: `${unidades[i].r}:${unidades[i].n}`, b: `${unidades[j].r}:${unidades[j].n}`, texto: unidades[i].t.slice(0, 90) });
  }
  pares.sort((x, y) => y.sim - x.sim);
  info.duplicados = pares;
}

// ───────────────────────── ejecución ─────────────────────────
try {
  for (const { r, tier } of archivos) { revisarRutas(r, tier); revisarVersiones(r, tier); revisarFechas(r); }
  // Lecturas obligatorias «al inicio de cada sesión» declaradas fuera de CLAUDE.md raíz: cada una suma
  // tokens a todas las sesiones y compite con el INDICE. Debe haber un solo punto de entrada.
  for (const { r } of archivos) for (const { n, txt } of lineasRevisables(r))
    if (/(leer?|l[eé]e(lo)?|debe leerse)[^.\n]{0,40}(al inicio de (cada|la) sesi[oó]n|antes de (empezar|proponer))|lee este archivo completo/i.test(txt))
      reportar('AVISO', 'lectura-obligatoria', r, n, `declara una lectura obligatoria al inicio: «${txt.trim().slice(0, 90)}»`);
  revisarNumeracion();
  revisarCerebro();
  revisarTamanos();
  // Regla vs realidad: «versiones exactas» y package.json
  const conCaret = Object.entries({ ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) }).filter(([, v]) => /^[\^~]/.test(v)).map(([k]) => k);
  // Regla vigente (FA-07, 29-oct-2026): las heredadas con ^ quedan fijadas por pnpm-lock.yaml; si la regla
  // ya lo dice (en CLAUDE.md o en las reglas), el ^ no contradice nada.
  const reglaHeredadas = [...contenido.entries()].some(([r, t]) => (r === 'CLAUDE.md' || r.startsWith(REGLAS_DIR)) && /heredadas con `?\^/.test(t));
  if (conCaret.length && !reglaHeredadas && /versiones exactas/.test(contenido.get('CLAUDE.md') || ''))
    reportar('AVISO', 'regla-vs-repo', 'package.json', 0, `CLAUDE.md pide versiones exactas, pero ${conCaret.length} dependencias usan ^/~ (${conCaret.slice(0, 6).join(', ')}…)`);
  if (DUPLICADOS) revisarDuplicados();
} catch (e) {
  console.error('verificar-brain: fallo interno —', e.stack || e.message); process.exit(2);
}

const errores = hallazgos.filter((h) => h.sev === 'ERROR');
const avisos = hallazgos.filter((h) => h.sev === 'AVISO');
if (JSON_OUT) {
  console.log(JSON.stringify({ hoy: HOY.toISOString().slice(0, 10), specVigente: SPEC_V ?? null, vencimientos: DIAS_FIJO ?? VENC, errores, avisos, info }, null, 2));
} else {
  const fmt = (h) => `  [${h.regla}] ${h.archivo}${h.linea ? ':' + h.linea : ''} — ${h.msg}`;
  const umbral = DIAS_FIJO != null ? `umbral único ${DIAS_FIJO} días (--dias)` : `vencimientos ${Object.entries(VENC).map(([k, v]) => `${k} ${v}`).join(' · ')}`;
  console.log(`verificar-brain · repo ${REPO} · rama ${textoRama(REPO)} · hoy ${HOY.toISOString().slice(0, 10)} · Spec vigente v${SPEC_V} · ${umbral}${HISTORICOS ? ' · con históricos' : ''}`);
  console.log(`archivos vivos: ${vivos.length} · extendidos: ${extendidos.length}\n`);
  console.log('Costo (≈ caracteres / 3,5):');
  for (const f of info.tamanos) console.log(`  ${String(f.tokens).padStart(6)} tok · ${String(f.lineas).padStart(4)} lín · ${f.r} (${f.tipo})`);
  const siempre = info.tamanos.filter((f) => f.r === 'CLAUDE.md' || f.r === COMANDOS_MD || f.tipo === 'se manda leer al inicio').reduce((a, f) => a + f.tokens, 0);
  console.log(`  → arranque de sesión (raíz + INDICE + reglas/comandos): ~${siempre} tokens\n`);
  if (info.ro) console.log(`RO: ${info.ro.definidas} vigentes en ${info.ro.archivos} archivos, retiradas [${info.ro.retiradas.join(', ')}], fundidas [${info.ro.fundidas.join(', ')}], máxima RO-${info.ro.maxima} · ADR: ${info.adr.cantidad} · fichas CI: ${info.ci ?? 0}`);
  const roo = info.roOtrasRamas;
  if (roo) console.log(roo.omitido
    ? `RO en otras ramas: no se revisó (${roo.omitido})`
    : `RO en otras ramas: ${roo.ramas} ramas origin/* revisadas · reglas nuevas: ${roo.nuevas.length ? roo.nuevas.map((k) => `RO-${k}`).join(', ') : 'ninguna'} · choques: ${roo.avisos.length}`);
  if (info.rutasOmitidasPorNegacion) console.log(`(rutas inexistentes ignoradas por estar en una línea de negación/historia: ${info.rutasOmitidasPorNegacion})`);
  console.log(`\nERRORES (${errores.length})`); errores.forEach((h) => console.log(fmt(h)));
  console.log(`\nAVISOS (${avisos.length})`); avisos.forEach((h) => console.log(fmt(h)));
  if (info.duplicados) {
    console.log(`\nPOSIBLES DUPLICADOS entre archivos (${info.duplicados.length}; similitud ≥ 0,35)`);
    info.duplicados.slice(0, 40).forEach((p) => console.log(`  ${p.sim} · ${p.a} ⇄ ${p.b} · «${p.texto}…»`));
  }
}
process.exit(errores.length || (ESTRICTO && avisos.length) ? 1 : 0);
