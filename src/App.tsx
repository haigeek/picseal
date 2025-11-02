import type { ExifParamsForm } from './types'
import { DownloadOutlined, PlusOutlined } from '@ant-design/icons'
import { Button, Flex, Form, Input, Radio, Select, Slider, Space, Switch, Tooltip, Typography, Upload } from 'antd'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useImageHandlers } from './hooks/useImageHandlers'

import { BrandsList, getBrandUrl } from './utils/BrandUtils.ts'
import { DefaultPictureExif } from './utils/ImageUtils'

import './styles/App.css'

const SampleBrandOptions = [
  { value: 'apple', label: 'Apple' },
  { value: 'canon', label: 'Canon' },
  { value: 'dji', label: 'DJI' },
  { value: 'fujifilm', label: 'Fujifilm' },
  { value: 'huawei', label: 'Huawei' },
  { value: 'leica', label: 'Leica' },
  { value: 'xiaomi', label: 'Xiaomi' },
  { value: 'nikon', label: 'Nikon' },
  { value: 'sony', label: 'Sony' },
  { value: 'panasonic', label: 'Panasonic' },
  { value: 'ricoh', label: 'Ricoh' },
  { value: 'olympus', label: 'Olympus' },
  { value: 'insta360', label: 'Insta360' },
]

