import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { ACTION_ICON_PATHS } from './actionIcons.js'

const srcDir = join(dirname(fileURLToPath(import.meta.url)), '..', '..')

const listVueFiles = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) return listVueFiles(full)
    return entry.name.endsWith('.vue') ? [full] : []
  })

test('every action icon has at least one non-empty path', () => {
  for (const [name, paths] of Object.entries(ACTION_ICON_PATHS)) {
    assert.ok(Array.isArray(paths) && paths.length > 0, `${name} has no paths`)
    for (const d of paths) assert.ok(typeof d === 'string' && d.trim(), `${name} has an empty path`)
  }
})

// 圖示名稱打錯時 ActionIcon 只會畫出空白，build 不會報錯，所以掃過所有 .vue 確認用到的名稱都存在
test('every icon name written in a component exists', () => {
  const patterns = [
    /<ActionIcon[^>]*\sname="(\w+)"/g,
    /<(?:AppButton|IconActionButton)[^>]*\sicon="(\w+)"/g,
    /\bicon: '(\w+)'/g,
  ]
  const missing = []
  for (const file of listVueFiles(srcDir)) {
    const source = readFileSync(file, 'utf8')
    for (const pattern of patterns) {
      for (const [, name] of source.matchAll(pattern)) {
        if (!ACTION_ICON_PATHS[name]) missing.push(`${file.slice(srcDir.length)}: ${name}`)
      }
    }
  }
  assert.deepEqual(missing, [])
})
