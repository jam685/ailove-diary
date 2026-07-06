/**
 * 艾love日记 · 通用工具函数
 * 日期格式化、天数计算、邀请码校验、防抖节流、数据校验
 */

const { PAGE_CONFIG } = require('./constants')

/**
 * 格式化日期为 YYYY-MM-DD
 * @param {Date|string|number} date - 日期
 * @returns {string}
 */
function formatDate(date) {
  const d = new Date(date)
  const year = d.getFullYear()
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/**
 * 格式化日期为 YYYY年MM月DD日
 * @param {Date|string|number} date
 * @returns {string}
 */
function formatDateCN(date) {
  const d = new Date(date)
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`
}

/**
 * 格式化为相对时间（刚刚 / X分钟前 / X小时前 / X天前）
 * @param {Date|string|number} date
 * @returns {string}
 */
function formatRelativeTime(date) {
  const now = Date.now()
  const diff = now - new Date(date).getTime()
  const seconds = Math.floor(diff / 1000)
  const minutes = Math.floor(seconds / 60)
  const hours = Math.floor(minutes / 60)
  const days = Math.floor(hours / 24)

  if (seconds < 60) return '刚刚'
  if (minutes < 60) return `${minutes}分钟前`
  if (hours < 24) return `${hours}小时前`
  if (days < 7) return `${days}天前`
  if (days < 30) return `${Math.floor(days / 7)}周前`
  return formatDate(date)
}

/**
 * 计算两个日期之间的天数差（用于在一起天数）
 * @param {Date|string|number} startDate - 开始日期
 * @param {Date|string|number} endDate - 结束日期（默认今天）
 * @returns {number}
 */
function daysBetween(startDate, endDate) {
  const start = new Date(startDate)
  const end = endDate ? new Date(endDate) : new Date()
  // 重置时间部分，只比较日期
  start.setHours(0, 0, 0, 0)
  end.setHours(0, 0, 0, 0)
  const diff = end.getTime() - start.getTime()
  return Math.floor(diff / (1000 * 60 * 60 * 24))
}

/**
 * 判断是否为特殊纪念日（100天、200天、周年等）
 * @param {number} days - 天数
 * @returns {{ isMilestone: boolean, label: string }}
 */
function getMilestoneInfo(days) {
  const { MILESTONE_DAYS } = require('./constants')

  // 检查是否为周年（365的整数倍）
  if (days > 0 && days % 365 === 0) {
    const years = days / 365
    return { isMilestone: true, label: `${years}周年纪念日` }
  }

  // 检查是否为预设里程碑
  if (MILESTONE_DAYS.includes(days)) {
    const labels = {
      1: '第一天', 7: '一周纪念', 30: '满月纪念',
      100: '100天纪念', 200: '200天纪念',
      520: '520天纪念', 999: '999天纪念',
      1000: '1000天纪念', 1314: '1314天纪念'
    }
    return { isMilestone: true, label: labels[days] || `${days}天纪念` }
  }

  return { isMilestone: false, label: '' }
}

/**
 * 计算下个月纪念日倒计时
 * @param {number} anniversaryDay - 每月纪念日（几号，如28）
 * @returns {{ daysLeft: number, date: Date }}
 */
function getNextAnniversaryCountdown(anniversaryDay) {
  const now = new Date()
  const year = now.getFullYear()
  const month = now.getMonth()
  const day = now.getDate()

  let target = new Date(year, month, anniversaryDay)

  // 如果本月的纪念日已过，推到下个月
  if (day >= anniversaryDay) {
    target = new Date(year, month + 1, anniversaryDay)
  }

  const daysLeft = daysBetween(now, target)
  return { daysLeft, date: target }
}

/**
 * 生成6位邀请码
 * @param {string} charset - 可用字符集
 * @returns {string}
 */
function generateInviteCode(charset) {
  let code = ''
  for (let i = 0; i < 6; i++) {
    const index = Math.floor(Math.random() * charset.length)
    code += charset[index]
  }
  return code
}

/**
 * 校验邀请码格式
 * @param {string} code
 * @returns {boolean}
 */
function isValidInviteCode(code) {
  return /^[A-HJ-NP-Z2-9]{6}$/.test(code)
}

/**
 * 解析 deviceToken
 * 格式：JJ + 日期(YYYYMMDD) + 批次号(A-Z) + 序号(001-999)
 * @param {string} token
 * @returns {{ valid: boolean, date?: string, batch?: string, serial?: string }}
 */
function parseDeviceToken(token) {
  if (!token || typeof token !== 'string') {
    return { valid: false }
  }

  const regex = /^JJ(\d{8})([A-Z])(\d{3})$/
  const match = token.match(regex)

  if (!match) {
    return { valid: false }
  }

  return {
    valid: true,
    date: match[1],
    batch: match[2],
    serial: match[3]
  }
}

/**
 * 防抖
 * @param {Function} fn - 要防抖的函数
 * @param {number} delay - 延迟毫秒数
 * @returns {Function}
 */
function debounce(fn, delay = 300) {
  let timer = null
  return function (...args) {
    if (timer) clearTimeout(timer)
    timer = setTimeout(() => {
      fn.apply(this, args)
      timer = null
    }, delay)
  }
}

/**
 * 节流
 * @param {Function} fn - 要节流的函数
 * @param {number} interval - 间隔毫秒数
 * @returns {Function}
 */
function throttle(fn, interval = 300) {
  let last = 0
  return function (...args) {
    const now = Date.now()
    if (now - last >= interval) {
      last = now
      fn.apply(this, args)
    }
  }
}

/**
 * 压缩图片（微信小程序端）
 * @param {string} src - 图片路径
 * @param {number} quality - 压缩质量 0-100
 * @returns {Promise<string>}
 */
function compressImage(src, quality = 80) {
  return new Promise((resolve, reject) => {
    wx.compressImage({
      src,
      quality,
      success: (res) => resolve(res.tempFilePath),
      fail: reject
    })
  })
}

/**
 * 上传图片到云存储
 * @param {string} filePath - 本地文件路径
 * @param {string} folder - 云存储文件夹名
 * @returns {Promise<string>} 返回云存储 fileID
 */
function uploadImage(filePath, folder = 'memories') {
  const timestamp = Date.now()
  const random = Math.random().toString(36).slice(2, 8)
  const cloudPath = `${folder}/${timestamp}_${random}.jpg`

  return new Promise((resolve, reject) => {
    wx.cloud.uploadFile({
      cloudPath,
      filePath,
      success: (res) => resolve(res.fileID),
      fail: reject
    })
  })
}

/**
 * 批量上传图片
 * @param {string[]} filePaths - 本地文件路径数组
 * @param {string} folder - 云存储文件夹名
 * @returns {Promise<string[]>} fileID 数组
 */
async function uploadImages(filePaths, folder) {
  const results = await Promise.allSettled(
    filePaths.map((path) => uploadImage(path, folder))
  )
  return results
    .filter((r) => r.status === 'fulfilled')
    .map((r) => r.value)
}

module.exports = {
  formatDate,
  formatDateCN,
  formatRelativeTime,
  daysBetween,
  getMilestoneInfo,
  getNextAnniversaryCountdown,
  generateInviteCode,
  isValidInviteCode,
  parseDeviceToken,
  debounce,
  throttle,
  compressImage,
  uploadImage,
  uploadImages
}
