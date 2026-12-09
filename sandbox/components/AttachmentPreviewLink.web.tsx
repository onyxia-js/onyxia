import { type Attachment } from 'onyxia/files'
import { useAttachmentUri } from 'onyxia/files/react'

export default function AttachmentPreviewLink({ file }: { file?: Attachment }) {
  const preview = useAttachmentUri(file)
  if (preview.status !== 'ready') return null
  return (
    <p>
      <a href={preview.uri} target="_blank" rel="noopener noreferrer">
        Open selected file
      </a>
    </p>
  )
}
