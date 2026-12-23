/**
 * 阴宅 3D **要素落位准确度**审计（数值，不靠眼睛）
 *
 * 用户反馈："每个阴宅视图的龙脉等相关以及其它元素标识不准确……和山脉、龙脉、水等真实元素贴合差"。
 *
 * 判据（与真实地形对照）：
 *  - **龙脉**应走山脊 → 路径上采样的高程分位应显著高于中位（预期 >60%）；
 *  - **水系**应走谷底 → 高程分位应显著低于中位（预期 <40%）。
 * 两者都接近 50% 就说明"只是画了条线"，跟地形没关系——这正是"贴合差"的可测量定义。
 *
 * 输出：每条主脉/水系的高程分位 + 汇总；不判失败（诊断用，exit 0），
 * 但把结论落到 docs/evidence/_tmp_yin3d_element_accuracy.json。
 */
import { chromium } from 'playwright';
// B4106：探针第一步 dump 结构（B4105 的工具，本批实际接上 —— 否则工具等于不存在）
import { dumpKeys, pickPath } from './lib/probe_keys.mjs';
// B4108：连续跑要等 OSM 冷却（B4107 实测：连跑 4 次后 roads 空）
import { waitOsmCooldown } from './lib/osm_cooldown.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import { installOfflineProbeAuth } from './lib/probe_auth.mjs';
import { probeHeaders } from './lib/probe_headers.mjs';
import { evidenceDir, evidencePath } from './lib/out_path.mjs';   // B5576：证据目录可覆盖   // B5169：探针自报身份
installOfflineProbeAuth();

const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const EXEC = 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe';
const TOMB = process.env.PROBE_TOMB || '秦始皇陵';
// B5576：证据目录可覆盖（手动探针默认仍写 docs/evidence）
mkdirSync(evidenceDir('ACCURACY_EVIDENCE_DIR'), { recursive: true });

const cred = await (await fetch(`${BASE}/api/auth/login`, {
  method: 'POST', headers: { ...probeHeaders('b5169-audit_yin3d_element_accuracy'), 'Content-Type': 'application/json' },
  body: JSON.stringify({ identifier: '13800002700', password: 'Probe2757#ok', deviceId: 'probe-audit3d' }),
})).json();

const browser = await chromium.launch({ executablePath: EXEC, headless: true });
const page = await browser.newPage({ viewport: { width: 1500, height: 950 } });
await page.addInitScript((t) => {
  localStorage.setItem('xmsy_license_token', t);
  localStorage.setItem('xmsy_license_user', JSON.stringify({ userId: 'u_mv1yg78j_ip1kp9tu', name: '探针', identifier: '13800002700', role: 'user' }));
  localStorage.setItem('xmsy_license_device', 'probe-audit3d');
}, cred.token);
await page.goto(BASE, { waitUntil: 'networkidle' });
await page.waitForTimeout(1500);
const ok = page.locator('text=我知道了').first();
if (await ok.count()) await ok.click().catch(() => {});
await page.locator('text=阴宅风水').first().click();
await page.waitForTimeout(800);
await page.locator('button[role="combobox"]', { hasText: '选择历史名墓' }).click();
await page.getByRole('option', { name: new RegExp(TOMB) }).first().click();
const dragon = page.locator('button', { hasText: '🐲 寻龙' }).first();
await dragon.waitFor({ state: 'visible', timeout: 180000 });
for (let i = 0; i < 240; i++) {
  if (!(await dragon.isDisabled().catch(() => true))) break;
  await page.waitForTimeout(500);
}
await page.evaluate(() => {
  const b = [...document.querySelectorAll('button')].find((x) => (x.textContent || '').includes('🐲 寻龙'));
  b?.click();
});
// 等龙脉真的进到引擎配置（分析是分阶段的：DEM → 寻龙 → 才注入 dragonVeins）
await page.waitForFunction(() => (window.__yin3dDebug?.config?.dragonVeins?.length ?? 0) > 0, { timeout: 120000 }).catch(() => {});
await page.waitForTimeout(3000);

