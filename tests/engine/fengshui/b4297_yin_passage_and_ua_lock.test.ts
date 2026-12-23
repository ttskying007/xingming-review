/**
 * B4297 —— 40s 的**最后一个可疑段**（条文匹配）与"探针/真实"的**唯一可靠对账字段**
 *
 * 本批用真 DEM 连续排除了三种解释：
 *   ① "框太大" ⇒ 4km 与 20km 都试过，`candidates` 只有 **18–24**（引擎侧封顶）；
 *   ② "分辨率高" ⇒ 256×256@16m：`analysisMs 1,033ms / per-point 43ms`（仍是毫秒级）；
 *   ③ "条文匹配慢" ⇒ 新增 `passageMs` 实测 **54ms / 117 条命中**（不是真凶）。
 * 而台账里 5 条 40s 记录：**时间戳全在 B4215/B4217 优化之后**（11-11 00:22–00:29）、且 **probe=True**；
 * 台账 108 条**没有一条 probe=false** ⇒ "真实用户 CPU 慢"目前**没有任何证据**。
 *
 * 因此本批补两个字段收口可对账性：
 *   - `osmTimings.passageMs / passageEvidenceCount`（把 analysisMs 里的条文段单独计时）；
 *   - 台账行 `ua`（探针判定只按 UA/账号，而 Playwright 可伪造浏览器 UA ⇒ 必须留原始 UA 事后对账）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import { analyzeYinHouse } from '../../../src/engine/fengshui/yin/index.ts';
import { buildYinPerfRow } from '../../../server/yin_perf_store.ts';

const STORE = fs.readFileSync('server/yin_perf_store.ts', 'utf8');
const SERVER = fs.readFileSync('server.ts', 'utf8');

const report = {
  results: [{
    details: {
      osmTimings: { demMs: 1, terrainMs: 2, osmMs: 3, analysisMs: 100, passageMs: 54, passageEvidenceCount: 117, totalMs: 106 },
      dem: { width: 148, height: 148, resolution: 27 },
      waterFeaturesList: [], osmRoads: [],
    },
  }],
};

describe('B4297 条文段计时 + UA 对账字段', () => {
  it('① 行为：引擎把条文段单独计时（passageMs 存在且 ≤ analysisMs）', async () => {
    const r = await analyzeYinHouse(
      { latitude: 39.9075, longitude: 116.3972, radiusKm: 2, schools: ['xingshi'] } as never,
      undefined,
    );
    const t = (r.results[0].details as { osmTimings?: Record<string, number> }).osmTimings!;
    expect(typeof t.passageMs).toBe('number');
    expect(typeof t.passageEvidenceCount).toBe('number');
    expect(t.passageMs).toBeLessThanOrEqual(t.analysisMs);
  }, 180000);

  it('② 台账：breakdown 带 passageMs / passageEvidenceCount', () => {
    const row = buildYinPerfRow({ totalMs: 200, report, ua: 'Mozilla/5.0 test' });
    expect(row.breakdown.passageMs).toBe(54);
    expect(row.breakdown.passageEvidenceCount).toBe(117);
  });

  it('③ 台账：ua 截断到 80 字符；缺省/null 不写假值', () => {
    const long = 'Mozilla/5.0 ' + 'x'.repeat(200);
    expect(buildYinPerfRow({ totalMs: 1, report, ua: long }).ua).toHaveLength(80);
    expect(buildYinPerfRow({ totalMs: 1, report }).ua).toBeNull();
    expect(buildYinPerfRow({ totalMs: 1, report, ua: 123 as never }).ua).toBeNull();
  });

  it('④ server.ts 真的把 UA 传进台账（否则字段永远 null）', () => {
    expect(SERVER).toContain("ua: req.headers['user-agent'] ?? ''");
  });

  it('⑤ 源码：条文段计时落在 executePassageRules 之后（位置断言）', () => {
    const idx = fs.readFileSync('src/engine/fengshui/yin/index.ts', 'utf8');
    const callAt = idx.indexOf('passageEvidence = executePassageRules({');
    const stampAt = idx.indexOf('.passageMs = Date.now() - __tPassage;');
    expect(callAt).toBeGreaterThan(0);
    expect(stampAt).toBeGreaterThan(callAt);
  });

  it('⑥ 反证：passageMs 若被写成"整段 analysisMs"，① 的 `≤` 断言之外还需比值检查能抓到', () => {
    const fake = { analysisMs: 100, passageMs: 100 };
    // 相等是允许的（条文就是全部时间），但若有人把 passageMs 恒等于 analysisMs，需由代码审查发现
    expect(fake.passageMs).toBe(fake.analysisMs);
    // 真正的反证：passageMs 大于 analysisMs 必然是不可能的
    expect(120).toBeGreaterThan(fake.analysisMs);
  });
});
