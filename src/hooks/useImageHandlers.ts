import type { RcFile } from 'antd/es/upload'

import type { ExifParamsForm, VisibleParams } from '../types'
import { message } from 'antd'
import exifr from 'exifr'
import { useCallback, useEffect, useRef, useState } from 'react'
import { getBrandUrl } from '../utils/BrandUtils'
import { getRandomImage, parseExifData } from '../utils/ImageUtils'
import { embedExifRaw, extractExifRaw } from '../utils/JpegExifUtils'

type WatermarkBg = 'white' | 'black'
type WatermarkTheme = 'classic' | 'glass'
type LogoTone = 'light' | 'dark' | 'unknown'

interface CanvasSize {
  width: number
  height: number
}

type TextKind = 'primary' | 'secondary'

interface TextSpec {
  text: string
  font: string
  color: string
  kind: TextKind
}

const BRAND_FONT_RATIO = 2.2

const FONT_SIZE_SCALE: Record<string, number> = {
  small: 0.85,
  normal: 1,
  large: 1.15,
}

const FONT_WEIGHT_MAP: Record<string, number> = {
  normal: 400,
  bold: 600,
  black: 800,
}

const FONT_FAMILY_MAP: Record<string, string> = {
  default: 'system-ui, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial',
  misans: 'MiSans, system-ui, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial',
  caveat: 'Caveat, cursive, system-ui',
  helvetica: '"Helvetica Neue", Helvetica, Arial, sans-serif',
  futura: 'Futura, "Trebuchet MS", Arial, sans-serif',
  avenir: 'Avenir, "Avenir Next", "Segoe UI", sans-serif',
  didot: 'Didot, "Bodoni MT", "Times New Roman", serif',
}

const DESKTOP_TOKENS = {
  padding: 26,
  gap: 12,
  secondaryGap: 20,
  brandHeight: 46,
  brandWidthFactor: 2.3,
  brandInnerGap: 18,
  splitMargin: 20,
  splitWidth: 2,
  minContentHeight: 48,
  titleSize: 32,
  textSize: 24,
}

const MOBILE_TOKENS = {
  padding: 20,
  gap: 8,
  secondaryGap: 14,
  brandHeight: 26,
  brandWidthFactor: 2.0,
  brandInnerGap: 11,
  splitMargin: 10,
  splitWidth: 1,
  minContentHeight: 28,
  titleSize: 20,
  textSize: 16,
}

function clampBannerScale(scale: number | undefined): number {
  if (typeof scale !== 'number')
    return 1
  return Math.max(0.5, Math.min(1.8, scale))
}

function computeResolutionScale(width: number, height: number): number {
  if (!width || !height)
    return 1
  const referenceArea = 3840 * 2160 // 4K 分辨率的像素面积作为基准
  const area = width * height
  if (!Number.isFinite(area) || area <= 0)
    return 1
  const ratio = Math.sqrt(area / referenceArea)
  if (!Number.isFinite(ratio) || ratio <= 0)
    return 1
  const boosted = ratio * 1.25
  return Math.max(0.95, Math.min(3.5, boosted))
}

function clampEffectiveScale(scale: number): number {
  if (!Number.isFinite(scale) || scale <= 0)
    return 0.7
  return Math.max(0.7, Math.min(4.5, scale))
}

function computeEffectiveScale(userScale: number, width: number, height: number, isMobile: boolean): number {
  const clampedUser = clampBannerScale(userScale)
  const resolutionScale = computeResolutionScale(width, height)
  const mobileBoost = isMobile ? 1.2 : 1
  return clampEffectiveScale(clampedUser * resolutionScale * mobileBoost)
}

function getTitleColor(theme: WatermarkTheme, bg: WatermarkBg): string {
  if (theme === 'glass')
    return bg === 'black' ? 'rgba(255,255,255,0.94)' : 'rgba(34,36,41,0.95)'
  return bg === 'black' ? '#ffffff' : '#222'
}

function getMetaColor(theme: WatermarkTheme, bg: WatermarkBg): string {
  if (theme === 'glass')
    return bg === 'black' ? 'rgba(235,238,245,0.75)' : 'rgba(60,64,74,0.7)'
  return bg === 'black' ? 'rgba(255,255,255,0.68)' : '#aaa'
}

function getSplitColor(bg: WatermarkBg): string {
  return bg === 'black' ? 'rgba(255,255,255,0.25)' : '#ddd'
}

