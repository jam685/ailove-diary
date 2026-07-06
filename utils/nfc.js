/**
 * 艾love日记 · NFC 工具封装
 *
 * 能力说明：
 * - Android：完整支持 NFC 读取（wx.getNFCAdapter）
 * - iOS：微信暂不支持 NFC，需降级为手动输入设备码
 *
 * 主要功能：
 * - 检测设备是否支持 NFC
 * - 启动 NFC 扫描（读取 NDEF 标签）
 * - 解析 deviceToken
 * - 停止 NFC 扫描
 */

const { parseDeviceToken } = require('./util')

/** NFC 适配器实例 */
let nfcAdapter = null

/** 当前是否正在扫描 */
let isScanning = false

/**
 * 检测当前设备是否支持 NFC
 * @returns {Promise<{supported: boolean, reason?: string}>}
 */
function checkNFCSupport() {
  return new Promise((resolve) => {
    // iOS 暂不支持
    const systemInfo = wx.getSystemInfoSync()
    if (systemInfo.platform === 'ios') {
      resolve({
        supported: false,
        reason: 'iOS系统暂不支持NFC功能，请使用设备码绑定'
      })
      return
    }

    // 检测微信版本支持情况
    if (!wx.getNFCAdapter) {
      resolve({
        supported: false,
        reason: '当前微信版本不支持NFC，请升级到最新版'
      })
      return
    }

    resolve({ supported: true })
  })
}

/**
 * 启动 NFC 扫描
 * 监听 NDEF 格式标签，解析 deviceToken
 *
 * @param {Object} options
 * @param {Function} options.onSuccess - 成功读取 deviceToken 回调
 * @param {Function} options.onError - 读取失败回调
 * @param {Function} options.onStatusChange - 扫描状态变化回调
 * @returns {Promise<void>}
 */
async function startNFCScan({ onSuccess, onError, onStatusChange } = {}) {
  try {
    // 获取 NFC 适配器
    nfcAdapter = wx.getNFCAdapter()

    if (!nfcAdapter) {
      onError && onError(new Error('NFC不可用'))
      return
    }

    // 监听 NFC 适配器状态变化
    nfcAdapter.onDiscovered(function (res) {
      onStatusChange && onStatusChange('discovered')
      console.log('[NFC] 发现标签')

      // 解析 NDEF 消息
      const ndefRecords = res.ndef && res.ndef.records

      if (!ndefRecords || ndefRecords.length === 0) {
        onError && onError(new Error('未读取到NFC数据，请再试一次'))
        return
      }

      // 遍历 NDEF 记录，查找 URI 记录中的 deviceToken
      let deviceToken = null

      for (const record of ndefRecords) {
        // 处理 URI 记录
        if (record.type === 'URI' || record.tnf === 1) {
          const uri = record.data || ''
          // 解析 weixin://dl/business/?t=<deviceToken>
          const tokenMatch = uri.match(/[?&]t=([A-Za-z0-9]+)/)
          if (tokenMatch) {
            deviceToken = tokenMatch[1]
            break
          }
        }
        // 处理 Text 记录（备用方案）
        if (record.type === 'TEXT' || record.tnf === 2) {
          const text = record.data || ''
          // 尝试从文本中提取 token
          const tokenMatch = text.match(/JJ\d{8}[A-Z]\d{3}/)
          if (tokenMatch) {
            deviceToken = tokenMatch[0]
            break
          }
        }
      }

      if (!deviceToken) {
        onError && onError(new Error('未能识别该首饰，请确保使用艾love日记专属首饰'))
        return
      }

      // 校验 deviceToken 格式
      const parsed = parseDeviceToken(deviceToken)
      if (!parsed.valid) {
        onError && onError(new Error('设备码格式无效'))
        return
      }

      onSuccess && onSuccess(deviceToken, parsed)
    })

    // 启动 NFC 发现
    nfcAdapter.startDiscovery({
      techTypes: ['android.nfc.tech.Ndef'],
      success() {
        isScanning = true
        onStatusChange && onStatusChange('scanning')
        console.log('[NFC] 开始扫描')
      },
      fail(err) {
        isScanning = false
        onError && onError(err)
        console.error('[NFC] 启动扫描失败:', err)
      }
    })

  } catch (err) {
    isScanning = false
    onError && onError(err)
    console.error('[NFC] 初始化异常:', err)
  }
}

/**
 * 停止 NFC 扫描
 */
function stopNFCScan() {
  if (nfcAdapter && isScanning) {
    try {
      nfcAdapter.stopDiscovery({
        success() {
          console.log('[NFC] 停止扫描')
        }
      })
    } catch (err) {
      console.error('[NFC] 停止扫描异常:', err)
    }
    isScanning = false
  }
}

/**
 * 获取当前扫描状态
 * @returns {boolean}
 */
function getScanningStatus() {
  return isScanning
}

/**
 * 获取 NFC 适配器实例（供页面直接使用）
 * @returns {object|null}
 */
function getNFCAdapter() {
  return nfcAdapter
}

module.exports = {
  checkNFCSupport,
  startNFCScan,
  stopNFCScan,
  getScanningStatus,
  getNFCAdapter
}
