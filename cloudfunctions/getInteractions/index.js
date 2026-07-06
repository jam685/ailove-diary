/**
 * getInteractions 云函数
 *
 * 获取互动列表：
 * - 分页查询（每页10条，按时间倒序）
 * - 支持标记已读（markRead 操作）
 * - 支持未读计数
 *
 * 调用频率：高频
 */

const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command

exports.main = async (event, context) => {
  const {
    action = 'list',  // list | markRead | unreadCount
    page = 1,
    pageSize = 10,
    interactionId      // markRead 时使用
  } = event

  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID

  try {
    switch (action) {

      // ========== 获取互动列表 ==========
      case 'list': {
        // 查询用户信息获取 coupleId
        const userRes = await db.collection('users')
          .where({ _openid: openid })
          .get()

        if (userRes.data.length === 0 || !userRes.data[0].coupleId) {
          return {
            success: true,
            list: [],
            total: 0,
            hasMore: false,
            page,
            pageSize
          }
        }

        const coupleId = userRes.data[0].coupleId

        // 查询互动记录：我发出的 + 我收到的
        const totalRes = await db.collection('interactions')
          .where(_.or([
            { coupleId, fromOpenid: openid },
            { coupleId, toOpenid: openid }
          ]))
          .count()

        if (totalRes.total === 0) {
          return {
            success: true,
            list: [],
            total: 0,
            hasMore: false,
            page,
            pageSize
          }
        }

        // 分页查询
        const skip = (page - 1) * pageSize
        const listRes = await db.collection('interactions')
          .where(_.or([
            { coupleId, fromOpenid: openid },
            { coupleId, toOpenid: openid }
          ]))
          .orderBy('createdAt', 'desc')
          .skip(skip)
          .limit(pageSize)
          .get()

        // 为每条记录标注方向，并格式化时间为字符串
        const list = listRes.data.map(item => ({
          ...item,
          direction: item.fromOpenid === openid ? 'sent' : 'received',
          isRead: item.fromOpenid === openid ? true : !!item.readAt,
          createdAt: formatTime(item.createdAt),
          readAt: item.readAt ? formatTime(item.readAt) : null
        }))

        return {
          success: true,
          list,
          total: totalRes.total,
          hasMore: skip + list.length < totalRes.total,
          page,
          pageSize
        }
      }

      // ========== 标记已读 ==========
      case 'markRead': {
        if (!interactionId) {
          return { success: false, error: '缺少互动ID' }
        }

        await db.collection('interactions').doc(interactionId).update({
          data: { readAt: new Date() }
        })

        return { success: true }
      }

      // ========== 标记全部已读 ==========
      case 'markAllRead': {
        const userRes = await db.collection('users')
          .where({ _openid: openid })
          .get()

        if (userRes.data.length === 0 || !userRes.data[0].coupleId) {
          return { success: true, updated: 0 }
        }

        const coupleId = userRes.data[0].coupleId

        // 批量标记：把发给当前用户且未读的全部标为已读
        const batchRes = await db.collection('interactions')
          .where({
            toOpenid: openid,
            coupleId,
            readAt: _.eq(null)
          })
          .update({
            data: { readAt: new Date() }
          })

        return { success: true, updated: batchRes.stats?.updated || 0 }
      }

      // ========== 获取未读数 ==========
      case 'unreadCount': {
        const userRes = await db.collection('users')
          .where({ _openid: openid })
          .get()

        if (userRes.data.length === 0 || !userRes.data[0].coupleId) {
          return { success: true, count: 0 }
        }

        const countRes = await db.collection('interactions')
          .where({
            toOpenid: openid,
            coupleId: userRes.data[0].coupleId,
            readAt: _.eq(null)
          })
          .count()

        return { success: true, count: countRes.total }
      }

      default:
        return { success: false, error: '未知操作' }
    }

  } catch (err) {
    console.error('[getInteractions] 异常:', err)
    return { success: false, error: err.message }
  }
}

/**
 * 格式化时间为友好字符串 "MM-DD HH:mm"
 */
function formatTime(date) {
  if (!date) return ''
  const d = new Date(date)
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  const hour = String(d.getHours()).padStart(2, '0')
  const min = String(d.getMinutes()).padStart(2, '0')
  return `${month}-${day} ${hour}:${min}`
}
