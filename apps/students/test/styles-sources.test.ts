import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const studentsRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const studentsSrcRoot = path.join(studentsRoot, 'src')
const uiSrcRoot = path.resolve(studentsRoot, '../../packages/ui/src')
const studentCssPresetPath = path.join(uiSrcRoot, 'styles/students.css')

function collectCodeFiles(dir: string): string[] {
  const results: string[] = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      results.push(...collectCodeFiles(fullPath))
    } else if (/\.(ts|tsx)$/.test(entry.name) && !entry.name.endsWith('.d.ts')) {
      results.push(fullPath)
    }
  }
  return results
}

function parseNamedSpecifiers(block: string, takeAlias: boolean): string[] {
  const symbols: string[] = []
  for (const raw of block.split(',')) {
    const item = raw.trim()
    if (!item || item.startsWith('type ')) {
      continue
    }
    const parts = item.split(/\s+as\s+/)
    const chosen = takeAlias ? (parts[1] ?? parts[0]) : parts[0]
    if (chosen) {
      symbols.push(chosen.trim())
    }
  }
  return symbols
}

function registerModuleExports(relModule: string, symbolToModule: Map<string, string>) {
  const tsxCandidate = `${relModule}.tsx`
  const relFile = fs.existsSync(path.join(uiSrcRoot, tsxCandidate))
    ? tsxCandidate
    : `${relModule}.ts`
  const fileSource = fs.readFileSync(path.join(uiSrcRoot, relFile), 'utf8')
  for (const decl of fileSource.matchAll(/export (?:async )?(?:function|const|class) (\w+)/g)) {
    if (decl[1]) {
      symbolToModule.set(decl[1], relFile)
    }
  }
  for (const block of fileSource.matchAll(/export\s*\{([^}]+)\}/g)) {
    if (block[1]) {
      for (const name of parseNamedSpecifiers(block[1], true)) {
        symbolToModule.set(name, relFile)
      }
    }
  }
}

function readUiExportMap(): Map<string, string> {
  const indexSource = fs.readFileSync(path.join(uiSrcRoot, 'index.ts'), 'utf8')
  const symbolToModule = new Map<string, string>()
  for (const match of indexSource.matchAll(/export \* from '\.\/([^']+)'/g)) {
    if (match[1]) {
      registerModuleExports(match[1], symbolToModule)
    }
  }
  symbolToModule.set('cn', 'lib/utils.ts')
  return symbolToModule
}

function addFileSeeds(filePath: string, symbolToModule: Map<string, string>, seeds: Set<string>) {
  const source = fs.readFileSync(filePath, 'utf8')
  for (const match of source.matchAll(/import\s+(?!type\b)\{([^}]+)\}\s+from\s+['"]ui['"]/g)) {
    if (!match[1]) {
      continue
    }
    for (const symbol of parseNamedSpecifiers(match[1], false)) {
      const target = symbolToModule.get(symbol)
      if (target) {
        seeds.add(target)
      }
    }
  }
}

function collectStudentSeedModules(symbolToModule: Map<string, string>): Set<string> {
  const seeds = new Set<string>()
  for (const filePath of collectCodeFiles(studentsSrcRoot)) {
    addFileSeeds(filePath, symbolToModule, seeds)
  }
  return seeds
}

function resolveRelativeUiFile(fromFile: string, specifier: string): string | null {
  if (!specifier.startsWith('.')) {
    return null
  }
  const base = path.resolve(path.dirname(path.join(uiSrcRoot, fromFile)), specifier)
  for (const ext of ['', '.tsx', '.ts']) {
    const candidate = `${base}${ext}`
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
      const rel = path.relative(uiSrcRoot, candidate).replace(/\\/g, '/')
      if (/^(components|hooks|lib)\//.test(rel)) {
        return rel
      }
    }
  }
  return null
}

function expandUsedUiModules(seeds: Set<string>): Set<string> {
  const used = new Set<string>(seeds)
  const queue = [...seeds]

  while (queue.length > 0) {
    const current = queue.pop()
    if (!current) {
      continue
    }
    const source = fs.readFileSync(path.join(uiSrcRoot, current), 'utf8')
    for (const match of source.matchAll(/from\s+['"]([^'"]+)['"]/g)) {
      const target = match[1] ? resolveRelativeUiFile(current, match[1]) : null
      if (target && !used.has(target)) {
        used.add(target)
        queue.push(target)
      }
    }
  }

  return used
}

function collectAllScannableUiModules(): Set<string> {
  const modules = new Set<string>()
  for (const dir of ['components', 'hooks', 'lib']) {
    for (const filePath of collectCodeFiles(path.join(uiSrcRoot, dir))) {
      modules.add(path.relative(uiSrcRoot, filePath).replace(/\\/g, '/'))
    }
  }
  return modules
}

function readExcludedUiSources(): Set<string> {
  const studentEntryCss = fs.readFileSync(path.join(studentsSrcRoot, 'styles.css'), 'utf8')
  assert.match(studentEntryCss, /@import\s+['"]ui\/students\.css['"]\s*;/)

  const presetCss = fs.readFileSync(studentCssPresetPath, 'utf8')
  const excluded = new Set<string>()

  for (const match of presetCss.matchAll(/@source\s+not\s+['"]([^'"]+)['"]\s*;/g)) {
    const target = match[1]
    if (!target) {
      continue
    }
    const absPath = path.resolve(path.dirname(studentCssPresetPath), target)
    assert.ok(fs.existsSync(absPath), `Missing @source not target in ui/students.css: ${target}`)
    excluded.add(path.relative(uiSrcRoot, absPath).replace(/\\/g, '/'))
  }

  return excluded
}

await test('ui/students.css excludes every unused ui module and nothing used by students', () => {
  const usedModules = expandUsedUiModules(collectStudentSeedModules(readUiExportMap()))
  const allModules = collectAllScannableUiModules()
  const excludedModules = readExcludedUiSources()

  const expectedUnused = [...allModules].filter((item) => !usedModules.has(item)).sort()
  const missingExclusions = expectedUnused.filter((item) => !excludedModules.has(item))
  const accidentallyExcluded = [...excludedModules].filter((item) => usedModules.has(item)).sort()

  assert.deepEqual(
    missingExclusions,
    [],
    `Admin-only ui modules missing @source not in ui/students.css: ${missingExclusions.join(', ')}`
  )
  assert.deepEqual(
    accidentallyExcluded,
    [],
    `Used ui modules erroneously excluded in ui/students.css: ${accidentallyExcluded.join(', ')}`
  )
})
