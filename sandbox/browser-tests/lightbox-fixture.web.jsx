import Presentations from '../routes/controls-presentations'
import { createRoot } from 'react-dom/client'
import { Gestures, useGesture } from 'one/gestures'
import { StrictMode, useRef, useState } from 'react'
import { measureTrigger } from '../../src/lightbox/trigger-geometry'
import { useLightbox } from '../../src/lightbox/use-gallery'
import { useLightboxInteraction } from '../../src/lightbox/headless'
import { Lightbox } from '../../src/lightbox/viewer'

const src = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="640" height="400"%3E%3Crect width="640" height="400" fill="blue"/%3E%3C/svg%3E'
const media = [
  { src, alt: 'Color grid', width: 640, height: 400, srcSet: `${src} 640w`, sizes: '100vw' },
  { src, alt: 'Second color grid', width: 640, height: 400 },
  { src: '/fixture.webm', alt: 'Sample video', type: 'video' },
]

const galleryMedia = location.search.includes('many')
  ? Array.from({ length: 12 }, (_, index) => ({ src, alt: `Photo ${index + 1}`, width: 640, height: 400 }))
  : location.search.includes('empty') ? media.map((item, index) => index === 0 ? { ...item, src: '', srcSet: undefined, sizes: undefined } : item) : location.search.includes('broken') ? media.map((item, index) => index === 0 ? { ...item, src: '/flaky.svg', srcSet: undefined, sizes: undefined, ...(location.search.includes('nodimensions') ? { width: undefined, height: undefined } : {}) } : item) : location.search.includes('poster') ? media.map((item) => item.type === 'video' ? { ...item, poster: src } : item) : location.search.includes('locale') ? media.map((item, index) => index === 0 ? { ...item, caption: <span>Crédito: <a href="/creator">Autora</a><input aria-label="Nota" defaultValue="abc" /></span> } : item) : media

function App() {
  const gallery = useLightbox({ media: galleryMedia })
  const finalFocus = useRef(null)
  return <>
    <button {...(location.search.includes('morph') ? gallery.getTriggerProps(0) : { onClick: () => gallery.openAt() })}>Open photos</button>
    <button ref={finalFocus}>Gallery heading</button>
    <button {...(location.search.includes('nodimensions') ? gallery.getTriggerProps(1) : { onClick: () => gallery.openAt(1) })}>Open second photo</button>
    <button onClick={() => gallery.openAt(galleryMedia.length - 1)}>Open last photo</button>
    <Lightbox renderVideoControls={location.search.includes("hidevideo") ? false : location.search.includes("customvideo") ? (player) => <button onClick={player.play}>Custom play</button> : undefined} transition={location.search.includes("springtransition") ? { type: "spring", stiffness: 70, damping: 16, mass: 1 } : location.search.includes("slowtransition") ? { duration: 1200, easing: [0, 0, 1, 1] } : location.search.includes("instanttransition") ? { duration: 0 } : undefined} finalFocusRef={location.search.includes("finalfocus") ? finalFocus : undefined} onImageError={location.search.includes('broken') || location.search.includes('empty') ? (item, index) => { window.imageErrors = [...(window.imageErrors ?? []), { src: item.src, index }] } : undefined} classNames={location.search.includes('locale') ? { thumbnail: 'appThumbnail', thumbnailIndicator: 'appIndicator' } : undefined} labels={location.search.includes('locale') ? { dialog: 'Galería', close: 'Cerrar', previous: 'Anterior', next: 'Siguiente', zoomIn: 'Acercar', zoomOut: 'Alejar', videoPlaceholder: 'Vídeo', counter: (index, count) => `${index + 1} de ${count}`, thumbnail: (alt, index) => `Mostrar ${index + 1}: ${alt}`, video: { group: 'Controles de vídeo', play: 'Reproducir', pause: 'Pausar' } } : undefined} hasBackdropDismiss={!location.search.includes('nodismiss')} hasWheelZoom={location.search.includes('wheel')} hasZoom={!location.search.includes('nozoom')} onTap={location.search.includes('preventTap') ? (event) => event.preventDefault() : undefined} getTrigger={location.search.includes('morph') ? gallery.getTrigger : undefined} renderControls={location.search.includes('perf') ? () => { window.lightboxControlRenders = (window.lightboxControlRenders ?? 0) + 1; return <span>Controls</span> } : location.search.includes('custom') ? (controls) => <div><button onClick={controls.next}>Custom next</button><button onClick={controls.close}>Custom close</button></div> : undefined} showThumbnails={!location.search.includes('broken') && !location.search.includes('empty')} media={galleryMedia} open={gallery.isOpen} onOpenChange={gallery.setOpen} index={gallery.index} onIndexChange={gallery.goTo} />
  </>
}

