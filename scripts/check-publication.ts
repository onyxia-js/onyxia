import { execFileSync } from 'node:child_process'

// The release workflow runs this from each package's directory.
const { name, version } = await Bun.file('package.json').json()

function npmView(spec: string, field: string): unknown {
  return JSON.parse(execFileSync('npm', ['view', spec, field, '--json'], { encoding: 'utf8' }))
}

const result = npmView(name, 'versions')
const versions = Array.isArray(result) ? result : [result]

if (!versions.length || versions.some((item) => typeof item !== 'string')) {
  throw new Error('Invalid npm version list')
}

const published = versions.includes(version)

if (published) {
  const head = npmView(`${name}@${version}`, 'gitHead')

  if (typeof head !== 'string' || !/^[a-f0-9]{40}$/.test(head)) {
    throw new Error('Invalid npm gitHead')
  }

  if (head !== execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()) {
    throw new Error('The published npm version records a different source commit.')
  }

  console.error(`${name}@${version} is already published from the release commit.`)
}

console.log(`already_published=${published}`)
