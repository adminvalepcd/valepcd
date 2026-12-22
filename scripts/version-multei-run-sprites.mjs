// Versiona os sprites do Multei Run: acrescenta ?v=<hash do arquivo> no src de cada entrada do atlas.
// Assim o navegador nunca mistura um atlas novo com uma folha antiga em cache (quadros errados/piscando).
// Rodar sempre depois de gerar ou alterar qualquer sprite.
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'

const GAME = path.join(process.cwd(), 'public/images/multei/game')
const file = path.join(GAME, 'atlas.json')
const atlas = JSON.parse(fs.readFileSync(file, 'utf8'))
for (const [key, entry] of Object.entries(atlas)) {
  const name = entry.src.split('?')[0]
  const buf = fs.readFileSync(path.join(GAME, name))
  const v = crypto.createHash('sha1').update(buf).digest('hex').slice(0, 10)
  entry.src = `${name}?v=${v}`
  atlas[key] = entry
}
fs.writeFileSync(file, JSON.stringify(atlas))
console.log('atlas versionado:', Object.keys(atlas).length, 'entradas')
