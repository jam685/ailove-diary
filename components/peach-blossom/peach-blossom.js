/**
 * peach-blossom 桃花飘落组件
 *
 * Canvas 2D 实现的桃花花瓣飘落背景动画
 *
 * 属性：
 *   density  — 花瓣密度 'low' | 'normal' | 'high'（默认 normal）
 *   opacity  — 整体透明度 0-1（默认 0.6）
 *   zIndex   — 层级（默认 0）
 *
 * 使用方法：
 *   <peach-blossom density="normal" opacity="0.6" />
 */

Component({
  properties: {
    /** 花瓣密度 */
    density: {
      type: String,
      value: 'normal',
      observer: 'restart'
    },
    /** 整体透明度 */
    opacity: {
      type: Number,
      value: 0.6
    },
    /** 层级 */
    zIndex: {
      type: Number,
      value: 0
    }
  },

  data: {
    canvasWidth: 0,
    canvasHeight: 0
  },

  lifetimes: {
    attached() {
      // 实例变量（必须在 attached 中初始化，不能放在 Component 顶层）
      this._canvas = null
      this._ctx = null
      this._petals = []
      this._rafId = null
      this._running = false
      this._densityMap = { low: 20, normal: 40, high: 70 }

      this._initCanvas()
    },
    detached() {
      this._stopAnimation()
    }
  },

  /** 页面生命周期 — 显示时启动，隐藏时暂停 */
  pageLifetimes: {
    show() {
      this._startAnimation()
    },
    hide() {
      this._stopAnimation()
    }
  },

  methods: {
    /**
     * 初始化 Canvas
     */
    _initCanvas() {
      const query = this.createSelectorQuery()
      query.select('#peachCanvas')
        .fields({ node: true, size: true })
        .exec((res) => {
          if (!res || !res[0]) {
            console.warn('[peach-blossom] Canvas 节点未找到')
            return
          }

          const canvas = res[0].node
          const ctx = canvas.getContext('2d')
          const dpr = wx.getSystemInfoSync().pixelRatio || 2

          canvas.width = res[0].width * dpr
          canvas.height = res[0].height * dpr
          ctx.scale(dpr, dpr)

          this._canvas = canvas
          this._ctx = ctx
          this.setData({
            canvasWidth: res[0].width,
            canvasHeight: res[0].height
          })

          // 初始化花瓣并启动动画
          this._initPetals()
          this._startAnimation()
        })
    },

    /**
     * 初始化花瓣数组
     * 每片花瓣：{ x, y, size, speed, swayOffset, swaySpeed, rotation, rotSpeed, opacity }
     */
    _initPetals() {
      const count = this._densityMap[this.properties.density] || 40
      const w = this.data.canvasWidth || 375
      const h = this.data.canvasHeight || 667
      const petals = []

      for (let i = 0; i < count; i++) {
        petals.push({
          // x 随机分布在整个宽度
          x: Math.random() * w,
          // y 随机分散在不同高度（模拟已飘落的效果）
          y: Math.random() * h,
          // 大小 8-18rpx
          size: 8 + Math.random() * 10,
          // 下落速度 0.4-1.6 px/帧
          speed: 0.4 + Math.random() * 1.2,
          // 水平摇摆幅度 0-30rpx
          swayOffset: Math.random() * 30,
          // 水平摇摆速度
          swaySpeed: 0.01 + Math.random() * 0.03,
          // 初始旋转角度
          rotation: Math.random() * Math.PI * 2,
          // 旋转速度
          rotSpeed: 0.005 + Math.random() * 0.02,
          // 透明度
          opacity: 0.3 + Math.random() * 0.5,
          // 摇摆累计相位
          phase: Math.random() * Math.PI * 2
        })
      }

      this._petals = petals
    },

    /**
     * 启动动画循环
     */
    _startAnimation() {
      if (this._running || !this._ctx) return
      this._running = true
      this._render()
    },

    /**
     * 停止动画
     */
    _stopAnimation() {
      this._running = false
      if (this._rafId) {
        // 小程序 Canvas 通过 cancelAnimationFrame 停止
        const canvas = this._canvas
        if (canvas && canvas.cancelAnimationFrame) {
          canvas.cancelAnimationFrame(this._rafId)
        }
        this._rafId = null
      }
    },

    /**
     * 重新启动（属性变化时）
     */
    restart() {
      this._stopAnimation()
      this._initPetals()
      this._startAnimation()
    },

    /**
     * 渲染单帧
     */
    _render() {
      if (!this._running) return

      const ctx = this._ctx
      const w = this.data.canvasWidth
      const h = this.data.canvasHeight
      const globalOpacity = this.properties.opacity

      // 清空画布
      ctx.clearRect(0, 0, w, h)

      // 绘制每片花瓣
      for (const p of this._petals) {
        this._drawPetal(ctx, p, globalOpacity)

        // 更新位置
        p.y += p.speed
        p.x += Math.sin(p.phase) * 0.3
        p.phase += p.swaySpeed
        p.rotation += p.rotSpeed

        // 超出底部 — 重置到顶部
        if (p.y > h + 20) {
          p.y = -20
          p.x = Math.random() * w
          p.phase = Math.random() * Math.PI * 2
        }

        // 超出左右 — 循环到对面
        if (p.x > w + 20) p.x = -20
        if (p.x < -20) p.x = w + 20
      }

      // 请求下一帧
      const canvas = this._canvas
      if (canvas && canvas.requestAnimationFrame) {
        this._rafId = canvas.requestAnimationFrame(() => this._render())
      }
    },

    /**
     * 绘制单瓣桃花
     * 用贝塞尔曲线近似桃花花瓣形状
     */
    _drawPetal(ctx, petal, globalOpacity) {
      const { x, y, size, rotation, opacity } = petal

      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(rotation)

      // 花瓣颜色：桃粉色渐变
      const gradient = ctx.createRadialGradient(0, size * 0.3, 0, 0, 0, size)
      gradient.addColorStop(0, `rgba(255, 133, 162, ${opacity * globalOpacity})`)
      gradient.addColorStop(0.6, `rgba(255, 184, 208, ${opacity * 0.7 * globalOpacity})`)
      gradient.addColorStop(1, `rgba(255, 212, 212, ${opacity * 0.3 * globalOpacity})`)

      ctx.fillStyle = gradient
      ctx.beginPath()

      // 桃心形花瓣路径（五瓣桃花的单瓣形状）
      const s = size
      ctx.moveTo(0, 0)
      ctx.bezierCurveTo(
        -s * 0.3, -s * 0.2,
        -s * 0.5, -s * 0.6,
        0, -s
      )
      ctx.bezierCurveTo(
        s * 0.5, -s * 0.6,
        s * 0.3, -s * 0.2,
        0, 0
      )

      ctx.fill()

      // 画花瓣中缝（浅色细线增加层次感）
      ctx.strokeStyle = `rgba(255, 255, 255, ${opacity * 0.2 * globalOpacity})`
      ctx.lineWidth = 0.5
      ctx.beginPath()
      ctx.moveTo(0, -2)
      ctx.lineTo(0, -s + 2)
      ctx.stroke()

      ctx.restore()
    }
  }
})
