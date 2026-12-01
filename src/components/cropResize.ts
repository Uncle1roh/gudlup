/* ============================================================================
   One square JPEG, from whatever a person picked

   Lifted out of `AvatarUpload` when a second screen needed it: the
   therapist's first-time registration asks for a profile photo, and that
   photo was never uploaded anywhere — it was read as a base64 data URL into
   this browser's own workspace store, which is where it stayed. A reviewer
   never saw it and a patient booking a session saw initials. Reported from a
   walkthrough as "no need for photo yet, since it's not even saved yet".

   Centre-cropped square, 512px, JPEG at 0.86 — so a 12 MB phone photograph
   becomes a ~60 kB avatar before it goes anywhere near the network.
   ============================================================================ */

/** Center-crop to a square and resize to 512 px, encoded as JPEG. */
export async function cropResize(file: File): Promise<Blob> {
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => {
      const el = new Image()
      el.onload = () => res(el)
      el.onerror = () => rej(new Error('Could not read the image'))
      el.src = url
    })
    const side = Math.min(img.naturalWidth, img.naturalHeight)
    const sx = (img.naturalWidth - side) / 2
    const sy = (img.naturalHeight - side) / 2
    const out = Math.min(512, side)
    const canvas = document.createElement('canvas')
    canvas.width = out
    canvas.height = out
    const ctx = canvas.getContext('2d')!
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(img, sx, sy, side, side, 0, 0, out, out)
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/jpeg', 0.86))
    if (!blob) throw new Error('Could not encode the image')
    return blob
  } finally {
    URL.revokeObjectURL(url)
  }
}
