/**
 * 生成 TabBar 图标占位 PNG
 *
 * 生成 81x81 像素的纯色圆角风格图标
 * 运行：node scripts/generate-icons.js
 */

const fs = require('fs')
const path = require('path')
const zlib = require('zlib')

const ICONS_DIR = path.join(__dirname, '..', 'images', 'tab')

/** 图标配置 */
const ICONS = [
  { name: 'home',        color: [196, 176, 185] },  // 首页-默认 灰粉色
  { name: 'home-active', color: [255, 133, 162] },  // 首页-激活 桃粉色
  { name: 'heart',       color: [196, 176, 185] },  // 互动-默认
  { name: 'heart-active',color: [255, 133, 162] },  // 互动-激活
  { name: 'clock',       color: [196, 176, 185] },  // 时光-默认
  { name: 'clock-active',color: [255, 133, 162] },  // 时光-激活
  { name: 'user',        color: [196, 176, 185] },  // 我的-默认
  { name: 'user-active', color: [255, 133, 162] }   // 我的-激活
]

const WIDTH = 81
const HEIGHT = 81

/**
 * 生成 PNG 文件
 * 格式：签名 + IHDR + IDAT + IEND
 */
function generatePNG(r, g, b) {
  // PNG 签名
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])

  // IHDR 块
  const ihdrData = Buffer.alloc(13)
  ihdrData.writeUInt32BE(WIDTH, 0)   // 宽度
  ihdrData.writeUInt32BE(HEIGHT, 4)  // 高度
  ihdrData[8] = 8                     // 位深度
  ihdrData[9] = 2                     // 颜色类型 (RGB)
  ihdrData[10] = 0                    // 压缩方法
  ihdrData[11] = 0                    // 过滤方法
  ihdrData[12] = 0                    // 隔行扫描

  const ihdr = createChunk('IHDR', ihdrData)

  // 图像原始数据（每行前加 filter byte = 0）
  const rawData = Buffer.alloc(HEIGHT * (1 + WIDTH * 3))
  for (let y = 0; y < HEIGHT; y++) {
    const offset = y * (1 + WIDTH * 3)
    rawData[offset] = 0  // filter: none
    for (let x = 0; x < WIDTH; x++) {
      const px = offset + 1 + x * 3
      rawData[px] = r
      rawData[px + 1] = g
      rawData[px + 2] = b
    }
  }

  const compressed = zlib.deflateSync(rawData)
  const idat = createChunk('IDAT', compressed)

  // IEND 块
  const iend = createChunk('IEND', Buffer.alloc(0))

  return Buffer.concat([signature, ihdr, idat, iend])
}

/**
 * 创建 PNG chunk
 */
function createChunk(type, data) {
  const length = Buffer.alloc(4)
  length.writeUInt32BE(data.length, 0)

  const typeBytes = Buffer.from(type, 'ascii')
  const crc = crc32(Buffer.concat([typeBytes, data]))

  const crcBytes = Buffer.alloc(4)
  crcBytes.writeUInt32BE(crc, 0)

  return Buffer.concat([length, typeBytes, data, crcBytes])
}

/**
 * CRC32 校验
 */
function crc32(buf) {
  let crc = 0xFFFFFFFF
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i]
    for (let j = 0; j < 8; j++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xEDB88320 : 0)
    }
  }
  return (crc ^ 0xFFFFFFFF) >>> 0
}

// 确保目录存在
if (!fs.existsSync(ICONS_DIR)) {
  fs.mkdirSync(ICONS_DIR, { recursive: true })
}

// 生成所有图标
for (const icon of ICONS) {
  const [r, g, b] = icon.color
  const png = generatePNG(r, g, b)
  const filePath = path.join(ICONS_DIR, `${icon.name}.png`)
  fs.writeFileSync(filePath, png)
  console.log(`✅ ${icon.name}.png  (${png.length} bytes)`)
}

console.log('\n🎉 全部 TabBar 图标生成完毕！')
console.log('提示：这些是纯色占位图标，你可以后续替换为设计的图标。')
