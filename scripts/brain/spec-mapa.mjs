#!/usr/bin/env node
// spec-mapa.mjs · Genera el mapa de la Spec para el brain (sin dependencias, determinista).
//
// El mapa NO copia contenido normativo: solo títulos de sección, IDs, títulos cortos de los IDs,
// estado (retirada/superseded/cerrada) y ubicaciones (líneas). La Spec sigue siendo la fuente única.
//
// Uso (desde la raíz del repo; ADR-011):
//   pnpm spec:mapa      = node scripts/brain/spec-mapa.mjs           escribe docs/brain/spec-mapa.md
//   pnpm spec:check     = … --check y … --refs                       falla si el mapa quedó viejo o
//                         si «Spec §x.y» / el nombre de la Spec citados en brain y código no existen
//   opciones: --root <repo>  --out <ruta del mapa>
// Ruta y nombre de la Spec, nombre del proyecto e interfaces por capítulo salen de factory.config.json del
// repo revisado (AA11 · ADR-031).
import { readFileSync, writeFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, relative, sep } from 'node:path';

import { leerConfig } from '../fabrica/config.mjs';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const ROOT = opt('--root', process.cwd());
const OUT = opt('--out', join(ROOT, 'docs', 'brain', 'spec-mapa.md'));
const MODE = args.includes('--check') ? 'check' : args.includes('--refs') ? 'refs' : 'write';
const rel = (p) => relative(ROOT, p).split(sep).join('/');
const fail = (msg) => { console.error('✖ ' + msg); process.exitCode = 1; };
let CFG;
try { CFG = leerConfig({ raiz: ROOT }).config; } catch (e) { console.error(`✖ ${e.message}`); process.exit(1); }
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const SPEC_DIR = CFG.rutas.spec.split('/').slice(0, -1).join('/');
const SPEC_RAIZ = CFG.rutas.spec.split('/').pop().replace(/_v\*\.md$/, '');
const RE_SPEC = new RegExp(`${esc(SPEC_RAIZ)}_v(\\d+_\\d+_\\d+)\\.md`, 'g');
const IF_POR_CAPITULO = Object.fromEntries(CFG.interfaces.map((i) => [String(i.capitulo_spec), i.id]));

// ── 1. Localizar la Spec: debe haber exactamente una ─────────────────────────────────────────
const MD = join(ROOT, ...SPEC_DIR.split('/'));
const specs = readdirSync(MD).filter((f) => new RegExp(`^${esc(SPEC_RAIZ)}_v\\d+_\\d+_\\d+\\.md$`).test(f)).sort();
if (specs.length !== 1) {
  console.error(`✖ Se esperaba UNA Spec en ${SPEC_DIR} y hay ${specs.length}: ${specs.join(', ') || '(ninguna)'}`);
  process.exit(1);
}
const SPEC_FILE = join(MD, specs[0]);
const fileVer = specs[0].match(/_v(\d+)_(\d+)_(\d+)\.md$/).slice(1).join('.');
const raw = readFileSync(SPEC_FILE);
const sha = createHash('sha256').update(raw).digest('hex');
const L = raw.toString('utf8').split(/\r?\n/);
const bodyVer = (L.slice(0, 10).join('\n').match(/\*\*v(\d+\.\d+\.\d+)\*\*/) || [])[1] || '?';

