// აწყობის შემდეგ: dist/sw.js-ში ჩაწერს ყველა ფაილის სიას, რომ აპმა პირველივე გახსნის შემდეგ ოფლაინ იმუშაოს.
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const dist = fileURLToPath(new URL('../dist/', import.meta.url))
const walk = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const p = join(dir, name)
    return statSync(p).isDirectory() ? walk(p) : [p]
  })

const files = walk(dist)
  .map((p) => relative(dist, p).split('\\').join('/'))
  .filter((f) => f !== 'sw.js' && !f.startsWith('.'))
const hash = createHash('sha1')
for (const f of files) hash.update(f).update(readFileSync(join(dist, f)))

const sw = readFileSync(join(dist, 'sw.js'), 'utf8')
  .replace("'__VERSION__'", JSON.stringify(hash.digest('hex').slice(0, 10)))
  .replace('__PRECACHE__', JSON.stringify(['./', ...files.map((f) => './' + f)]))
writeFileSync(join(dist, 'sw.js'), sw)
console.log(`sw.js: ${files.length} ფაილი ოფლაინ ქეშში`)
