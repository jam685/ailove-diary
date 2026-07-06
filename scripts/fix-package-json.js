/**
 * 给所有云函数 package.json 添加 engines.node = "16"
 */
const fs = require('fs');
const path = require('path');

const cfDir = path.join(__dirname, '..', 'cloudfunctions');
const dirs = fs.readdirSync(cfDir, { withFileTypes: true })
  .filter(d => d.isDirectory());

for (const d of dirs) {
  const pkgPath = path.join(cfDir, d.name, 'package.json');
  if (!fs.existsSync(pkgPath)) {
    console.log(`⚠️  ${d.name}/package.json 不存在，跳过`);
    continue;
  }
  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
  pkg.engines = pkg.engines || {};
  pkg.engines.node = '16';
  fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n');
  console.log(`✅ ${d.name}/package.json  (engines.node = "16")`);
}
console.log('\n🎉 全部修复完毕！');