await page.screenshot({ path: 'docs/evidence/_tmp_b3745_water_snap.png' }).catch(() => {});
const result = await page.evaluate(() => {
  const e = window.__yin3dDebug;
  // 优先用引擎自证（按**实际渲染的折线**算，含 B3745 谷底吸附后的水系）
  const selfReport = typeof e?.getElementAccuracy === 'function' ? e.getElementAccuracy() : null;
  const cfg = e?.config;
  if (!cfg?.dem?.data) return { error: 'no dem on engine' };
  const { data, width, height, bbox } = cfg.dem;

  /**
   * B4169 — **把引擎 DEM 的指纹带出页面**，用于与 `/api/dem/copernicus` 对拍。
   * B4168 发现同一地块（秦始皇陵）两个工具的主脉分位相差 **0.995 vs 0.315**，且不是分辨率问题；
   * 剩余可能是"两份 DEM 本身不同"。这里导出 9 个固定相对位置的高程（3×3 网格），
   * 让另一个工具能在同一 bbox 上取同样的 9 点比差，不需要把整张网格搬出来。
   */
  const fingerprint = [];
  for (const fy of [0.25, 0.5, 0.75]) {
    for (const fx of [0.25, 0.5, 0.75]) {
      const c = Math.min(width - 1, Math.round(fx * (width - 1)));
      const r = Math.min(height - 1, Math.round(fy * (height - 1)));
      const v = data[r * width + c];
      fingerprint.push({ fx, fy, elev: typeof v === 'number' && isFinite(v) ? Math.round(v * 10) / 10 : null });
    }
  }
  const demFingerprint = {
    width, height, bbox,
    validCount: data.filter((v) => typeof v === 'number' && isFinite(v) && v > -1000).length,
    sum: Math.round(data.reduce((a, v) => a + (typeof v === 'number' && isFinite(v) ? v : 0), 0) * 10) / 10,
    points: fingerprint,
  };
  // 全体高程升序副本 → 分位（用抽样避免 100 万点排序太慢）
  const stride = Math.max(1, Math.floor(data.length / 20000));
  const sample = [];
  for (let i = 0; i < data.length; i += stride) {
    const v = data[i];
    if (Number.isFinite(v)) sample.push(v);
  }
  sample.sort((a, b) => a - b);
  const pctOf = (v) => {
    if (!sample.length || !Number.isFinite(v)) return null;
    let lo = 0; let hi = sample.length - 1;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (sample[mid] < v) lo = mid + 1; else hi = mid; }
    return lo / (sample.length - 1);
  };
  const bilinear = (lat, lng) => {
    const [minLng, minLat, maxLng, maxLat] = bbox;
    const fx = (lng - minLng) / (maxLng - minLng);
    const fy = (maxLat - lat) / (maxLat - minLat);
    if (!(fx >= 0 && fx <= 1 && fy >= 0 && fy <= 1)) return null;
    const x = fx * (width - 1); const y = fy * (height - 1);
    const x0 = Math.floor(x); const y0 = Math.floor(y);
    const x1 = Math.min(width - 1, x0 + 1); const y1 = Math.min(height - 1, y0 + 1);
    const dx = x - x0; const dy = y - y0;
    const g = (xx, yy) => { const v = data[yy * width + xx]; return Number.isFinite(v) ? v : null; };
    const v00 = g(x0, y0); const v10 = g(x1, y0); const v01 = g(x0, y1); const v11 = g(x1, y1);
    if (v00 === null || v10 === null || v01 === null || v11 === null) return null;
    return (v00 * (1 - dx) + v10 * dx) * (1 - dy) + (v01 * (1 - dx) + v11 * dx) * dy;
  };
  const pcts = (path) => {
    const out = [];
    for (const p of path) {
      const lat = Array.isArray(p) ? p[0] : p.lat;
      const lng = Array.isArray(p) ? p[1] : p.lng;
      const v = bilinear(lat, lng);
      const q = v === null ? null : pctOf(v);
      if (q !== null) out.push(q);
    }
    return out;
  };
  const mean = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);
  /** B4407：中位数（浏览器侧内联；库版见 scripts/lib/valley_depth.mjs，由锁 b4407 比对一致性） */
  const medianOrNull = (a) => (a && a.length ? [...a].sort((x, y) => x - y)[a.length >> 1] : null);
  /**
   * B4407 —— 横断面谷深（`depth = min(左均, 右均) − 中线`；>0 谷底 / ≈0 坡面 / <0 脊）。
   * **必须内联**：本段在 `page.evaluate()` 的浏览器沙箱里跑，不能 import；
   * 与 `scripts/lib/valley_depth.mjs` **同构**，一致性由锁 `b4407` 用同一合成地形逐点比对。
   */
  const crossSectionDepth = (path, halfM) => {
    const half = halfM ?? 100;
    const out = [];
    const cos = Math.cos(((bbox[1] + bbox[3]) / 2) * Math.PI / 180) || 1;
    for (let i = 0; i < (path || []).length; i += 1) {
      const p = path[i];
      const q = path[Math.min(path.length - 1, i + 1)];
      const lat = Array.isArray(p) ? p[0] : p.lat;
      const lng = Array.isArray(p) ? p[1] : p.lng;
      const qLat = Array.isArray(q) ? q[0] : q.lat;
      const qLng = Array.isArray(q) ? q[1] : q.lng;
      const dN = (qLat - lat) * 110540;
      const dE = (qLng - lng) * 111320 * cos;
      const len = Math.hypot(dN, dE);
      if (!(len > 1)) continue;
      const nLat = -dE / len;
      const nLng = dN / len;
      const center = bilinear(lat, lng);
      if (center === null) continue;
      const side = (sign) => {
        let sum = 0; let n = 0;
        for (const k of [0.5, 1]) {
          const d = half * k * sign;
          const v = bilinear(lat + (nLat * d) / 110540, lng + (nLng * d) / (111320 * cos));
          if (v !== null) { sum += v; n += 1; }
        }
        return n > 0 ? sum / n : null;
      };
      const l = side(-1); const r = side(1);
      if (l === null || r === null) continue;
      out.push(Math.min(l, r) - center);
    }
    return out;
  };
  const veins = (cfg.dragonVeins || []).map((v) => {
    const q = pcts(v.path || []);
    return { level: v.level, strength: v.strength, n: q.length, meanPct: mean(q), name: v.name };
  });
  /**
   * B4102 — **必须区分"OSM 真实河道"与"DEM 推演水系"**。
   *
   * 判据（水系应走谷底 <40%）只对**DEM 推演**成立：真实河道由 OSM 几何直接给出，
   * 30m DEM 上它未必落在谷底 —— 混在一起算平均会得出"水系贴合差"的错误结论。
   * （实测 2026-11-09：聚合 0.446–0.487，其中好的 0.339/0.346、近随机的 6 条在 0.44–0.51，
   *  但探针此前**没有 source 字段**，无法判断哪些是 OSM。）
   */
  const water = (cfg.waterFeatures || []).map((w) => {
    const q = pcts(w.path || []);
    const source = w.source ?? w.kind ?? w.origin ?? null; // B4102：尽力取，取不到留 null
    const depths = crossSectionDepth(w.path || []);
    return {
      type: w.type, n: q.length, meanPct: mean(q), flowType: w.flowType, source,
      // B4407：横断面谷深（米）。>0 在谷底；≈0 落在坡面
      depthMedian: medianOrNull(depths), depthPosPct: depths.length ? depths.filter((d) => d > 0).length / depths.length : null,
    };
  });
  // 山脊骨架的字段结构不确定（B1050 产出）→ 先探一个样本的键名，再按实际结构取点
  const ridgeSample = (cfg.ridgeValleyLines?.ridges || [])[0];
  const ridgeKeys = ridgeSample && typeof ridgeSample === 'object' ? Object.keys(ridgeSample) : [];
  const extractPts = (r) => {
    for (const k of ['path', 'pts', 'points', 'line', 'coords', 'coordinates']) {
      const v = r?.[k];
      if (Array.isArray(v) && v.length) {
        return v.map((p) => (Array.isArray(p) ? { lat: p[1], lng: p[0] } : { lat: p.lat, lng: p.lng }));
      }
    }
    return [];
  };
  const ridges = (cfg.ridgeValleyLines?.ridges || []).map((r) => {
    const q = pcts(extractPts(r));
    return { n: q.length, meanPct: mean(q) };
  });
  const mains = veins.filter((v) => v.level === 'main');
  return {
    selfReport,
    demFingerprint, // B4169：与 /api/dem/copernicus 对拍用
    bbox, grid: [width, height],
    veins: { count: veins.length, mains: mains.length, meanPctAll: mean(veins.map((v) => v.meanPct).filter((x) => x !== null)), meanPctMain: mean(mains.map((v) => v.meanPct).filter((x) => x !== null)), detail: veins.slice(0, 8) },
    water: {
      count: water.length,
      meanPct: mean(water.map((w) => w.meanPct).filter((x) => x !== null)),
      // B4102：按 source 分组（未知 source 单列，不混进平均）
      bySource: Object.fromEntries(
        [...new Set(water.map((w) => String(w.source ?? 'unknown')))]
          .map((k) => [k, {
            n: water.filter((w) => String(w.source ?? 'unknown') === k).length,
            meanPct: mean(water.filter((w) => String(w.source ?? 'unknown') === k).map((w) => w.meanPct).filter((x) => x !== null)),
            depthMedian: medianOrNull(water.filter((w) => String(w.source ?? 'unknown') === k).map((w) => w.depthMedian).filter((x) => x !== null)),
            depthPosPct: mean(water.filter((w) => String(w.source ?? 'unknown') === k).map((w) => w.depthPosPct).filter((x) => x !== null)),
          }]),
      ),
      detail: water.slice(0, 6),
    },
    ridgeControl: { count: ridges.length, meanPct: mean(ridges.map((r) => r.meanPct).filter((x) => x !== null)), keys: ridgeKeys },
  };
});
await browser.close();

