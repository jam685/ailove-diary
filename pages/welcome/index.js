/**
 * welcome 欢迎引导页
 *
 * 首次启动页面：品牌展示 + 微信登录
 * 已登录用户自动跳转首页
 */

const { wxLogin } = require('../../utils/auth')

Page({

  data: {
    /** 登录中状态 */
    logging: false,
    /** 动画阶段：0=品牌展示 1=按钮出现 */
    animStage: 0,
    /** 隐私协议勾选 */
    agreePrivacy: false
  },

  onLoad() {
    // 检查登录态 — 已登录则直接跳转
    const openid = wx.getStorageSync('openid')
    if (openid) {
      wx.switchTab({ url: '/pages/index/index' })
      return
    }

    // 延迟展示按钮（品牌动画先播放）
    setTimeout(() => {
      this.setData({ animStage: 1 })
    }, 1500)
  },

  /**
   * 微信一键登录
   */
  async onWechatLogin() {
    if (this.data.logging) return

    if (!this.data.agreePrivacy) {
      wx.showToast({
        title: '请先阅读并同意隐私协议',
        icon: 'none'
      })
      return
    }

    this.setData({ logging: true })

    try {
      const result = await wxLogin()

      if (result && result.openid) {
        wx.showToast({
          title: '登录成功',
          icon: 'success',
          duration: 1200
        })

        // 跳转首页
        setTimeout(() => {
          wx.switchTab({ url: '/pages/index/index' })
        }, 800)
      }
    } catch (err) {
      console.error('[welcome] 登录失败:', err)
      wx.showToast({
        title: '登录失败，请检查网络后重试',
        icon: 'none'
      })
    } finally {
      this.setData({ logging: false })
    }
  },

  /**
   * 切换隐私协议勾选
   */
  onTogglePrivacy() {
    this.setData({ agreePrivacy: !this.data.agreePrivacy })
  },

  /**
   * 查看隐私协议
   */
  onViewPrivacy() {
    wx.showModal({
      title: '隐私协议',
      content: '叽里啾啾重视你的隐私。我们仅收集必要的微信头像和昵称用于功能展示，不会向第三方分享你的个人信息。NFC数据仅存储在本地和云开发环境中。',
      showCancel: false,
      confirmText: '我知道了'
    })
  },

  /**
   * 跳过登录，先看看
   */
  onSkip() {
    wx.switchTab({ url: '/pages/index/index' })
  }
})
