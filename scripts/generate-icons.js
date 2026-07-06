/**
 * 生成 TabBar 图标 (81x81 RGBA PNG)
 *
 *   home  — 房子（三角屋顶 + 房体 + 门）
 *   heart — 心形（心形曲线）
 *   clock — 时钟（圆形表盘 + 刻度 + 指针）
 *   user  — 人物（圆形头部 + 半圆身体）
 *
 * 运行：node scripts/generate-icons.js
 */

const fs = require('fs')
const path = require('path')
const zlib = require('zlib')

const ICONS_DIR = path.join(__dirname, '..', 'images', 'tab')
const W = 81, H = 81

// ============================================================
//  Pixel buffer
// ============================================================

function createBuffer(w, h) {
  return { w, h, data: new Uint8Array(w * h * 4) }
}

function setPixel(buf, x, y, r, g, b, a) {
  if (x < 0 || x >= buf.w || y < 0 || y >= buf.h || a <= 0) return
  const i = (y * buf.w + x) * 4
  const na = a / 255
  const oa = na + (buf.data[i + 3] / 255) * (1 - na)
  buf.data[i]     = Math.round((r * na + buf.data[i]     * (1 - na)) / (oa || 1))
  buf.data[i + 1] = Math.round((g * na + buf.data[i + 1] * (1 - na)) / (oa || 1))
  buf.data[i + 2] = Math.round((b * na + buf.data[i + 2] * (1 - na)) / (oa || 1))
  buf.data[i + 3] = Math.round(oa * 255)
}

/** Smooth filled circle with 1px anti-alias edge */
function fillCircle(buf, cx, cy, radius, r, g, b) {
  const rr = radius * radius
  const y0 = Math.max(0, Math.floor(cy - radius - 1.5))
  const y1 = Math.min(buf.h - 1, Math.ceil(cy + radius + 1.5))
  const x0 = Math.max(0, Math.floor(cx - radius - 1.5))
  const x1 = Math.min(buf.w - 1, Math.ceil(cx + radius + 1.5))
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const d2 = (x - cx) ** 2 + (y - cy) ** 2
      if (d2 <= rr) {
        const d = Math.sqrt(d2)
        let a = 255
        if (d > radius - 1) a = Math.max(0, Math.round(255 * (radius - d + 0.7)))
        if (a > 0) setPixel(buf, x, y, r, g, b, a)
      }
    }
  }
}

function thickLine(buf, x1, y1, x2, y2, thickness, r, g, b) {
  const dx = x2 - x1, dy = y2 - y1
  const len = Math.sqrt(dx * dx + dy * dy)
  const steps = Math.max(1, Math.ceil(len * 2))
  const hw = thickness / 2
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    fillCircle(buf, Math.round(x1 + dx * t), Math.round(y1 + dy * t), hw, r, g, b)
  }
}

function fillRoundRect(buf, x0, y0, w, h, radius, r, g, b) {
  const x1 = x0 + w, y1 = y0 + h
  const rr = radius * radius
  for (let y = Math.max(0, y0); y < Math.min(buf.h, y1); y++) {
    for (let x = Math.max(0, x0); x < Math.min(buf.w, x1); x++) {
      let inside = true
      if (x < x0 + radius && y < y0 + radius) {
        inside = (x - x0 - radius) ** 2 + (y - y0 - radius) ** 2 <= rr
      } else if (x > x1 - radius && y < y0 + radius) {
        inside = (x - x1 + radius) ** 2 + (y - y0 - radius) ** 2 <= rr
      } else if (x < x0 + radius && y > y1 - radius) {
        inside = (x - x0 - radius) ** 2 + (y - y1 + radius) ** 2 <= rr
      } else if (x > x1 - radius && y > y1 - radius) {
        inside = (x - x1 + radius) ** 2 + (y - y1 + radius) ** 2 <= rr
      }
      if (inside) setPixel(buf, x, y, r, g, b, 255)
    }
  }
}

