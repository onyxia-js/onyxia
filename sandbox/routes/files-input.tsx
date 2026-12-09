import { Link } from 'one'
import { type Attachment, release } from 'onyxia/files'
import { FileInput } from 'onyxia/files/react'
import { useEffect, useRef, useState } from 'react'

export default function FilesInputExample() {
  const [files, setFiles] = useState<readonly Attachment[]>([])
  const owned = useRef<readonly Attachment[]>([])

  useEffect(() => () => {
    void Promise.all(owned.current.map(release)).catch(console.error)
    owned.current = []
  }, [])

  function replace(next: readonly Attachment[]) {
    const removed = owned.current.filter((file) => !next.includes(file))
    owned.current = next
    setFiles(next)
    void Promise.all(removed.map(release)).catch(console.error)
  }

  return (
    <main style={{ padding: 24, paddingTop: 'calc(24px + env(safe-area-inset-top))' }}>
      <Link href="/files">File attachments</Link>
      <h1>Controlled file input</h1>
      <p>Choose up to three PDFs or text files, 5 MiB total.</p>
      <FileInput
        value={files}
        onChange={replace}
        type={['application/pdf', 'text/plain']}
        multiple
        acceptDrop
        maxFiles={3}
        maxTotalBytes={5 * 1024 * 1024}
      />
    </main>
  )
}
