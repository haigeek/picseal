export interface ExifParamsForm {
  model: string
  date: string
  gps: string
  device: string
  brand: string
  brand_url: string
  scale: number
  fontSize: string
  fontWeight: string
  fontFamily: string
}

export interface VisibleParams {
  model: boolean
  date: boolean
  device: boolean
  gps: boolean
  brand: boolean
}
