/**
 * timeline 时光轴（Tab 3）
 *
 * 按月份分组的记忆列表
 * 竖线 + 桃花节点 + 记忆卡片
 */

const PAGE_SIZE = 10
const { requireLogin } = require('../../utils/auth')

Page({

  data: {
    /** 月份分组 [{ month, year, monthNum, items }] */
    groups: [],
    /** 当前页 */
    page: 1,
    /** 是否还有更多 */
    hasMore: false,
    /** 加载中 */
    loading: true,
    /** 加载更多 */
    loadingMore: false,
    /** 刷新中 */
    refreshing: false,
    /** 标签筛选 */
    activeTag: '',
    /** 标签列表 */
    tagFilters: [
      { value: '', label: '全部' },
      { value: 'date', label: '🌸 约会' },
      { value: 'anniversary', label: '🎂 纪念日' },
      { value: 'daily', label: '📷 日常' },
      { value: 'travel', label: '✈️ 旅行' },
      { value: 'surprise', label: '🎁 惊喜' }
    ]
  },

  onShow() {
    // ---- 登录守卫 ----
    if (!requireLogin()) return
    // -------------------

    this._loadTimeline(true)
  },

  /**
   * 下拉刷新
   */
  async onPullDownRefresh() {
    this.setData({ refreshing: true })
    await this._loadTimeline(true)
    wx.stopPullDownRefresh()
    this.setData({ refreshing: false })
  },

  /**
   * 上拉加载更多
   */
  onReachBottom() {
    if (this.data.hasMore && !this.data.loadingMore) {
      this._loadTimeline(false)
    }
  },

  /**
   * 加载时光轴
   * @param {boolean} reset
   */
  async _loadTimeline(reset) {
    if (reset) {
      this.setData({ page: 1, loading: true })
    } else {
      this.setData({ loadingMore: true })
    }

    const page = reset ? 1 : this.data.page
    const { activeTag } = this.data

    try {
      const res = await wx.cloud.callFunction({
        name: 'getTimeline',
        data: {
          page,
          pageSize: PAGE_SIZE,
          tag: activeTag || undefined
        }
      })

      const result = res.result

      if (result.success) {
        const groups = reset
          ? result.groups
          : this._mergeGroups(this.data.groups, result.groups)

        this.setData({
          groups,
          page: reset ? 2 : page + 1,
          hasMore: result.hasMore,
          loading: false,
          loadingMore: false
        })
      }
    } catch (err) {
      console.error('[timeline] 加载失败:', err)
      this.setData({ loading: false, loadingMore: false })
    }
  },

  /**
   * 合并分组 — 追加加载的数据到已有分组
   */
  _mergeGroups(existing, additional) {
    const result = [...existing]

    for (const newGroup of additional) {
      const existIdx = result.findIndex(g => g.month === newGroup.month)
      if (existIdx >= 0) {
        result[existIdx].items = [...result[existIdx].items, ...newGroup.items]
      } else {
        result.push(newGroup)
      }
    }

    return result
  },

  /**
   * 切换标签筛选
   */
  onTagFilter(e) {
    const tag = e.currentTarget.dataset.tag
    this.setData({ activeTag: tag }, () => {
      this._loadTimeline(true)
    })
  },

  /**
   * 点击记忆卡片 — 跳转详情
   */
  onMemoryTap(e) {
    const { memory } = e.detail
    wx.navigateTo({
      url: `/pages/memory/index?id=${memory._id}`
    })
  },

  /**
   * 创建新记忆
   */
  onCreateMemory() {
    wx.navigateTo({
      url: '/pages/memory/index'
    })
  }
})