// ── 2. Encabezados y secciones ───────────────────────────────────────────────────────────────
const clean = (s) => s.replace(/\*\*/g, '').replace(/\\_/g, '_').replace(/\\/g, '').replace(/\s+/g, ' ').trim();
const heads = [];
let fence = false;
for (let i = 0; i < L.length; i++) {
  if (/^\s*(```|~~~)/.test(L[i])) { fence = !fence; continue; }
  if (fence) continue;
  const m = /^(#{1,6})\s+(.*)$/.exec(L[i]);
  if (!m) continue;
  const title = clean(m[2]);
  const num = (title.match(/^(\d+(?:\.\d+)*)\.?\s/) || [])[1] || null;
  heads.push({ line: i + 1, level: m[1].length, title, num });
}
const firstHead = heads.length ? heads[0].line : L.length + 1;
// Zona de historial: portada + «Nota metodológica» (cambios entre versiones) = antes del primer § numerado de nivel 1
const firstNum = (heads.find((h) => h.level === 1 && h.num) || { line: firstHead }).line;
for (let k = 0; k < heads.length; k++) {
  const h = heads[k];
  let end = L.length;
  for (let j = k + 1; j < heads.length; j++) if (heads[j].level <= h.level) { end = heads[j].line - 1; break; }
  h.end = end;
  h.own = (k + 1 < heads.length ? heads[k + 1].line : L.length + 1) - 1; // hasta el siguiente encabezado
  // clave: número §, o la del ancestro numerado más cercano + título corto
  let parent = null;
  for (let j = k - 1; j >= 0; j--) if (heads[j].level < h.level) { parent = heads[j]; break; }
  h.parent = parent;
  h.key = h.num ? '§' + h.num : (parent ? parent.key + ' › ' : '') + h.title.replace(new RegExp(`^${esc(CFG.proyecto.nombre)} · `), '').split(' ').slice(0, parent ? 4 : 2).join(' ');
  const top = h.num ? h.num.split('.')[0] : (parent && parent.num ? parent.num.split('.')[0] : null);
  const ifTag = IF_POR_CAPITULO[top] || (CFG.interfaces.find((i) => h.title.includes(i.id))?.id ?? '');
  const ownIf = (h.title.match(/\bIF-\d{2}\b/) || [])[0];
  h.iface = ownIf && ownIf !== ifTag ? ownIf : ifTag;
}
// sección más profunda que contiene una línea (para clasificar citas)
const lineSec = new Array(L.length + 2).fill(null);
for (const h of heads) for (let i = h.line; i <= h.own; i++) lineSec[i] = h;
const citeKey = (ln) => {
  if (ln < firstHead) return 'portada';
  let h = lineSec[ln];
  while (h && !h.num && h.parent) h = h.parent;
  return h ? h.key : 'portada';
};

// ── 3. Historial de versiones (portada) ──────────────────────────────────────────────────────
const versions = [];
for (let i = 0; i < firstHead - 1; i++) {
  const m = /^\s*(?:\*\*Versión\*\*\s+)?(\d+\.\d+(?:\.\d+)?) · (\d{2}-[a-z]{3}-\d{4})/.exec(L[i]);
  if (m) versions.push({ v: m[1], fecha: m[2], line: i + 1 });
}

// ── 4. IDs: definición, índice §13 y citas ───────────────────────────────────────────────────
const PREF = 'RF-TAS|FUT-EJ|FUT-TAS|FUT-VIS|RNF|RF|RN|RT|RR|SP|TBD|CI|CU|IF|D|A';
const ID_RE = new RegExp(`\\b(${PREF})-(\\d{1,3})\\b|\\b(AT|SC)(\\d{2})\\b`, 'g');
const pad = (p, n) => (p === 'CI' || p === 'CU' ? n.padStart(3, '0') : n.padStart(2, '0'));
const DEF_PRE = /^\s*(?:\|\s*)?(?:#{1,6}\s+)?\**\s*(?:\d+(?:\.\d+)*\s+)?\**\s*$/;
const DEF_POST = /^\**\s*(?:✅|⛔|⚠️?)?\s*(\||\s{2,}|·|—|$)/;
const ESTADO = (s) => (/⛔|RETIRAD/i.test(s) ? 'retirada' : /SUPERSEDED/.test(s) ? 'superseded' : /\bCERRADA\b|✅/.test(s) ? 'cerrada' : '');
const NO_DEF = new Set(['IF', 'CU', 'CI']); // se citan; se definen en otros documentos
const ids = new Map();
let noCanon = 0;
const sec13 = heads.find((h) => h.num === '13');
for (let i = 0; i < L.length; i++) {
  const ln = i + 1;
  if (/^\s*(```|~~~)/.test(L[i])) continue;
  for (const m of L[i].matchAll(ID_RE)) {
    const p = m[1] || m[3], n = m[2] || m[4];
    const id = m[3] ? p + n : `${p}-${pad(p, n)}`;
    if (!m[3] && pad(p, n) !== n) noCanon++;
    const e = ids.get(id) || { id, pref: p, defs: [], idx: [], enuncia: [], cites: new Map(), hist: 0, estado: '' };
    const pre = L[i].slice(0, m.index), post = L[i].slice(m.index + m[0].length);
    const isRow = !NO_DEF.has(p) && DEF_PRE.test(pre) && DEF_POST.test(post);
    const grid = !/^\s*\|/.test(L[i]); // fila de tabla pandoc: el estado puede seguir en la línea de abajo
    const in13 = sec13 && ln >= sec13.line && ln <= sec13.end;
    if (ln < firstNum) e.hist++;
    else if (isRow && in13) {
      e.idx.push(ln); e.estado ||= ESTADO(L[i]);
      // §13 declara «Sección(es) donde se enuncia»: se guardan solo los números §
      const cell = [L[i], grid ? L[i + 1] || '' : ''].join(' ').slice(48);
      for (const s of cell.matchAll(/§\s?(\d+(?:\.\d+)*)/g)) if (!e.enuncia.includes('§' + s[1])) e.enuncia.push('§' + s[1]);
    } else if (isRow) {
      const key = citeKey(ln);
      const prev = e.defs[e.defs.length - 1];
      if (prev && prev.key === key && ln - prev.ln <= 5) continue; // encabezado + fila del mismo ID
      const t = clean(post.replace(/^\**\s*(?:✅|⛔|⚠️?)?\s*(\||·|—)?\s*/, '').split(/\s{2,}|\||\s—\s/)[0]).slice(0, 60); // título corto: ubica, no copia la norma
      e.defs.push({ ln, key, title: t, estado: ESTADO(L[i]) || (grid ? ESTADO(L[i + 1] || '') : '') });
    } else { const k = citeKey(ln); e.cites.set(k, (e.cites.get(k) || 0) + 1); }
    ids.set(id, e);
  }
}
for (const e of ids.values()) {
  const es = [...new Set(e.defs.map((d) => d.estado))];
  if (es.length > 1) e.estado = 'mixto';
  else if (es[0]) e.estado = es[0];
}
const ORDER = ['RF', 'RF-TAS', 'RN', 'RNF', 'RT', 'RR', 'SP', 'D', 'TBD', 'A', 'CI', 'FUT-EJ', 'FUT-TAS', 'FUT-VIS', 'CU', 'IF', 'AT', 'SC'];
const idList = [...ids.values()].sort((a, b) => ORDER.indexOf(a.pref) - ORDER.indexOf(b.pref) || a.id.localeCompare(b.id, 'en', { numeric: true }));

