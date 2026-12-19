import { useState } from 'octane'
import { ImagePicker, AudioRecorder, Haptics, Video } from '@onyxia-js/octane/media'
import { useRouter } from '@onyxia-js/octane/router'
import styles from './home.module.css'

export default function Media() {
  const router = useRouter()
  const [src, setSrc] = useState('')
  const [playing, setPlaying] = useState(false)
  async function select(camera: boolean) {
    try {
      const result = camera
        ? await ImagePicker.launchCamera({ mediaTypes: 'videos' })
        : await ImagePicker.launchLibrary({ mediaTypes: 'videos' })

      if (result.canceled || !result.assets.length) {
        setStatus('Selection canceled')
        return
      }

      setPlaying(false)
      setStatus('Loading video')
      setSrc(result.assets[0]!.uri)
    } catch {
      setStatus('Video selection unavailable')
    }
  }

  const [status, setStatus] = useState('No permission requests')
  async function check() {
    try {
      const camera = await ImagePicker.getCameraPermissions()
      const mic = await AudioRecorder.getRecordingPermissionStatus()
      const recording = await AudioRecorder.getRecordingStatus()

      setStatus('Camera ' + camera.status + ' / Mic ' + mic + ' / ' + recording.state)
    } catch (error) {
      setStatus(String(error))
    }
  }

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
      <div className={styles.title}>07 / Media</div>
      <button className={styles.action} onClick={check}>
        Check permissions
      </button>
      <button
        className={styles.action}
        onClick={() => {
          try {
            Haptics.selection()
            setStatus('Selection sent')
          } catch (error) {
            setStatus(String(error))
          }
        }}
      >
        Haptic selection
      </button>
      <button className={styles.action} onClick={() => select(false)}>
        Choose video
      </button>
      <button className={styles.action} onClick={() => select(true)}>
        Open video camera
      </button>
      <div className={styles.summary}>{status}</div>
      {src ? (
        <Video
          src={src}
          width={280}
          height={158}
          playing={playing}
          onReady={() => setStatus('Video ready')}
          onEnded={() => {
            setPlaying(false)
            setStatus('Video ended')
          }}
          onError={() => {
            setPlaying(false)
            setStatus('Video unavailable')
          }}
        />
      ) : null}
      {src ? (
        <button className={styles.action} onClick={() => setPlaying(!playing)}>
          {playing ? 'Pause' : 'Play'}
        </button>
      ) : null}
    </div>
  )
}
