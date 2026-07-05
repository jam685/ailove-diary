/**
 * couple-card 情侣双人信息卡片
 *
 * 展示情侣双方的头像、昵称，爱心连接动画
 *
 * 属性：
 *   userInfo    — 当前用户信息 { nickName, avatarUrl }
 *   partnerInfo — 对方信息 { nickName, avatarUrl }
 *   days        — 在一起天数
 *   showDays    — 是否显示天数（默认 true）
 *
 * 使用方法：
 *   <couple-card
 *     userInfo="{{user}}"
 *     partnerInfo="{{partner}}"
 *     days="{{days}}"
 *     bind:tap="onCardTap"
 *   />
 */

Component({
  properties: {
    /** 当前用户信息 */
    userInfo: {
      type: Object,
      value: null
    },
    /** 对方信息 */
    partnerInfo: {
      type: Object,
      value: null
    },
    /** 在一起天数 */
    days: {
      type: Number,
      value: 0
    },
    /** 是否显示天数 */
    showDays: {
      type: Boolean,
      value: true
    }
  },

  data: {
    /** 用户显示名 */
    userDisplayName: '',
    /** 对方显示名 */
    partnerDisplayName: ''
  },

  observers: {
    'userInfo, partnerInfo'() {
      this._formatDisplay()
    }
  },

  lifetimes: {
    attached() {
      this._formatDisplay()
    }
  },

  methods: {
    /**
     * 格式化显示名（截断过长昵称）
     */
    _formatDisplay() {
      const { userInfo, partnerInfo } = this.properties
      this.setData({
        userDisplayName: this._truncateName(userInfo?.nickName || '我'),
        partnerDisplayName: this._truncateName(partnerInfo?.nickName || 'TA')
      })
    },

    /**
     * 截断昵称，最多6个字符
     */
    _truncateName(name) {
      if (!name) return 'TA'
      return name.length > 6 ? name.slice(0, 5) + '…' : name
    },

    /**
     * 卡片点击
     */
    onCardTap() {
      this.triggerEvent('tap')
    }
  }
})