// ── 5. Render del mapa (Markdown, LF, sin fecha de generación) ───────────────────────────────
function render() {
  const o = [];
  const esc = (s) => s.replace(/\|/g, '\\|');
  o.push('# Mapa de la Spec · generado, no editar a mano', '');
  o.push(`> Generado por \`pnpm spec:mapa\` (\`scripts/brain/spec-mapa.mjs\`) desde \`${rel(SPEC_FILE)}\`. **No es especificación**: solo`);
  o.push('> ubica. Para leer, usa `Read` con `offset` = línea inicial y `limit` = nº de líneas. Si algo choca, manda la Spec.');
  o.push(`> Si este mapa no calza con la Spec, el CI falla (\`--check\`): regenéralo en el mismo commit que cambia la Spec.`, '');
  o.push(`- **Spec:** \`${rel(SPEC_FILE)}\` · versión del cuerpo **${bodyVer}** · ${L.length} líneas`);
  o.push(`- **sha256:** \`${sha.slice(0, 16)}\``);
  o.push(`- **Portada + historial de versiones:** líneas 1–${firstHead - 1}; nota metodológica y cambios entre versiones: ${firstHead}–${firstNum - 1}.`);
  o.push(`  Es historia (${firstNum - 1} líneas): no la leas para construir; usa la tabla de versiones si necesitas una.`);
  o.push('');
  o.push('## Secciones', '', '| § | Título | IF | Desde | Hasta | Líneas |', '|---|---|---|---:|---:|---:|');
  for (const h of heads) {
    const ind = '  '.repeat(h.level - 1);
    const t = h.num ? h.title.slice(h.num.length).replace(/^\.?\s*/, '') : h.title;
    o.push(`| ${h.num ? '§' + h.num : '—'} | ${ind}${esc(t).slice(0, 90)} | ${h.iface} | ${h.line} | ${h.end} | ${h.end - h.line + 1} |`);
  }
  o.push('', '## Historial de versiones (portada)', '', '| Versión | Fecha | Línea |', '|---|---|---:|');
  for (const v of versions) o.push(`| ${v.v} | ${v.fecha} | ${v.line} |`);
  o.push('', '## IDs', '');
  o.push('Columnas: **Def.** = línea donde se define (fila de tabla o encabezado que empieza por el ID) y su §;');
  o.push('**§13** = línea en el índice de RN → § donde se enuncia (muchas RN se enuncian en prosa, sin fila propia);');
  o.push('**Citado en** = § que lo mencionan (×n); **hist** = menciones en portada y nota metodológica (líneas 1–' + (firstNum - 1) + ').');
  o.push('⚠ = más de una definición, ninguna, o estados distintos entre definiciones (revisar). Los `D-xx` de la Spec son decisiones pendientes');
  o.push('de §15: **no** son los `D-xx` del plan de IF-02 que cita `CLAUDE.md` (D-01, D-03, D-15). Y `RF-09` en el');
  o.push('repo/brain = extracción con Claude (SC07 en la Spec); `RF-09` de la Spec = acceso autenticado del tasador (§2.1).', '');
  let cur = '';
  for (const e of idList) {
    if (e.pref !== cur) { cur = e.pref; o.push('', `### ${cur}`, '', '| ID | Título corto | Estado | Def. | §13 | Citado en | hist |', '|---|---|---|---|---|---|---:|'); }
    const multi = ['AT', 'SC'].includes(e.pref) ? false : e.defs.length > 1;
    const none = !NO_DEF.has(e.pref) && !['AT', 'SC', 'A'].includes(e.pref) && !e.defs.length && !e.idx.length;
    const warn = multi || none || e.estado === 'mixto' ? ' ⚠' : '';
    const def = e.defs.map((d) => `${d.ln} (${d.key}${d.estado ? ' · ' + d.estado : ''})`).join(' · ') || '—';
    const title = e.defs[0] ? esc(e.defs[0].title) : '';
    const cites = [...e.cites].map(([k, n]) => (n > 1 ? `${k} ×${n}` : k));
    const c = cites.length > 14 ? cites.slice(0, 14).join(' · ') + ` · +${cites.length - 14}` : cites.join(' · ');
    const i13 = e.idx.length ? `${e.idx.join(' ')}${e.enuncia.length ? ' → ' + e.enuncia.join(' ') : ''}` : '';
    o.push(`| ${e.id}${warn} | ${title} | ${e.estado} | ${def} | ${i13} | ${c} | ${e.hist || ''} |`);
  }
  o.push('');
  return o.join('\n');
}

