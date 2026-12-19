import { useState } from 'octane'
import { Icon, Image, Dialog, Sheet } from '@onyxia-js/octane/interaction'
import { useRouter } from '@onyxia-js/octane/router'
import styles from './home.module.css'

// Heroicons star-solid, MIT © Tailwind Labs, Inc.
const star =
  'M10.788 3.21c.448-1.077 1.976-1.077 2.424 0l2.082 5.006l5.404.434c1.164.093 1.636 1.545.749 2.305l-4.117 3.527l1.257 5.273c.271 1.136-.964 2.033-1.96 1.425L12 18.354L7.373 21.18c-.996.608-2.231-.29-1.96-1.425l1.257-5.273l-4.117-3.527c-.887-.76-.415-2.212.749-2.305l5.404-.434z'

const pixel =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='

export default function Gallery() {
  const [layer, setLayer] = useState('')
  const close = () => setLayer('')
  const router = useRouter()
  const [status, setStatus] = useState('Loading image')

  return (
    <div className={styles.screen}>
      <button
        className={styles.back}
        onClick={() =>
          router.canGoBack() ? router.back() : router.navigate('/', { replace: true })
        }
      >
        Back
      </button>
      <div className={styles.title}>06 / Gallery</div>
      <Icon path={star} color="#116953" size={42} label="Favorite" />
      <Image
        src={pixel}
        width={72}
        height={8}
        alt="Divider sample"
        onLoad={() => setStatus('Image ready')}
        onError={() => setStatus('Image failed')}
      />
      <div className={styles.summary}>{status}</div>
      <button className={styles.action} onClick={() => setLayer('dialog')}>
        Open dialog
      </button>
      <button className={styles.action} onClick={() => setLayer('sheet')}>
        Open sheet
      </button>
      <Dialog open={layer === 'dialog'} title="Details" onDismiss={close}>
        A centered dialog
      </Dialog>
      <Sheet open={layer === 'sheet'} title="Actions" onDismiss={close}>
        A bottom sheet
      </Sheet>
    </div>
  )
}

/* Heroicons
MIT License

Copyright (c) Tailwind Labs, Inc.

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/
