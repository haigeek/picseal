import type { ExifParamsForm } from '../types'
import moment from 'moment'
import { BrandsList } from './BrandUtils'

export const DefaultPictureExif = {
  model: 'XIAOMI 13 ULTRA',
  date: moment().format('YYYY.MM.DD HH:mm'),
  gps: `41°12'47"N 124°00'16"W`,
  device: '75mm f/1.8 1/33s ISO800',
  brand: 'leica',
  brand_url: './brand/leica.svg',
  scale: 0.7,
  fontSize: 'normal',
  fontWeight: 'bold',
  fontFamily: 'misans',
}

export const ExhibitionImages = [
  './exhibition/apple.jpg',
  './exhibition/canon.jpg',
  './exhibition/dji.jpg',
  './exhibition/fujifilm.jpg',
  './exhibition/huawei.jpg',
  './exhibition/leica.jpg',
  './exhibition/xiaomi.jpg',
  './exhibition/nikon.jpg',
  './exhibition/sony.jpg',
  './exhibition/panasonic.jpg',
]

// 格式化 GPS 数据
export function formatGPS(gps: number[] | string | undefined, gpsRef: string | undefined): string {
  if (!gps || (Array.isArray(gps) && gps.length === 0))
    return ''
  if (Array.isArray(gps)) {
    const [deg = 0, min = 0, sec = 0] = gps
    const degrees = `${Math.floor(Number(deg) || 0)}`.padStart(2, '0')
    const minutes = `${Math.floor(Number(min) || 0)}`.padStart(2, '0')
    const seconds = `${Math.round(Number(sec) || 0)}`.padStart(2, '0')
    return `${degrees}°${minutes}'${seconds}"${gpsRef || ''}`.trim()
  }
  const matches = gps.match(/(\d+\.?\d*)|([NSWE]$)/gim)
  if (!matches)
    return ''
  const [degrees, minutes, seconds, dir] = matches.map(item => (!Number.isNaN(Number(item)) ? `${~~item}`.padStart(2, '0') : item))
  if (gpsRef)
    return `${degrees}°${minutes}'${seconds}"${gpsRef}`
  else if (dir)
    return `${degrees}°${minutes}'${seconds}"${dir}`
  else return `${degrees}°${minutes}'${seconds}"`
}

// 格式化品牌
export function formatBrand(make: string | undefined): string | undefined {
  if ((make || '') === 'Arashi Vision') {
    return 'insta360'
  }
  const brand = (make || '').toLowerCase()
  for (const b of BrandsList.map(b => b.toLowerCase())) {
    if (brand.includes(b)) {
      return b
    }
  }
  return brand || undefined
}

// 格式化曝光时间
export function formatExposureTime(exposureTime: number | string | undefined): string {
  if (exposureTime === undefined || exposureTime === null)
    return ''
  if (typeof exposureTime === 'number') {
    if (exposureTime === 0)
      return ''
    if (exposureTime >= 1)
      return `${Math.round(exposureTime)}`
    const denominator = Math.round(1 / exposureTime)
    return denominator ? `1/${denominator}` : ''
  }
  const [numerator, denominator] = exposureTime.split('/').filter(Boolean).map(item => Math.floor(Number(item)))
  return [numerator, denominator].join('/')
}

// 格式化拍摄时间
export function formatDateTimeOriginal(dateTimeOriginal: string | Date | undefined): string {
  if (!dateTimeOriginal)
    return moment().format('YYYY.MM.DD HH:mm')
  return moment(dateTimeOriginal).format('YYYY.MM.DD HH:mm')
}

export function formatModel(model: string, brand: string): string {
  const camera_model: string = model.replace(/[",]/g, '')
  if (brand === 'sony') {
    return camera_model.replace(/[",]/g, '').replace('ILCE-', 'α').toLowerCase()
  }
  if (brand === 'nikon corporation') {
    return camera_model.replace(/Z/gi, 'ℤ')
  }
  if (brand === 'panasonic') {
    if (camera_model.startsWith('DMC-') || camera_model.startsWith('DC-'))
      return `LUMIX ${camera_model}`
  }
  return camera_model
}

// 解析 EXIF 数据
export function parseExifData(data: Record<string, any> | null | undefined): Partial<ExifParamsForm> {
  if (!data)
    return {}

  const make = typeof data.Make === 'string' ? data.Make.replace(/[",]/g, '') : ''
  const brand = formatBrand(make)

  const modelRaw = typeof data.Model === 'string' ? data.Model : ''
  const model = modelRaw ? formatModel(modelRaw, brand || '') : ''

  const gpsLatitude = formatGPS(data.GPSLatitude, data.GPSLatitudeRef)
  const gpsLongitude = formatGPS(data.GPSLongitude, data.GPSLongitudeRef)
  const gps = [gpsLatitude, gpsLongitude].filter(Boolean).join(' ').trim()

  const focalLength = typeof data.FocalLengthIn35mmFilm === 'number'
    ? `${Math.round(data.FocalLengthIn35mmFilm)}mm`
    : typeof data.FocalLength === 'number'
      ? `${Math.round(data.FocalLength)}mm`
      : ''
  const aperture = data.FNumber ? `f/${Number(data.FNumber).toFixed(1)}` : ''
  const exposureTime = formatExposureTime(data.ExposureTime)
  const exposure = exposureTime ? `${exposureTime}s` : ''
  const isoSource = data.ISO ?? data.PhotographicSensitivity ?? data.ISOSpeedRatings
  const isoValue = Array.isArray(isoSource) ? isoSource[0] : isoSource
  const iso = isoValue ? `ISO${isoValue}` : ''
  const device = [focalLength, aperture, exposure, iso].filter(Boolean).join(' ').trim()

  const result: Partial<ExifParamsForm> = {}
  if (model)
    result.model = model
  if (data.DateTimeOriginal || data.CreateDate)
    result.date = formatDateTimeOriginal(data.DateTimeOriginal || data.CreateDate)
  if (gps)
    result.gps = gps
  if (device)
    result.device = device
  if (brand)
    result.brand = brand

  return result
}

// 在组件初始化时随机选择一张照片
export function getRandomImage() {
  const randomIndex = Math.floor(Math.random() * ExhibitionImages.length)
  return ExhibitionImages[randomIndex]
}

export function dataURLtoBlob(dataURL: string): Blob {
  const byteString: string = atob(dataURL.split(',')[1])
  const mimeString: string = dataURL.split(',')[0].split(':')[1].split(';')[0]
  const ab = new ArrayBuffer(byteString.length)
  const ia = new Uint8Array(ab)
  for (let i: number = 0; i < byteString.length; i++) {
    ia[i] = byteString.charCodeAt(i)
  }
  return new Blob([ab], { type: mimeString })
}