function fillTriangle(buf, x1, y1, x2, y2, x3, y3, r, g, b) {
  const minX = Math.max(0, Math.floor(Math.min(x1, x2, x3) - 1))
  const maxX = Math.min(buf.w - 1, Math.ceil(Math.max(x1, x2, x3) + 1))
  const minY = Math.max(0, Math.floor(Math.min(y1, y2, y3) - 1))
  const maxY = Math.min(buf.h - 1, Math.ceil(Math.max(y1, y2, y3) + 1))
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const d1 = (x - x2) * (y1 - y2) - (x1 - x2) * (y - y2)
      const d2 = (x - x3) * (y2 - y3) - (x2 - x3) * (y - y3)
      const d3 = (x - x1) * (y3 - y1) - (x3 - x1) * (y - y1)
      if (!((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0))) {
        setPixel(buf, x, y, r, g, b, 255)
      }
    }
  }
}

// ============================================================
//  Icons
// ============================================================

function drawHomeIcon(color) {
  const [r, g, b] = color
  const buf = createBuffer(W, H)
  const cx = 40.5

  // Roof — wider triangle with slight overhang
  fillTriangle(buf, 8, 36, cx, 6, 73, 36, r, g, b)

  // Chimney — small rectangle on the right side of roof
  fillRoundRect(buf, 55, 10, 10, 18, 2, r, g, b)

  // House body — rounded rectangle
  fillRoundRect(buf, 16, 34, 49, 38, 4, r, g, b)

  // Door — centered rounded rectangle
  fillRoundRect(buf, 33, 48, 16, 24, 3, r, g, b)

  // Window — small square on the left
  fillRoundRect(buf, 26, 44, 8, 8, 1, r, g, b)

  return buf
}

function drawHeartIcon(color) {
  const [r, g, b] = color
  const buf = createBuffer(W, H)

  // Heart using parametric equation for a smooth curve
  // (x, y) = (16 sin³(t), 13 cos(t) - 5 cos(2t) - 2 cos(3t) - cos(4t))
  // Scale to fit 81x81, flip y
  const scale = 2.2
  const points = []
  for (let i = 0; i <= 200; i++) {
    const t = (i / 200) * Math.PI * 2
    const sx = 16 * Math.pow(Math.sin(t), 3)
    const sy = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)
    points.push({ x: 40.5 + sx * scale, y: 42 - sy * scale })
  }

  // Fill the heart by scanning each row
  const minY = Math.max(0, Math.floor(Math.min(...points.map(p => p.y)) - 1))
  const maxY = Math.min(buf.h - 1, Math.ceil(Math.max(...points.map(p => p.y)) + 1))
  for (let y = minY; y <= maxY; y++) {
    // Find x intersections with the polygon for this y
    const xs = []
    for (let i = 0; i < points.length; i++) {
      const a = points[i], b = points[(i + 1) % points.length]
      if ((a.y <= y && b.y > y) || (b.y <= y && a.y > y)) {
        const t = (y - a.y) / (b.y - a.y)
        xs.push(a.x + t * (b.x - a.x))
      }
    }
    xs.sort((a, b) => a - b)
    for (let i = 0; i < xs.length - 1; i += 2) {
      const x0 = Math.max(0, Math.ceil(xs[i]))
      const x1 = Math.min(buf.w - 1, Math.floor(xs[i + 1]))
      for (let x = x0; x <= x1; x++) {
        setPixel(buf, x, y, r, g, b, 255)
      }
    }
  }
  return buf
}

function drawClockIcon(color) {
  const [r, g, b] = color
  const buf = createBuffer(W, H)
  const cx = 40.5, cy = 40, rad = 27

  // Filled clock face (slightly transparent ring)
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const d = Math.sqrt((x - cx) ** 2 + (y - cy) ** 2)
      // Outer ring
      if (d >= rad - 2.5 && d <= rad + 0.5) {
        let a = 255
        if (d > rad - 1.2) a = Math.max(0, Math.round(255 * (rad + 0.5 - d)))
        setPixel(buf, x, y, r, g, b, a)
      }
    }
  }

  // Tick marks at 12, 3, 6, 9
  const tickLen = 5, tickW = 2.5
  const ticks = [[0, -rad + 1], [rad - 1, 0], [0, rad - 1], [-rad + 1, 0]]
  for (const [dx, dy] of ticks) {
    thickLine(cx + dx * 0.55, cy + dy * 0.55, cx + dx * 0.82, cy + dy * 0.82, tickW, r, g, b)
  }

  // Hour hand — pointing to 10 o'clock
  thickLine(cx, cy, cx - 10, cy - 13, 4, r, g, b)
  // Minute hand — pointing to 2 o'clock
  thickLine(cx, cy, cx + 8, cy - 17, 2.8, r, g, b)
  // Center dot
  fillCircle(buf, Math.round(cx), Math.round(cy), 3, r, g, b)

  return buf
}