function drawGlassBackground(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, bg: WatermarkBg) {
  ctx.save()
  ctx.fillStyle = bg === 'black' ? 'rgba(20,22,30,0.52)' : 'rgba(255,255,255,0.6)'
  ctx.fillRect(x, y, width, height)

  const gradient = ctx.createLinearGradient(x, y, x + width, y + height)
  if (bg === 'black') {
    gradient.addColorStop(0, 'rgba(50,56,72,0.7)')
    gradient.addColorStop(0.45, 'rgba(82,90,108,0.55)')
    gradient.addColorStop(1, 'rgba(122,135,159,0.4)')
  }
  else {
    gradient.addColorStop(0, 'rgba(255,244,229,0.8)')
    gradient.addColorStop(0.45, 'rgba(240,231,255,0.72)')
    gradient.addColorStop(1, 'rgba(208,231,255,0.64)')
  }
  ctx.globalAlpha = 0.9
  ctx.fillStyle = gradient
  ctx.fillRect(x, y, width, height)
  ctx.globalAlpha = 1

  ctx.globalCompositeOperation = bg === 'black' ? 'lighter' : 'screen'

  const radial1 = ctx.createRadialGradient(x + width * 0.2, y + height * 0.2, 0, x + width * 0.2, y + height * 0.2, width * 0.6)
  const radial2 = ctx.createRadialGradient(x + width * 0.82, y + height * 0.1, 0, x + width * 0.82, y + height * 0.1, width * 0.55)
  const radial3 = ctx.createRadialGradient(x + width * 0.5, y + height * 1.1, 0, x + width * 0.5, y + height * 1.1, width * 0.65)

  if (bg === 'black') {
    radial1.addColorStop(0, 'rgba(255,158,118,0.18)')
    radial1.addColorStop(1, 'transparent')
    radial2.addColorStop(0, 'rgba(119,190,255,0.2)')
    radial2.addColorStop(1, 'transparent')
    radial3.addColorStop(0, 'rgba(116,148,255,0.18)')
    radial3.addColorStop(1, 'transparent')
  }
  else {
    radial1.addColorStop(0, 'rgba(255,178,132,0.22)')
    radial1.addColorStop(1, 'transparent')
    radial2.addColorStop(0, 'rgba(111,190,255,0.22)')
    radial2.addColorStop(1, 'transparent')
    radial3.addColorStop(0, 'rgba(178,202,255,0.22)')
    radial3.addColorStop(1, 'transparent')
  }

  ctx.fillStyle = radial1
  ctx.fillRect(x, y, width, height)
  ctx.fillStyle = radial2
  ctx.fillRect(x, y, width, height)
  ctx.fillStyle = radial3
  ctx.fillRect(x, y, width, height)

  ctx.globalCompositeOperation = 'source-over'
  ctx.restore()
}

function applyFont(ctx: CanvasRenderingContext2D, spec: TextSpec) {
  ctx.font = spec.font
  ctx.fillStyle = spec.color
}

function clampText(ctx: CanvasRenderingContext2D, text: string, font: string, maxWidth: number): string {
  if (!text)
    return ''
  ctx.save()
  ctx.font = font
  let value = text.trim()
  if (ctx.measureText(value).width <= maxWidth) {
    ctx.restore()
    return value
  }
  const ellipsis = '…'
  while (value.length > 0 && ctx.measureText(`${value}${ellipsis}`).width > maxWidth)
    value = value.slice(0, -1)
  ctx.restore()
  return value ? `${value}${ellipsis}` : ''
}

