/**
 * B4123 — 缺整个 `report` 时也要给**结构化字段名**（B3693 口径的完整性）
 *
 * 实测：客户端只传 `inputData/stability/meta/astrometricData`（忘了包一层 `report`），
 * 服务端只回英文 `Missing report payload` + `missingFields: null`
 * ⇒ 前端无法按字段名给出中文提示（而"report 内缺子字段"那一层是有 missingFields 的）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRC = fs.readFileSync('server.ts', 'utf8');

describe('B4123 report 缺字段结构化', () => {
  /**
   * B4404 按能力迁移：原来写死"**四处**"，但 B4404 给 `/api/verify` 与 `/api/diagnose` 加校验时
   * 又多了两处（`...(rErr === 'Missing report payload' ? { missingFields: ['report'] } : {})`）。
   * 本意是「**每处 'Missing report payload' 都必须能导出 missingFields**」，
   * 所以改成逐点判据（同点或其后 3 行内出现 `missingFields: ['report']`），并保留一个下界。
   */
  it('锁1：每处 "Missing report payload" 都带 missingFields（只数代码行，剥注释）', () => {
    // B4123b：注释里也会出现这个短语（说明用途）⇒ 统计必须只算代码行（同 B4119 的教训）
    const codeLines = SRC.split(String.fromCharCode(10)).filter((l) => !/^\s*(\*|\/\/|\/\*)/.test(l));
    const code = codeLines.join(String.fromCharCode(10));
    const sites = (code.match(/Missing report payload/g) || []).length;
    expect(sites).toBeGreaterThanOrEqual(4);
    const lines = code.split(String.fromCharCode(10));
    const offenders: number[] = [];
    for (let i = 0; i < lines.length; i += 1) {
      if (!lines[i].includes('Missing report payload')) continue;
      const win = lines.slice(i, Math.min(lines.length, i + 4)).join(String.fromCharCode(10));
      if (!win.includes("missingFields: ['report']")) offenders.push(i + 1);
    }
    expect(offenders).toEqual([]);
  });

  it('锁2：report 内缺子字段仍走 missingReportFields（两层都要有）', () => {
    expect(SRC).toContain('missingReportFields(report)');
    expect(SRC).toContain('报告体不完整（缺');
  });

  it('锁3：留痕说明"这是两层中的外层"', () => {
    expect(SRC).toContain('整个 report 都没有');
  });
});
