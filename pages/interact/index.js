/**
 * interact 互动中心（Tab 2）
 *
 * 互动消息列表 + 快捷发送 + 未读标记
 */

const { INTERACTION_INFO } = require('../../utils/constants')
const { formatRelativeTime } = require('../../utils/util')
const { requireLogin } = require('../../utils/auth')

const PAGE_SIZE = 10

Page({

  data: {
    /** 互动列表 */
    list: [],
    /** 当前页码 */
    page: 1,
    /** 是否还有更多 */
    hasMore: false,
    /** 加载中 */
    loading: true,
    /** 加载更多中 */
    loadingMore: false,
    /** 刷新中 */
    refreshing: false,
    /** 互动类型信息映射 */
    typeInfoMap: INTERACTION_INFO,
    /** 用户openid（判断方向） */
    myOpenid: '',
    /** 快捷发送区 */
    showQuickPanel: false
  },

  onLoad() {
    // ---- 登录守卫 ----
    if (!requireLogin()) return
    // -------------------

    const openid = wx.getStorageSync('openid')
    this.setData({ myOpenid: openid || '' })
  },

  onShow() {
    // ---- 登录守卫 ----
    if (!requireLogin()) return
    // -------------------

    // 先标记全部已读，再加载列表，确保列表显示最新已读状态
    this._markAllRead().then(() => this._loadList(true))
  },

  /**
   * 标记全部已读 + 清除 TabBar 红点
   */
  async _markAllRead() {
    try {
      await wx.cloud.callFunction({
        name: 'getInteractions',
        data: { action: 'markAllRead' }
      })
      wx.removeTabBarBadge({ index: 1 }).catch(() => {})
    } catch (err) {
      // 静默失败，不影响主流程
    }
  },

  /**
   * 下拉刷新
   */
  async onPullDownRefresh() {
    this.setData({ refreshing: true })
    await this._loadList(true)
    wx.stopPullDownRefresh()
    this.setData({ refreshing: false })
  },

  /**
   * 上拉加载更多
   */
  onReachBottom() {
    if (this.data.hasMore && !this.data.loadingMore) {
      this._loadList(false)
    }
  },

  /**
   * 加载互动列表
   * @param {boolean} reset - 是否重置到第一页
   */
  async _loadList(reset) {
    if (reset) {
      this.setData({ page: 1, loading: true })
    } else {
      this.setData({ loadingMore: true })
    }

    const page = reset ? 1 : this.data.page

    try {
      const res = await wx.cloud.callFunction({
        name: 'getInteractions',
        data: {
          action: 'list',
          page,
          pageSize: PAGE_SIZE
        }
      })

      const result = res.result

      if (result.success) {
        let newList = reset ? result.list : [...this.data.list, ...result.list]

        // 兜底：进入页面后所有消息强制标为已读（防止云端写入延迟）
        newList = newList.map(item => ({ ...item, isRead: true }))

        this.setData({
          list: newList,
          page: reset ? 2 : page + 1,
          hasMore: result.hasMore,
          loading: false,
          loadingMore: false
        })
      }
    } catch (err) {
      console.error('[interact] 加载互动失败:', err)
      this.setData({ loading: false, loadingMore: false })

      if (reset) {
        wx.showToast({ title: '加载失败', icon: 'none' })
      }
    }
  },

  /**
   * 标记单条已读
   */
  async _markRead(interactionId) {
    try {
      await wx.cloud.callFunction({
        name: 'getInteractions',
        data: {
          action: 'markRead',
          interactionId
        }
      })
    } catch (err) {
      console.warn('[interact] 标记已读失败:', err)
    }
  },

  /**
   * 快捷发送互动
   */
  async onQuickSend(e) {
    const { type } = e.currentTarget.dataset

    try {
      const res = await wx.cloud.callFunction({
        name: 'sendInteraction',
        data: { type, triggerSource: 'manual' }
      })

      if (res.result.success) {
        wx.vibrateShort({ type: 'light' }).catch(() => {})
        wx.showToast({ title: '发送成功！', icon: 'none', duration: 1000 })

        // 刷新列表
        this._loadList(true)
        this.setData({ showQuickPanel: false })
      } else {
        wx.showToast({ title: res.result.error || '发送失败', icon: 'none' })
      }
    } catch (err) {
      console.error('[interact] 发送失败:', err)
      wx.showToast({ title: '网络异常', icon: 'none' })
    }
  },

  /**
   * 切换快捷面板
   */
  onToggleQuickPanel() {
    this.setData({ showQuickPanel: !this.data.showQuickPanel })
  }
})
