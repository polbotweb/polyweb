/**
 * Exécute pa11y-ci par lots, chacun dans un nouveau navigateur.
 * Si Chrome se ferme, pa11y-ci 5 abandonne les URL restantes sans erreur explicite.
 * Ce script relance alors un navigateur et audite uniquement les URL manquantes,
 * ainsi qu'une seule fois chaque URL touchée par une erreur d'exécution.
 * Les violations d'accessibilité ne sont jamais rejouées.
 *
 * Usage : node tests/a11y/pa11y-run.cjs --config .pa11yci.cjs --json
 */
'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '../..');
const BATCH_SIZE = 50;
const MAX_NO_PROGRESS = 2;

function urlOf(entry) {
  return typeof entry === 'string' ? entry : entry.url;
}

function isExecutionError(issues) {
  return !Array.isArray(issues) || issues.some((issue) => !issue || !issue.code);
}

/**
 * @param {Array<string | {url: string}>} urls
 * @param {(entries: Array<string | {url: string}>) => Promise<Map<string, Array<object>>>} execute
 * @param {{batchSize?: number, log?: (s: string) => void, redact?: (s: string) => string}} options
 */
async function auditAll(urls, execute, options = {}) {
  const batchSize = options.batchSize || BATCH_SIZE;
  const log = options.log || (() => {});
  const redact = options.redact || ((s) => s);
  const final = new Map();

  async function pass(indexes, retrying) {
    let pending = indexes.slice();
    let noProgress = 0;
    while (pending.length) {
      const batch = pending.slice(0, batchSize);
      let output;
      try {
        output = await execute(batch.map((i) => urls[i]));
      } catch (error) {
        log('Erreur de lancement de pa11y-ci : ' + (error && error.message ? error.message : String(error)));
        output = new Map();
      }
      const recorded = new Set();
      let executionErrors = 0;
      for (const i of batch) {
        const u = urlOf(urls[i]);
        if (!output.has(u)) continue;
        const issues = JSON.parse(JSON.stringify(output.get(u)));
        final.set(i, issues);
        recorded.add(i);
        if (isExecutionError(issues)) {
          executionErrors++;
          log("Erreur d'exécution sur " + redact(u) + ' : ' + (issues && issues[0] && issues[0].message || 'inconnue'));
        }
      }
      pending = pending.filter((i) => !recorded.has(i));
      const missingInBatch = batch.length - recorded.size;
      if (recorded.size === 0) {
        noProgress++;
        if (noProgress >= MAX_NO_PROGRESS) {
          log('Arrêt : pa11y-ci ne produit aucun résultat après plusieurs lancements.');
          return false;
        }
      } else {
        noProgress = 0;
      }
      if (missingInBatch > 0) {
        log('Audit interrompu : reprise dans un nouveau navigateur pour les ' + pending.length + ' URL restantes.');
      } else if (!retrying) {
        log('Progression : ' + final.size + '/' + urls.length + ' URL auditées.');
      }
    }
    return true;
  }

  const all = urls.map((_, i) => i);
  const completed = await pass(all, false);
  const retry = all.filter((i) => !final.has(i) || isExecutionError(final.get(i)));
  if (completed && retry.length) {
    log("Reprise unique de " + retry.length + " URL en erreur d'exécution : " + retry.map((i) => redact(urlOf(urls[i]))).join(', '));
    await pass(retry, true);
  }

  const report = { total: urls.length, passes: 0, errors: 0, results: {} };
  for (const i of all) {
    const u = urlOf(urls[i]);
    let issues = final.get(i);
    if (!issues) {
      issues = [{ message: "URL non auditée : pa11y-ci s'est interrompu avant cette page." }];
    }
    report.results[u] = issues;
    if (issues.length === 0) report.passes++;
    else report.errors += issues.filter((issue) => issue && issue.code).length;
  }
  return report;
}

let activeChild = null;
let activeTmp = null;

function killActive(signal) {
  if (!activeChild || !activeChild.pid) return;
  try {
    if (process.platform !== 'win32') process.kill(-activeChild.pid, signal);
    else activeChild.kill(signal);
  } catch { /* déjà terminé */ }
}

function cleanup() {
  if (activeTmp) {
    try { fs.rmSync(activeTmp, { recursive: true, force: true }); } catch { /* ignore */ }
    activeTmp = null;
  }
}