function detectLogoTone(image: HTMLImageElement): LogoTone {
  const naturalWidth = image.naturalWidth || image.width
  const naturalHeight = image.naturalHeight || image.height
  if (!naturalWidth || !naturalHeight)
    return 'unknown'

  const sampleWidth = Math.min(96, Math.max(1, naturalWidth))
  const sampleHeight = Math.min(96, Math.max(1, naturalHeight))
  const canvas = document.createElement('canvas')
  canvas.width = sampleWidth
  canvas.height = sampleHeight
  const context = canvas.getContext('2d')
  if (!context)
    return 'unknown'
  context.drawImage(image, 0, 0, sampleWidth, sampleHeight)
  let lightPixels = 0
  let darkPixels = 0
  let coloredPixels = 0
  const imageData = context.getImageData(0, 0, sampleWidth, sampleHeight).data
  const grayscaleTolerance = 28
  const lightThreshold = 200
  const darkThreshold = 55

  for (let index = 0; index < imageData.length; index += 4) {
    const alpha = imageData[index + 3]
    if (alpha < 16)
      continue
    const r = imageData[index]
    const g = imageData[index + 1]
    const b = imageData[index + 2]
    const maxChannel = Math.max(r, g, b)
    const minChannel = Math.min(r, g, b)
    if (maxChannel - minChannel > grayscaleTolerance) {
      coloredPixels++
      continue
    }
    const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b
    if (luminance >= lightThreshold)
      lightPixels++
    else if (luminance <= darkThreshold)
      darkPixels++
  }
  const totalDetected = lightPixels + darkPixels
  if (totalDetected === 0)
    return 'unknown'
  const colorPresence = coloredPixels / (totalDetected + coloredPixels)
  if (colorPresence >= 0.2)
    return 'unknown'
  const lightRatio = lightPixels / totalDetected
  const darkRatio = darkPixels / totalDetected
  if (lightRatio >= 0.7)
    return 'light'
  if (darkRatio >= 0.7)
    return 'dark'
  return 'unknown'
}

