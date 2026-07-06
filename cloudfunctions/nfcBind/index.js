/**
 * nfcBind 云函数
 *
 * NFC 设备绑定核心逻辑：
 * 1. 校验 deviceToken 是否已被绑定
 * 2. 创建/更新 devices 记录
 * 3. 更新 users 表的 deviceIds 数组
 * 4. 如果已有 coupleId，同步更新 devices 的 coupleId
 *
 * 调用频率：低频（设备绑定时）
 */

const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command

exports.main = async (event, context) => {
  const {
    deviceToken,    // NFC标签中的设备Token（必填）
    deviceName,     // 首饰昵称（选填）
    deviceType,     // 首饰类型 bracelet|necklace|ring|keychain
    quickAction     // 触碰默认动作
  } = event

  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID

  try {
    // 1. 参数校验
    if (!deviceToken) {
      return { success: false, error: '设备Token不能为空' }
    }

    // 校验 deviceToken 格式：JJ + 日期(8位) + 批次(A-Z) + 序号(3位)
    const tokenRegex = /^JJ\d{8}[A-Z]\d{3}$/
    if (!tokenRegex.test(deviceToken)) {
      return { success: false, error: '设备码格式不正确，请检查输入' }
    }

    // 2. 查询用户信息
    const userRes = await db.collection('users')
      .where({ _openid: openid })
      .get()

    if (userRes.data.length === 0) {
      return { success: false, error: '用户不存在，请先登录' }
    }

    const user = userRes.data[0]

    // 3. 检查设备是否已被他人绑定
    const deviceRes = await db.collection('devices')
      .where({ deviceToken })
      .get()

    if (deviceRes.data.length > 0) {
      const device = deviceRes.data[0]

      // 如果已被绑定且不是当前用户
      if (device.status === 'active' && device.boundByOpenid !== openid) {
        return {
          success: false,
          error: '这颗首饰已经有主人啦~',
          boundBy: device.deviceName || '另一位用户'
        }
      }

      // 如果是当前用户已绑定的设备
      if (device.boundByOpenid === openid) {
        // 更新设备信息
        await db.collection('devices').doc(device._id).update({
          data: {
            deviceName: deviceName || device.deviceName,
            deviceType: deviceType || device.deviceType,
            quickAction: quickAction || device.quickAction || 'heartbeat',
            updatedAt: new Date()
          }
        })

        return {
          success: true,
          message: '设备信息已更新',
          deviceId: device._id,
          isReBind: true
        }
      }
    }

    // 4. 创建新的设备记录
    const createRes = await db.collection('devices').add({
      data: {
        deviceToken,
        deviceName: deviceName || '我的艾love首饰',
        deviceType: deviceType || 'bracelet',
        boundByOpenid: openid,
        coupleId: user.coupleId || '',
        quickAction: quickAction || 'heartbeat',
        boundAt: new Date(),
        status: 'active'
      }
    })

    // 5. 更新 users 表的 deviceIds（手动追加，兼容所有 wx-server-sdk 版本）
    const currentIds = user.deviceIds || []
    if (!currentIds.includes(deviceToken)) {
      currentIds.push(deviceToken)
    }
    await db.collection('users').doc(user._id).update({
      data: {
        deviceIds: currentIds,
        updatedAt: new Date()
      }
    })

    // 6. 如果用户已配对，同步更新对方的设备关联
    if (user.coupleId) {
      try {
        const coupleRes = await db.collection('couples').doc(user.coupleId).get()
        const couple = coupleRes.data

        if (couple && couple.status === 'active') {
          const partnerOpenid = couple.user1Openid === openid
            ? couple.user2Openid
            : couple.user1Openid

          if (partnerOpenid) {
            // 通知对方（异步，不阻塞主流程）
            cloud.callFunction({
              name: 'sendSubscribeMsg',
              data: {
                toOpenid: partnerOpenid,
                scene: 'device_bind',
                data: {
                  deviceName: deviceName || '艾love首饰',
                  deviceType: deviceType || 'bracelet'
                }
              }
            }).catch(() => {
              // 推送失败不影响主流程
            })
          }
        }
      } catch (err) {
        // 对方相关处理失败不影响当前用户绑定
        console.warn('[nfcBind] 通知对方失败:', err.message)
      }
    }

    return {
      success: true,
      message: '绑定成功！',
      deviceId: createRes._id,
      isReBind: false
    }

  } catch (err) {
    console.error('[nfcBind] 异常:', err)
    return { success: false, error: err.message }
  }
}
