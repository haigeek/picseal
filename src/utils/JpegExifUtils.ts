const SOS = 0xFFDA
const APP1 = 0xFFE1
const EXIF = 0x45786966
const JPEG = 0xFFD8 // JPEG start marker
const TIFF_LITTLE_ENDIAN = 0x4949
const TIFF_BIG_ENDIAN = 0x4D4D
const ORIENTATION_TAG = 0x0112
const SHORT_TYPE = 3

export function extractExifRaw(raw: Blob): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onloadend = async (e) => {
      const buffer = e.target?.result
      if (!buffer)
        return reject(new Error('Failed to read raw image data'))

      const view = new DataView(buffer)
      let offset = 0
      if (view.getUint16(offset) !== JPEG)
        return reject(new Error('not a valid jpeg'))
      offset += 2

      while (offset < view.byteLength) {
        const marker = view.getUint16(offset)
        if (marker === SOS)
          break
        const size = view.getUint16(offset + 2)
        if (marker === APP1 && view.getUint32(offset + 4) === EXIF)
          return resolve(raw.slice(offset, offset + 2 + size))
        offset += 2 + size
      }
      return resolve(new Blob())
    }
    reader.readAsArrayBuffer(raw)
  })
}

function sanitizeExifOrientation(exifRaw: Blob): Promise<Blob> {
  return new Promise((resolve) => {
    exifRaw.arrayBuffer()
      .then((buffer) => {
        const view = new DataView(buffer)
        if (view.byteLength < 14)
          return resolve(exifRaw)

        let offset = 0
        if (view.getUint16(offset) !== APP1)
          return resolve(exifRaw)
        offset += 2

        if (offset + 2 > view.byteLength)
          return resolve(exifRaw)
        offset += 2 // skip segment length

        if (view.getUint32(offset) !== EXIF)
          return resolve(exifRaw)
        offset += 4

        offset += 2 // skip padding

        const tiffStart = offset
        if (tiffStart + 8 > view.byteLength)
          return resolve(exifRaw)

        const byteOrderMarker = view.getUint16(tiffStart)
        const littleEndian = byteOrderMarker === TIFF_LITTLE_ENDIAN
        if (!littleEndian && byteOrderMarker !== TIFF_BIG_ENDIAN)
          return resolve(exifRaw)

        const readUint16 = (pos: number) => view.getUint16(pos, littleEndian)
        const readUint32 = (pos: number) => view.getUint32(pos, littleEndian)
        const writeUint16 = (pos: number, value: number) => view.setUint16(pos, value, littleEndian)

        const firstIfdOffset = readUint32(tiffStart + 4)
        let ifdPointer = tiffStart + firstIfdOffset
        if (ifdPointer + 2 > view.byteLength)
          return resolve(exifRaw)

        const entryCount = readUint16(ifdPointer)
        ifdPointer += 2

        for (let i = 0; i < entryCount; i++) {
          const entryOffset = ifdPointer + (i * 12)
          if (entryOffset + 12 > view.byteLength)
            break
          const tag = readUint16(entryOffset)
          if (tag !== ORIENTATION_TAG)
            continue

          const type = readUint16(entryOffset + 2)
          const count = readUint32(entryOffset + 4)
          const valueOffset = entryOffset + 8

          if (type === SHORT_TYPE && count === 1) {
            writeUint16(valueOffset, 1)
            view.setUint16(valueOffset + 2, 0, littleEndian)
          }
          else {
            const actualOffset = readUint32(valueOffset)
            const valuePosition = tiffStart + actualOffset
            if (valuePosition + 2 <= view.byteLength)
              writeUint16(valuePosition, 1)
          }

          return resolve(new Blob([buffer], { type: exifRaw.type || 'application/octet-stream' }))
        }

        return resolve(exifRaw)
      })
      .catch(() => resolve(exifRaw))
  })
}

export async function embedExifRaw(exifRaw: Blob, targetImg: Blob): Promise<Blob> {
  const sanitized = await sanitizeExifOrientation(exifRaw)
  return new Blob([targetImg.slice(0, 2), sanitized, targetImg.slice(2)], {
    type: 'image/jpeg',
  })
}
