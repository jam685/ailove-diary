/**
 * quick-actions 快捷互动按钮组
 *
 * 四个核心互动按钮：心跳、亲亲、抱抱、留言
 * 点击触发云函数 + 本地动画反馈
 *
 * 属性：
 *   isPaired — 是否已配对（未配对的显示引导文案）
 *   coupleId — 情侣关系ID
 *
 * 事件：
 *   bind:sent — 互动发送成功后触发 detail: { type, interactionId }
 *   bind:needpair — 未配对时触发
 */

const { INTERACTION_INFO } = require('../../utils/constants')

/** 快捷按钮配置 */
const QUICK_BTNS = [
  { type: 'heartbeat', icon: '💗', label: '心跳', color: '#FF85A2', bg: '#FFF0F3' },
  { type: 'kiss',      icon: '💋', label: '亲亲', color: '#FF6B81', bg: '#FFF0F3' },
  { type: 'hug',       icon: '🤗', label: '抱抱', color: '#FFB088', bg: '#FFF5F0' },
  { type: 'message',   icon: '📝', label: '留言', color: '#C9B1FF', bg: '#F5F0FF' }
]

Component({
  properties: {
    /** 是否已配对 */
    isPaired: {
      type: Boolean,
      value: false
    }
  },

  data: {
    buttons: QUICK_BTNS,
    /** 正在发送的按钮类型 */
    sendingType: null,
    /** 爱心飘散数组 */
    hearts: []
  },

  methods: {
    /**
     * 点击快捷按钮
     */
    async onQuickTap(e) {
      const { type } = e.currentTarget.dataset

      // 未配对 — 引导去配对
      if (!this.properties.isPaired && type !== 'message') {
        this.triggerEvent('needpair')
        return
      }

      // 防重复点击
      if (this.data.sendingType) return

      this.setData({ sendingType: type })

      // 本地反馈
      this._showFeedback(type)

      try {
        // 调用云函数发送互动
        const res = await wx.cloud.callFunction({
          name: 'sendInteraction',
          data: {
            type,
            triggerSource: 'manual'
          }
        })

        const result = res.result

        if (result.success) {
          this.triggerEvent('sent', { type, interactionId: result.interactionId })

          wx.showToast({
            title: type === 'message' ? '留言已发送' : 'TA收到啦~',
            icon: 'none',
            duration: 1500
          })
        } else {
          wx.showToast({
            title: result.error || '发送失败',
            icon: 'none',
            duration: 2000
          })
        }
      } catch (err) {
        console.error('[quick-actions] 发送互动失败:', err)
        wx.showToast({
          title: '网络异常，请重试',
          icon: 'none'
        })
      } finally {
        this.setData({ sendingType: null })
      }
    },

    /**
     * 本地反馈：震动 + 爱心飘散
     */
    _showFeedback(type) {
      // 手机短震动
      wx.vibrateShort({ type: 'light' }).catch(() => {})

      // 生成飘散爱心
      const newHearts = []
      for (let i = 0; i < 8; i++) {
        newHearts.push({
          id: Date.now() + i,
          x: Math.random() * 120 - 60,  // 水平偏移 rpx
          delay: Math.random() * 0.3,    // 随机延迟 s
          size: 20 + Math.random() * 20, // 大小 rpx
          emoji: ['💗', '💕', '💖', '❤️'][Math.floor(Math.random() * 4)]
        })
      }

      this.setData({ hearts: newHearts })

      // 动画结束后清除
      setTimeout(() => {
        this.setData({ hearts: [] })
      }, 1500)
    },

    /**
     * 留言按钮 — 弹出输入框
     */
    onMessageTap() {
      if (!this.properties.isPaired) {
        this.triggerEvent('needpair')
        return
      }
      // 留言按钮触发 navigator 跳转或弹起输入框
      // 由父页面处理具体逻辑
      this.triggerEvent('message')
    }
  }
})
