// These controls have no public initial-open prop. Seed only the gallery bundle's
// initial React state, leaving the installed components and their styles intact.
const initialOpen: Bun.BunPlugin = {
  name: 'panda-gallery-open',
  setup(build) {
    build.onLoad({ filter: /\/controls\/(popup|select)\.js$/ }, async ({ path }) => {
      const source = await Bun.file(path).text()
      const select = path.endsWith('/select.js')
      const needle = select
        ? '[expanded, setExpanded] = useState(false)'
        : '[inner, setInner] = useState(false)'
      const state = select
        ? "props.id === 'gallery-open'"
        : "kind === 'menu' || kind === 'context' || kind === 'tooltip'"
      if (!source.includes(needle)) throw new Error('Check gallery initial state in ' + path)
      return { loader: 'js', contents: source.replace(needle, needle.replace('false', state)) }
    })
  },
}
export default {
  bun: { plugins: [initialOpen] },
  app: { name: 'PandaGallery' },
  web: { defaultRenderMode: 'spa' },
}
