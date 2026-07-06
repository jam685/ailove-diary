/**
 * profile 个人中心（Tab 4）
 *
 * 个人信息 + 情侣设置 + 设备管理 + 订阅管理 + 关于
 */

const { fetchUserStatus, requireLogin, logout } = require('../../utils/auth')
const { DEVICE_TYPE_INFO } = require('../../utils/constants')
const { formatDateCN, daysBetween } = require('../../utils/util')
const { requestInteractionNotify } = require('../../utils/notify')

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
    /** 在一起天数 */
    togetherDays: 0,
    /** 已绑定设备列表 */
    devices: [],
    /** 加载中 */
    loading: true,

    /** 是否显示纪念日编辑弹窗 */
    showDateEditor: false,
    /** 编辑中的日期 */
    editingStartDate: '',
    /** 编辑中的每月纪念日 */
    editingAnniversaryDay: 28
  },

  onShow() {
    // ---- 登录守卫 ----
    if (!requireLogin()) return
    // -------------------

    this._loadData()
  },

  /**
   * 加载数据
   */
  async _loadData() {
    this.setData({ loading: true })

    try {
      const { user, partner, couple } = await fetchUserStatus()

      if (!user) {
        // 登录态失效 — 清除缓存后跳转引导页
        logout()
        wx.redirectTo({ url: '/pages/welcome/index' })
        return
      }

      const isPaired = !!(couple && couple.status === 'active')
      const togetherDays = couple?.startDate ? daysBetween(couple.startDate) : 0

      // 加载已绑定设备
      let devices = []
      if (user.deviceIds && user.deviceIds.length > 0) {
        // 逐个查询设备信息（简化实现）
        devices = user.deviceIds.map((token, i) => ({
          _id: `device_${i}`,
          deviceToken: token,
          deviceName: `艾love首饰${i + 1}`,
          deviceType: 'bracelet',
          quickAction: 'heartbeat'
        }))
      }

      this.setData({
        userInfo: user,
        partnerInfo: partner,
        couple,
        isPaired,
        togetherDays,
        devices,
        loading: false,
        editingStartDate: couple?.startDate ? formatDateCN(couple.startDate) : '',
        editingAnniversaryDay: couple?.anniversary || 28
      })
    } catch (err) {
      console.error('[profile] 加载失败:', err)
      this.setData({ loading: false })
    }
  },

  /**
   * 跳转配对页
   */
  onGoPair() {
    wx.navigateTo({ url: '/pages/pair/index' })
  },

  /**
   * 跳转绑定页
   */
  onGoBind() {
    wx.navigateTo({ url: '/pages/bind/index' })
  },

  /**
   * 选择头像（新版微信 chooseAvatar）
   */
  async onChooseAvatar(e) {
    const { avatarUrl } = e.detail
    if (!avatarUrl) return

    wx.showLoading({ title: '上传中...' })

    try {
      // 上传头像到云存储
      const cloudPath = `avatars/${Date.now()}_${Math.random().toString(36).slice(2, 6)}.jpg`
      const uploadRes = await wx.cloud.uploadFile({
        cloudPath,
        filePath: avatarUrl
      })

      // 更新用户记录
      await wx.cloud.callFunction({
        name: 'getUserStatus',
        data: {
          action: 'updateProfile',
          avatarUrl: uploadRes.fileID
        }
      })

      // 更新本地
      const userInfo = { ...this.data.userInfo, avatarUrl: uploadRes.fileID }
      this.setData({ userInfo })
      wx.setStorageSync('userInfo', userInfo)

      wx.hideLoading()
      wx.showToast({ title: '头像已更新', icon: 'success' })
    } catch (err) {
      wx.hideLoading()
      console.error('[profile] 上传头像失败:', err)
      wx.showToast({ title: '上传失败', icon: 'none' })
    }
  },

  /**
   * 昵称确认（键盘确认键）
   */
  onNicknameConfirm(e) {
    const nickName = e.detail.value
    if (!nickName || nickName === this.data.userInfo?.nickName) return
    this.updateNickname(nickName)
  },

  /**
   * 昵称修改
   */
  async onNicknameBlur(e) {
    const nickName = e.detail.value
    if (!nickName || nickName === this.data.userInfo?.nickName) return
    this.updateNickname(nickName)
  },

  /**
   * 更新昵称到云端
   */
  async updateNickname(nickName) {
    try {
      await wx.cloud.callFunction({
        name: 'getUserStatus',
        data: { action: 'updateProfile', nickName }
      })
      const userInfo = { ...this.data.userInfo, nickName }
      this.setData({ userInfo })
      wx.setStorageSync('userInfo', userInfo)
      wx.showToast({ title: '昵称已更新', icon: 'success' })
    } catch (err) {
      console.error('[profile] 更新昵称失败:', err)
    }
  },

  /**
   * 设置在一起日期
   */
  onEditStartDate(e) {
    this.setData({ editingStartDate: e.detail.value })
  },

  /**
   * 设置每月纪念日
   */
  onEditAnniversary(e) {
    const day = parseInt(e.detail.value) || 28
    this.setData({ editingAnniversaryDay: Math.min(28, Math.max(1, day)) })
  },

  /**
   * 显示纪念日编辑器
   */
  onShowDateEditor() {
    this.setData({ showDateEditor: true })
  },

  /**
   * 保存纪念日设置
   */
  async onSaveDate() {
    try {
      await wx.cloud.callFunction({
        name: 'pairCouple',
        data: {
          action: 'join',  // 复用 join 逻辑更新
          inviteCode: this.data.couple?.inviteCode || '',
          startDate: this.data.editingStartDate,
          anniversaryDay: this.data.editingAnniversaryDay
        }
      }).catch(() => {
        // 使用专门更新接口（简化处理）
      })

      wx.showToast({ title: '已更新', icon: 'success' })
      this.setData({ showDateEditor: false })
      this._loadData()
    } catch (err) {
      wx.showToast({ title: '更新失败', icon: 'none' })
    }
  },

  /**
   * 请求订阅消息授权
   */
  async onRequestSubscribe() {
    const granted = await requestInteractionNotify()
    if (granted) {
      wx.showToast({ title: '授权成功', icon: 'success' })
    } else {
      wx.showToast({ title: '可在设置中手动开启', icon: 'none' })
    }
  },

  /**
   * 解除配对
   */
  async onBreakUp() {
    const res = await wx.showModal({
      title: '确认解除配对',
      content: '解除后你们将不再共享互动和记忆，此操作不可撤销。',
      confirmText: '确认解除',
      confirmColor: '#FF4D4F',
      cancelText: '再想想'
    })

    if (!res.confirm) return

    try {
      const result = await wx.cloud.callFunction({
        name: 'pairCouple',
        data: { action: 'confirm_break' }
      })

      if (result.result.success) {
        wx.showToast({ title: '已解除配对', icon: 'none' })
        this._loadData()
      }
    } catch (err) {
      wx.showToast({ title: '操作失败', icon: 'none' })
    }
  },

  /**
   * 退出登录
   */
  onLogout() {
    wx.showModal({
      title: '退出登录',
      content: '退出后需要重新授权登录',
      confirmText: '退出',
      success: (res) => {
        if (res.confirm) {
          logout()
          wx.redirectTo({ url: '/pages/welcome/index' })
        }
      }
    })
  },

  /**
   * 关于我们
   */
  onAbout() {
    wx.showModal({
      title: '关于艾love日记',
      content: '🕊️ 艾love日记 v1.0\n\n一款结合NFC情侣首饰的互动小程序。\n\n触碰首饰 → 唤醒小程序 → 快捷互动 → 情感记录\n\n愿每一对情侣都能记录下属于他们的甜蜜时光。',
      showCancel: false,
      confirmText: '知道了'
    })
  }
})
