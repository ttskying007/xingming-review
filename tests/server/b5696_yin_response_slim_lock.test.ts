/**
 * B5696（复审 §08）—— 阴宅响应瘦身：`bestPoints[i].luopan.rings`（~89KB×5）与
 * `bestPoints[i].features.dragonVein`（~72KB×5）**零读者**，只在序列化时摘掉（缓存/引擎全量）。
 * 可用 `?fullYin=1` 要回全量。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { readFileSync as rf } from 'node:fs';
import { slimYinReportForResponse, yinSlimSavedBytes } from '../../server/yin_report_slim.ts';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const SERVER = readFileSync(ROOT + 'server.ts', 'utf8');

const mkReport = () => ({
  results: [{
    details: {
      bestPoints: [0, 1].map((i) => ({
        coordinates: [30 + i, 110 + i],
        luopan: { sitting: '子', facing: '午', rings: { diPan: { marks: [1, 2, 3] }, tianPan: {}, renPan: {} } },
        features: { dragonVein: [{ path: [[30, 110], [30.1, 110.1]] }], waterExit: { path: [1, 2] } },
      })),
      dragonVeins: [{ path: [[30, 110]] }],
    },
  }],
});

describe('B5696 · 阴宅响应瘦身', () => {
  it('摘掉 rings 与 features.dragonVein；保留其他字段（details.dragonVeins / luopan.sitting / waterExit）', () => {
    const orig = mkReport();
    const slim = slimYinReportForResponse(orig) as any;
    const bp0 = slim.results[0].details.bestPoints[0];
    expect(bp0.luopan.rings).toBeUndefined();
    expect(bp0.luopan.sitting).toBe('子');
    expect(bp0.features.dragonVein).toBeUndefined();
    expect(bp0.features.waterExit).toEqual({ path: [1, 2] });
    expect(slim.results[0].details.dragonVeins).toEqual([{ path: [[30, 110]] }]);
    // 不改入参（缓存仍全量）
    expect(orig.results[0].details.bestPoints[0].luopan.rings).toBeTruthy();
    expect(orig.results[0].details.bestPoints[0].features.dragonVein).toBeTruthy();
  });

  it('keepFull=true 时返回原对象（?fullYin=1）', () => {
    const orig = mkReport();
    expect(slimYinReportForResponse(orig, { keepFull: true })).toBe(orig);
  });

  it('无 results/bestPoints 的残缺报告原样返回（不崩）', () => {
    expect(slimYinReportForResponse(null as never)).toBeNull();
    const bad = { results: [{ details: {} }] };
    expect(slimYinReportForResponse(bad)).toBe(bad);
  });

  it('保存量估算：2 点 ⇒ droppedRings=2/droppedDragonVein=2 且 savedBytes>0', () => {
    const st = yinSlimSavedBytes(mkReport());
    expect(st.droppedRings).toBe(2);
    expect(st.droppedDragonVein).toBe(2);
    expect(st.savedBytesApprox).toBeGreaterThan(20);
  });

  it('server.ts 两个出口都走瘦身且支持 fullYin=1（缓存命中路径 + 新算路径）', () => {
    const hits = SERVER.split('slimYinReportForResponse(').length - 1;
    expect(hits).toBeGreaterThanOrEqual(3);   // 三处调用：缓存命中 / 新算 / yin/correct
    expect(SERVER).toContain("keepFull: req.query?.fullYin === '1'");
  });
  it('实机：响应 1.79MB → 0.86MB（−52%）；弱网 10 轮（9/10）P50 进一步 A 9,139→7,433 / B 6,632→4,570', () => {
    const cmp = JSON.parse(rf(ROOT + 'tests/fixtures/b5696_perf_weak_response_slim_compare.json', 'utf8'));
    expect(cmp.slim.responseBytesAfter).toBeLessThan(cmp.slim.responseBytesBefore * 0.6);
    expect(cmp.after.analysisMs.p50).toBeLessThan(cmp.before.analysisMs.p50);
    expect(cmp.after.yin3dMs.p50).toBeLessThan(cmp.before.yin3dMs.p50);
  });
});
