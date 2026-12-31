// Enregistre chaque résultat Pa11y sous l'URL demandée, même après une redirection.
'use strict';
const fs = require('node:fs');

module.exports = function recorder() {
  const file = process.env.PA11Y_RECORD_FILE;
  let current = null;
  function write(entry) {
    if (file) fs.appendFileSync(file, JSON.stringify(entry) + '\n');
  }
  return {
    begin(url) { current = url; write({ type: 'begin', url }); },
    results(results, config) {
      const threshold = config && config.threshold;
      const issues = threshold && results.issues.length <= threshold ? [] : results.issues;
      write({ type: 'result', url: current, issues });
    },
    error(error, url) {
      write({ type: 'result', url, issues: [{ message: error && error.message ? error.message : String(error) }] });
    },
  };
};
