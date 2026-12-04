import { ServiceError } from '../errors'
import { api } from './api'
import { backendError } from './errors'

/** What an image is for. The Worker and `authorize_upload` check each purpose's own rules. */
export type UploadPurpose = 'profile_photo' | 'event_cover' | 'hub_art' | 'selfie'

/** The database's caps (`authorize_upload`): 300 KB, or 500 KB for a selfie. */
const MAX_BYTES: Record<UploadPurpose, number> = {
  profile_photo: 300_000,
  event_cover: 300_000,
  hub_art: 300_000,
  selfie: 500_000,
}

interface SignResponse {
  url: string
  key: string
  headers: Record<string, string>
}

/** Reads a data URL without `fetch`, which the Content-Security-Policy does not allow for `data:`. */
function dataUrlToBlob(dataUrl: string): Blob {
  const match = /^data:([^;,]+)(;base64)?,(.*)$/s.exec(dataUrl)
  if (!match) throw backendError('invalid_type')
  const [, type, base64, payload] = match
  if (!base64) return new Blob([decodeURIComponent(payload)], { type })
  const bytes = Uint8Array.from(atob(payload), (char) => char.charCodeAt(0))
  return new Blob([bytes], { type })
}

function loadImage(source: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(backendError('invalid_type'))
    image.src = source
  })
}

function canvasBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/webp', quality))
}

/**
 * The upload link accepts WebP only, under the purpose's cap. Photos from the croppers are
 * usually WebP already; anything else (JPEG from older Safari, a large photo) is redrawn,
 * stepping the quality and then the size down until it fits.
 */
async function asWebp(source: string, maxBytes: number): Promise<Blob> {
  if (source.startsWith('data:image/webp')) {
    const blob = dataUrlToBlob(source)
    if (blob.size <= maxBytes) return blob
  }
  const image = await loadImage(source)
  let scale = Math.min(1, 1600 / Math.max(image.naturalWidth, image.naturalHeight))
  for (let attempt = 0; attempt < 8; attempt++) {
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
    canvas.getContext('2d')?.drawImage(image, 0, 0, canvas.width, canvas.height)
    for (const quality of [0.86, 0.75, 0.62]) {
      const blob = await canvasBlob(canvas, quality)
      if (!blob || blob.type !== 'image/webp') {
        throw new ServiceError('validation', 'This browser can’t prepare photos for upload. Try a recent Chrome, Firefox or Safari.')
      }
      if (blob.size <= maxBytes) return blob
    }
    scale *= 0.8
  }
  throw backendError('too_large')
}

/**
 * Uploads an image and returns its key. The browser never picks the key: the Worker asks
 * `authorize_upload` for one, which records it in `upload_keys` for this person, and the
 * attach functions (`set_profile_photo`, `submit_selfie`, ...) accept only keys issued to them.
 *
 * `source` is what the frontend's pickers hand over: a data URL or an object URL.
 */
export async function uploadImage(purpose: UploadPurpose, source: string, options?: { eventId?: string }): Promise<string> {
  const image = await asWebp(source, MAX_BYTES[purpose])
  const signed = await api<SignResponse>('/uploads/sign', {
    method: 'POST',
    body: JSON.stringify({ purpose, contentType: image.type, size: image.size, eventId: options?.eventId }),
  })
  // The link is signed for exactly this type and size. The browser adds Content-Length itself.
  const res = await fetch(signed.url, { method: 'PUT', headers: signed.headers, body: image })
  if (!res.ok) throw backendError('upload_failed')
  return signed.key
}
