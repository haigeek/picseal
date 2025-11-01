import type { RcFile } from 'antd/es/upload'

import type { ExifParamsForm } from '../types'
import { message } from 'antd'
import { toJpeg, toPng } from 'html-to-image'
import exifr from 'exifr'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { getBrandUrl } from '../utils/BrandUtils'
import { dataURLtoBlob, getRandomImage, parseExifData } from '../utils/ImageUtils'
import { embedExifRaw, extractExifRaw } from '../utils/JpegExifUtils'


export function useImageHandlers(formRef: any, initialFormValue: ExifParamsForm, watermarkBg: 'white' | 'black', watermarkTheme: 'classic' | 'glass', visibleParams: any) {
  const [formValue, setFormValue] = useState<ExifParamsForm>(initialFormValue)

  // 计算 shouldInvertLogo
  const invertLogoBrands = useMemo(() => new Set(['apple', 'sony']), [])
  const normalizedBrand = useMemo(() => (formValue.brand || '').toLowerCase(), [formValue.brand])
  const shouldInvertLogo = useMemo(() => visibleParams.brand && invertLogoBrands.has(normalizedBrand), [visibleParams.brand, normalizedBrand])
  const [imgUrl, setImgUrl] = useState<string>(getRandomImage())
  const imgRef = useRef<HTMLImageElement>(null)
  const [uploadImgType, setUploadImgType] = useState<string>()
  const [exifBlob, setExifBlob] = useState<Blob | null>(null)
  const rawScaleRef = useRef<number>(1)

  const updateImageScale = useCallback(() => {
    const imgElement = imgRef.current
    if (!imgElement)
      return
    const displayedWidth = imgElement.clientWidth || imgElement.offsetWidth
    const naturalWidth = imgElement.naturalWidth || displayedWidth
    if (!displayedWidth || !naturalWidth) {
      return
    }
    const rawRatio = naturalWidth > 0 ? displayedWidth / naturalWidth : 1
    rawScaleRef.current = rawRatio > 0 ? rawRatio : 1
    const previewWidth = Math.min(960, Math.max(320, Math.round(naturalWidth)))
    document.documentElement.style.setProperty('--preview-width', `${previewWidth}px`)
  }, [])

  useEffect(() => {
    const initialScale = typeof initialFormValue.scale === 'number' ? initialFormValue.scale : 0.7
    document.documentElement.style.setProperty('--banner-scale', initialScale.toString())
  }, [initialFormValue.scale])

  useEffect(() => {
    const handleResize = () => {
      updateImageScale()
    }
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [updateImageScale])

  useEffect(() => {
    const imgElement = imgRef.current
    if (!imgElement)
      return
    const handleLoad = () => updateImageScale()
    imgElement.addEventListener('load', handleLoad)
    updateImageScale()
    return () => {
      imgElement.removeEventListener('load', handleLoad)
    }
  }, [imgUrl, updateImageScale])

  useEffect(() => {
    const loadInitialImage = async () => {
      try {
        const randomImg = getRandomImage()
        setImgUrl(randomImg)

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
        if (imgRef.current)
          imgRef.current.classList.add('loaded')
        updateImageScale()
      }
      catch (error) {
        console.error('Error loading initial image:', error)
      }
    }

    loadInitialImage()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // 处理文件上传
  const handleAdd = async (file: RcFile): Promise<false> => {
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
      setImgUrl(URL.createObjectURL(file))
      const parsedExifBlob = await extractExifRaw(file)
      setExifBlob(parsedExifBlob)
      setUploadImgType(file.type)
      if (imgRef.current)
        imgRef.current.classList.add('loaded')
      updateImageScale()
    }
    catch (error) {
      console.error('Error parsing EXIF data:', error)
      message.error('无法识别照片特定数据，请换一张照片', 300)
    }
    return false
  }

  // 导出图片
  const handleDownload = async (exifEnable: boolean): Promise<void> => {
    const previewBoard = document.querySelector('.preview-board')
    const imgElement = imgRef.current
    if (!previewBoard || !imgElement) {
      message.error('找不到预览容器')
      return
    }

    // 智能计算导出尺寸，控制文件大小
    const naturalWidth = imgElement.naturalWidth
    const naturalHeight = imgElement.naturalHeight
    const displayedWidth = imgElement.clientWidth

    // 计算基础缩放比例
    const baseScaleRatio = naturalWidth / displayedWidth

    // 根据图片尺寸智能调整缩放策略
    let finalScale: number
    if (naturalWidth > 4000 || naturalHeight > 4000) {
      // 超高分辨率图片，使用1.5倍缩放
      finalScale = Math.min(baseScaleRatio, 1.5)
    } else if (naturalWidth > 2000 || naturalHeight > 2000) {
      // 高分辨率图片，使用2倍缩放
      finalScale = Math.min(baseScaleRatio, 2)
    } else {
      // 普通分辨率图片，直接使用原始比例
      finalScale = Math.min(baseScaleRatio, 3)
    }

    // 确保最小缩放比例，避免质量太差
    finalScale = Math.max(finalScale, 1)

    try {
      let dataUrl: string
      if (uploadImgType === 'image/png') {
        dataUrl = await toPng(previewBoard as HTMLElement, {
          quality: 1.0,
          width: previewBoard.clientWidth * finalScale,
          height: previewBoard.clientHeight * finalScale,
          style: {
            transform: `scale(${finalScale})`,
            transformOrigin: 'top left'
          },
        })
      } else {
        dataUrl = await toJpeg(previewBoard as HTMLElement, {
          quality: 1.0,
          width: previewBoard.clientWidth * finalScale,
          height: previewBoard.clientHeight * finalScale,
          style: {
            transform: `scale(${finalScale})`,
            transformOrigin: 'top left'
          },
        })
      }

      const link = document.createElement('a')
      if (exifEnable && exifBlob) {
        if (uploadImgType === 'image/jpeg' || uploadImgType === 'image/jpg') {
          const imgBlob = dataURLtoBlob(dataUrl)
          const downloadImg = await embedExifRaw(exifBlob, imgBlob)
          link.href = URL.createObjectURL(downloadImg)
        } else {
          console.warn('EXIF 数据仅支持写入 JPEG/JPG 导出文件')
          link.href = dataUrl
        }
      } else {
        link.href = dataUrl
      }

      const fileExt: string = (uploadImgType || 'jpg').replace(/image\//g, '')
      link.download = `${Date.now()}.${fileExt}`
      document.body.appendChild(link)
      link.click()
      link.remove()
    } catch (error) {
      console.error('Download Error:', error)
      message.error('导出失败，请重试')
    }
  }

  // 处理表单更新
  const handleFormChange = (_: any, values: ExifParamsForm): void => {
    setFormValue({
      ...formValue,
      ...values,
      brand_url: getBrandUrl(values.brand || formValue.brand),
    })
  }

  const handleFontSizeChange = (fontSize: 'small' | 'normal' | 'large') => {
    const sizeMap: Record<string, string> = {
      small: 'var(--font-size-small)',
      normal: 'var(--font-size-normal)',
      large: 'var(--font-size-large)',
    }
    document.documentElement.style.setProperty('--current-font-size', sizeMap[fontSize])
    setFormValue(prev => ({ ...prev, fontSize }))
  }

  const handleFontWeightChange = (fontWeight: 'normal' | 'bold' | 'black') => {
    const weightMap: Record<string, string> = {
      normal: 'var(--font-weight-normal)',
      bold: 'var(--font-weight-bold)',
      black: 'var(--font-weight-black)',
    }
    document.documentElement.style.setProperty('--current-font-weight', weightMap[fontWeight])
    setFormValue(prev => ({ ...prev, fontWeight }))
  }

  const handleFontFamilyChange = (fontFamily: 'default' | 'caveat' | 'misans' | 'helvetica' | 'futura' | 'avenir' | 'didot') => {
    const familyMap: Record<string, string> = {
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
  }

  const handleScaleChange = (scale: number) => {
    const clamped = Math.max(0.5, Math.min(1.2, scale))
    document.documentElement.style.setProperty('--banner-scale', clamped.toString())

    setFormValue(prev => ({ ...prev, scale: clamped }))
    // banner scale change does not alter preview width; update ratios so export stays correct
    updateImageScale()
  }

  // 更新处理展览按钮点击的函数
  const handleExhibitionClick = async (brand: string) => {
    const brandImageUrl = `./exhibition/${brand.toLowerCase()}.jpg`

    // Add fade class to trigger animation
    if (imgRef.current) {
      imgRef.current.classList.add('fade')
    }

    // Wait for the fade effect to complete before changing the image
    setTimeout(async () => {
      setImgUrl(brandImageUrl)

      try {
        // Read image file and parse EXIF data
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

      // Remove fade class after the new image is set
      if (imgRef.current) {
        imgRef.current.classList.remove('fade')
        imgRef.current.classList.add('loaded') // Ensure the loaded class is added
      }
      updateImageScale()
    }, 500) // Match the duration of the CSS transition
  }

  return {
    imgRef,
    imgUrl,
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