/**
 * B4103 — **水系贴合度必须按来源分层**（B4102 登记）。
 *
 * 「水系应走谷底（<40% 分位）」只对 **DEM 推演水系** 成立；
 * OSM 真实河道由实测几何给出，30m DEM 上未必在谷底 ⇒ 混算会得出"贴合差"的错误结论。
 *
 * 数据源：报告的 `details.waterFeaturesList[].source`（`osm` | `demInferred`），
 * 以及 `details.waterSourceBreakdown`（核对总数）。
 */
let waterBySource = null;
try {
  const bb = result.bbox;
  if (bb) {
    const [minLng, minLat, maxLng, maxLat] = bb;
    const lat = (minLat + maxLat) / 2, lng = (minLng + maxLng) / 2;
    const rk = Math.max(0.5, ((maxLat - minLat) * 111) / 2);
    // B4108：先确认 OSM 通道没在冷却（否则拿到的 roads/water 会是降级数据，数值漂移）
    await waitOsmCooldown(`${BASE}/api/health`, { log: (m) => console.log(m) });
    const rep = await fetch(`${BASE}/api/fengshui/yin`, {
      method: 'POST',
      headers: { ...probeHeaders('b5169-audit_yin3d_element_accuracy'), 'content-type': 'application/json', authorization: `Bearer ${cred.token }` },
      body: JSON.stringify({ latitude: lat, longitude: lng, radiusKm: rk, bbox: bb }),
    }).then((r) => r.json());
    const det = rep.results?.[0]?.details ?? {};
    // B4106：**先看结构再取值**（B4105 的工具在这里实际用上）。此前靠猜：`waterFeatures` 是空数组，
    // 实际数据在 `waterFeaturesList`；来源分层在 `waterSourceBreakdown`。
    dumpKeys(det, 'details', { filter: /water|dem|osm|vein/i });
    const list = pickPath(det, ['waterFeaturesList', 'waterFeatures']) ?? [];
    const pctOf = (path) => {
      // 复用浏览器里同一套高程分位算法（网格在 result.grid 里只有尺寸，这里用 DEM 数据重算）
      return null; // 见下：分位需要 DEM，改由浏览器侧提供每次路径的 meanPct（result.water.detail 的 source 已补）
    };
    const bySrc = {};
    for (const w of list) {
      const k = String(w.source ?? 'unknown');
      bySrc[k] = (bySrc[k] ?? 0) + 1;
    }
    waterBySource = { sourceCounts: bySrc, engineBreakdown: det.waterSourceBreakdown ?? null, listCount: list.length };
    /**
     * B4985 —— **本字段与 `water.*` 不是同一次运行**，必须自己说出来。
     *
     * 现场：本轮我以为「报告 106 条水体 → 3D 只画 82 条」是“数据到了没画出来”（B4503/B4588 同族），
     * 沿着 `simplifyWaterFeatures` ⟶ `updateTerrain` ⟶ `Object.assign(this.config, …)` 查了一道，
     * **没有任何过滤** ⇒ **不是丢数据**：`water.count` 来自**页面引擎实例**（一次分析），
     * 而 `waterBySource` 来自**另一发** `POST /api/fengshui/yin`（另一次分析）。
     * OSM 每次拿到的道路/水体条数本身在变（B4306/B4326），两次本来就不等。
     */
    waterBySource.sameRun = false;
    waterBySource.pageWaterFeatures = result.water?.count ?? null;
    waterBySource.runNote = '本字段来自另一次分析（POST /api/fengshui/yin）；water.* 来自页面引擎实例 ⇒ 条数不可直接比较（B4985）';
    /**
     * B4108b — **本次数值是在什么取数条件下测的**，必须随结果一起留档。
     *
     * 实测：`waitOsmCooldown` 只在「通道级冷却」时生效（`failedUntil` 非空）；
     * 而**单次查询失败**不会记冷却 ⇒ 探针仍可能拿到 `osmRoads[0]`（道路降级）而等不到。
     * 这种情况下水系/龙脉的分位**仍可参考**（它们靠 DEM），但条数会少 ⇒ 数值会漂。
     */
    result.dataQuality = {
      osmDegraded: !!det.osmDegraded,
      osmDegradedDetail: det.osmDegradedDetail ?? null,
      osmRoads: (det.osmRoads ?? []).length,
      osmWaterBodies: (det.osmWaterBodies ?? []).length,
      demSource: det.osmTimings?.demSource ?? null,
    };
  }
} catch (e) {
  waterBySource = { error: String(e).slice(0, 120) };
}
result.waterBySource = waterBySource;

// B4422：证据落点可覆盖 —— 多地块连跑时必须各自一份，否则互相覆盖（B3839b 同款）
const OUT = process.env.ACCURACY_OUT || evidencePath('_tmp_yin3d_element_accuracy.json', 'ACCURACY_EVIDENCE_DIR');
writeFileSync(OUT, JSON.stringify(result, null, 1));
console.log(JSON.stringify({
  grid: result.grid,
  veins: { count: result.veins?.count, mains: result.veins?.mains, meanPctAll: result.veins?.meanPctAll, meanPctMain: result.veins?.meanPctMain },
  water: { count: result.water?.count, meanPct: result.water?.meanPct },
  waterBySource: result.waterBySource,
  dataQuality: result.dataQuality,
  ridgeControl: result.ridgeControl && { count: result.ridgeControl.count, meanPct: result.ridgeControl.meanPct },
  selfReport: result.selfReport,
  err: result.error,
}, null, 1));
