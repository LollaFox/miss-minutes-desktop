'use strict'
const fs = require('node:fs')
const path = require('node:path')
const read = name => fs.readFileSync(path.join(__dirname, '..', 'art', name + '.js'), 'utf8').replace(/\r\n/g, '\n')
const parts = ['clock', 'body', 'effects', 'tea', 'motion', 'composite', 'runtime']
const all = read('folio') + ';\n' + parts.map(read).join('\n') + '\n})();'
module.exports = { all }
