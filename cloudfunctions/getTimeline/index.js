/**
 * getTimeline 云函数
 *
 * 获取时光轴：
 * - 分页查询 + 按月分组
 * - 支持按标签筛选
 * - 每页10条，时间倒序
 *
 * 调用频率：高频
 */

const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command

exports.main = async (event, context) => {
  const {
    page = 1,
    pageSize = 10,
    tag,            // 可选：按标签筛选
    showPrivate     // 是否包含对方私密记忆（默认只显示自己的私密+双方公开的）
  } = event

  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID

  try {
    // 1. 查询用户信息
    const userRes = await db.collection('users')
      .where({ _openid: openid })
      .get()

    if (userRes.data.length === 0 || !userRes.data[0].coupleId) {
      return {
        success: true,
        groups: [],
        total: 0,
        hasMore: false,
        page,
        pageSize
      }
    }

    const coupleId = userRes.data[0].coupleId

    // 2. 构建查询条件
    // 可见性：自己的全部记忆 + 对方的非私密记忆
    const whereConditions = [{ coupleId }]

    // 如果按标签筛选
    if (tag) {
      whereConditions.push({ tag })
    }

    // 可见性筛选
    whereConditions.push(_.or([
      { authorOpenid: openid },              // 自己的（含私密）
      { isPrivate: false },                  // 对方的非私密
      { isPrivate: _.exists(false) }         // 兼容字段不存在的情况
    ]))

    // 3. 查询总数
    const totalRes = await db.collection('memories')
      .where(_.and(whereConditions))
      .count()

    if (totalRes.total === 0) {
      return {
        success: true,
        groups: [],
        total: 0,
        hasMore: false,
        page,
        pageSize
      }
    }

    // 4. 分页查询
    const skip = (page - 1) * pageSize
    const listRes = await db.collection('memories')
      .where(_.and(whereConditions))
      .orderBy('memoryDate', 'desc')
      .skip(skip)
      .limit(pageSize)
      .get()

    // 5. 按月分组
    const groups = groupByMonth(listRes.data)

    return {
      success: true,
      groups,
      total: totalRes.total,
      hasMore: skip + listRes.data.length < totalRes.total,
      page,
      pageSize
    }

  } catch (err) {
    console.error('[getTimeline] 异常:', err)
    return { success: false, error: err.message }
  }
}

/**
 * 按月份分组记忆
 * @param {Array} memories - 记忆列表
 * @returns {Array<{month: string, items: Array}>}
 */
function groupByMonth(memories) {
  const map = {}

  for (const m of memories) {
    const date = new Date(m.memoryDate)
    const monthKey = `${date.getFullYear()}年${date.getMonth() + 1}月`

    if (!map[monthKey]) {
      map[monthKey] = {
        month: monthKey,
        year: date.getFullYear(),
        monthNum: date.getMonth() + 1,
        items: []
      }
    }

    map[monthKey].items.push(m)
  }

  // 按时间倒序排列分组
  return Object.values(map).sort((a, b) => {
    if (a.year !== b.year) return b.year - a.year
    return b.monthNum - a.monthNum
  })
}