function GalleryStateProbe() {
  const [items, setItems] = useState(media)
  const [index, setIndex] = useState(0)
  const [open, setOpen] = useState(false)
  const [requests, setRequests] = useState([])
  const controlled = location.search.includes('controlled')
  const gallery = useLightbox({
    media: items,
    ...(controlled ? { index, isOpen: open } : {}),
    onIndexChange: (value) => setRequests((previous) => [...previous, `index:${value}`]),
    onOpenChange: (value) => setRequests((previous) => [...previous, `open:${value}`]),
  })
  return <>
    <button onClick={() => gallery.openAt(2)}>Request last</button>
    <button onClick={gallery.next}>Request next</button>
    <button onClick={gallery.close}>Request close</button>
    <button onClick={() => { setIndex(2); setOpen(true) }}>Accept last and open</button>
    <button onClick={() => setItems(media.slice(0, 1))}>Remove later items</button>
    <button onClick={() => setItems([])}>Remove all items</button>
    <output data-testid="gallery-state">{`${gallery.isOpen}:${gallery.index}:${gallery.item?.alt ?? 'none'}:${gallery.count}`}</output>
    <output data-testid="gallery-requests">{requests.join(',')}</output>
  </>
}


function ScrollGallery() {
  const gallery = useLightbox({ media: media.slice(0, 2) })
  return <><div data-testid="gallery-scroll" style={{ height: 120, width: 180, overflow: 'auto' }}>
    <button {...gallery.getTriggerProps(0)}>First trigger</button>
    <div style={{ height: 800 }} />
    <button {...gallery.getTriggerProps(1)}>Second trigger</button>
  </div><Lightbox media={media.slice(0, 2)} open={gallery.isOpen} onOpenChange={gallery.setOpen} index={gallery.index} onIndexChange={gallery.goTo} getTrigger={gallery.getTrigger} triggerScroll={location.search.includes('noscroll') ? false : 'instant'} /></>
}

function GeometryProbe() {
  const trigger = useRef(null)
  const [geometry, setGeometry] = useState('')
  return <><div style={{ position: 'absolute', left: 40, top: 40, width: 60, height: 100, overflowX: 'hidden', overflowY: 'visible' }}><button ref={trigger} onClick={() => setGeometry(JSON.stringify(measureTrigger(trigger.current)))} style={{ padding: 0, border: 0, width: 100, height: 100, borderRadius: 12 }}><div style={{ width: 80, height: 80, overflow: 'hidden' }}><img alt="Measured thumbnail" src={src} style={{ display: 'block', width: 100, height: 100, objectFit: 'cover', objectPosition: '0% 100%', borderRadius: 8 }} /></div></button></div><output>{geometry}</output></>
}

function GestureProbe() {
  const [status, setStatus] = useState('idle')
  const ref = useGesture(Gestures.pan({
    onStart: () => setStatus('active'),
    onFinalize: (_event, success) => setStatus(success ? 'ended' : 'cancelled'),
  }))
  return <><button>Focus before drag</button><div ref={ref} style={{ width: 300, height: 300 }}>Gesture surface</div><output>{status}</output></>
}

function HeadlessProbe() {
  const fast = location.search.includes('fast')
  window.headlessRenders = (window.headlessRenders ?? 0) + 1
  const [index, setIndex] = useState(0)
  const [open, setOpen] = useState(true)
  const state = useLightboxInteraction({ open, index, count: 2, imageWidth: 640, imageHeight: 400, trackMotionInReact: !fast, onIndexChange: setIndex, onClose: () => setOpen(false) })
  return <><div ref={state.ref} onPointerDown={(event) => event.preventDefault()} style={{ width: 400, height: 300, position: 'relative', overflow: 'hidden' }}><img alt="Headless image" src={src} style={{ position: 'absolute', left: state.frame?.x ?? 0, top: state.frame?.y ?? 0, width: state.frame?.width ?? '100%', height: state.frame?.height ?? '100%', objectFit: 'contain', pointerEvents: 'none', transformOrigin: '0 0', transform: fast ? undefined : `translate(${state.transform.x + state.trackOffset}px, ${state.transform.y}px) scale(${state.transform.scale})` }} motion={fast ? { translateX: state.motion.imageX, translateY: state.motion.y, scale: state.motion.scale } : undefined} /></div><button onClick={state.zoomIn}>Headless zoom</button><button onClick={state.resetZoom}>Headless reset</button><output data-testid="headless-zoom-state">{state.zoomed ? "Zoomed" : "Fit"}</output><output>{index}</output></>
}

