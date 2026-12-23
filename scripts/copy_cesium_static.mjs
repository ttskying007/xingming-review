/**
 * 构建后复制 Cesium 静态资源到 dist/cesium/
 *
 * Cesium 运行时需要 Workers/Assets/Widgets（web worker + 纹理资产 + 控件样式），
 * 原实现 CESIUM_BASE_URL 指向 cdn.jsdelivr.net——国内网络常不可达导致
 * new Cesium.Viewer() 构造失败（undefined entities）。改为本地托管：
 *  - vite build 产出 cesium-vendor JS chunk（已含库代码）
 *  - 本脚本把 node_modules/cesium/Build/Cesium/ 的 Workers/Assets/Widgets/
 *    ThirdParty/ 复制到 dist/cesium/（静态服务托管）
 *  - 前端 CESIUM_BASE_URL 指向 '/cesium/'
 *
 * 零新依赖：node fs 递归复制。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const srcDir = path.join(root, 'node_modules', 'cesium', 'Build', 'Cesium');
// B3608：构建暂存目录可配（默认 dist）
const destDir = path.join(root, process.env.DIST_DIR || 'dist', 'cesium');

/** 递归复制目录（跳过已存在文件，增量构建快） */
function copyDir(src, dest) {
  if (!fs.existsSync(src)) return 0;
  let count = 0;
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name);
    const d = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      count += copyDir(s, d);
    } else if (entry.isFile()) {
      // 增量：目标已存在且大小一致则跳过
      const st = fs.statSync(s);
      if (fs.existsSync(d) && fs.statSync(d).size === st.size) continue;
      fs.copyFileSync(s, d);
      count++;
    }
  }
  return count;
}

// 复制核心子目录（Workers/Assets/Widgets/ThirdParty），跳过顶层散文件
const SUBDIRS = ['Workers', 'Assets', 'Widgets', 'ThirdParty'];
let total = 0;
for (const sub of SUBDIRS) {
  total += copyDir(path.join(srcDir, sub), path.join(destDir, sub));
}
console.log(`[cesium-static] 已复制 ${total} 个 Cesium 静态资源到 dist/cesium/（${SUBDIRS.join('/')}）`);
if (total === 0 && !fs.existsSync(destDir)) {
  console.warn('[cesium-static] 警告：未找到 cesium Build 资源，请确认 node_modules/cesium/Build/Cesium 存在');
}
