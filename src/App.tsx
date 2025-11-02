import type { ExifParamsForm } from './types'
import { DownloadOutlined, PlusOutlined } from '@ant-design/icons'
import { Button, Flex, Form, Input, Radio, Select, Slider, Spin, Switch, Tooltip, Typography, Upload } from 'antd'
import { useEffect, useRef, useState } from 'react'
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

  const { canvasRef, formValue, handleAdd, handleDownload, handleFormChange, handleFontSizeChange, handleFontWeightChange, handleFontFamilyChange, handleScaleChange, handleExhibitionClick, isLoadingImage } = useImageHandlers(formRef, DefaultPictureExif, watermarkBg, watermarkTheme, visibleParams, isMobile)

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
  useEffect(() => {
    if (!isMobile)
      setIsEditorOpen(false)
  }, [isMobile])

  return (
    <div className={`app-root ${isMobile ? 'app-root--mobile' : 'app-root--desktop'}`}>
      <Typography.Title level={4} className="app-title">照片水印生成</Typography.Title>
      {isMobile && isEditorOpen && <div className="mobile-mask" onClick={() => setIsEditorOpen(false)} />}
      <Flex
        className="app-layout"
        gap={isMobile ? 16 : 24}
        align={isMobile ? 'stretch' : 'flex-start'}
        vertical={isMobile}
      >
        <section className="preview-section" style={{ flex: 1 }}>
          <Spin spinning={isLoadingImage} tip="加载中..." size="large">
            <div className="preview-surface">
              <canvas ref={canvasRef} className="preview-canvas" />
            </div>
          </Spin>

          {isMobile && (
            <Flex vertical gap={12} className="mobile-actions">
              <Flex wrap gap="small" justify="center">
                <Flex align="center" gap="small">
                  <Typography.Text>主题</Typography.Text>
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
                <Flex align="center" gap="small">
                  <Typography.Text>背景</Typography.Text>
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
              <Slider
                min={0.5}
                max={1.8}
                step={0.05}
                value={formValue.scale}
                onChange={handleScaleChange}
              />
              <div className="mobile-action-buttons">
                <Upload
                  accept="image/*"
                  beforeUpload={(file) => {
                    handleAdd(file)
                    return false
                  }}
                  fileList={[]}
                  className="mobile-action-item"
                >
                  <Button type="primary" icon={<PlusOutlined />} ghost block>
                    新建照片
                  </Button>
                </Upload>
                <Button
                  block
                  onClick={() => setIsEditorOpen(true)}
                  className="mobile-action-item"
                >
                  更多设置
                </Button>
                <Button
                  type="primary"
                  icon={<DownloadOutlined />}
                  block
                  onClick={() => handleDownload(exifEnable)}
                  className="mobile-action-item export-button-full-width"
                >
                  导出照片
                </Button>
                <span className="mobile-action-filler" aria-hidden="true" />
              </div>
            </Flex>
          )}
        </section>

        <section
          className={`editor-section ${isMobile ? 'editor-section--mobile' : ''} ${isMobile && isEditorOpen ? 'editor-section--mobile-open' : ''}`}
          style={isMobile ? undefined : { flex: '0 0 360px' }}
        >
          {!isMobile && (
            <Flex align="center" gap="small" wrap className="desktop-actions">
              <Upload
                accept="image/*"
                beforeUpload={(file) => {
                  handleAdd(file)
                  return false
                }}
                fileList={[]}
              >
                <Button className="action-button" type="primary" icon={<PlusOutlined />} ghost>
                  新建照片
                </Button>
              </Upload>
              <Button
                className="action-button"
                type="primary"
                icon={<DownloadOutlined />}
                onClick={() => handleDownload(exifEnable)}
              >
                导出照片
              </Button>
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
                />
              </Flex>
            </Flex>
          )}

          <div className="form-card">
            {isMobile && (
              <div className="mobile-editor-header">
                <div className="mobile-handle" />
                <Flex align="center" justify="space-between" className="mobile-editor-bar">
                  <Typography.Text strong>水印设置</Typography.Text>
                  <Button type="link" size="small" onClick={() => setIsEditorOpen(false)}>
                    完成
                  </Button>
                </Flex>
              </div>
            )}
            {!isMobile && (
              <Flex vertical gap="small" className="desktop-theme-controls">
                <Flex align="center" gap="small">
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
                <Flex align="center" gap="small">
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
                <Flex align="center" gap="small">
                  <Typography.Text className="switch-title">横幅大小</Typography.Text>
                  <Slider
                    min={0.5}
                    max={1.8}
                    step={0.05}
                    value={formValue.scale}
                    onChange={handleScaleChange}
                    style={{ flex: 1 }}
                  />
                </Flex>
              </Flex>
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
              >
                <Form.Item name="brand" noStyle>
                  <Select
                    size={isMobile ? 'large' : 'middle'}
                    placeholder="请选择品牌"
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
                    onChange={value => handleFontSizeChange(value as 'small' | 'normal' | 'large')}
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
                    onChange={value => handleFontWeightChange(value as 'normal' | 'bold' | 'black')}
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

            <Flex align="center" gap="small" className="form-footer">
              <Typography.Text className="switch-title">导出 EXIF</Typography.Text>
              <Tooltip placement="topLeft" title="实验性功能：嵌入原图 EXIF 信息至导出图片，只支持 JPEG">
                <Switch
                  checked={exifEnable}
                  onChange={checked => setExifEnable(checked)}
                />
              </Tooltip>
            </Flex>
          </div>
        </section>
      </Flex>
    </div>
  )
}

export default App
