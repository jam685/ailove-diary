/**
 * pair 情侣配对页
 *
 * 两种模式：
 * - 创建邀请：生成6位邀请码 + 10分钟倒计时
 * - 加入配对：输入6位邀请码
 */

const { isValidInviteCode } = require('../../utils/util')
const { requireLogin } = require('../../utils/auth')

Page({

  data: {
    /** 当前Tab：create | join */
    activeTab: 'create',

    // ===== 创建模式 =====
    /** 邀请码 */
    inviteCode: '',
    /** 过期时间戳 */
    expireAt: 0,
    /** 剩余秒数 */
    countdown: 0,
    /** 倒计时文本 */
    countdownText: '',
    /** 是否正在生成 */
    generating: false,
    /** 是否已生成 */
    generated: false,

    // ===== 加入模式 =====
    /** 输入的邀请码 */
    inputCode: '',
    /** 输入框长度（6位） */
    codeLength: 6,
    /** 是否正在加入 */
    joining: false,

    // ===== 计时器 =====
    _timer: null
  },

  onLoad(options) {
    // ---- 登录守卫 ----
    if (!requireLogin()) return
    // -------------------

    // 支持从分享链接进入（携带邀请码）
    if (options.code) {
      this.setData({
        activeTab: 'join',
        inputCode: options.code.toUpperCase()
      })
    }
  },

  onUnload() {
    this._clearTimer()
  },

  /**
   * 切换Tab
   */
  onSwitchTab(e) {
    const tab = e.currentTarget.dataset.tab
    this.setData({ activeTab: tab })
  },

  // ========== 创建邀请 ==========

  /**
   * 生成邀请码
   */
  async onGenerate() {
    if (this.data.generating) return

    this.setData({ generating: true })

    try {
      const res = await wx.cloud.callFunction({
        name: 'pairCouple',
        data: { action: 'generate' }
      })

      const result = res.result

      if (result.success) {
        this.setData({
          inviteCode: result.inviteCode,
          expireAt: result.expireAt,
          countdown: result.expireMinutes * 60,
          countdownText: this._formatCountdown(result.expireMinutes * 60),
          generated: true
        })

        // 启动倒计时
        this._startCountdown()

      } else {
        wx.showToast({
          title: result.error || '生成失败',
          icon: 'none'
        })
      }
    } catch (err) {
      console.error('[pair] 生成邀请码失败:', err)
      wx.showToast({ title: '网络异常，请重试', icon: 'none' })
    } finally {
      this.setData({ generating: false })
    }
  },

  /**
   * 开始倒计时
   */
  _startCountdown() {
    this._clearTimer()

    this.data._timer = setInterval(() => {
      const remaining = Math.floor((this.data.expireAt - Date.now()) / 1000)

      if (remaining <= 0) {
        this._clearTimer()
        this.setData({
          countdown: 0,
          countdownText: '已过期',
          generated: false
        })
        return
      }

      this.setData({
        countdown: remaining,
        countdownText: this._formatCountdown(remaining)
      })
    }, 1000)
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
   * 清除计时器
   */
  _clearTimer() {
    if (this.data._timer) {
      clearInterval(this.data._timer)
      this.data._timer = null
    }
  },

  /**
   * 复制邀请码
   */
  onCopyCode() {
    if (!this.data.inviteCode) return

    wx.setClipboardData({
      data: this.data.inviteCode,
      success: () => {
        wx.showToast({ title: '邀请码已复制', icon: 'success' })
      }
    })
  },

  /**
   * 分享邀请码
   */
  onShareAppMessage() {
    return {
      title: '快来和我配对艾love日记吧！',
      path: `/pages/pair/index?code=${this.data.inviteCode}`,
      imageUrl: ''  // 可设置分享图片
    }
  },

  // ========== 加入配对 ==========

  /**
   * 输入邀请码
   */
  onCodeInput(e) {
    const value = e.detail.value.toUpperCase().slice(0, 6)
    this.setData({ inputCode: value })
  },

  /**
   * 提交加入配对
   */
  async onJoin() {
    const { inputCode, joining } = this.data

    if (joining) return

    // 校验格式
    if (inputCode.length !== 6) {
      wx.showToast({ title: '请输入6位邀请码', icon: 'none' })
      return
    }

    if (!isValidInviteCode(inputCode)) {
      wx.showToast({ title: '邀请码格式不正确', icon: 'none' })
      return
    }

    this.setData({ joining: true })

    try {
      const res = await wx.cloud.callFunction({
        name: 'pairCouple',
        data: {
          action: 'join',
          inviteCode: inputCode
        }
      })

      const result = res.result

      if (result.success) {
        // 配对成功动画
        wx.showModal({
          title: '🎉 配对成功！',
          content: `你和${result.partner?.nickName || 'TA'}已经成功配对啦！\n开始你们的甜蜜之旅吧~`,
          showCancel: false,
          confirmText: '太棒了',
          success: () => {
            wx.switchTab({ url: '/pages/index/index' })
          }
        })
      } else {
        wx.showToast({
          title: result.error || '配对失败',
          icon: 'none',
          duration: 2500
        })
      }
    } catch (err) {
      console.error('[pair] 加入配对失败:', err)
      wx.showToast({ title: '网络异常，请重试', icon: 'none' })
    } finally {
      this.setData({ joining: false })
    }
  }
})
