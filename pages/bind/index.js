/**
 * bind NFC设备绑定页
 *
 * 流程：NFC雷达扫描 → 检测标签 → 解析deviceToken → 云函数绑定 → 成功
 * iOS降级：手动输入设备码
 */

const { checkNFCSupport, startNFCScan, stopNFCScan } = require('../../utils/nfc')
const { parseDeviceToken } = require('../../utils/util')
const { DEVICE_TYPES, DEVICE_TYPE_INFO } = require('../../utils/constants')
const { requireLogin } = require('../../utils/auth')

Page({

  data: {
    /** NFC支持状态 */
    nfcSupported: true,
    /** 当前阶段：scanning | detected | binding | success | error */
    stage: 'scanning',
    /** 错误信息 */
    errorMsg: '',
    /** 检测到的deviceToken */
    detectedToken: '',
    /** 设备类型选择 */
    deviceTypes: Object.entries(DEVICE_TYPE_INFO).map(([value, info]) => ({
      value, label: info.label, icon: info.icon
    })),
    selectedType: 'bracelet',
    /** 设备昵称 */
    deviceName: '',
    /** 快捷动作 */
    quickActions: [
      { value: 'heartbeat', label: '💗 心跳' },
      { value: 'kiss',      label: '💋 亲亲' },
      { value: 'hug',       label: '🤗 抱抱' },
      { value: 'message',   label: '📝 留言' }
    ],
    selectedAction: 'heartbeat',
    /** iOS手动输入模式 */
    showManualInput: false,
    manualToken: '',
    /** 雷达动画 */
    radarAnimating: true
  },

  onLoad(options) {
    // ---- 登录守卫 ----
    if (!requireLogin()) return
    // -------------------

    // 检查NFC支持
    this._checkNFC()

    // 如果从NFC唤醒进入，直接获取token
    if (options.deviceToken) {
      this.setData({
        detectedToken: options.deviceToken,
        stage: 'detected'
      })
    }
  },

  onShow() {
    if (this.data.nfcSupported && this.data.stage === 'scanning') {
      this._startScan()
    }
  },

  onHide() {
    stopNFCScan()
  },

  onUnload() {
    stopNFCScan()
  },

  /**
   * 检查NFC支持
   */
  async _checkNFC() {
    const result = await checkNFCSupport()
    this.setData({
      nfcSupported: result.supported
    })

    if (!result.supported) {
      this.setData({ showManualInput: true })
    }
  },

  /**
   * 启动NFC扫描
   */
  _startScan() {
    this.setData({ stage: 'scanning', errorMsg: '', radarAnimating: true })

    startNFCScan({
      onStatusChange: (status) => {
        if (status === 'scanning') {
          this.setData({ radarAnimating: true })
        }
      },
      onSuccess: (deviceToken, parsed) => {
        stopNFCScan()
        this.setData({
          detectedToken: deviceToken,
          stage: 'detected',
          radarAnimating: false
        })

        // 震动反馈
        wx.vibrateShort({ type: 'medium' }).catch(() => {})
      },
      onError: (err) => {
        console.error('[bind] NFC错误:', err)

        this.setData({
          stage: 'error',
          errorMsg: err.message || '读取失败，请保持手机与首饰贴合2秒',
          radarAnimating: false
        })

        // 2秒后恢复扫描状态
        setTimeout(() => {
          if (this.data.stage === 'error') {
            this.setData({ stage: 'scanning', errorMsg: '', radarAnimating: true })
          }
        }, 2500)
      }
    })
  },

  /**
   * 重新扫描
   */
  onRescan() {
    this.setData({ detectedToken: '' })
    this._startScan()
  },

  /**
   * 确认绑定
   */
  async onConfirmBind() {
    const { detectedToken, selectedType, deviceName, selectedAction } = this.data

    if (!detectedToken) {
      wx.showToast({ title: '未检测到设备', icon: 'none' })
      return
    }

    this.setData({ stage: 'binding' })

    try {
      const res = await wx.cloud.callFunction({
        name: 'nfcBind',
        data: {
          deviceToken: detectedToken,
          deviceType: selectedType,
          deviceName: deviceName || '我的艾love首饰',
          quickAction: selectedAction
        }
      })

      const result = res.result

      if (result.success) {
        this.setData({ stage: 'success' })

        // 成功震动+动画
        wx.vibrateShort({ type: 'heavy' }).catch(() => {})

        // 1.5秒后返回
        setTimeout(() => {
          wx.navigateBack()
        }, 2000)

      } else {
        this.setData({
          stage: 'error',
          errorMsg: result.error || '绑定失败'
        })
      }

    } catch (err) {
      console.error('[bind] 绑定失败:', err)
      this.setData({
        stage: 'error',
        errorMsg: '网络异常，请重试'
      })
    }
  },

  /**
   * 选择设备类型
   */
  onSelectType(e) {
    this.setData({ selectedType: e.currentTarget.dataset.value })
  },

  /**
   * 选择快捷动作
   */
  onSelectAction(e) {
    this.setData({ selectedAction: e.currentTarget.dataset.value })
  },

  /**
   * 设备名称输入
   */
  onNameInput(e) {
    this.setData({ deviceName: e.detail.value })
  },

  /**
   * 切换手动输入模式（iOS降级）
   */
  onToggleManual() {
    this.setData({ showManualInput: !this.data.showManualInput })
  },

  /**
   * 手动输入设备码
   */
  onManualTokenInput(e) {
    this.setData({ manualToken: e.detail.value.toUpperCase() })
  },

  /**
   * 手动绑定
   */
  onManualBind() {
    const { manualToken, selectedType, deviceName, selectedAction } = this.data

    // 校验格式
    const parsed = parseDeviceToken(manualToken)
    if (!parsed.valid) {
      wx.showToast({
        title: '设备码格式不正确，请检查输入',
        icon: 'none'
      })
      return
    }

    this.setData({ detectedToken: manualToken })
    this.onConfirmBind()
  }
})
