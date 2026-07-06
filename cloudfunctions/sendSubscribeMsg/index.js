/**
 * sendSubscribeMsg 云函数
 *
 * 推送订阅消息：
 * 根据场景（scene）选择对应的模板，调用微信服务端API发送
 *
 * 推送场景：
 * - interaction：收到互动通知
 * - anniversary：纪念日提醒
 * - nfc_touch：NFC触碰通知
 * - pair_success：配对成功通知
 * - device_bind：对方绑定设备通知
 *
 * 调用频率：中频（由其他云函数异步触发）
 */

const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })

/**
 * 模板消息配置
 * 需要在微信公众平台申请模板后替换 templateId
 */
const TEMPLATES = {
  interaction: {
    templateId: '',  // TODO: 替换为「互动通知」模板ID
    fields: {
      thing1: { value: '' },   // 互动类型
      thing2: { value: '' },   // 发送方昵称
      time3: { value: '' },    // 发送时间
      thing4: { value: '' }    // 附加内容
    }
  },
  anniversary: {
    templateId: '',  // TODO: 替换为「纪念日提醒」模板ID
    fields: {
      thing1: { value: '' },   // 纪念日名称
      date2: { value: '' },    // 纪念日日期
      thing3: { value: '' }    // 温馨提示
    }
  },
  nfc_touch: {
    templateId: '',  // TODO: 替换为「NFC触碰通知」模板ID
    fields: {
      thing1: { value: '' },   // 触碰设备
      time2: { value: '' },    // 触碰时间
      thing3: { value: '' }    // 对方昵称
    }
  },
  pair_success: {
    templateId: '',  // TODO: 替换为「配对成功」模板ID
    fields: {
      thing1: { value: '' },   // 配对双方
      time2: { value: '' },    // 配对时间
      thing3: { value: '' }    // 祝福语
    }
  }
}

/** 互动类型中文映射 */
const TYPE_LABELS = {
  heartbeat: '💗 心跳',
  kiss: '💋 亲亲',
  hug: '🤗 抱抱',
  message: '📝 留言',
  emoji: '😊 表情',
  nfc_touch: '📱 NFC触碰'
}

exports.main = async (event, context) => {
  const { toOpenid, scene, data = {} } = event

  try {
    // 参数校验
    if (!toOpenid) {
      console.warn('[sendSubscribeMsg] 缺少 toOpenid')
      return { success: false, error: '缺少接收方' }
    }

    const templateConfig = TEMPLATES[scene]
    if (!templateConfig) {
      console.warn('[sendSubscribeMsg] 未知场景:', scene)
      return { success: false, error: '未知推送场景' }
    }

    // 模板ID未配置时，跳过推送
    if (!templateConfig.templateId) {
      console.log('[sendSubscribeMsg] 模板ID未配置，跳过推送')
      return { success: false, error: '模板ID未配置' }
    }

    // 构建模板数据
    const now = new Date()
    const timeStr = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`

    let templateData = {}

    switch (scene) {
      case 'interaction':
        templateData = {
          thing1: { value: TYPE_LABELS[data.type] || '互动消息' },
          thing2: { value: data.fromNickName || 'TA' },
          time3: { value: timeStr },
          thing4: { value: data.content || '给你发了一个甜蜜互动' }
        }
        break

      case 'anniversary':
        templateData = {
          thing1: { value: data.title || '纪念日' },
          date2: { value: data.date || timeStr },
          thing3: { value: data.tip || '在一起的第N天，继续甜蜜下去吧💕' }
        }
        break

      case 'nfc_touch':
        templateData = {
          thing1: { value: data.deviceName || '艾love首饰' },
          time2: { value: timeStr },
          thing3: { value: data.fromNickName || 'TA' }
        }
        break

      case 'pair_success':
        templateData = {
          thing1: { value: '你和TA' },
          time2: { value: timeStr },
          thing3: { value: '恭喜配对成功！开启你们的甜蜜之旅吧🎉' }
        }
        break

      default:
        break
    }

    // 调用微信服务端API发送订阅消息
    try {
      const result = await cloud.openapi.subscribeMessage.send({
        touser: toOpenid,
        page: 'pages/interact/index',
        data: templateData,
        templateId: templateConfig.templateId,
        miniprogramState: 'formal'  // formal=正式版 trial=体验版 developer=开发版
      })

      console.log('[sendSubscribeMsg] 推送成功:', result)
      return { success: true, result }

    } catch (apiErr) {
      console.error('[sendSubscribeMsg] API调用失败:', apiErr)
      return { success: false, error: apiErr.message }
    }

  } catch (err) {
    console.error('[sendSubscribeMsg] 异常:', err)
    return { success: false, error: err.message }
  }
}
