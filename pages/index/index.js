/**
 * index 首页仪表盘（Tab 1）
 *
 * 核心页面：
 * - 桃花飘落背景
 * - 纪念日天数计数器
 * - 情侣双人卡片
 * - 快捷互动按钮组
 * - 最新互动预览
 * - NFC 唤醒处理
 */

const { fetchUserStatus, requireLogin, logout } = require('../../utils/auth')

const app = getApp()

Page({

  data: {
    /** 用户信息 */
    userInfo: null,
    /** 对方信息 */
    partnerInfo: null,
    /** 情侣关系 */
    couple: null,
    /** 是否已配对 */
    isPaired: false,
    /** 未读互动数 */
    unreadCount: 0,
    /** 最新互动（预览用） */
    latestInteraction: null,
    /** 加载状态 */
    loading: true,
    /** 页面刷新中 */
    refreshing: false,
    /** 配对邀请码弹窗 */
    showPairModal: false,
    /** 生成的邀请码 */
    inviteCode: '',
    /** 邀请码过期时间戳 */
    inviteExpireAt: 0,
    /** 倒计时文本 mm:ss */
    countdownText: '10:00',
    /** 正在生成邀请码 */
    generatingCode: false,
    /** 生成错误信息 */
    inviteError: ''
  },

  /** 配对倒计时定时器 */
  _pairTimer: null,

  onLoad() {
    // ---- 登录守卫 ----
    if (!requireLogin()) return
    // -------------------

    this._loadStatus()
  },

  onShow() {
    // ---- 登录守卫 ----
    if (!requireLogin()) return
    // -------------------

    // 每次显示刷新状态
    this._loadStatus()

    // 处理NFC唤醒
    if (app.globalData.nfcLaunched && app.globalData.nfcDeviceToken) {
      const token = app.globalData.nfcDeviceToken
      app.globalData.nfcLaunched = false
      app.globalData.nfcDeviceToken = null
      this._handleNfcWake(token)
    }
  },

  /**
   * 处理NFC唤醒（供App.onShow调用）
   */
  handleNfcWake(deviceToken) {
    this._handleNfcWake(deviceToken)
  },

  /**
   * 下拉刷新
   */
  async onPullDownRefresh() {
    this.setData({ refreshing: true })
    await this._loadStatus()
    wx.stopPullDownRefresh()
    this.setData({ refreshing: false })
  },

  /**
   * 加载用户状态
   */
  async _loadStatus() {
    try {
      this.setData({ loading: true })

      const { user, partner, couple, unreadCount } = await fetchUserStatus()

      if (!user) {
        // 登录态失效 — 清除缓存后跳转引导页
        logout()
        wx.redirectTo({ url: '/pages/welcome/index' })
        return
      }

      // 加载最新互动
      let latestInteraction = null
      if (couple && couple.status === 'active') {
        const interactRes = await wx.cloud.callFunction({
          name: 'getInteractions',
          data: { action: 'list', page: 1, pageSize: 1 }
        })

        if (interactRes.result.success && interactRes.result.list.length > 0) {
          latestInteraction = interactRes.result.list[0]
        }
      }

      this.setData({
        userInfo: user,
        partnerInfo: partner,
        couple,
        isPaired: !!(couple && couple.status === 'active'),
        unreadCount: unreadCount || 0,
        latestInteraction,
        loading: false
      })

      // 更新 TabBar 未读红点
      if (unreadCount > 0) {
        wx.setTabBarBadge({
          index: 1,  // 互动 Tab
          text: unreadCount > 99 ? '99+' : String(unreadCount)
        }).catch(() => {})
      } else {
        wx.removeTabBarBadge({ index: 1 }).catch(() => {})
      }

    } catch (err) {
      console.error('[index] 加载状态失败:', err)
      this.setData({ loading: false })

      wx.showToast({
        title: '加载失败，下拉刷新试试',
        icon: 'none'
      })
    }
  },

  /**
   * 处理NFC唤醒
   */
  _handleNfcWake(deviceToken) {
    // 判断设备是否已绑定
    if (!this.data.userInfo) return

    const { deviceIds, coupleId } = this.data.userInfo
    const isBound = deviceIds && deviceIds.includes(deviceToken)

    if (!isBound) {
      // 未绑定 — 跳转绑定页
      wx.navigateTo({
        url: `/pages/bind/index?deviceToken=${deviceToken}`
      })
      return
    }

    if (!coupleId) {
      // 已绑定但未配对 — 一键生成邀请码
      wx.showModal({
        title: '提示',
        content: '你还没有和TA配对哦，点击确定生成邀请码~',
        confirmText: '生成邀请码',
        cancelText: '稍后',
        success: (res) => {
          if (res.confirm) {
            this.onGoPair()
          }
        }
      })
      return
    }

    // 已绑定+已配对 — 自动发送预设互动
    this._autoSendNfcTouch(deviceToken)
  },

  /**
   * NFC触碰自动发送互动
   */
  async _autoSendNfcTouch(deviceToken) {
    try {
      const res = await wx.cloud.callFunction({
        name: 'sendInteraction',
        data: {
          type: 'nfc_touch',
          triggerSource: 'nfc'
        }
      })

      if (res.result.success) {
        wx.vibrateShort({ type: 'medium' }).catch(() => {})

        wx.showToast({
          title: '💗 触碰已发送！',
          icon: 'none',
          duration: 1500
        })

        // 刷新互动列表
        this._loadStatus()
      }
    } catch (err) {
      console.error('[index] NFC自动发送失败:', err)
    }
  },

  /**
   * 快捷互动发送成功
   */
  onInteractionSent(e) {
    const { type } = e.detail

    // 局部更新最新互动
    this.setData({
      latestInteraction: {
        type,
        direction: 'sent',
        createdAt: new Date()
      }
    })

    // 震动反馈
    wx.vibrateShort({ type: 'light' }).catch(() => {})
  },

  /**
   * 跳转互动中心
   */
  onGoInteract() {
    wx.switchTab({ url: '/pages/interact/index' })
  },

  /**
   * 跳转时光轴
   */
  onGoTimeline() {
    wx.switchTab({ url: '/pages/timeline/index' })
  },

  /**
   * 一键生成邀请码 — 点击"去配对"直接调云函数，弹窗展示邀请码
   */
  async onGoPair() {
    if (this.data.generatingCode) return
    this.setData({ generatingCode: true, inviteError: '' })

    try {
      const res = await wx.cloud.callFunction({
        name: 'pairCouple',
        data: { action: 'generate' }
      })

      const result = res.result
      if (result.success) {
        this.setData({
          showPairModal: true,
          inviteCode: result.inviteCode,
          inviteExpireAt: result.expireAt,
          countdownText: this._formatCountdown(result.expireMinutes * 60),
          generatingCode: false
        })
        this._startPairCountdown()
      } else {
        this.setData({
          inviteError: result.error || '生成失败，请重试',
          generatingCode: false
        })
        wx.showToast({ title: result.error || '生成失败', icon: 'none' })
      }
    } catch (err) {
      console.error('[index] 生成邀请码失败:', err)
      this.setData({
        inviteError: '网络异常，请重试',
        generatingCode: false
      })
      wx.showToast({ title: '网络异常，请重试', icon: 'none' })
    }
  },

  /**
   * 启动配对倒计时（每1秒更新）
   */
  _startPairCountdown() {
    this._clearPairTimer()
    this._pairTimer = setInterval(() => {
      const remaining = Math.floor((this.data.inviteExpireAt - Date.now()) / 1000)
      if (remaining <= 0) {
        this._clearPairTimer()
        this.setData({ countdownText: '已过期' })
        return
      }
      this.setData({ countdownText: this._formatCountdown(remaining) })
    }, 1000)
  },

  /**
   * 清除配对倒计时
   */
  _clearPairTimer() {
    if (this._pairTimer) {
      clearInterval(this._pairTimer)
      this._pairTimer = null
    }
  },

  /**
   * 格式化倒计时 mm:ss
   */
  _formatCountdown(seconds) {
    const m = Math.floor(seconds / 60)
    const s = seconds % 60
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
  },

  /**
   * 复制邀请码
   */
  onCopyInviteCode() {
    if (!this.data.inviteCode) return
    wx.setClipboardData({
      data: this.data.inviteCode,
      success: () => {
        wx.showToast({ title: '邀请码已复制', icon: 'success' })
      }
    })
  },

  /**
   * 关闭配对弹窗
   */
  onClosePairModal() {
    this._clearPairTimer()
    this.setData({ showPairModal: false })
  },

  /**
   * 分享 — 携带邀请码
   */
  onShareAppMessage() {
    if (this.data.inviteCode) {
      return {
        title: '快来和我配对艾love日记吧！',
        path: `/pages/pair/index?code=${this.data.inviteCode}`
      }
    }
    return {
      title: '艾love日记 · 记录每一份甜蜜',
      path: '/pages/index/index'
    }
  },

  /**
   * 跳转个人中心
   */
  onGoProfile() {
    wx.switchTab({ url: '/pages/profile/index' })
  },

  /**
   * 纪念日里程碑事件
   */
  onMilestone(e) {
    const { label } = e.detail

    // 特殊纪念日弹窗庆祝
    wx.showModal({
      title: `🎉 ${label}`,
      content: '今天是个特别的日子！要不要记录下来？',
      confirmText: '记录一下',
      cancelText: '知道了',
      success: (res) => {
        if (res.confirm) {
          wx.navigateTo({ url: '/pages/memory/index' })
        }
      }
    })
  }
})
