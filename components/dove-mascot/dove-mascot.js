/**
 * dove-mascot 双鸽IP形象组件
 *
 * 叽里（男鸽·蓝围巾）+ 啾啾（女鸽·粉蝴蝶结）
 * 支持多种情绪状态，CSS 动画驱动
 *
 * 属性：
 *   mood  — 'idle' | 'happy' | 'love' | 'shy' | 'surprised'（默认 idle）
 *   size  — 'small' | 'medium' | 'large'（默认 medium）
 *   showLabel — 是否显示名字标签（默认 true）
 *
 * 使用方法：
 *   <dove-mascot mood="love" size="medium" />
 */

Component({
  properties: {
    /** 情绪状态 */
    mood: {
      type: String,
      value: 'idle'
    },
    /** 大小 */
    size: {
      type: String,
      value: 'medium'
    },
    /** 是否显示名字 */
    showLabel: {
      type: Boolean,
      value: true
    }
  },

  data: {
    /** 尺寸映射（rpx） */
    sizeMap: {
      small: { dove: 80, scarf: 40, bow: 24 },
      medium: { dove: 120, scarf: 60, bow: 36 },
      large: { dove: 180, scarf: 90, bow: 54 }
    },

    /** 当前动画类名 */
    animClass: 'anim-idle',

    /** 眼睛样式（love 状态变爱心） */
    eyeStyle: ''
  },

  observers: {
    mood(newMood) {
      this._updateMood(newMood)
    }
  },

  lifetimes: {
    attached() {
      this._updateMood(this.properties.mood)
    }
  },

  methods: {
    /**
     * 根据情绪更新动画和表现
     */
    _updateMood(mood) {
      const moodMap = {
        idle:      { anim: 'anim-idle', eyes: '' },
        happy:     { anim: 'anim-happy', eyes: '' },
        love:      { anim: 'anim-love', eyes: 'eye-heart' },
        shy:       { anim: 'anim-shy', eyes: 'eye-shy' },
        surprised: { anim: 'anim-surprised', eyes: 'eye-wide' }
      }

      const config = moodMap[mood] || moodMap.idle
      this.setData({
        animClass: config.anim,
        eyeStyle: config.eyes
      })
    }
  }
})