function App() {
  const formRef = useRef()
  const [exifEnable, setExifEnable] = useState(true) // 默认打开
  const [watermarkBg, setWatermarkBg] = useState<'white' | 'black'>('white')
  const [watermarkTheme, setWatermarkTheme] = useState<'classic' | 'glass'>('classic')
  const [visibleParams, setVisibleParams] = useState({
    model: true,
    date: true,
    device: true,
    gps: false, // 默认关闭
    brand: true,
  })
  const [selectedSampleBrand, setSelectedSampleBrand] = useState<string | undefined>()
  const [isMobile, setIsMobile] = useState(false)
  const [isEditorOpen, setIsEditorOpen] = useState(false)

  const { imgRef, imgUrl, formValue, handleAdd, handleDownload, handleFormChange, handleFontSizeChange, handleFontWeightChange, handleFontFamilyChange, handleScaleChange, handleExhibitionClick } = useImageHandlers(formRef, DefaultPictureExif, watermarkBg, watermarkTheme, visibleParams)

  const invertLogoBrands = useMemo(() => new Set(['apple', 'sony']), [])
  const normalizedBrand = useMemo(() => (formValue.brand || '').toLowerCase(), [formValue.brand])
  const shouldInvertLogo = useMemo(() => visibleParams.brand && invertLogoBrands.has(normalizedBrand), [visibleParams.brand, normalizedBrand, invertLogoBrands])

  const isLeftTextVisible = useMemo(() => visibleParams.model || visibleParams.date || visibleParams.brand, [visibleParams])
  const isRightTextVisible = useMemo(() => visibleParams.device || visibleParams.gps, [visibleParams])

  // 移动端检测和触摸事件处理
  useEffect(() => {
    const checkMobile = () => {
      const isMobileDevice = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent)
        || (typeof window !== 'undefined' && window.innerWidth <= 768)
      setIsMobile(isMobileDevice)
    }

    checkMobile()
    window.addEventListener('resize', checkMobile)
    return () => window.removeEventListener('resize', checkMobile)
  }, [])

  // 处理编辑器开关
  const toggleEditor = () => {
    setIsEditorOpen(!isEditorOpen)
  }

  // 设置手势元素的ref
  const previewBoardRef = useRef<HTMLDivElement>(null)
  
  return (
    <div className="app-container">
      <div className="workspace">
        <div className="workspace-headings">
          <Typography.Title level={4}>照片水印生成</Typography.Title>
        </div>
        <section className="workspace-preview">
          {isMobile && (
            <div className="mobile-header">
              <div className="mobile-header-left">
                <Typography.Text className="mobile-title">Picseal</Typography.Text>
              </div>
            </div>
          )}

          <div className="preview-box">
            <div ref={previewBoardRef} className="preview-board" id="preview">
              <img ref={imgRef} className="preview-picture" src={imgUrl} alt="Preview" />
              <div className={`preview ${watermarkBg === 'black' ? 'preview--dark' : 'preview--light'}`}>
                <div className={`preview-info${watermarkTheme === 'glass' ? ' preview-info--glass' : ''}`}>
                  <div className={`preview-info-left${!visibleParams.brand ? ' preview-info-left--no-logo' : ''}${(!isLeftTextVisible && !visibleParams.brand) ? ' preview-info-left--brand-only' : ''}`}>
                    {visibleParams.model && (
                      <div className="preview-info-model">{formValue.model}</div>
                    )}
                    {visibleParams.date && (
                      <div className="preview-info-date">{formValue.date}</div>
                    )}
                    {visibleParams.brand && (
                      <div className="preview-info-brand">
                        <img
                          src={formValue.brand_url}
                          alt="Brand"
                          className={shouldInvertLogo ? 'brand-logo--invert' : ''}
                        />
                      </div>
                    )}
                  </div>
                  {isRightTextVisible && visibleParams.brand && (
                    <div className="preview-info-split"></div>
                  )}
                  {isRightTextVisible && (
                    <div className="preview-info-right">
                      {visibleParams.device && (
                        <div className="preview-info-device">{formValue.device}</div>
                      )}
                      {visibleParams.gps && (
                        <div className="preview-info-gps">{formValue.gps}</div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {!isMobile && (
            <div className="theme-panel">
              <Flex align="center" gap="small" wrap>
                <Upload
                  accept="image/*"
                  beforeUpload={(file) => {
                    handleAdd(file)
                    return false
                  }}
                  fileList={[]}
                >
                  <Button type="primary" shape="round" icon={<PlusOutlined />} ghost>
                    新建照片
                  </Button>
                </Upload>
                <Flex align="center" gap="small" wrap className="sample-brand-control">
                  <Typography.Text className="switch-title">示例品牌</Typography.Text>
                  <Select
                    allowClear
                    placeholder="选择示例品牌"
                    value={selectedSampleBrand}
                    onChange={(value) => {
                      setSelectedSampleBrand(value)
                      if (value)
                        handleExhibitionClick(value)
                    }}
                    onClear={() => setSelectedSampleBrand(undefined)}
                    options={SampleBrandOptions}
                    className="sample-brand-select"
                    dropdownClassName="brand-dropdown"
                  />
                </Flex>
              </Flex>
            </div>
          )}

          {isMobile && (
            <div className="mobile-controls">
              <div className="mobile-controls-section">
                <Flex align="center" gap="small" justify="center" wrap>
                  <Flex align="center" gap="small" className="mobile-control-item">
                    <Typography.Text className="mobile-control-label">主题</Typography.Text>
                    <Radio.Group
                      value={watermarkTheme}
                      onChange={event => setWatermarkTheme(event.target.value as 'classic' | 'glass')}
                      optionType="button"
                      buttonStyle="solid"
                      size="small"
                    >
                      <Radio.Button value="classic">经典</Radio.Button>
                      <Radio.Button value="glass">缤纷</Radio.Button>
                    </Radio.Group>
                  </Flex>
                  <Flex align="center" gap="small" className="mobile-control-item">
                    <Typography.Text className="mobile-control-label">背景</Typography.Text>
                    <Radio.Group
                      value={watermarkBg}
                      onChange={event => setWatermarkBg(event.target.value as 'white' | 'black')}
                      optionType="button"
                      buttonStyle="solid"
                      size="small"
                    >
                      <Radio.Button value="white">白色</Radio.Button>
                      <Radio.Button value="black">黑色</Radio.Button>
                    </Radio.Group>
                  </Flex>
                </Flex>
              </div>

              <div className="mobile-controls-section">
                <Flex align="center" gap="small" className="mobile-control-item">
                  <Typography.Text className="mobile-control-label">横幅大小</Typography.Text>
                  <Slider
                    className="mobile-scale-slider"
                    min={0.5}
                    max={1}
                    step={0.05}
                    value={formValue.scale}
                    onChange={handleScaleChange}
                    style={{ flex: 1, minWidth: 120 }}
                  />
                </Flex>
              </div>

              <div className="mobile-controls-section">
                <Upload
                  accept="image/*"
                  beforeUpload={(file) => {
                    handleAdd(file)
                    return false
                  }}
                  fileList={[]}
                  style={{ width: '100%' }}
                >
                  <Button
                    type="primary"
                    shape="round"
                    icon={<PlusOutlined />}
                    ghost
                    style={{ width: '100%', marginBottom: 8 }}
                  >
                    新建照片
                  </Button>
                </Upload>
                <Button
                  type="primary"
                  shape="round"
                  size="large"
                  icon={<DownloadOutlined />}
                  onClick={() => {
                    handleDownload(exifEnable)
                    setIsEditorOpen(false)
                  }}
                  className="mobile-export-btn"
                >
                  导出照片
                </Button>
              </div>
            </div>
          )}
        </section>

        <section className={`workspace-editor ${isMobile && isEditorOpen ? 'mobile-open' : ''}`}>
          {isMobile && (
            <>
              <div className="mobile-handle-bar" onClick={toggleEditor} />
              <div className="mobile-title">水印设置</div>
            </>
          )}
          <div className="props">
            <div className="props-option">
              {!isMobile && (
                <div className="props-theme-controls">
                  <Space size="middle" align="center" wrap>
                    <Flex align="center" gap="small" className="theme-control-row">
                      <Typography.Text className="switch-title">水印主题</Typography.Text>
                      <Radio.Group
                        value={watermarkTheme}
                        onChange={event => setWatermarkTheme(event.target.value as 'classic' | 'glass')}
                        optionType="button"
                        buttonStyle="solid"
                        size="small"
                      >
                        <Radio.Button value="classic">经典</Radio.Button>
                        <Radio.Button value="glass">缤纷</Radio.Button>
                      </Radio.Group>
                    </Flex>
                    <Flex align="center" gap="small" className="theme-control-row theme-control-row--full">
                      <Typography.Text className="switch-title">水印背景</Typography.Text>
                      <Radio.Group
                        value={watermarkBg}
                        onChange={event => setWatermarkBg(event.target.value as 'white' | 'black')}
                        optionType="button"
                        buttonStyle="solid"
                        size="small"
                      >
                        <Radio.Button value="white">白色</Radio.Button>
                        <Radio.Button value="black">黑色</Radio.Button>
                      </Radio.Group>
                    </Flex>
                    <Flex align="center" gap="small" className="scale-control">
                      <Typography.Text className="switch-title">横幅大小</Typography.Text>
                      <Slider
                        className="scale-slider"
                        min={0.5}
                        max={1}
                        step={0.05}
                        value={formValue.scale}
                        onChange={handleScaleChange}
                      />
                    </Flex>
                  </Space>
                </div>
              )}
              <Form
                ref={formRef}
                layout="vertical"
                size="small"
                initialValues={formValue as ExifParamsForm}
                onValuesChange={handleFormChange}
              >
                <Form.Item
                  label={(
                    <div className="label-with-switch">
                      <span>相机品牌</span>
                      <Switch
                        size={isMobile ? 'default' : 'small'}
                        checked={visibleParams.brand}
                        onChange={checked => setVisibleParams(prev => ({ ...prev, brand: checked }))}
                      />
                    </div>
                  )}
                  className="brand-field"
                >
                  <Form.Item name="brand" noStyle>
                    <Select
                      size={isMobile ? 'large' : 'middle'}
                      placeholder="请选择品牌"
                      dropdownClassName="brand-dropdown"
                    >
                      {BrandsList.map((brand) => {
                        const slug = brand === 'Arashi Vision'
                          ? 'insta360'
                          : brand === '未收录'
                            ? 'unknow'
                            : brand.toLowerCase()
                        const iconUrl = getBrandUrl(slug)
                        return (
                          <Select.Option key={slug} value={slug}>
                            <Flex align="center" gap="small" className="brand-option">
                              <img src={iconUrl} alt={brand} className="brand-option-icon" />
                              <span>{brand}</span>
                            </Flex>
                          </Select.Option>
                        )
                      })}
                    </Select>
                  </Form.Item>
                </Form.Item>
                <Form.Item
                  label={(
                    <div className="label-with-switch">
                      <span>相机型号</span>
                      <Switch
                        size={isMobile ? 'default' : 'small'}
                        checked={visibleParams.model}
                        onChange={checked => setVisibleParams(prev => ({ ...prev, model: checked }))}
                      />
                    </div>
                  )}
                  name="model"
                >
                  <Input size={isMobile ? 'large' : 'middle'} />
                </Form.Item>
                <Form.Item
                  label={(
                    <div className="label-with-switch">
                      <span>拍摄参数</span>
                      <Switch
                        size={isMobile ? 'default' : 'small'}
                        checked={visibleParams.device}
                        onChange={checked => setVisibleParams(prev => ({ ...prev, device: checked }))}
                      />
                    </div>
                  )}
                  name="device"
                >
                  <Input size={isMobile ? 'large' : 'middle'} />
                </Form.Item>
                <Form.Item
                  label={(
                    <div className="label-with-switch">
                      <span>拍摄时间</span>
                      <Switch
                        size={isMobile ? 'default' : 'small'}
                        checked={visibleParams.date}
                        onChange={checked => setVisibleParams(prev => ({ ...prev, date: checked }))}
                      />
                    </div>
                  )}
                  name="date"
                >
                  <Input size={isMobile ? 'large' : 'middle'} />
                </Form.Item>
                <Form.Item
                  label={(
                    <div className="label-with-switch">
                      <span>拍摄地点</span>
                      <Switch
                        size={isMobile ? 'default' : 'small'}
                        checked={visibleParams.gps}
                        onChange={checked => setVisibleParams(prev => ({ ...prev, gps: checked }))}
                      />
                    </div>
                  )}
                  name="gps"
                >
                  <Input size={isMobile ? 'large' : 'middle'} />
                </Form.Item>

                <Form.Item label="字体样式">
                  <Flex gap="small" wrap>
                    <Select
                      size={isMobile ? 'large' : 'middle'}
                      placeholder="大小"
                      value={formValue.fontSize}
                      onChange={(value) => handleFontSizeChange(value as 'small' | 'normal' | 'large')}
                      style={{ flex: 1, minWidth: 100 }}
                    >
                      <Select.Option value="small">小</Select.Option>
                      <Select.Option value="normal">正常</Select.Option>
                      <Select.Option value="large">大</Select.Option>
                    </Select>
                    <Select
                      size={isMobile ? 'large' : 'middle'}
                      placeholder="粗细"
                      value={formValue.fontWeight}
                      onChange={(value) => handleFontWeightChange(value as 'normal' | 'bold' | 'black')}
                      style={{ flex: 1, minWidth: 100 }}
                    >
                      <Select.Option value="normal">正常</Select.Option>
                      <Select.Option value="bold">加粗</Select.Option>
                      <Select.Option value="black">黑体</Select.Option>
                    </Select>
                  </Flex>
                </Form.Item>
                <Form.Item label="字体" name="fontFamily">
                  <Select size={isMobile ? 'large' : 'middle'} onChange={handleFontFamilyChange}>
                    <Select.Option value="default">Default</Select.Option>
                    <Select.Option value="misans">MiSans</Select.Option>
                    <Select.Option value="caveat">Caveat</Select.Option>
                    <Select.Option value="helvetica">Helvetica Neue</Select.Option>
                    <Select.Option value="futura">Futura</Select.Option>
                    <Select.Option value="avenir">Avenir</Select.Option>
                    <Select.Option value="didot">Didot</Select.Option>
                  </Select>
                </Form.Item>
              </Form>

              <div className="props-actions">
                {isMobile && (
                  <>
                    <Flex align="center" gap="small">
                      <Typography.Text className="switch-title">导出 EXIF</Typography.Text>
                      <Tooltip placement="topLeft" title="实验性功能：嵌入原图 EXIF 信息至导出图片，只支持 JPEG">
                        <Switch
                          checked={exifEnable}
                          onChange={checked => setExifEnable(checked)}
                        />
                      </Tooltip>
                    </Flex>
                  </>
                )}
                {!isMobile && (
                  <>
                    <Flex align="center" gap="small">
                      <Typography.Text className="switch-title">导出 EXIF</Typography.Text>
                      <Tooltip placement="topLeft" title="实验性功能：嵌入原图 EXIF 信息至导出图片，只支持 JPEG">
                        <Switch
                          checked={exifEnable}
                          onChange={checked => setExifEnable(checked)}
                        />
                      </Tooltip>
                    </Flex>
                    <Button
                      className="export-button"
                      type="primary"
                      shape={isMobile ? 'default' : 'round'}
                      icon={<DownloadOutlined />}
                      onClick={() => {
                        handleDownload(exifEnable)
                        if (isMobile) {
                          setIsEditorOpen(false)
                        }
                      }}
                    >
                      导出照片
                    </Button>
                  </>
                )}
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}

export default App
