import { Link } from 'one'

const fixtureGroups = [
  {
    title: 'Rich text',
    fixtures: [{ label: 'Rich text editor', href: '/richtext' }],
  },
  {
    title: 'Controls and commands',
    fixtures: [
      { label: 'Controls', href: '/controls' },
      { label: 'Choices', href: '/controls-choices' },
      { label: 'Presentation controls', href: '/controls-presentations' },
      { label: 'Search suggestions', href: '/controls-suggestions' },
      { label: 'Search controls', href: '/controls-search' },
      { label: 'Panda CSS controls', href: '/pandacss' },
      { label: 'Command palette', href: '/command-palette' },
      { label: 'Power search', href: '/power-search' },
    ],
  },
  {
    title: 'Charts',
    fixtures: [
      { label: 'Charts', href: '/charts' },
      { label: 'Interactions', href: '/chart-interaction' },
      { label: 'Plots', href: '/chart-plots' },
      { label: 'Series', href: '/chart-series' },
    ],
  },
  {
    title: 'Data grids',
    fixtures: [
      { label: 'People grid', href: '/data-grid' },
      { label: 'Editing', href: '/data-grid-edit' },
      { label: 'Headless', href: '/data-grid-headless' },
      { label: 'Layout', href: '/data-grid-layout' },
      { label: 'Locale', href: '/data-grid-locale' },
      { label: 'Refresh', href: '/data-grid-refresh' },
      { label: 'Reordering', href: '/data-grid-reorder' },
      { label: 'Tree data', href: '/data-grid-tree' },
      { label: 'Variable-height rows', href: '/data-grid-variable' },
      { label: 'Wide grid', href: '/data-grid-wide' },
    ],
  },
  {
    title: 'Files and images',
    fixtures: [
      { label: 'File attachments', href: '/files' },
      { label: 'File input', href: '/files-input' },
      { label: 'File transfer', href: '/iroh-transfer' },
      { label: 'Image crop', href: '/image-crop' },
      { label: 'Image crop source', href: '/image-crop-source' },
    ],
  },
  {
    title: 'Lists',
    fixtures: [
      { label: 'Sortable list', href: '/sortable-list' },
      { label: 'Virtual sortable list', href: '/sortable-virtual' },
      { label: 'Windowed sortable list', href: '/sortable-windowed' },
    ],
  },
  {
    title: 'Media and rendering',
    fixtures: [
      { label: 'Blocking images', href: '/blocking-image' },
      { label: 'Lottie', href: '/lottie' },
      { label: 'Smooth corners', href: '/smooth-corners' },
      { label: 'UI SDK', href: '/ui-sdk' },
      { label: 'Video', href: '/video' },
      { label: 'Video adapter', href: '/video-adapter' },
      { label: 'DevTools preview', href: '/devtools-preview' },
      { label: 'Live tweak API', href: '/devtools-api' },
    ],
  },
] as const

export default function FixtureDirectory() {
  return (
    <main
      style={{
        maxWidth: 960,
        padding: 24,
        paddingTop: 'calc(24px + env(safe-area-inset-top))',
        paddingBottom: 'calc(24px + env(safe-area-inset-bottom))',
      }}
    >
      <h1>Onyxia fixtures</h1>
      <p>Browse examples for Onyxia modules and behaviors.</p>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
        {fixtureGroups.map((group) => (
          <section key={group.title}>
            <h2>{group.title}</h2>
            <ul
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: 8,
                listStyleType: 'none',
                padding: 0,
              }}
            >
              {group.fixtures.map((fixture) => (
                <li key={fixture.href}>
                  <Link
                    href={fixture.href}
                    style={{
                      border: '1px solid light-dark(#d4d4d8, #3f3f46)',
                      borderRadius: 8,
                      color: 'inherit',
                      display: 'inline-flex',
                      padding: '10px 12px',
                      textDecoration: 'none',
                    }}
                  >
                    {fixture.label}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </main>
  )
}
