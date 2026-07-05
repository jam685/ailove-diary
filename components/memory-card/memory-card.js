/**
 * memory-card 记忆卡片组件
 *
 * 时光轴列表项 — 展示一条记忆的缩略信息
 *
 * 属性：
 *   memory — 记忆数据对象 { title, content, images, tag, mood, memoryDate, location }
 *   index  — 列表索引（用于交错动画延迟）
 *   showAuthor — 是否显示作者（默认 false）
 *
 * 事件：
 *   bind:tap — 点击跳转记忆详情
 */

const { MEMORY_TAG_INFO, MOOD_INFO } = require('../../utils/constants')
const { formatDate, formatRelativeTime } = require('../../utils/util')

Component({
  properties: {
    /** 记忆数据 */
    memory: {
      type: Object,
      value: null,
      observer: 'onMemoryChange'
    },
    /** 列表索引 */
    index: {
      type: Number,
      value: 0
    },
    /** 是否显示作者 */
    showAuthor: {
      type: Boolean,
      value: false
    }
  },

  data: {
    /** 标签信息 */
    tagInfo: null,
    /** 心情 */
    moodEmoji: '',
    /** 格式化的日期 */
    displayDate: '',
    /** 首张缩略图 */
    thumbnail: '',
    /** 动画延迟（交错效果） */
    animDelay: 0
  },

  lifetimes: {
    attached() {
      this.onMemoryChange()
    }
  },

  methods: {
    /**
     * 记忆数据变化时更新展示
     */
    onMemoryChange() {
      const memory = this.properties.memory
      if (!memory) return

      const tagInfo = MEMORY_TAG_INFO[memory.tag] || MEMORY_TAG_INFO.daily
      const moodInfo = MOOD_INFO[memory.mood] || MOOD_INFO.happy
      const displayDate = formatDate(memory.memoryDate)
      const thumbnail = memory.images && memory.images.length > 0 ? memory.images[0] : ''

      this.setData({
        tagInfo,
        moodEmoji: moodInfo.icon,
        displayDate,
        thumbnail,
        animDelay: (this.properties.index % 10) * 0.05
      })
    },

    /**
     * 卡片点击
     */
    onTap() {
      this.triggerEvent('tap', { memory: this.properties.memory })
    },

    /**
     * 预览图片
     */
    onPreviewImage(e) {
      const { url } = e.currentTarget.dataset
      const memory = this.properties.memory
      if (memory && memory.images) {
        wx.previewImage({
          current: url,
          urls: memory.images
        })
      }
    }
  }
})
