#!/usr/bin/env node
/**
 * Strict release version guard:
 * - package.json version is a strict SemVer core version (MAJOR.MINOR.PATCH)
 * - CHANGELOG.md's first version heading matches package.json
 * - README.md pinned version and offline tarball name match package.json
 */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const read = (name) => readFileSync(join(root, name), 'utf8')
const errors = []
const pkg = JSON.parse(read('package.json'))
const version = String(pkg.version || '')

if (!/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(version)) {
  errors.push(`package.json version must be strict SemVer core MAJOR.MINOR.PATCH (got ${JSON.stringify(pkg.version)})`)
}
const changelog = read('CHANGELOG.md')
const top = /^## \[([^\]]+)\]/m.exec(changelog)
if (!top || top[1] !== version) {
  errors.push(`CHANGELOG.md top version is ${top ? top[1] : 'missing'}, expected ${version}`)
}
const readme = read('README.md')
if (!readme.includes('`' + pkg.name + '@' + version + '`')) {
  errors.push(`README.md is missing pinned version ${pkg.name}@${version}`)
}
if (!readme.includes(pkg.name + '-' + version + '.tgz')) {
  errors.push(`README.md is missing offline tarball ${pkg.name}-${version}.tgz`)
}
if (!readme.includes('docs/VERSIONING.md')) {
  errors.push('README.md must link the strict versioning policy docs/VERSIONING.md')
}
// On a tag-triggered CI release, the pushed tag must match the package version.
const refType = String(process.env.GITHUB_REF_TYPE || '')
const refName = String(process.env.GITHUB_REF_NAME || '')
if (refType === 'tag' && refName !== '' && refName !== 'v' + version) {
  errors.push(`release tag ${refName} does not match package version ${version} (expected v${version})`)
}
if (errors.length > 0) {
  console.error('version check failed:\n- ' + errors.join('\n- '))
  process.exit(1)
}
console.log(`version check ok: ${pkg.name}@${version}`)
