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

const { fetchUserStatus } = require('../../utils/auth')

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
    refreshing: false
  },

  onLoad() {
    this._loadStatus()
  },

  onShow() {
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
        // 未登录 — 跳转引导页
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
      // 已绑定但未配对 — 提示配对
      wx.showModal({
        title: '提示',
        content: '你还没有和TA配对哦，去配对后就可以给对方发送甜蜜互动啦~',
        confirmText: '去配对',
        cancelText: '稍后',
        success: (res) => {
          if (res.confirm) {
            wx.navigateTo({ url: '/pages/pair/index' })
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
   * 跳转配对页
   */
  onGoPair() {
    wx.navigateTo({ url: '/pages/pair/index' })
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
