/**
 * 艾love日记 · NFC情侣小程序
 * 入口文件 — 全局生命周期 + 云开发初始化 + 全局状态管理
 */

App({

  /**
   * 小程序启动 — 初始化云开发环境
   */
  onLaunch(options) {
    // 初始化云开发（需在微信开发者工具中配置环境ID）
    if (wx.cloud) {
      wx.cloud.init({
        env: 'cloud1-d8gukvv34c6197d5c',           // TODO: 替换为你的云开发环境ID
        traceUser: true               // 追踪用户调用
      })
    }

    // 获取系统信息
    const systemInfo = wx.getSystemInfoSync()
    this.globalData.systemInfo = systemInfo
    this.globalData.isAndroid = systemInfo.platform === 'android'
    this.globalData.isIOS = systemInfo.platform === 'ios'
    this.globalData.safeArea = systemInfo.safeArea || null
    this.globalData.statusBarHeight = systemInfo.statusBarHeight || 20

    // 检查启动场景 — 是否从NFC唤醒
    if (options.query && options.query.deviceToken) {
      this.globalData.nfcDeviceToken = options.query.deviceToken
      this.globalData.nfcLaunched = true
    }

    // 恢复本地缓存的登录态
    this.restoreLoginState()
  },

  /**
   * 小程序显示 — 处理热启动NFC唤醒
   */
  onShow(options) {
    // 热启动时接收NFC参数
    if (options.query && options.query.deviceToken) {
      this.globalData.nfcDeviceToken = options.query.deviceToken
      this.globalData.nfcLaunched = true

      // 通知当前页面处理NFC唤醒
      const pages = getCurrentPages()
      const currentPage = pages[pages.length - 1]
      if (currentPage && currentPage.handleNfcWake) {
        currentPage.handleNfcWake(options.query.deviceToken)
      }
    }
  },

  /**
   * 恢复本地缓存的登录态
   */
  restoreLoginState() {
    const userInfo = wx.getStorageSync('userInfo')
    const openid = wx.getStorageSync('openid')
    if (userInfo && openid) {
      this.globalData.userInfo = userInfo
      this.globalData.openid = openid
      this.globalData.isLoggedIn = true
    }
  },

  /**
   * 全局共享数据
   */
  globalData: {
    // 用户
    userInfo: null,           // 微信用户信息（头像、昵称）
    openid: null,             // 微信OPENID
    isLoggedIn: false,        // 登录态

    // 情侣
    coupleId: null,           // 情侣关系ID
    partnerInfo: null,        // 对方信息
    isPaired: false,          // 是否已配对

    // NFC
    nfcDeviceToken: null,     // NFC唤醒携带的设备Token
    nfcLaunched: false,       // 是否从NFC唤醒
    isAndroid: false,         // Android系统
    isIOS: false,             // iOS系统

    // 系统
    systemInfo: null,         // 系统信息
    safeArea: null,           // 安全区域
    statusBarHeight: 20,      // 状态栏高度

    // 未读
    unreadCount: 0            // 未读互动数
  }
})