// ── 6. Verificación de referencias en brain y código ─────────────────────────────────────────
function refs() {
  const SCAN = ['CLAUDE.md', 'README.md', 'docs/brain', 'docs/CLAUDE.md', 'docs/diseno.md', 'docs/construccion.md',
    'docs/schema-airtable.md', 'docs/CODE_INCONSISTENCIES.md', '.claude/agents', '.claude/hooks', '.claude/skills', 'app', 'lib', 'components', 'scripts'];
  // Adaptación de este repo (docs/brain/fabrica.md §Desvíos): los fixtures de las pruebas (*.check.mjs, *.test.mjs)
  // citan secciones inventadas o de otra Spec; no son referencias del brain ni del código.
  const SKIP = /node_modules|\.next|_archivo|_backups|\.check\.mjs$|\.test\.mjs$/;
  const files = [];
  const walk = (p) => {
    if (!existsSync(p) || SKIP.test(p)) return;
    const s = statSync(p);
    if (s.isDirectory()) for (const f of readdirSync(p).sort()) walk(join(p, f));
    else if (/\.(md|mjs|js|ts|tsx|css)$/.test(p) && p !== OUT) files.push(p);
  };
  for (const s of SCAN) walk(join(ROOT, s));
  // CLAUDE.md de cualquier carpeta
  const nums = new Set(heads.filter((h) => h.num).map((h) => h.num));
  const exists = (n) => nums.has(n) || [...nums].some((x) => x.startsWith(n + '.'));
  let err = 0, warn = 0;
  const out = [];
  for (const f of files) {
    const lines = readFileSync(f, 'utf8').split(/\r?\n/);
    lines.forEach((t, i) => {
      const at = `${rel(f)}:${i + 1}`;
      // En documentos históricos (registro de deuda, diseño y construcción con changelog) el nombre viejo
      // describe el pasado: es aviso. En brain, CLAUDE.md, agentes y código es error.
      const historico = /^docs\/(CODE_INCONSISTENCIES|diseno|construccion)\.md$/.test(rel(f));
      for (const m of t.matchAll(RE_SPEC))
        if (`${SPEC_RAIZ}_v${m[1]}.md` !== specs[0]) {
          if (historico) { out.push(`aviso  ${at}  nombre de Spec viejo (documento histórico): ${m[0]}`); warn++; }
          else { out.push(`ERROR  ${at}  nombre de Spec viejo: ${m[0]}`); err++; }
        }
      for (const m of t.matchAll(/\bSpec\s+v(\d+\.\d+\.\d+)/g))
        if (m[1] !== bodyVer) { out.push(`aviso  ${at}  cita Spec v${m[1]} (vigente ${bodyVer})`); warn++; }
      // Solo § pegados a «Spec [vX.Y.Z]» o al nombre del archivo, más la cadena «· §y (…) · §z» que sigue.
      const HEAD = new RegExp(`(?:\\b(?:Spec|spec|Especificaci[oó]n)(?:\\s+del\\s+Proyecto)?(?:\\s+v\\d+\\.\\d+\\.\\d+)?|${esc(SPEC_RAIZ)}_v\\d+_\\d+_\\d+\\.md\`?)\\s*§\\s?(\\d+(?:\\.\\d+)*)`, 'g');
      for (const m of t.matchAll(HEAD)) {
        const found = [m[1]];
        let rest = t.slice(m.index + m[0].length);
        for (;;) {
          const c = /^\s*(?:\([^)]*\))?\s*(?:·|,|y|\/|–)\s*§\s?(\d+(?:\.\d+)*)/.exec(rest);
          if (!c) break;
          found.push(c[1]); rest = rest.slice(c[0].length);
        }
        for (const n of found) if (!exists(n)) { out.push(`ERROR  ${at}  Spec §${n} no existe en ${bodyVer}`); err++; }
      }
      if (/^(app|lib|components|docs\/brain)\//.test(rel(f))) {
        for (const m of t.matchAll(/\b(RF-TAS|RNF|RF|RN|RT|RR|SP)-(\d{1,3})\b/g)) {
          const id = `${m[1]}-${pad(m[1], m[2])}`; const e = ids.get(id);
          if (!e) { out.push(`aviso  ${at}  ${id} no aparece en la Spec`); warn++; }
          else if (e.estado === 'retirada' || e.estado === 'mixto') { out.push(`aviso  ${at}  cita ${id} (${e.estado} en la Spec)`); warn++; }
        }
      }
    });
  }
  console.log(out.join('\n'));
  console.log(`\n${files.length} archivos revisados · ${err} errores · ${warn} avisos`);
  if (err) process.exitCode = 1;
}

// ── 7. Modos ─────────────────────────────────────────────────────────────────────────────────
if (fileVer !== bodyVer) fail(`El nombre de archivo dice ${fileVer} y el cuerpo dice ${bodyVer} (docs/CLAUDE.md: deben coincidir)`);
if (MODE === 'refs') refs();
else {
  const md = render();
  if (MODE === 'check') {
    const cur = existsSync(OUT) ? readFileSync(OUT, 'utf8').replace(/\r\n/g, '\n') : '';
    if (cur !== md) fail(`${rel(OUT)} quedó viejo respecto de ${specs[0]}: corre «pnpm spec:mapa» y commitea.`);
    else console.log(`✔ ${rel(OUT)} al día (sha ${sha.slice(0, 16)})`);
  } else {
    writeFileSync(OUT, md, 'utf8');
    console.log(`✔ ${OUT} · ${md.split('\n').length} líneas · ${Buffer.byteLength(md)} bytes · ${heads.length} secciones · ${ids.size} IDs`);
  }
}
if (noCanon && MODE === 'write') console.log(`ℹ ${noCanon} menciones con número sin cero a la izquierda (normalizadas)`);
