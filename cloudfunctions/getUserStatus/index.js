/**
 * getUserStatus 云函数
 *
 * 功能：
 * - action=login：创建/查询用户记录，返回用户信息+OPENID
 * - action=status：获取用户完整状态（用户信息+情侣信息+未读互动数）
 *
 * 调用频率：高频（每次 onShow）
 */

const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command

exports.main = async (event, context) => {
  const { action, userInfo } = event
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID

  try {
    switch (action) {

      // ========== 登录 ==========
      case 'login': {
        // 查询用户是否已存在
        const userRes = await db.collection('users')
          .where({ _openid: openid })
          .get()

        if (userRes.data.length > 0) {
          // 已有用户 — 返回现有记录（不覆盖为默认值）
          const user = userRes.data[0]
          await db.collection('users').doc(user._id).update({
            data: { updatedAt: new Date() }
          })
          return { openid, user }
        }

        // 新用户 — 使用默认昵称和头像
        const createRes = await db.collection('users').add({
          data: {
            _openid: openid,
            nickName: '小可爱',
            avatarUrl: '',
            gender: 0,
            coupleId: '',
            deviceIds: [],
            createdAt: new Date(),
            updatedAt: new Date()
          }
        })

        return {
          openid,
          user: {
            _id: createRes._id,
            _openid: openid,
            nickName: '小可爱',
            avatarUrl: '',
            gender: 0,
            coupleId: '',
            deviceIds: [],
            createdAt: new Date()
          }
        }
      }

      // ========== 更新个人资料（头像/昵称） ==========
      case 'updateProfile': {
        const { avatarUrl, nickName } = event
        const updateData = { updatedAt: new Date() }
        if (avatarUrl) updateData.avatarUrl = avatarUrl
        if (nickName) updateData.nickName = nickName

        await db.collection('users')
          .where({ _openid: openid })
          .update({ data: updateData })

        return { success: true }
      }

      // ========== 获取完整状态 ==========
      case 'status': {
        // 1. 查用户表
        const userRes = await db.collection('users')
          .where({ _openid: openid })
          .get()

        if (userRes.data.length === 0) {
          return { user: null, partner: null, couple: null, unreadCount: 0 }
        }

        const user = userRes.data[0]

        // 未配对
        if (!user.coupleId) {
          return { user, partner: null, couple: null, unreadCount: 0 }
        }

        // 2. 查情侣关系
        const coupleRes = await db.collection('couples')
          .doc(user.coupleId)
          .get()

        const couple = coupleRes.data || null

        if (!couple || couple.status !== 'active') {
          return { user, partner: null, couple, unreadCount: 0 }
        }

        // 3. 查对方信息
        const partnerOpenid = couple.user1Openid === openid
          ? couple.user2Openid
          : couple.user1Openid

        const partnerRes = await db.collection('users')
          .where({ _openid: partnerOpenid })
          .get()

        const partner = partnerRes.data.length > 0 ? partnerRes.data[0] : null

        // 4. 查未读互动数
        const unreadRes = await db.collection('interactions')
          .where({
            toOpenid: openid,
            readAt: _.eq(null)
          })
          .count()

        return {
          user,
          partner,
          couple,
          unreadCount: unreadRes.total
        }
      }

      default:
        return { error: '未知操作' }
    }

  } catch (err) {
    console.error('[getUserStatus] 异常:', err)
    return { error: err.message }
  }
}
