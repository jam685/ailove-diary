/**
 * 艾love日记 · 登录鉴权工具
 *
 * 微信登录流程（2024+ 新版，wx.getUserProfile 已废弃）：
 * 1. 调用 wx.login 获取临时 code
 * 2. 调用云函数 getUserStatus，由云函数通过 code2Session 获取 OPENID
 * 3. 云函数在后台创建/查询用户记录（新用户使用默认昵称头像）
 * 4. 缓存 openid 到本地和 globalData
 * 5. 头像/昵称通过 profile 页面的 chooseAvatar + nickname input 单独设置
 */

const app = getApp()

/**
 * 微信登录
 * 通过 wx.login + 云函数获取 OPENID，不依赖已废弃的 getUserProfile
 * @returns {Promise<{openid: string, user: object}>}
 */
async function wxLogin() {
  try {
    // 调用云函数 — 云函数通过 wx-server-sdk 的 cloud.getWXContext().OPENID 自动获取 openid
    // 无需 wx.login(code2Session)，也无需已废弃的 getUserProfile
    const cloudRes = await wx.cloud.callFunction({
      name: 'getUserStatus',
      data: { action: 'login' }
    })

    const result = cloudRes.result

    if (!result || result.error) {
      throw new Error(result?.error || '云函数调用失败')
    }

    const { openid, user } = result

    if (!openid) {
      throw new Error('未能获取 openid')
    }

    // 3. 缓存到本地
    wx.setStorageSync('userInfo', user)
    wx.setStorageSync('openid', openid)
    wx.setStorageSync('coupleId', user.coupleId || '')

    // 4. 更新全局状态
    app.globalData.userInfo = user
    app.globalData.openid = openid
    app.globalData.isLoggedIn = true
    app.globalData.coupleId = user.coupleId || null
    app.globalData.isPaired = !!user.coupleId

    return { openid, user }

  } catch (err) {
    console.error('[auth] 登录失败:', err)
    throw err
  }
}

/**
 * 检查登录态是否有效
 * @returns {boolean}
 */
function isLoggedIn() {
  const openid = wx.getStorageSync('openid')
  return !!openid
}

/**
 * 登录守卫 — 同步检查登录态，未登录则立即跳转欢迎页
 *
 * 所有需要登录的页面在 onLoad / onShow 第一行调用：
 *   if (!requireLogin()) return;
 *
 * @returns {boolean} true=已登录可继续, false=已触发跳转页应停止
 */
function requireLogin() {
  if (isLoggedIn()) {
    return true
  }
  wx.redirectTo({ url: '/pages/welcome/index' })
  return false
}

/**
 * 获取当前用户完整状态
 * 从云函数获取用户+情侣+未读数
 * @returns {Promise<object>}
 */
async function fetchUserStatus() {
  try {
    const res = await wx.cloud.callFunction({
      name: 'getUserStatus',
      data: { action: 'status' }
    })

    const { user, partner, couple, unreadCount } = res.result

    // 更新全局状态
    if (user) {
      app.globalData.userInfo = user
      app.globalData.coupleId = user.coupleId || null
      app.globalData.isPaired = !!user.coupleId
    }
    if (partner) {
      app.globalData.partnerInfo = partner
    }
    if (typeof unreadCount === 'number') {
      app.globalData.unreadCount = unreadCount
    }

    // 更新缓存
    if (user) {
      wx.setStorageSync('userInfo', user)
      wx.setStorageSync('coupleId', user.coupleId || '')
    }

    return { user, partner, couple, unreadCount }
  } catch (err) {
    console.error('[auth] 获取用户状态失败:', err)
    throw err
  }
}

/**
 * 退出登录
 * 清除本地缓存和全局状态
 */
function logout() {
  wx.removeStorageSync('userInfo')
  wx.removeStorageSync('openid')
  wx.removeStorageSync('coupleId')

  app.globalData.userInfo = null
  app.globalData.openid = null
  app.globalData.isLoggedIn = false
  app.globalData.coupleId = null
  app.globalData.partnerInfo = null
  app.globalData.isPaired = false
  app.globalData.unreadCount = 0
}

module.exports = {
  wxLogin,
  isLoggedIn,
  requireLogin,
  fetchUserStatus,
  logout
}