function ComposedGallery() {
  return (
    <Lightbox.Root media={media} unstyled>
      <Lightbox.Trigger index={0}>
        <img src={src} alt="" style={{ width: 100, height: 80 }} />
        Open composed gallery
      </Lightbox.Trigger>
      <Lightbox.Backdrop />
      <Lightbox.Content aria-label="Composed gallery">
        <Lightbox.Viewport className="composedViewport">
          <Lightbox.Media />
        </Lightbox.Viewport>
        <aside style={{ position: 'absolute', right: 0, top: 0, bottom: 0, width: 140 }}>
          <Lightbox.Close />
          <Lightbox.Thumbnails orientation="vertical"
            renderButton={(props) => <button {...props} type="button" />}
          />
        </aside>
      </Lightbox.Content>
    </Lightbox.Root>
  )
}

const root = document.getElementById('root')
if (root) { const app = location.search.includes('stackprobe') ? <StackProbe /> : location.search.includes('partsprobe') ? <PartsProbe /> : location.search.includes('motionprobe') ? <MotionProbe /> : location.search.includes('presentations') ? <Presentations /> : location.search.includes('composed') ? <ComposedGallery /> : location.search.includes('gallerystate') ? <GalleryStateProbe /> : location.search.includes('scrollgallery') ? <ScrollGallery /> : location.search.includes('geometry') ? <GeometryProbe /> : location.search.includes('gesture') ? <GestureProbe /> : location.search.includes('headless') ? <HeadlessProbe /> : <App />; createRoot(root).render(location.search.includes('strict') ? <StrictMode>{app}</StrictMode> : app) }

import { MotionProvider } from 'onyxia/polish'
import { BottomSheet, Dialog, Popover, ToastViewport, createToaster } from 'onyxia/controls'

function MotionProbe() {
  const [open, setOpen] = useState(false)
  const [queue] = useState(() => createToaster())
  return <MotionProvider keyboardMotion="allow" durations={{ enter: 300, exit: 600 }}>
    <Dialog title="Motion dialog" trigger="Show" open={open} onOpenChange={setOpen}
      motion={({openProgress}) => ({ surface: { scale: openProgress }, backdrop: { opacity: openProgress } })}>
      <button onClick={() => { setOpen(false); setTimeout(() => setOpen(true), 90) }}>Reverse</button>
    </Dialog>
    <BottomSheet title="Stops" trigger="Open stops" snapPoints={[220,440]} defaultSnapPoint={220}><p>Drag here</p></BottomSheet>
    <button onClick={() => queue.success('Saved')}>Notify</button>
    <button onClick={() => queue.dismiss()}>Dismiss all</button>
    <ToastViewport toaster={queue}/>
  </MotionProvider>
}

import { Accordion, Switch, Slider, Tabs } from 'onyxia/controls'

function PartsProbe() {
  return <>
    <Switch label="Active" thumbMotion={value => ({opacity:value})}/>
    <Slider label="Amount" defaultValue={35} thumbMotion={value => ({opacity:value})}/>
    <Accordion sections={[{value:'one',title:'Expand',children:'Content',triggerMotion:value=>({translateX:value})}]}/>
    <Tabs label="Panels" options={[{value:'a',label:'First',panel:'A'},{value:'b',label:'Second',panel:'B'}]}
      renderIndicator={({indicatorOffset,indicatorSize})=><span data-testid="indicator" style={{position:'absolute',left:0,bottom:0,height:2}} motion={{translateX:indicatorOffset,width:indicatorSize}}/>}/>
  </>
}

function StackProbe() {
  const [expanded,setExpanded]=useState(false)
  return <>
  <Popover trigger="Show preview" title="Preview" motion={{preset:'fadeScale'}}>Popover content</Popover>
  <Dialog animateSize trigger="Resize" title="Sizing">
    <button onClick={()=>setExpanded(!expanded)}>Toggle extra</button>
    {expanded && <div style={{height:180}}>Extra</div>}
  </Dialog>
  <BottomSheet motion={{ preset: "slideUp" }} trigger="Show sheet" title="Editor">
    <Dialog motion={{ preset: "fadeScale" }} trigger="Open confirmation" title="Confirmation"><input aria-label="Reason"/></Dialog>
    <input aria-label="Note"/>
  </BottomSheet>
  </>
}
