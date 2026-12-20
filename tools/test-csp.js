'use strict';

// Roda a suíte de testes com o AngularJS em modo CSP (igual à publicação). Funciona no Windows, Mac e Linux.
const { spawnSync } = require('child_process');
const jest = require.resolve('jest/bin/jest');
const r = spawnSync(process.execPath, [jest, ...process.argv.slice(2)], { stdio: 'inherit', env: Object.assign({}, process.env, { TZ_CSP: '1' }) });
process.exit(r.status === null ? 1 : r.status);
