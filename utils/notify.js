/**
 * 艾love日记 · 订阅消息工具
 *
 * 订阅消息流程：
 * 1. 调用 wx.requestSubscribeMessage 请求用户授权
 * 2. 授权成功后，调用云函数发送模板消息
 * 3. 云函数 sendSubscribeMsg 内部调用微信服务端API
 *
 * 限制说明：
 * - 每个用户最多订阅50个模板
 * - 每次调用最多请求3个模板
 * - 用户勾选"总是保持以上选择"后不再弹窗
 */

const { SUBSCRIBE_TEMPLATES } = require('./constants')

/**
 * 请求订阅消息授权
 * @param {string[]} tmplIds - 模板ID数组（最多3个）
 * @returns {Promise<{accepted: string[], rejected: string[]}>}
 */
async function requestSubscribe(tmplIds) {
  if (!tmplIds || tmplIds.length === 0) {
    console.warn('[notify] 未提供模板ID')
    return { accepted: [], rejected: [] }
  }

  // 最多3个模板
  const ids = tmplIds.slice(0, 3)

  try {
    const res = await wx.requestSubscribeMessage({ tmplIds: ids })

    // res 格式：{ [tmplId]: 'accept' | 'reject' | 'ban' }
    const accepted = []
    const rejected = []

    for (const id of ids) {
      if (res[id] === 'accept') {
        accepted.push(id)
      } else {
        rejected.push(id)
      }
    }

    console.log('[notify] 订阅结果 — 接受:', accepted, '拒绝:', rejected)
    return { accepted, rejected }

  } catch (err) {
    // 用户取消或系统错误
    console.warn('[notify] 订阅授权失败:', err)
    return { accepted: [], rejected: ids }
  }
}

/**
 * 请求互动通知授权（常用入口）
 * @returns {Promise<boolean>} 是否全部授权
 */
async function requestInteractionNotify() {
  const tmplId = SUBSCRIBE_TEMPLATES.INTERACTION
  if (!tmplId) {
    console.warn('[notify] 互动通知模板ID未配置')
    return false
  }

  const { accepted } = await requestSubscribe([tmplId])
  return accepted.includes(tmplId)
}

/**
 * 请求纪念日提醒授权
 * @returns {Promise<boolean>}
 */
async function requestAnniversaryNotify() {
  const tmplId = SUBSCRIBE_TEMPLATES.ANNIVERSARY
  if (!tmplId) {
    console.warn('[notify] 纪念日提醒模板ID未配置')
    return false
  }

  const { accepted } = await requestSubscribe([tmplId])
  return accepted.includes(tmplId)
}

/**
 * 通过云函数发送订阅消息
 * @param {string} toOpenid - 接收方OPENID
 * @param {string} scene - 场景类型（interaction|anniversary|nfc_touch|pair_success）
 * @param {object} data - 模板数据
 * @returns {Promise<void>}
 */
async function sendSubscribeMessage(toOpenid, scene, data = {}) {
  try {
    await wx.cloud.callFunction({
      name: 'sendSubscribeMsg',
      data: {
        toOpenid,
        scene,
        data
      }
    })
  } catch (err) {
    // 推送失败不影响主流程
    console.warn('[notify] 推送失败:', err)
  }
}

/**
 * 检查用户是否已授权订阅消息
 * @returns {Promise<object>}
 */
function getSubscribeStatus() {
  return new Promise((resolve) => {
    wx.getSetting({
      withSubscriptions: true,
      success(res) {
        const subscriptions = res.subscriptionsSetting || {}
        resolve({
          mainSwitch: subscriptions.mainSwitch,        // 订阅消息总开关
          itemSettings: subscriptions.itemSettings || {} // 各模板设置
        })
      },
      fail() {
        resolve({ mainSwitch: false, itemSettings: {} })
      }
    })
  })
}

module.exports = {
  requestSubscribe,
  requestInteractionNotify,
  requestAnniversaryNotify,
  sendSubscribeMessage,
  getSubscribeStatus
}
