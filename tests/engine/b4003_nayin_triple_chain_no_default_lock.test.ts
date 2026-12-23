/**
 * B4003 — 七政：纳音五行三元链尾部兜「土」⇒ 元星多一颗 ⇒ 「会三元」误判
 *
 * ```ts
 * const nayinEl23 = … .includes("火") ? "火" : "土";     // 纳音缺失 ⇒ 判「土」⇒ ES23["土"] 有值
 * const yuanStars23 = [LU23[gan], maStar23, ES23[GAN_EL23[gan]], ES23[nayinEl23]].filter(Boolean);
 * const hui23 = yuanStars23.filter((st) => targetZhis23.includes(transitStars[st]?.branchPalace ?? ""));
 * if (hui23.length) ge23.push("会三元");
 * ```
 * 纳音拿不到时本该“少一颗元星”，兜「土」反而**多出一条吉格判定**（B3876「缺数据给吉更危险」同族；
 * 同文件 `nayinEl11` 早已是 `: ""` 口径，本处是漏网）。
 *
 * 处置：与 `nayinEl11` 对齐 —— 尾部 `: ""`（缺表即空，`ES23[""]` 为 undefined 被 `filter(Boolean)` 过滤）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRC = fs.readFileSync('src/engine/qizheng/qizheng_liunian_engine.ts', 'utf8');

describe('B4003 纳音三元链兜底', () => {
  it('锁1：两条纳音三元链尾部都必须是空串（不得兜「土」）', () => {
    // 取所有 `nayinElNN =` 定义行
    const lines = SRC.split(String.fromCharCode(10)).filter((l) => /nayinEl\d+\s*=/.test(l) || /nayinEl\d+\s*=/.test(l));
    expect(lines.length).toBeGreaterThan(0);
    for (const l of lines) {
      expect(l.includes(': "土"'), `仍兜土：${l.slice(0, 80)}`).toBe(false);
    }
    // 反证：两条链都存在且以 includes("土") ? "土" : "" 收尾
    expect(SRC).toContain('nayin11.includes("土") ? "土" : ""');
    expect(SRC).toContain('nayin23.includes("土") ? "土" : ""');
  });

  it('锁2：元星仍只收集已解析的（filter(Boolean) 在位）', () => {
    // 数组元素里含嵌套下标（ES23[GAN_EL23[…]]），不能用 [^\]]* 匹配 ⇒ 改用逐行断言
    const line = SRC.split(String.fromCharCode(10)).find((l) => l.includes('yuanStars23 ='))!.trim();
    expect(line).toContain('filter(Boolean)');
    expect(line).toContain('ES23[nayinEl23]');
  });
});
