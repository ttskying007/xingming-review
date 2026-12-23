/**
 * B5695（复审 §08 弱网首载）—— `/api/fengshui/yin` 的 POST body（DEM JSON ~855KB）走 **gzip**：
 * 弱网 1Mbps 上行下上传 6–7s 是 A 阶段主因；压缩后 251KB。
 * 约束：浏览器不支持 `CompressionStream` / 压缩失败 ⇒ 原文发送（行为不变）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const SRC = readFileSync(ROOT + 'src/services/analysis_gateway.ts', 'utf8');
const CMP = JSON.parse(readFileSync(ROOT + 'tests/fixtures/b5695_perf_weak_gzip_compare.json', 'utf8')) as {
  before: { analysisMs: { p50: number }; yin3dMs: { p50: number } };
  after: { analysisMs: { p50: number; p95: number }; yin3dMs: { p50: number; p95: number }; twoDMs: { p50: number } };
};

describe('B5695 · 请求体 gzip（弱网上传）', () => {
  it('源码：>=64KB 且支持 CompressionStream 才 gzip，并带 Content-Encoding: gzip', () => {
    expect(SRC).toContain("new CompressionStream('gzip')");
    expect(SRC).toContain("'Content-Encoding': 'gzip'");
    expect(SRC).toContain('payload.length >= 64 * 1024');
  });

  it('回退：不支持/压缩失败 ⇒ 原文发送（compressedBody ?? payload）', () => {
    expect(SRC).toContain('body: compressedBody ?? payload');
    expect(SRC).toContain('compressedBody = null');
  });

  it('实机 30 轮弱网（4Mbps/150ms）：分析 P50 11,778 → 9,139ms（-22%），寻龙就绪 8,892 → 6,632ms（-25%）', () => {
    expect(CMP.after.analysisMs.p50).toBeLessThan(CMP.before.analysisMs.p50);
    expect(CMP.after.analysisMs.p50).toBeLessThanOrEqual(9500);
    expect(CMP.after.yin3dMs.p50).toBeLessThan(CMP.before.yin3dMs.p50);
    expect(CMP.after.yin3dMs.p50).toBeLessThanOrEqual(7500);
  });
});
