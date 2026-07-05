/**
 * pairCouple 云函数
 *
 * 情侣配对核心逻辑：
 * - action=generate：生成6位邀请码，创建 pending 状态的 couples 记录
 * - action=join：校验邀请码，完成配对，更新双方 users
 * - action=confirm：预留解除配对确认
 *
 * 调用频率：低频
 */

const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command

/** 邀请码配置 */
const INVITE_CONFIG = {
  LENGTH: 6,
  CHARSET: 'ABCDEFGHJKMNPQRSTUVWXYZ23456789',  // 排除 0/O/1/I/L
  EXPIRE_MINUTES: 10
}

exports.main = async (event, context) => {
  const { action, inviteCode, startDate, anniversaryDay } = event
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID

  try {
    switch (action) {

      // ========== 生成邀请码 ==========
      case 'generate': {
        // 检查用户是否已配对
        const userRes = await db.collection('users')
          .where({ _openid: openid })
          .get()

        if (userRes.data.length === 0) {
          return { success: false, error: '用户不存在，请先登录' }
        }

        const user = userRes.data[0]

        if (user.coupleId) {
          // 检查关系是否仍活跃
          const coupleRes = await db.collection('couples')
            .doc(user.coupleId)
            .get()

          if (coupleRes.data && coupleRes.data.status === 'active') {
            return { success: false, error: '你已经配对成功啦，不能重复创建邀请' }
          }
        }

        // 生成唯一邀请码（最多重试5次）
        let code = ''
        let attempts = 0

        while (attempts < 5) {
          code = generateCode()
          // 检查是否已存在未过期的相同邀请码
          const existRes = await db.collection('couples')
            .where({
              inviteCode: code,
              status: 'pending',
              inviteExpireAt: _.gt(new Date())
            })
            .count()

          if (existRes.total === 0) break
          attempts++
        }

        if (attempts >= 5) {
          return { success: false, error: '生成邀请码失败，请重试' }
        }

        const expireAt = new Date(Date.now() + INVITE_CONFIG.EXPIRE_MINUTES * 60 * 1000)

        // 创建 couples 记录
        const coupleRes = await db.collection('couples').add({
          data: {
            user1Openid: openid,
            user2Openid: '',
            user1NickName: user.nickName,
            user2NickName: '',
            user1Avatar: user.avatarUrl,
            user2Avatar: '',
            startDate: startDate ? new Date(startDate) : new Date(),
            anniversary: anniversaryDay || 0,
            status: 'pending',
            inviteCode: code,
            inviteExpireAt: expireAt,
            createdAt: new Date()
          }
        })

        // 更新用户的 coupleId
        await db.collection('users').doc(user._id).update({
          data: {
            coupleId: coupleRes._id,
            updatedAt: new Date()
          }
        })

        return {
          success: true,
          inviteCode: code,
          coupleId: coupleRes._id,
          expireAt: expireAt.getTime(),
          expireMinutes: INVITE_CONFIG.EXPIRE_MINUTES
        }
      }

      // ========== 加入配对 ==========
      case 'join': {
        if (!inviteCode) {
          return { success: false, error: '请输入邀请码' }
        }

        // 校验邀请码格式
        const upperCode = inviteCode.toUpperCase()
        if (!/^[A-HJ-NP-Z2-9]{6}$/.test(upperCode)) {
          return { success: false, error: '邀请码格式不正确' }
        }

        // 查询邀请码
        const coupleRes = await db.collection('couples')
          .where({
            inviteCode: upperCode,
            status: 'pending'
          })
          .get()

        if (coupleRes.data.length === 0) {
          return { success: false, error: '邀请码无效或已过期' }
        }

        const couple = coupleRes.data[0]

        // 检查邀请是否过期
        if (new Date() > new Date(couple.inviteExpireAt)) {
          await db.collection('couples').doc(couple._id).update({
            data: { status: 'broken' }
          })
          return { success: false, error: '邀请码已过期，请让对方重新生成' }
        }

        // 检查对方是否已配对
        if (couple.user1Openid === openid) {
          return { success: false, error: '不能加入自己创建的邀请哦~' }
        }

        // 获取加入方用户信息
        const userRes = await db.collection('users')
          .where({ _openid: openid })
          .get()

        if (userRes.data.length === 0) {
          return { success: false, error: '用户不存在，请先登录' }
        }

        const user = userRes.data[0]

        // 检查加入方是否已有活跃配对
        if (user.coupleId) {
          const existingRes = await db.collection('couples')
            .doc(user.coupleId)
            .get()

          if (existingRes.data && existingRes.data.status === 'active') {
            return { success: false, error: '你已经配对成功啦，不能重复加入' }
          }
        }

        // 更新 couples 记录
        await db.collection('couples').doc(couple._id).update({
          data: {
            user2Openid: openid,
            user2NickName: user.nickName,
            user2Avatar: user.avatarUrl,
            startDate: startDate ? new Date(startDate) : new Date(),
            anniversary: anniversaryDay || 28,
            status: 'active',
            createdAt: new Date()
          }
        })

        // 更新加入方的 coupleId
        await db.collection('users').doc(user._id).update({
          data: {
            coupleId: couple._id,
            updatedAt: new Date()
          }
        })

        // 获取对方信息
        const partnerRes = await db.collection('users')
          .where({ _openid: couple.user1Openid })
          .get()

        const partner = partnerRes.data.length > 0 ? partnerRes.data[0] : null

        return {
          success: true,
          coupleId: couple._id,
          partner: partner ? {
            nickName: partner.nickName,
            avatarUrl: partner.avatarUrl,
            gender: partner.gender
          } : null
        }
      }

      // ========== 解除配对确认 ==========
      case 'confirm_break': {
        const userRes = await db.collection('users')
          .where({ _openid: openid })
          .get()

        if (userRes.data.length === 0 || !userRes.data[0].coupleId) {
          return { success: false, error: '你还没有配对哦' }
        }

        const user = userRes.data[0]

        // 更新情侣关系状态
        await db.collection('couples').doc(user.coupleId).update({
          data: { status: 'broken' }
        })

        // 清除双方的 coupleId
        const coupleRes = await db.collection('couples').doc(user.coupleId).get()
        const couple = coupleRes.data

        if (couple) {
          const partnerOpenid = couple.user1Openid === openid
            ? couple.user2Openid
            : couple.user1Openid

          // 更新双方
          await db.collection('users')
            .where({ _openid: _.in([openid, partnerOpenid].filter(Boolean)) })
            .update({
              data: { coupleId: '', updatedAt: new Date() }
            })
        }

        return { success: true }
      }

      default:
        return { success: false, error: '未知操作' }
    }

  } catch (err) {
    console.error('[pairCouple] 异常:', err)
    return { success: false, error: err.message }
  }
}

/**
 * 生成6位随机邀请码
 * 排除 0/O/1/I/L 等易混淆字符
 */
function generateCode() {
  let code = ''
  for (let i = 0; i < INVITE_CONFIG.LENGTH; i++) {
    const idx = Math.floor(Math.random() * INVITE_CONFIG.CHARSET.length)
    code += INVITE_CONFIG.CHARSET[idx]
  }
  return code
}
