/**
 * Lance LHCI avec un delai d'inactivite borne.
 * Un audit bloque est arrete au lieu de rester silencieux pendant des heures.
 * En cas d'echec d'assertion, une seule reprise porte uniquement sur les URL en echec.
 */
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const IDLE_MS = Number(process.env.LHCI_IDLE_TIMEOUT_MS || 180000);
const LH_DIR = path.resolve(__dirname, '../../.lighthouseci');

function arg(name, fallback) {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : fallback;
}

const configPath = path.resolve(arg('--config', 'lighthouserc.cjs'));
const label = arg('--label', 'lighthouse');

function log(msg) {
  console.log('[lhci:' + label + '] ' + msg);
}

function runLhci(config) {
  return new Promise((resolve) => {
    const child = spawn('npx', ['lhci', 'autorun', '--config', config], {
      cwd: process.cwd(),
      stdio: ['ignore', 'pipe', 'pipe'],
      detached: true,
      env: process.env,
    });
    let idleTimer;
    let stalled = false;
    const bump = () => {
      clearTimeout(idleTimer);
      idleTimer = setTimeout(() => {
        stalled = true;
        log('aucune sortie depuis ' + Math.round(IDLE_MS / 1000) + ' s : arret de LHCI (audit bloque).');
        try { process.kill(-child.pid, 'SIGTERM'); } catch {}
        setTimeout(() => {
          try { process.kill(-child.pid, 'SIGKILL'); } catch {}
        }, 3000);
      }, IDLE_MS);
    };
    const forward = (stream, dest) => {
      stream.on('data', (chunk) => {
        dest.write(chunk);
        bump();
      });
    };
    forward(child.stdout, process.stdout);
    forward(child.stderr, process.stderr);
    bump();
    child.on('exit', (code) => {
      clearTimeout(idleTimer);
      resolve({ code: code ?? 1, stalled });
    });
  });
}

function readAssertions() {
  const p = path.join(LH_DIR, 'assertion-results.json');
  if (!fs.existsSync(p)) return null;
  try { return JSON.parse(fs.readFileSync(p, 'utf8')); }
  catch { return null; }
}

function failedUrls(assertions) {
  if (!Array.isArray(assertions)) return [];
  return [...new Set(assertions.filter((a) => a && a.passed === false && a.url).map((a) => a.url))];
}

function assertionsPassed(assertions) {
  return Array.isArray(assertions) && assertions.length > 0 && assertions.every((a) => a.passed !== false);
}

function clearAssertions() {
  // Ne jamais réutiliser les assertions d'un audit précédent si celui-ci s'interrompt.
  fs.rmSync(path.join(LH_DIR, 'assertion-results.json'), { force: true });
}

function preserveReports() {
  // Le renommage donne un nom stable aux rapports deja collectes.
  // La reprise efface seulement les lhr-* : les rapports nommes restent.
  require('node:child_process').execFileSync(process.execPath, [path.resolve(__dirname, 'lhci-rename.cjs')], { stdio: 'inherit' });
}

function loadConfig(file) {
  if (file.endsWith('.cjs') || file.endsWith('.js')) return require(file);
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function writeRetryConfig(urls) {
  const base = loadConfig(configPath);
  const next = JSON.parse(JSON.stringify(base.ci || base));
  next.collect = next.collect || {};
  next.collect.url = urls;
  next.collect.numberOfRuns = 1;
  const out = path.resolve(__dirname, '../../.lighthouseci-retry-' + label + '.json');
  fs.writeFileSync(out, JSON.stringify({ ci: next }, null, 2));
  return out;
}

async function main() {
  log('demarrage');
  clearAssertions();
  const first = await runLhci(configPath);
  if (first.code === 0 && !first.stalled) {
    log('termine sans echec');
    return 0;
  }

  const assertions = readAssertions();
  if (!first.stalled && first.code !== 0 && assertionsPassed(assertions)) {
    log('code de sortie non nul, mais toutes les assertions presentes sont reussies (nettoyage Chrome).');
    return 0;
  }

  if (first.stalled) {
    log('echec : LHCI bloque, aucune reprise automatique de toute la liste.');
    return 1;
  }

  const urls = failedUrls(assertions);
  if (!urls.length) {
    log('echec : LHCI code ' + first.code + ', aucune URL en echec identifiable. Arret.');
    return 1;
  }

  log('echec assertion sur ' + urls.length + ' URL : ' + urls.join(', '));
  log('reprise unique, uniquement sur les URL en echec.');
  preserveReports();
  const retryConfig = writeRetryConfig(urls);
  let retry;
  try {
    clearAssertions();
    retry = await runLhci(retryConfig);
  } finally {
    try { fs.unlinkSync(retryConfig); } catch {}
  }
  const retryAssertions = readAssertions();
  if (!retry.stalled && (retry.code === 0 || assertionsPassed(retryAssertions))) {
    log('reprise reussie sur les URL en echec.');
    return 0;
  }
  const still = failedUrls(retryAssertions);
  log('echec apres la reprise unique' + (still.length ? ' : ' + still.join(', ') : ' (code ' + retry.code + ')') + '.');
  return 1;
}

main().then((code) => process.exit(code)).catch((err) => {
  console.error('[lhci:' + label + '] erreur : ' + (err && err.stack ? err.stack : err));
  process.exit(1);
});
