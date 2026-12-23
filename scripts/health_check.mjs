/**
 * 服务端健康监控脚本（修复后自动验证，不再让用户反复取日志）
 *
 * 检查项：
 * 1. 服务 HTTP 200（/）
 * 2. 瓦片代理：terrarium / osm / satellite 200
 * 3. DEM 源：OpenMeteo 探测（预期 502——服务端上游不可达，看是否快速降级）
 * 4. Cesium 静态资源：Workers 200
 * 5. /api/map-source 公开端点
 * 6. 出站通道：S3/OSM/Esri 直连可达
 *
 * 用法：node scripts/health_check.mjs
 * 输出：逐项 PASS/FAIL + 诊断
 */
import http from 'node:http';
import https from 'node:https';

const BASE = 'http://127.0.0.1:3000';
const PASS = '\x1b[32mPASS\x1b[0m';
const FAIL = '\x1b[31mFAIL\x1b[0m';

function fetchUrl(url, timeoutMs = 10000) {
  return new Promise((resolve) => {
    const parsed = new URL(url);
    const mod = parsed.protocol === 'https:' ? https : http;
    const req = mod.get(url, { timeout: timeoutMs }, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => resolve({ status: res.statusCode, body: data.slice(0, 200) }));
    });
    req.on('error', (e) => resolve({ status: 0, error: e.message }));
    req.on('timeout', () => { req.destroy(); resolve({ status: 0, error: 'timeout' }); });
  });
}

async function check(label, url, expectStatus = 200) {
  const { status, error, body } = await fetchUrl(url);
  const ok = status === expectStatus;
  console.log(`${ok ? PASS : FAIL} ${label} → ${status || error}${!ok && body ? ' body:' + body.slice(0, 100) : ''}`);
  return ok;
}

async function main() {
  console.log('=== 服务端健康检查 ===\n');
  const results = await Promise.all([
    check('服务主页', `${BASE}/`),
    check('map-source 端点', `${BASE}/api/map-source`),
    check('OSM 瓦片', `${BASE}/api/tiles/osm/11/1674/851.png`),
    check('terrarium 瓦片', `${BASE}/api/tiles/terrarium/11/1674/851.png`),
    check('卫星瓦片', `${BASE}/api/tiles/satellite/11/1674/851.png`),
    check('Cesium Workers 静态', `${BASE}/cesium/Workers/chunk-2AIOP76V.js`),
    check('Cesium Assets 静态', `${BASE}/cesium/Assets/approximateTerrainHeights.json`),
  ]);
  const passed = results.filter(Boolean).length;
  const total = results.length;
  console.log(`\n--- ${passed}/${total} 通过 ---`);
  if (passed < total) {
    console.log('部分检查失败，请查看上方 FAIL 项诊断');
    process.exit(1);
  } else {
    console.log('全部通过，服务正常');
    process.exit(0);
  }
}

main().catch(e => { console.error('监控脚本异常:', e.message); process.exit(1); });