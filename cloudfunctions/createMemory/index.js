/**
 * createMemory 云函数
 *
 * 创建/编辑时光记忆：
 * - action=create：创建新记忆
 * - action=update：编辑已有记忆
 * - action=delete：删除记忆（软删除/硬删除）
 *
 * 调用频率：中频
 */

const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

/** 有效的标签和心情 */
const VALID_TAGS = ['date', 'anniversary', 'daily', 'travel', 'surprise']
const VALID_MOODS = ['happy', 'love', 'miss', 'sweet', 'touched']

exports.main = async (event, context) => {
  const {
    action = 'create',
    memoryId,       // update/delete 时使用
    title,
    content,
    images,         // 云存储 fileID 数组
    location,       // { name, latitude, longitude }
    mood,           // happy|love|miss|sweet|touched
    tag,            // date|anniversary|daily|travel|surprise
    memoryDate,     // 记忆发生的日期
    isPrivate       // 是否仅自己可见
  } = event

  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID

  try {
    // 1. 查询用户
    const userRes = await db.collection('users')
      .where({ _openid: openid })
      .get()

    if (userRes.data.length === 0) {
      return { success: false, error: '用户不存在' }
    }

    const user = userRes.data[0]

    if (!user.coupleId) {
      return { success: false, error: '你还没有配对哦' }
    }

    switch (action) {

      // ========== 创建记忆 ==========
      case 'create': {
        // 参数校验
        if (!content || !content.trim()) {
          return { success: false, error: '请输入记忆内容' }
        }

        if (content.length > 500) {
          return { success: false, error: '内容超过500字限制' }
        }

        if (images && images.length > 9) {
          return { success: false, error: '最多上传9张图片' }
        }

        const memoryData = {
          coupleId: user.coupleId,
          authorOpenid: openid,
          title: title || '',
          content: content.trim(),
          images: images || [],
          location: location || null,
          mood: VALID_MOODS.includes(mood) ? mood : 'happy',
          tag: VALID_TAGS.includes(tag) ? tag : 'daily',
          memoryDate: memoryDate ? new Date(memoryDate) : new Date(),
          isPrivate: !!isPrivate,
          createdAt: new Date(),
          updatedAt: new Date()
        }

        const insertRes = await db.collection('memories').add({
          data: memoryData
        })

        return {
          success: true,
          memoryId: insertRes._id,
          memory: memoryData
        }
      }

      // ========== 更新记忆 ==========
      case 'update': {
        if (!memoryId) {
          return { success: false, error: '缺少记忆ID' }
        }

        // 验证记忆归属
        const memRes = await db.collection('memories').doc(memoryId).get()
        if (!memRes.data || memRes.data.authorOpenid !== openid) {
          return { success: false, error: '无权修改该记忆' }
        }

        const updateData = { updatedAt: new Date() }
        if (title !== undefined) updateData.title = title
        if (content !== undefined) {
          if (content.length > 500) {
            return { success: false, error: '内容超过500字限制' }
          }
          updateData.content = content.trim()
        }
        if (images !== undefined) {
          if (images.length > 9) {
            return { success: false, error: '最多上传9张图片' }
          }
          updateData.images = images
        }
        if (location !== undefined) updateData.location = location
        if (mood !== undefined) updateData.mood = VALID_MOODS.includes(mood) ? mood : 'happy'
        if (tag !== undefined) updateData.tag = VALID_TAGS.includes(tag) ? tag : 'daily'
        if (memoryDate !== undefined) updateData.memoryDate = new Date(memoryDate)
        if (isPrivate !== undefined) updateData.isPrivate = !!isPrivate

        await db.collection('memories').doc(memoryId).update({
          data: updateData
        })

        return { success: true, message: '记忆已更新' }
      }

      // ========== 删除记忆 ==========
      case 'delete': {
        if (!memoryId) {
          return { success: false, error: '缺少记忆ID' }
        }

        // 验证记忆归属
        const memRes = await db.collection('memories').doc(memoryId).get()
        if (!memRes.data || memRes.data.authorOpenid !== openid) {
          return { success: false, error: '无权删除该记忆' }
        }

        await db.collection('memories').doc(memoryId).remove()
        return { success: true, message: '记忆已删除' }
      }

      default:
        return { success: false, error: '未知操作' }
    }

  } catch (err) {
    console.error('[createMemory] 异常:', err)
    return { success: false, error: err.message }
  }
}