async function main() {
  const { spawn } = require('node:child_process');
  const { redactText } = require('../helpers/lighthouse-redact.cjs');
  const args = process.argv.slice(2);
  const ci = args.indexOf('--config');
  const configPath = path.resolve(ci >= 0 ? args[ci + 1] : path.join(ROOT, '.pa11yci.cjs'));
  const json = args.includes('--json');
  const config = require(configPath);
  const cli = path.join(path.dirname(require.resolve('pa11y-ci/package.json')), 'bin', 'pa11y-ci.js');
  activeTmp = fs.mkdtempSync(path.join(os.tmpdir(), 'polyweb-pa11y-'));
  const tmp = activeTmp;
  const log = (s) => console.error('[pa11y] ' + redactText(s));
  let sequence = 0;

  function terminate(code) {
    killActive('SIGKILL');
    cleanup();
    process.exit(code);
  }
  process.on('SIGINT', () => terminate(130));
  process.on('SIGTERM', () => terminate(143));

  function execute(entries) {
    return new Promise((resolve, reject) => {
      sequence++;
      const batchFile = path.join(tmp, 'batch-' + sequence + '.json');
      const recordFile = path.join(tmp, 'record-' + sequence + '.jsonl');
      fs.writeFileSync(recordFile, '', { mode: 0o600 });
      fs.writeFileSync(batchFile, JSON.stringify({
        defaults: { ...config.defaults, reporters: [path.join(__dirname, 'pa11y-recorder.cjs')] },
        urls: entries,
      }), { mode: 0o600 });

      const child = spawn(process.execPath, [cli, '--config', batchFile, '--json'], {
        cwd: ROOT,
        env: { ...process.env, PA11Y_RECORD_FILE: recordFile },
        stdio: ['ignore', 'ignore', 'pipe'],
        detached: process.platform !== 'win32',
      });
      activeChild = child;
      let lastSize = 0;
      let lastActivity = Date.now();
      let killedAt = 0;
      const watchdog = setInterval(() => {
        let size = 0;
        try { size = fs.statSync(recordFile).size; } catch { /* ignore */ }
        if (size !== lastSize) {
          lastSize = size;
          lastActivity = Date.now();
        }
        if (!killedAt && Date.now() - lastActivity > 120000) {
          log('Aucune progression depuis 120 s : arrêt de ce lot pa11y-ci.');
          killedAt = Date.now();
          killActive('SIGTERM');
        } else if (killedAt && Date.now() - killedAt > 3000) {
          killActive('SIGKILL');
        }
      }, 1000);
      child.stderr.on('data', (chunk) => {
        process.stderr.write(redactText(chunk.toString()));
      });
      child.on('error', (error) => {
        clearInterval(watchdog);
        reject(error);
      });
      child.on('close', () => {
        clearInterval(watchdog);
        activeChild = null;
        const output = new Map();
        try {
          for (const line of fs.readFileSync(recordFile, 'utf8').split('\n')) {
            if (!line) continue;
            try {
              const item = JSON.parse(line);
              if (item.type === 'result' && item.url) output.set(item.url, item.issues);
            } catch { /* dernière ligne tronquée si le processus a été tué */ }
          }
          resolve(output);
        } catch (error) { reject(error); }
        try { fs.unlinkSync(batchFile); } catch { /* ignore */ }
        try { fs.unlinkSync(recordFile); } catch { /* ignore */ }
      });
    });
  }

  try {
    const report = await auditAll(config.urls || [], execute, { log, redact: redactText });
    if (json) {
      process.stdout.write(JSON.stringify(report) + '\n');
    } else {
      for (const [u, issues] of Object.entries(report.results)) {
        for (const issue of issues) console.log(redactText(u) + ' : ' + (issue.code || 'execution-error') + ' ' + issue.message);
      }
      console.log('Pa11y : ' + report.passes + '/' + report.total + ' URL conformes.');
    }
    cleanup();
    process.exit(report.passes === report.total && report.total > 0 ? 0 : 2);
  } catch (error) {
    cleanup();
    console.error('[pa11y] ' + (error && error.message ? error.message : String(error)));
    process.exit(1);
  }
}

module.exports = { auditAll, isExecutionError };
if (require.main === module) main();
