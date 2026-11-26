// ro-otras-ramas.mjs — ¿una regla RO nueva de esta rama usa un número que ya tomó otra rama? Puro: sin efectos al importarlo.
//
// roEnOtrasRamas({ dir, integracion, definiciones, git }) →
//   { omitido: '<motivo>' }  o  { ramas: <n.º de ramas origin/* revisadas>, nuevas: [num…], avisos: [...] }
//
// - definiciones: RO definidas en docs/brain/reglas/ del árbol revisado, [{ num, archivo, linea, texto }].
// - «Nueva» = su número no está definido en docs/brain/reglas/ del merge-base de HEAD con origin/<integracion>.
// - Choque «regla»: otra rama origin/* define ese número en docs/brain/reglas/ con otro título.
// - Choque «propuesta»: el registro de aprendizajes de otra rama dice «propuesta RO-<n>» o «propuesta «RO-<n>».
// Solo lee git (rev-parse, for-each-ref, merge-base, grep): nunca hace fetch ni toca ramas; las ramas origin/*
// se leen tal como están en el clon. Sin git, sin ramas o sin origin/<integracion>, devuelve { omitido }.
// Cada choque es un AVISO (nunca ERROR): lo reporta verificar-brain.mjs §(c).

import { spawnSync } from 'node:child_process';

const REGLAS = 'docs/brain/reglas';
const REGISTRO = '.fabrica/aprendizajes/registro.json';
// Misma expresión de definición que verificar-brain.mjs §(c).
const RE_DEF = /^\s*-\s+(?:\S+\s+)?\*\*RO-(\d+)\b(.*)/;
const RE_PROPUESTA = /propuesta «?RO-(\d+)(?!\d)/g;
// Una línea de `git grep -n` sobre una revisión: <rev>:<ruta>:<línea>:<texto>.
const RE_GREP = /^([^:]+):([^:]+):(\d+):(.*)$/;

const gitReal = (args, dir) => spawnSync('git', ['-C', dir, ...args], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });

// { ok, stdout }: ok solo con estado 0 (o estado 1 si se acepta, como en grep sin coincidencias).
function pedir(git, args, dir, { vacioEs1 = false } = {}) {
  try {
    const r = git(args, dir);
    if (!r || r.error) return { ok: false, stdout: '' };
    const stdout = String(r.stdout ?? '');
    if (r.status === 0) return { ok: true, stdout };
    if (vacioEs1 && r.status === 1 && !stdout.trim()) return { ok: true, stdout: '' };
    return { ok: false, stdout: '' };
  } catch {
    return { ok: false, stdout: '' };
  }
}

const esRegla = (ruta) => ruta.startsWith(`${REGLAS}/`) && /\.md$/.test(ruta) && !/(^|\/)README\.md$/.test(ruta);

// Título = el texto desde «**RO-<n>» hasta el siguiente «**», sin espacios en los extremos.
function titulo(texto, num) {
  const m = new RegExp(`\\*\\*(RO-[0]*${num}(?!\\d)[^*]*)\\*\\*`).exec(texto);
  if (m) return m[1].trim();
  const i = texto.indexOf('**RO-');
  return i >= 0 ? texto.slice(i + 2).trim() : texto.trim();
}

function lineasGrep(stdout) {
  const out = [];
  for (const l of stdout.split(/\r?\n/)) {
    const m = RE_GREP.exec(l);
    if (m) out.push({ rev: m[1], ruta: m[2], linea: Number(m[3]), texto: m[4] });
  }
  return out;
}

export function roEnOtrasRamas({ dir, integracion, definiciones = [], git = gitReal }) {
  const actual = pedir(git, ['rev-parse', '--abbrev-ref', 'HEAD'], dir);
  if (!actual.ok || !actual.stdout.trim()) return { omitido: 'sin git o fuera de un repositorio' };
  const propia = `origin/${actual.stdout.trim()}`;

  const refs = pedir(git, ['for-each-ref', '--format=%(refname:short)', 'refs/remotes/origin'], dir);
  if (!refs.ok) return { omitido: 'no se pudieron listar las ramas origin/*' };
  const excluir = new Set(['origin', 'origin/HEAD', propia]);
  const ramas = [...new Set(refs.stdout.split(/\r?\n/).map((s) => s.trim()).filter((s) => s.startsWith('origin/') && !excluir.has(s)))];
  if (!ramas.length) return { omitido: 'no hay otras ramas origin/* en este clon (sin git fetch)' };

  if (!integracion) return { omitido: 'sin rama de integración en factory.config.json' };
  const mb = pedir(git, ['merge-base', 'HEAD', `origin/${integracion}`], dir);
  const base = mb.ok ? mb.stdout.trim() : '';
  if (!base) return { omitido: `sin origin/${integracion} (no se pudo calcular la base)` };

  const enBase = pedir(git, ['grep', '-n', '-E', '\\*\\*RO-[0-9]+', base, '--', REGLAS], dir, { vacioEs1: true });
  if (!enBase.ok) return { omitido: `no se pudieron leer las reglas de la base (${base.slice(0, 7)})` };
  const numsBase = new Set();
  for (const { ruta, texto } of lineasGrep(enBase.stdout)) {
    if (!esRegla(ruta)) continue;
    const m = RE_DEF.exec(texto);
    if (m) numsBase.add(Number(m[1]));
  }

  const propias = definiciones.filter((d) => !numsBase.has(Number(d.num)));
  const nuevas = [...new Set(propias.map((d) => Number(d.num)))].sort((a, b) => a - b);
  if (!nuevas.length) return { ramas: ramas.length, nuevas, avisos: [] };

  const patron = `RO-[0]*(${nuevas.join('|')})([^0-9]|$)`;
  const otras = pedir(git, ['grep', '-n', '-E', patron, ...ramas, '--', REGLAS, REGISTRO], dir, { vacioEs1: true });
  if (!otras.ok) return { omitido: 'no se pudieron leer las otras ramas con git grep' };

  const avisos = [];
  const vistos = new Set();
  const avisar = (num, rev, donde, que, choca = () => true) => {
    for (const d of propias.filter((x) => Number(x.num) === num && choca(x))) {
      const clave = `${num}|${rev}|${donde}|${d.archivo}:${d.linea}`;
      if (vistos.has(clave)) continue;
      vistos.add(clave);
      avisos.push({ sev: 'AVISO', regla: 'ro-otra-rama', archivo: d.archivo, linea: d.linea,
        msg: `RO-${num} es nueva en esta rama y ${que} en ${rev} (${donde}): elige otro número (FA-25)` });
    }
  };
  for (const { rev, ruta, linea, texto } of lineasGrep(otras.stdout)) {
    if (!ramas.includes(rev)) continue;
    const donde = `${ruta}:${linea}`;
    if (ruta === REGISTRO) {
      for (const m of texto.matchAll(RE_PROPUESTA)) {
        const num = Number(m[1]);
        if (nuevas.includes(num)) avisar(num, rev, donde, 'ya está propuesta');
      }
    } else if (esRegla(ruta)) {
      const m = RE_DEF.exec(texto);
      if (!m) continue;
      const num = Number(m[1]);
      if (!nuevas.includes(num)) continue;
      const suyo = titulo(texto, num);
      // Mismo título = la misma regla (p. ej. ya mezclada en la otra rama): no avisa.
      avisar(num, rev, donde, `ya está definida («${suyo}»)`, (d) => titulo(d.texto ?? '', num) !== suyo);
    }
  }
  return { ramas: ramas.length, nuevas, avisos };
}