function drawUserIcon(color) {
  const [r, g, b] = color
  const buf = createBuffer(W, H)
  const cx = 40.5

  // Head
  fillCircle(buf, Math.round(cx), 21, 13, r, g, b)

  // Body — wider rounded rect
  fillRoundRect(buf, 17, 38, 47, 34, 11, r, g, b)

  // Shoulder curves — erase inner corners with circles of bg color
  // (We use a narrow neck by drawing negative space)
  // Instead, draw body as a wider arc-like shape
  // Fill the gap between head and body
  fillRoundRect(buf, 28, 33, 25, 10, 5, r, g, b)

  return buf
}

// ============================================================
//  PNG encode
// ============================================================

function bufToPNG(buf) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
  const ihdrData = Buffer.alloc(13)
  ihdrData.writeUInt32BE(buf.w, 0)
  ihdrData.writeUInt32BE(buf.h, 4)
  ihdrData[8] = 8; ihdrData[9] = 6
  const ihdr = chunk('IHDR', ihdrData)

  const raw = Buffer.alloc(buf.h * (1 + buf.w * 4))
  for (let y = 0; y < buf.h; y++) {
    raw[y * (1 + buf.w * 4)] = 0
    for (let x = 0; x < buf.w; x++) {
      const s = (y * buf.w + x) * 4
      const d = y * (1 + buf.w * 4) + 1 + x * 4
      raw[d] = buf.data[s]; raw[d+1] = buf.data[s+1]; raw[d+2] = buf.data[s+2]; raw[d+3] = buf.data[s+3]
    }
  }
  const idat = chunk('IDAT', zlib.deflateSync(raw))
  const iend = chunk('IEND', Buffer.alloc(0))
  return Buffer.concat([sig, ihdr, idat, iend])
}

function chunk(type, data) {
  const l = Buffer.alloc(4); l.writeUInt32BE(data.length, 0)
  const t = Buffer.from(type, 'ascii')
  const crc = crc32(Buffer.concat([t, data]))
  const c = Buffer.alloc(4); c.writeUInt32BE(crc, 0)
  return Buffer.concat([l, t, data, c])
}

function crc32(buf) {
  let crc = 0xFFFFFFFF
  for (let i = 0; i < buf.length; i++) { crc ^= buf[i]; for (let j = 0; j < 8; j++) crc = (crc >>> 1) ^ (crc & 1 ? 0xEDB88320 : 0) }
  return (crc ^ 0xFFFFFFFF) >>> 0
}

// ============================================================
//  Main
// ============================================================

const INACTIVE = [196, 176, 185]
const ACTIVE   = [255, 133, 162]

const icons = [
  { name: 'home',        draw: drawHomeIcon,  color: INACTIVE },
  { name: 'home-active', draw: drawHomeIcon,  color: ACTIVE },
  { name: 'heart',       draw: drawHeartIcon, color: INACTIVE },
  { name: 'heart-active',draw: drawHeartIcon, color: ACTIVE },
  { name: 'clock',       draw: drawClockIcon, color: INACTIVE },
  { name: 'clock-active',draw: drawClockIcon, color: ACTIVE },
  { name: 'user',        draw: drawUserIcon,  color: INACTIVE },
  { name: 'user-active', draw: drawUserIcon,  color: ACTIVE },
]

if (!fs.existsSync(ICONS_DIR)) fs.mkdirSync(ICONS_DIR, { recursive: true })

for (const icon of icons) {
  const png = bufToPNG(icon.draw(icon.color))
  fs.writeFileSync(path.join(ICONS_DIR, `${icon.name}.png`), png)
  console.log(`✅ ${icon.name}.png  (${png.length} bytes)`)
}
console.log('\n🎉 TabBar 图标生成完毕！')