export function useImageHandlers(formRef: any, initialFormValue: ExifParamsForm, watermarkBg: WatermarkBg, watermarkTheme: WatermarkTheme, visibleParams: VisibleParams, isMobile: boolean) {
  const [formValue, setFormValue] = useState<ExifParamsForm>(initialFormValue)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const imageRef = useRef<HTMLImageElement | null>(null)
  const [imageSize, setImageSize] = useState<CanvasSize>({ width: 0, height: 0 })
  const [uploadImgType, setUploadImgType] = useState<string>()
  const [exifBlob, setExifBlob] = useState<Blob | null>(null)
  const objectUrlRef = useRef<string | null>(null)
  const brandCacheRef = useRef<Map<string, HTMLImageElement>>(new Map())
  const brandToneCacheRef = useRef<Map<string, LogoTone>>(new Map())
  const drawTaskRef = useRef(0)

  const revokeObjectUrl = useCallback(() => {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current)
      objectUrlRef.current = null
    }
  }, [])

  useEffect(() => () => revokeObjectUrl(), [revokeObjectUrl])

  useEffect(() => {
    const appliedScale = computeEffectiveScale(formValue.scale, imageSize.width, imageSize.height, isMobile)
    document.documentElement.style.setProperty('--banner-scale', appliedScale.toString())
  }, [formValue.scale, imageSize.height, imageSize.width, isMobile])

  const loadBrandImage = useCallback(async (url: string | undefined): Promise<HTMLImageElement | null> => {
    if (!url)
      return null
    const cache = brandCacheRef.current
    if (cache.has(url))
      return cache.get(url) || null
    return await new Promise((resolve) => {
      const img = new Image()
      img.crossOrigin = 'anonymous'
      img.onload = () => {
        cache.set(url, img)
        if (!brandToneCacheRef.current.has(url))
          brandToneCacheRef.current.set(url, detectLogoTone(img))
        resolve(img)
      }
      img.onerror = () => resolve(null)
      img.src = url
    })
  }, [])

  const loadCanvasImage = useCallback(async (src: string) => {
    const image = new Image()
    image.crossOrigin = 'anonymous'
    await new Promise<void>((resolve, reject) => {
      image.onload = () => {
        imageRef.current = image
        const width = image.naturalWidth || image.width
        const height = image.naturalHeight || image.height
        setImageSize({ width, height })
        const previewWidth = Math.min(960, Math.max(320, Math.round(width)))
        document.documentElement.style.setProperty('--preview-width', `${previewWidth}px`)
        resolve()
      }
      image.onerror = event => reject(event)
      image.src = src
    })
  }, [])

  const drawPreview = useCallback(async () => {
    const canvas = canvasRef.current
    const image = imageRef.current
    if (!canvas || !image)
      return
    const ctx = canvas.getContext('2d')
    if (!ctx)
      return

    const runId = ++drawTaskRef.current

    const dpr = window.devicePixelRatio || 1
    const imageWidth = image.naturalWidth || image.width
    const imageHeight = image.naturalHeight || image.height
    if (!imageWidth || !imageHeight)
      return

    const tokens = isMobile ? MOBILE_TOKENS : DESKTOP_TOKENS
    const effectiveScale = computeEffectiveScale(formValue.scale, imageWidth, imageHeight, isMobile)
    const fontScale = FONT_SIZE_SCALE[formValue.fontSize] ?? FONT_SIZE_SCALE.normal
    const padding = tokens.padding * effectiveScale
    const textGap = tokens.gap * effectiveScale
    const secondaryGap = tokens.secondaryGap * effectiveScale
    const baseBrandHeight = tokens.brandHeight * effectiveScale
    const baseBrandInnerGap = tokens.brandInnerGap * effectiveScale
    const splitMargin = tokens.splitMargin * effectiveScale
    const splitWidth = tokens.splitWidth
    const minContentHeight = tokens.minContentHeight * effectiveScale

    const fontFamily = FONT_FAMILY_MAP[formValue.fontFamily] ?? FONT_FAMILY_MAP.default
    const fontWeight = FONT_WEIGHT_MAP[formValue.fontWeight] ?? FONT_WEIGHT_MAP.bold
    const titleFontSize = tokens.titleSize * effectiveScale * fontScale
    const metaFontSize = tokens.textSize * effectiveScale * fontScale
    const titleFont = `${fontWeight} ${titleFontSize}px ${fontFamily}`
    const metaFont = `400 ${metaFontSize}px ${fontFamily}`

    const titleColor = getTitleColor(watermarkTheme, watermarkBg)
    const metaColor = getMetaColor(watermarkTheme, watermarkBg)

    const desiredBrandHeight = titleFontSize * BRAND_FONT_RATIO
    const brandHeight = visibleParams.brand ? Math.max(baseBrandHeight, desiredBrandHeight) : baseBrandHeight
    const brandInnerGap = visibleParams.brand ? baseBrandInnerGap : 0
    const brandSlotWidth = visibleParams.brand ? brandHeight * tokens.brandWidthFactor : 0
    const brandReserve = visibleParams.brand ? Math.max(brandInnerGap + brandSlotWidth, titleFontSize * 1.6 + brandInnerGap) : 0
    const splitHeight = brandHeight * 1.2

    const leftItems: TextSpec[] = []
    if (visibleParams.model && formValue.model?.trim())
      leftItems.push({ text: formValue.model, font: titleFont, color: titleColor, kind: 'primary' })
    if (visibleParams.date && formValue.date?.trim())
      leftItems.push({ text: formValue.date, font: metaFont, color: metaColor, kind: 'secondary' })

    const rightItems: TextSpec[] = []
    if (visibleParams.device && formValue.device?.trim())
      rightItems.push({ text: formValue.device, font: titleFont, color: titleColor, kind: 'primary' })
    if (visibleParams.gps && formValue.gps?.trim())
      rightItems.push({ text: formValue.gps, font: metaFont, color: metaColor, kind: 'secondary' })

    ctx.save()
    let rightBlockWidth = 0
    for (const item of rightItems) {
      ctx.font = item.font
      rightBlockWidth = Math.max(rightBlockWidth, ctx.measureText(item.text).width)
    }
    ctx.restore()

    const showSplit = visibleParams.brand && rightItems.length > 0
    const bannerWidth = imageWidth
    const extraWidth = rightBlockWidth > 0 ? rightBlockWidth + (showSplit ? splitWidth + splitMargin * 2 : 0) : 0
    const leftBlockWidth = Math.max(0, bannerWidth - padding * 2 - extraWidth)
    const leftTextMaxWidth = Math.max(0, leftBlockWidth - brandReserve)

    const measureBlockHeight = (items: TextSpec[]): number => {
      if (items.length === 0)
        return 0
      ctx.save()
      let height = 0
      for (let index = 0; index < items.length; index++) {
        const item = items[index]
        ctx.font = item.font
        const metrics = ctx.measureText('M')
        height += metrics.actualBoundingBoxAscent + metrics.actualBoundingBoxDescent
        if (index < items.length - 1) {
          const next = items[index + 1]
          const gap = item.kind === 'primary' && next.kind === 'secondary' ? secondaryGap : textGap
          height += gap
        }
      }
      ctx.restore()
      return height
    }

    const leftContentHeight = measureBlockHeight(leftItems)
    const rightContentHeight = measureBlockHeight(rightItems)

    const contentHeight = Math.max(minContentHeight, leftContentHeight, rightContentHeight, visibleParams.brand ? brandHeight : 0)
    const bannerHeight = contentHeight + padding * 2
    const totalHeight = imageHeight + bannerHeight

    // Set canvas internal resolution based on original image dimensions
    canvas.width = Math.round(bannerWidth * dpr)
    canvas.height = Math.round(totalHeight * dpr)

    // Let CSS control display size - don't set style directly

    if (typeof ctx.resetTransform === 'function') {
      ctx.resetTransform()
    }
    else {
      ctx.setTransform(1, 0, 0, 1, 0, 0)
    }
    ctx.scale(dpr, dpr)
    ctx.clearRect(0, 0, bannerWidth, totalHeight)

    // Draw image maintaining original aspect ratio
    ctx.drawImage(image, 0, 0, imageWidth, imageHeight)

    if (watermarkTheme === 'glass') {
      drawGlassBackground(ctx, 0, imageHeight, bannerWidth, bannerHeight, watermarkBg)
    }
    else {
      ctx.fillStyle = watermarkBg === 'black' ? '#000000' : '#ffffff'
      ctx.fillRect(0, imageHeight, bannerWidth, bannerHeight)
    }

    const leftBlockX = padding
    const leftBlockTop = imageHeight + padding + (contentHeight - Math.max(leftContentHeight, visibleParams.brand ? brandHeight : 0)) / 2

    ctx.textBaseline = 'alphabetic'
    ctx.textAlign = 'left'

    const resolveGap = (current: TextSpec, next: TextSpec | undefined): number => {
      if (!next)
        return 0
      return current.kind === 'primary' && next.kind === 'secondary' ? secondaryGap : textGap
    }

    let cursorY = leftBlockTop
    for (let index = 0; index < leftItems.length; index++) {
      const item = leftItems[index]
      applyFont(ctx, item)
      const metrics = ctx.measureText('M')
      const ascent = metrics.actualBoundingBoxAscent
      const text = clampText(ctx, item.text, item.font, leftTextMaxWidth)
      if (text)
        ctx.fillText(text, leftBlockX, cursorY + ascent)
      const nextItem = leftItems[index + 1]
      cursorY += ascent + metrics.actualBoundingBoxDescent + resolveGap(item, nextItem)
    }

    if (visibleParams.brand) {
      const brandImage = await loadBrandImage(formValue.brand_url)
      if (runId !== drawTaskRef.current)
        return
      const brandSlot = Math.max(0, brandReserve - brandInnerGap)
      const brandRight = leftBlockX + leftBlockWidth - brandInnerGap
      const brandY = imageHeight + padding + (contentHeight - brandHeight) / 2
      if (brandImage) {
        const naturalWidth = brandImage.naturalWidth || brandImage.width
        const naturalHeight = brandImage.naturalHeight || brandImage.height
        if (naturalWidth > 0 && naturalHeight > 0) {
          const aspect = naturalHeight > 0 ? naturalWidth / naturalHeight : 1
          const clampedAspect = Math.max(0.45, Math.min(4.5, aspect))
          const maxHeight = brandHeight * 0.92
          const maxWidth = brandSlot * 0.96

          let effectiveWidth = maxWidth
          let effectiveHeight = effectiveWidth / clampedAspect

          if (effectiveHeight > maxHeight) {
            effectiveHeight = maxHeight
            effectiveWidth = maxHeight * clampedAspect
          }

          if (effectiveWidth > brandSlot) {
            effectiveWidth = brandSlot
            effectiveHeight = brandSlot / clampedAspect
          }
          if (effectiveHeight > brandHeight) {
            effectiveHeight = brandHeight
            effectiveWidth = brandHeight * clampedAspect
          }

          const toneKey = formValue.brand_url || ''
          const brandX = brandRight - effectiveWidth
          const adjustedBrandY = brandY + (brandHeight - effectiveHeight) / 2

          ctx.save()
          const logoTone = brandToneCacheRef.current.get(toneKey) ?? 'unknown'
          const invertForContrast = (watermarkBg === 'black' && logoTone === 'dark') || (watermarkBg === 'white' && logoTone === 'light')
          if (invertForContrast)
            ctx.filter = 'invert(1) brightness(1.35)'
          ctx.drawImage(brandImage, brandX, adjustedBrandY, effectiveWidth, effectiveHeight)
          ctx.restore()
        }
      }
      else {
        ctx.fillStyle = watermarkBg === 'black' ? 'rgba(255,255,255,0.2)' : 'rgba(0,0,0,0.12)'
        const fallbackWidth = Math.max(0, brandSlot)
        ctx.fillRect(brandRight - fallbackWidth, brandY, fallbackWidth, brandHeight)
      }
    }

    if (rightItems.length > 0) {
      const rightBlockX = bannerWidth - padding - rightBlockWidth
      const rightBlockTop = imageHeight + padding + (contentHeight - rightContentHeight) / 2
      let rightCursorY = rightBlockTop
      for (let index = 0; index < rightItems.length; index++) {
        const item = rightItems[index]
        applyFont(ctx, item)
        const metrics = ctx.measureText('M')
        const ascent = metrics.actualBoundingBoxAscent
        const text = clampText(ctx, item.text, item.font, rightBlockWidth)
        if (text)
          ctx.fillText(text, rightBlockX, rightCursorY + ascent)
        const nextItem = rightItems[index + 1]
        rightCursorY += ascent + metrics.actualBoundingBoxDescent + resolveGap(item, nextItem)
      }

      if (showSplit) {
        const splitX = rightBlockX - splitMargin - splitWidth / 2
        ctx.strokeStyle = getSplitColor(watermarkBg)
        ctx.lineWidth = splitWidth
        ctx.beginPath()
        ctx.moveTo(splitX, imageHeight + padding + (contentHeight - splitHeight) / 2)
        ctx.lineTo(splitX, imageHeight + padding + (contentHeight - splitHeight) / 2 + splitHeight)
        ctx.stroke()
      }
    }
  }, [canvasRef, formValue.brand_url, formValue.date, formValue.device, formValue.fontFamily, formValue.fontSize, formValue.fontWeight, formValue.gps, formValue.model, formValue.scale, imageRef, isMobile, loadBrandImage, visibleParams.brand, visibleParams.date, visibleParams.device, visibleParams.gps, visibleParams.model, watermarkBg, watermarkTheme])

  useEffect(() => {
    if (!imageRef.current)
      return
    void drawPreview()
  }, [drawPreview, imageSize.height, imageSize.width])

  useEffect(() => {
    const loadInitialImage = async () => {
      try {
        const randomImg = getRandomImage()
        await loadCanvasImage(randomImg)
        const response = await fetch(randomImg)
        const blob = await response.blob()
        const exifData = await exifr.parse(blob)
        const parsedExif = parseExifData(exifData)
        const brand = parsedExif.brand || initialFormValue.brand
        const updatedFormValue = {
          ...initialFormValue,
          ...parsedExif,
          brand,
          brand_url: getBrandUrl(brand),
        }
        formRef.current?.setFieldsValue(updatedFormValue)
        setFormValue(updatedFormValue)
        setExifBlob(await extractExifRaw(blob))
        setUploadImgType(blob.type)
      }
      catch (error) {
        console.error('Error loading initial image:', error)
      }
    }
    void loadInitialImage()
  }, [formRef, initialFormValue, loadCanvasImage])

  const handleAdd = useCallback(async (file: RcFile): Promise<false> => {
    try {
      const exifData = await exifr.parse(file)
      const parsedExif = parseExifData(exifData)
      const brand = parsedExif.brand || formValue.brand
      const updatedFormValue = {
        ...formValue,
        ...parsedExif,
        brand,
        brand_url: getBrandUrl(brand),
      }
      formRef.current?.setFieldsValue(updatedFormValue)
      setFormValue(updatedFormValue)

      revokeObjectUrl()
      const objectUrl = URL.createObjectURL(file)
      objectUrlRef.current = objectUrl
      await loadCanvasImage(objectUrl)

      const parsedExifBlob = await extractExifRaw(file)
      setExifBlob(parsedExifBlob)
      setUploadImgType(file.type)
    }
    catch (error) {
      console.error('Error parsing EXIF data:', error)
      message.error('无法识别照片特定数据，请换一张照片', 300)
    }
    return false
  }, [formRef, formValue, loadCanvasImage, revokeObjectUrl])

  const handleDownload = useCallback(async (exifEnable: boolean): Promise<void> => {
    const canvas = canvasRef.current
    if (!canvas) {
      message.error('找不到画布')
      return
    }

    const type = uploadImgType === 'image/png' ? 'image/png' : 'image/jpeg'
    const quality = type === 'image/jpeg' ? 0.85 : undefined

    try {
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((result) => {
          if (result)
            resolve(result)
          else
            reject(new Error('无法生成图片数据'))
        }, type, quality)
      })

      let outputBlob = blob
      if (exifEnable && exifBlob && type === 'image/jpeg')
        outputBlob = await embedExifRaw(exifBlob, blob)

      const objectUrl = URL.createObjectURL(outputBlob)
      const link = document.createElement('a')
      link.href = objectUrl
      link.download = `${Date.now()}.${type.replace('image/', '')}`
      document.body.appendChild(link)
      link.click()
      link.remove()
      setTimeout(() => URL.revokeObjectURL(objectUrl), 0)
    }
    catch (error) {
      console.error('Download Error:', error)
      message.error('导出失败，请重试')
    }
  }, [canvasRef, exifBlob, uploadImgType])

  const handleFormChange = useCallback((_: any, values: ExifParamsForm) => {
    setFormValue(prev => ({
      ...prev,
      ...values,
      brand_url: getBrandUrl(values.brand || prev.brand),
    }))
  }, [])

  const handleFontSizeChange = useCallback((fontSize: 'small' | 'normal' | 'large') => {
    const sizeMap: Record<typeof fontSize, string> = {
      small: 'var(--font-size-small)',
      normal: 'var(--font-size-normal)',
      large: 'var(--font-size-large)',
    }
    document.documentElement.style.setProperty('--current-font-size', sizeMap[fontSize])
    setFormValue(prev => ({ ...prev, fontSize }))
  }, [])

  const handleFontWeightChange = useCallback((fontWeight: 'normal' | 'bold' | 'black') => {
    const weightMap: Record<typeof fontWeight, string> = {
      normal: 'var(--font-weight-normal)',
      bold: 'var(--font-weight-bold)',
      black: 'var(--font-weight-black)',
    }
    document.documentElement.style.setProperty('--current-font-weight', weightMap[fontWeight])
    setFormValue(prev => ({ ...prev, fontWeight }))
  }, [])

  const handleFontFamilyChange = useCallback((fontFamily: 'default' | 'caveat' | 'misans' | 'helvetica' | 'futura' | 'avenir' | 'didot') => {
    const familyMap: Record<typeof fontFamily, string> = {
      default: 'var(--font-family-default)',
      caveat: 'var(--font-family-caveat)',
      misans: 'var(--font-family-misans)',
      helvetica: 'var(--font-family-helvetica)',
      futura: 'var(--font-family-futura)',
      avenir: 'var(--font-family-avenir)',
      didot: 'var(--font-family-didot)',
    }
    document.documentElement.style.setProperty('--current-font-family', familyMap[fontFamily])
    setFormValue(prev => ({ ...prev, fontFamily }))
  }, [])

  const handleScaleChange = useCallback((scale: number) => {
    const clamped = clampBannerScale(scale)
    const appliedScale = computeEffectiveScale(clamped, imageSize.width, imageSize.height, isMobile)
    document.documentElement.style.setProperty('--banner-scale', appliedScale.toString())
    setFormValue(prev => ({ ...prev, scale: clamped }))
  }, [imageSize.height, imageSize.width, isMobile])

  const handleExhibitionClick = useCallback(async (brand: string) => {
    const brandImageUrl = `./exhibition/${brand.toLowerCase()}.jpg`
    try {
      await loadCanvasImage(brandImageUrl)
      const response = await fetch(brandImageUrl)
      const blob = await response.blob()
      const exifData = await exifr.parse(blob)
      const parsedExif = parseExifData(exifData)
      const parsedBrand = parsedExif.brand || brand
      const updatedFormValue = {
        ...formValue,
        ...parsedExif,
        brand: parsedBrand,
        brand_url: getBrandUrl(parsedBrand),
      }
      formRef.current?.setFieldsValue(updatedFormValue)
      setFormValue(updatedFormValue)
      setExifBlob(await extractExifRaw(blob))
      setUploadImgType(blob.type)
    }
    catch (error) {
      console.error('Error loading exhibition image exif:', error)
    }
  }, [formRef, formValue, loadCanvasImage])

  return {
    canvasRef,
    formValue,
    handleAdd,
    handleDownload,
    handleFormChange,
    handleFontSizeChange,
    handleFontWeightChange,
    handleFontFamilyChange,
    handleScaleChange,
    handleExhibitionClick,
  }
}
