/**
 * 艾love日记 · 常量定义
 * 互动类型、记忆标签、心情、设备类型、邀请码字符集等
 */

/** 互动类型枚举 */
const INTERACTION_TYPES = {
  HEARTBEAT:  'heartbeat',   // 💗 心跳
  KISS:       'kiss',        // 💋 亲亲
  HUG:        'hug',         // 🤗 抱抱
  MESSAGE:    'message',     // 📝 留言
  EMOJI:      'emoji',       // 😊 表情
  NFC_TOUCH:  'nfc_touch'    // 📱 NFC触碰
}

/** 互动类型展示信息 */
const INTERACTION_INFO = {
  heartbeat:  { label: '心跳', icon: '💗', color: '#FF85A2' },
  kiss:       { label: '亲亲', icon: '💋', color: '#FF6B81' },
  hug:        { label: '抱抱', icon: '🤗', color: '#FFB8D0' },
  message:    { label: '留言', icon: '📝', color: '#C9B1FF' },
  emoji:      { label: '表情', icon: '😊', color: '#FFD700' },
  nfc_touch:  { label: '触碰', icon: '📱', color: '#E8B4B8' }
}

/** 互动触发来源 */
const TRIGGER_SOURCES = {
  MANUAL:    'manual',     // 手动发送
  NFC:       'nfc',        // NFC触碰
  SCHEDULED: 'scheduled'   // 定时/自动
}

/** 记忆标签 */
const MEMORY_TAGS = {
  DATE:         'date',         // 🌸 约会记录
  ANNIVERSARY:  'anniversary',  // 🎂 纪念日
  DAILY:        'daily',        // 📷 日常瞬间
  TRAVEL:       'travel',       // ✈️ 旅行足迹
  SURPRISE:     'surprise'      // 🎁 惊喜时刻
}

/** 记忆标签展示信息 */
const MEMORY_TAG_INFO = {
  date:         { label: '约会', icon: '🌸' },
  anniversary:  { label: '纪念日', icon: '🎂' },
  daily:        { label: '日常', icon: '📷' },
  travel:       { label: '旅行', icon: '✈️' },
  surprise:     { label: '惊喜', icon: '🎁' }
}

/** 心情标签 */
const MOODS = {
  HAPPY:    'happy',    // 😊 开心
  LOVE:     'love',     // 🥰 甜蜜
  MISS:     'miss',     // 🥺 想念
  SWEET:    'sweet',    // 🍬 温馨
  TOUCHED:  'touched'   // 💕 感动
}

/** 心情展示信息 */
const MOOD_INFO = {
  happy:    { label: '开心', icon: '😊' },
  love:     { label: '甜蜜', icon: '🥰' },
  miss:     { label: '想念', icon: '🥺' },
  sweet:    { label: '温馨', icon: '🍬' },
  touched:  { label: '感动', icon: '💕' }
}

/** 设备类型 */
const DEVICE_TYPES = {
  BRACELET: 'bracelet',   // 手环
  NECKLACE: 'necklace',   // 项链
  RING:     'ring',       // 戒指
  KEYCHAIN: 'keychain'    // 挂件/钥匙扣
}

/** 设备类型展示信息 */
const DEVICE_TYPE_INFO = {
  bracelet: { label: '手环', icon: '⌚' },
  necklace: { label: '项链', icon: '📿' },
  ring:     { label: '戒指', icon: '💍' },
  keychain: { label: '挂件', icon: '🔑' }
}

/** 情侣状态 */
const COUPLE_STATUS = {
  ACTIVE:  'active',    // 正常
  PENDING: 'pending',   // 等待配对
  BROKEN:  'broken'     // 已解除
}

/** 设备状态 */
const DEVICE_STATUS = {
  ACTIVE:  'active',    // 已绑定
  UNBOUND: 'unbound'    // 未绑定
}

/** 邀请码配置 */
const INVITE_CONFIG = {
  LENGTH: 6,
  CHARSET: 'ABCDEFGHJKMNPQRSTUVWXYZ23456789',  // 排除 0/O/1/I/L 等易混淆字符
  EXPIRE_MINUTES: 10,                           // 10分钟有效期
  MAX_RETRY: 5                                  // 生成重试次数
}

/** 分页配置 */
const PAGE_CONFIG = {
  PAGE_SIZE: 10,          // 每页条数
  MAX_IMAGES: 9,          // 记忆最多图片数
  MAX_CONTENT: 500        // 记忆文字最长字数
}

/** 订阅消息模板ID（需申请后替换） */
const SUBSCRIBE_TEMPLATES = {
  INTERACTION: 'tG5bqJ33GoyP17yQN08-zquuCSPbuzsgbAxwqqAeTbA',   // TODO: 替换为「互动通知」模板ID
  ANNIVERSARY: 'm9NfcVTo0DbO1UdBy93r8r84BNRW2c-MnFyY0JbXLN4',   // TODO: 替换为「纪念日提醒」模板ID
  NFC_TOUCH: 'tG5bqJ33GoyP17yQN08-zquuCSPbuzsgbAxwqqAeTbA'      // TODO: 替换为「NFC触碰通知」模板ID
}

/** 特殊纪念日检测 — 里程碑天数 */
const MILESTONE_DAYS = [1, 7, 30, 100, 200, 365, 520, 999, 1000, 1314]

module.exports = {
  INTERACTION_TYPES,
  INTERACTION_INFO,
  TRIGGER_SOURCES,
  MEMORY_TAGS,
  MEMORY_TAG_INFO,
  MOODS,
  MOOD_INFO,
  DEVICE_TYPES,
  DEVICE_TYPE_INFO,
  COUPLE_STATUS,
  DEVICE_STATUS,
  INVITE_CONFIG,
  PAGE_CONFIG,
  SUBSCRIBE_TEMPLATES,
  MILESTONE_DAYS
}
