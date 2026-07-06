/**
 * sendInteraction 云函数
 *
 * 发送互动核心逻辑：
 * 1. 查询当前用户的 coupleId 和对方 openid
 * 2. 创建 interactions 记录
 * 3. 异步尝试发送订阅消息（失败不影响主流程）
 * 4. 返回互动记录
 *
 * 调用频率：高频
 */

const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

/** 支持的互动类型 */
const VALID_TYPES = ['heartbeat', 'kiss', 'hug', 'message', 'emoji', 'nfc_touch']

exports.main = async (event, context) => {
  const {
    type,           // 互动类型
    content,        // 文本内容（type=message时）
    emojiId,        // 表情ID（type=emoji时）
    triggerSource   // 触发来源 manual|nfc|scheduled
  } = event

  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID

  try {
    // 1. 参数校验
    if (!type || !VALID_TYPES.includes(type)) {
      return { success: false, error: '无效的互动类型' }
    }

    if (type === 'message' && (!content || !content.trim())) {
      return { success: false, error: '留言内容不能为空' }
    }

    // 2. 查询用户信息
    const userRes = await db.collection('users')
      .where({ _openid: openid })
      .get()

    if (userRes.data.length === 0) {
      return { success: false, error: '用户不存在' }
    }

    const user = userRes.data[0]

    if (!user.coupleId) {
      return { success: false, error: '你还没有配对哦，快去邀请TA吧~' }
    }

    // 3. 查询情侣关系，获取对方 openid
    const coupleRes = await db.collection('couples')
      .doc(user.coupleId)
      .get()

    if (!coupleRes.data || coupleRes.data.status !== 'active') {
      return { success: false, error: '情侣关系异常' }
    }

    const couple = coupleRes.data
    const toOpenid = couple.user1Openid === openid
      ? couple.user2Openid
      : couple.user1Openid

    if (!toOpenid) {
      return { success: false, error: '对方信息异常' }
    }

    // 4. 写入互动记录
    // 注意：createdAt 附加随机微秒偏移，防止同一毫秒内多条记录撞唯一索引
    const createdAt = new Date(Date.now() + Math.floor(Math.random() * 1000))
    const interactionData = {
      fromOpenid: openid,
      toOpenid,
      coupleId: user.coupleId,
      type,
      content: type === 'message' ? content.trim() : '',
      emojiId: type === 'emoji' ? (emojiId || '') : '',
      triggerSource: triggerSource || 'manual',
      readAt: null,
      createdAt
    }

    const insertRes = await db.collection('interactions').add({
      data: interactionData
    })

    // 5. 异步推送订阅消息（不阻塞主流程）
    try {
      await cloud.callFunction({
        name: 'sendSubscribeMsg',
        data: {
          toOpenid,
          scene: 'interaction',
          data: {
            type,
            content: content || '',
            fromNickName: user.nickName
          }
        }
      })
    } catch (pushErr) {
      console.warn('[sendInteraction] 推送失败（不影响主流程）:', pushErr.message)
    }

    return {
      success: true,
      interactionId: insertRes._id,
      interaction: {
        _id: insertRes._id,
        ...interactionData
      }
    }

  } catch (err) {
    console.error('[sendInteraction] 异常:', err)
    return { success: false, error: err.message }
  }
}
