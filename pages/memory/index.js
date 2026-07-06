/**
 * memory 记忆详情/创建页
 *
 * 创建新记忆 or 编辑已有记忆（通过 ?id=xxx 区分）
 */

const { compressImage, uploadImages } = require('../../utils/util')
const { MEMORY_TAGS, MEMORY_TAG_INFO, MOODS, MOOD_INFO, PAGE_CONFIG } = require('../../utils/constants')
const { requireLogin } = require('../../utils/auth')

Page({

  data: {
    /** 模式：create | edit */
    mode: 'create',
    /** 记忆ID（编辑时） */
    memoryId: '',

    /** 表单数据 */
    form: {
      title: '',
      content: '',
      images: [],
      location: null,
      mood: 'love',
      tag: 'daily',
      memoryDate: '',
      isPrivate: false
    },

    /** 标签选项 */
    tagOptions: Object.entries(MEMORY_TAG_INFO).map(([value, info]) => ({
      value, label: info.label, icon: info.icon
    })),

    /** 心情选项 */
    moodOptions: Object.entries(MOOD_INFO).map(([value, info]) => ({
      value, label: info.label, icon: info.icon
    })),

    /** 日期选择器显示的日期 */
    displayDate: '',

    /** 提交中 */
    submitting: false,
    /** 加载中 */
    loading: false
  },

  onLoad(options) {
    // ---- 登录守卫 ----
    if (!requireLogin()) return
    // -------------------

    // 设置默认日期
    const today = new Date()
    const displayDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`

    this.setData({
      displayDate,
      'form.memoryDate': today.toISOString()
    })

    // 编辑模式 — 加载已有记忆
    if (options.id) {
      this.setData({ mode: 'edit', memoryId: options.id })
      this._loadMemory(options.id)
    }
  },

  /**
   * 加载已有记忆
   */
  async _loadMemory(memoryId) {
    this.setData({ loading: true })

    try {
      const res = await wx.cloud.callFunction({
        name: 'getTimeline',
        data: { page: 1, pageSize: 100 }
      })

      // 从列表中查找该记忆（简化实现，生产环境可加专门云函数）
      const result = res.result
      if (result.success) {
        for (const group of result.groups) {
          const found = group.items.find(m => m._id === memoryId)
          if (found) {
            const d = new Date(found.memoryDate)
            this.setData({
              form: {
                title: found.title || '',
                content: found.content || '',
                images: found.images || [],
                location: found.location || null,
                mood: found.mood || 'love',
                tag: found.tag || 'daily',
                memoryDate: found.memoryDate,
                isPrivate: found.isPrivate || false
              },
              displayDate: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
            })
            break
          }
        }
      }
    } catch (err) {
      console.error('[memory] 加载失败:', err)
      wx.showToast({ title: '加载记忆失败', icon: 'none' })
    } finally {
      this.setData({ loading: false })
    }
  },

  /**
   * 输入标题
   */
  onTitleInput(e) {
    this.setData({ 'form.title': e.detail.value })
  },

  /**
   * 输入内容
   */
  onContentInput(e) {
    this.setData({ 'form.content': e.detail.value })
  },

  /**
   * 选择图片
   */
  async onChooseImage() {
    const remaining = PAGE_CONFIG.MAX_IMAGES - this.data.form.images.length
    if (remaining <= 0) {
      wx.showToast({ title: '最多上传9张图片', icon: 'none' })
      return
    }

    try {
      const res = await wx.chooseImage({
        count: remaining,
        sizeType: ['compressed'],
        sourceType: ['album', 'camera']
      })

      // 压缩并上传
      wx.showLoading({ title: '上传中...' })

      const uploaded = await uploadImages(res.tempFilePaths, 'memories')

      this.setData({
        'form.images': [...this.data.form.images, ...uploaded]
      })

      wx.hideLoading()
    } catch (err) {
      wx.hideLoading()
      if (err.errMsg && err.errMsg.includes('cancel')) return
      console.error('[memory] 上传图片失败:', err)
      wx.showToast({ title: '上传失败', icon: 'none' })
    }
  },

  /**
   * 删除图片
   */
  onRemoveImage(e) {
    const { index } = e.currentTarget.dataset
    const images = [...this.data.form.images]
    images.splice(index, 1)
    this.setData({ 'form.images': images })
  },

  /**
   * 预览图片
   */
  onPreviewImage(e) {
    const { url } = e.currentTarget.dataset
    wx.previewImage({
      current: url,
      urls: this.data.form.images
    })
  },

  /**
   * 选择位置
   */
  async onChooseLocation() {
    try {
      const res = await wx.chooseLocation({})
      this.setData({
        'form.location': {
          name: res.name || res.address || '未知位置',
          latitude: res.latitude,
          longitude: res.longitude
        }
      })
    } catch (err) {
      if (err.errMsg && err.errMsg.includes('cancel')) return
      console.error('[memory] 选择位置失败:', err)
    }
  },

  /**
   * 清除位置
   */
  onClearLocation() {
    this.setData({ 'form.location': null })
  },

  /**
   * 选择日期
   */
  onDateChange(e) {
    const dateStr = e.detail.value
    this.setData({
      displayDate: dateStr,
      'form.memoryDate': new Date(dateStr).toISOString()
    })
  },

  /**
   * 选择心情
   */
  onSelectMood(e) {
    this.setData({ 'form.mood': e.currentTarget.dataset.value })
  },

  /**
   * 选择标签
   */
  onSelectTag(e) {
    this.setData({ 'form.tag': e.currentTarget.dataset.value })
  },

  /**
   * 切换私密
   */
  onTogglePrivate() {
    this.setData({ 'form.isPrivate': !this.data.form.isPrivate })
  },

  /**
   * 提交记忆
   */
  async onSubmit() {
    const { form, submitting } = this.data

    if (submitting) return

    // 校验
    if (!form.content.trim()) {
      wx.showToast({ title: '请输入记忆内容', icon: 'none' })
      return
    }

    if (form.content.length > PAGE_CONFIG.MAX_CONTENT) {
      wx.showToast({ title: `内容超过${PAGE_CONFIG.MAX_CONTENT}字限制`, icon: 'none' })
      return
    }

    this.setData({ submitting: true })

    try {
      const action = this.data.mode === 'edit' ? 'update' : 'create'
      const res = await wx.cloud.callFunction({
        name: 'createMemory',
        data: {
          action,
          memoryId: this.data.memoryId || undefined,
          title: form.title,
          content: form.content,
          images: form.images,
          location: form.location,
          mood: form.mood,
          tag: form.tag,
          memoryDate: form.memoryDate,
          isPrivate: form.isPrivate
        }
      })

      const result = res.result

      if (result.success) {
        wx.showToast({
          title: this.data.mode === 'edit' ? '已更新' : '记录成功！',
          icon: 'success'
        })

        // 返回上一页
        setTimeout(() => {
          wx.navigateBack()
        }, 1200)
      } else {
        wx.showToast({ title: result.error || '保存失败', icon: 'none' })
      }
    } catch (err) {
      console.error('[memory] 提交失败:', err)
      wx.showToast({ title: '网络异常', icon: 'none' })
    } finally {
      this.setData({ submitting: false })
    }
  },

  /**
   * 删除记忆（编辑模式）
   */
  async onDelete() {
    const res = await wx.showModal({
      title: '确认删除',
      content: '删除后无法恢复，确定要删除这条记忆吗？',
      confirmText: '删除',
      confirmColor: '#FF4D4F'
    })

    if (!res.confirm) return

    try {
      const result = await wx.cloud.callFunction({
        name: 'createMemory',
        data: {
          action: 'delete',
          memoryId: this.data.memoryId
        }
      })

      if (result.result.success) {
        wx.showToast({ title: '已删除', icon: 'success' })
        setTimeout(() => wx.navigateBack(), 1000)
      }
    } catch (err) {
      wx.showToast({ title: '删除失败', icon: 'none' })
    }
  }
})
