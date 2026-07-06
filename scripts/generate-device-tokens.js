/**
 * 生成 deviceToken 列表
 *
 * 用途：供工厂将 deviceToken 写入 NTAG215 NFC 标签
 * 格式：JJ + 日期(YYYYMMDD) + 批次(A-Z) + 序号(001-999)
 *
 * 用法：
 *   node scripts/generate-device-tokens.js
 *   node scripts/generate-device-tokens.js --count 100
 *   node scripts/generate-device-tokens.js --date 20260705 --batch B --count 50
 *
 * 输出：
 *   scripts/output/tokens.json      — JSON 格式，供工厂脚本读取
 *   scripts/output/tokens.csv        — CSV 格式，供 Excel 查看
 *   scripts/output/tokens-print.txt  — 纯文本，一行一个，供打印包装盒
 */

const fs = require('fs')
const path = require('path')

// ========== 参数解析 ==========
const args = process.argv.slice(2)
const getArg = (name, fallback) => {
  const idx = args.indexOf(`--${name}`)
  return idx >= 0 && idx + 1 < args.length ? args[idx + 1] : fallback
}

const today = new Date()
const dateStr = getArg('date', [
  String(today.getFullYear()),
  String(today.getMonth() + 1).padStart(2, '0'),
  String(today.getDate()).padStart(2, '0')
].join(''))

const batch = getArg('batch', 'A').toUpperCase()
const count = parseInt(getArg('count', '100'), 10)

// ========== 校验 ==========
if (!/^\d{8}$/.test(dateStr)) {
  console.error('❌ 日期格式错误，应为 YYYYMMDD，例如：20260705')
  process.exit(1)
}
if (!/^[A-Z]$/.test(batch)) {
  console.error('❌ 批次格式错误，应为 A-Z')
  process.exit(1)
}
if (count < 1 || count > 9999) {
  console.error('❌ 数量范围 1-9999')
  process.exit(1)
}

// ========== 生成 ==========
const tokens = []
for (let i = 1; i <= count; i++) {
  const serial = String(i).padStart(3, '0')
  const token = `JJ${dateStr}${batch}${serial}`

  tokens.push({
    deviceToken: token,
    date: `${dateStr.slice(0, 4)}-${dateStr.slice(4, 6)}-${dateStr.slice(6, 8)}`,
    batch,
    serial,
    // NFC 写入参数（供工厂参考）
    nfcWriteData: `weixin://dl/business/?t=${token}`
  })
}

// ========== 输出目录 ==========
const outDir = path.join(__dirname, 'output')
if (!fs.existsSync(outDir)) {
  fs.mkdirSync(outDir, { recursive: true })
}

// JSON
fs.writeFileSync(
  path.join(outDir, 'tokens.json'),
  JSON.stringify(tokens, null, 2),
  'utf-8'
)

// CSV（Excel 可打开）
const csvHeader = '序号,deviceToken,日期,批次,流水号,NFC写入数据'
const csvLines = tokens.map((t, i) =>
  `${i + 1},${t.deviceToken},${t.date},${t.batch},${t.serial},"${t.nfcWriteData}"`
)
fs.writeFileSync(
  path.join(outDir, 'tokens.csv'),
  [csvHeader, ...csvLines].join('\n'),
  'utf-8'
)

// 纯文本（一行一个，供打印）
fs.writeFileSync(
  path.join(outDir, 'tokens-print.txt'),
  tokens.map(t => t.deviceToken).join('\n'),
  'utf-8'
)

// ========== 输出摘要 ==========
console.log(`
╔══════════════════════════════════════╗
║  艾love日记 · deviceToken 生成结果    ║
╠══════════════════════════════════════╣
║  日期：  ${dateStr}                  ║
║  批次：  ${batch}                    ║
║  数量：  ${count}                    ║
║  起止：  ${tokens[0].deviceToken}  →  ${tokens[tokens.length - 1].deviceToken}  ║
╠══════════════════════════════════════╣
║  输出：                              ║
║  📄 tokens.json      — JSON        ║
║  📊 tokens.csv        — Excel      ║
║  🖨️ tokens-print.txt   — 打印用     ║
╚══════════════════════════════════════╝

每个 deviceToken 对应的 NFC 写入数据：
  ${tokens[0].nfcWriteData}
`)

// ========== NFC 标签写入说明 ==========
console.log(`
【NFC 标签写入指南】
芯片型号：NTAG215（144 字节可用）
写入内容：URI 记录，格式如下

┌─────────────────────────────────────────┐
│ weixin://dl/business/?t=${tokens[0].deviceToken} │
└─────────────────────────────────────────┘

使用 NFC Tools（Android）或 PN532 模块写入 NDEF URI 记录。
`)
