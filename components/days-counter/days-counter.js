/**
 * days-counter 纪念日天数计数器
 *
 * 首页核心组件 — 在一起天数 + 纪念日倒计时
 *
 * 属性：
 *   startDate     — 在一起日期 'YYYY-MM-DD' 或 Date
 *   anniversaryDay — 每月纪念日（几号，如 28）
 *
 * 事件：
 *   bind:milestone — 当天为特殊纪念日时触发
 */

const { daysBetween, getMilestoneInfo, getNextAnniversaryCountdown } = require('../../utils/util')

Component({
  properties: {
    /** 在一起日期 */
    startDate: {
      type: String,
      value: '',
      observer: 'refresh'
    },
    /** 每月纪念日（几号） */
    anniversaryDay: {
      type: Number,
      value: 0,
      observer: 'refresh'
    }
  },

  data: {
    /** 在一起天数 */
    days: 0,
    /** 天数各位数字数组（用于滚动效果） */
    dayDigits: [],
    /** 特殊纪念日信息 */
    milestone: null,
    /** 下个纪念日倒计时 */
    countdown: null,
    /** 是否在加载中 */
    loading: true
  },

  lifetimes: {
    attached() {
      this.refresh()
    }
  },

  methods: {
    /**
     * 刷新天数和纪念日信息
     */
    refresh() {
      const { startDate, anniversaryDay } = this.properties

      if (!startDate) {
        this.setData({ loading: false, days: 0 })
        return
      }

      try {
        const days = daysBetween(startDate)
        const milestone = getMilestoneInfo(days)

        // 数字拆分
        const dayDigits = String(days).split('').map(Number)

        // 每月纪念日倒计时
        let countdown = null
        if (anniversaryDay > 0 && anniversaryDay <= 28) {
          countdown = getNextAnniversaryCountdown(anniversaryDay)
        }

        this.setData({
          days,
          dayDigits,
          milestone: milestone.isMilestone ? milestone : null,
          countdown,
          loading: false
        })

        // 特殊纪念日事件
        if (milestone.isMilestone) {
          this.triggerEvent('milestone', {
            days,
            label: milestone.label
          })
        }

      } catch (err) {
        console.error('[days-counter] 计算天数失败:', err)
        this.setData({ loading: false, days: 0 })
      }
    }
  }
})
