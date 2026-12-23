/**
 * B3095 阳宅住宅布局实机复检锁（B3081 后隔 14 到龄，_tmp_b3030_yang5.mjs 配方 sed 传承）
 * 断言=evidence json 11 检查项全 pass + 六截图非空 + pageerror=0。
 * 纯复检批次：src 零改动，锁钉快照防回归。
 */
import { readFileSync, existsSync, statSync } from 'node:fs';
import { describe, it, expect } from 'vitest';

const EV = 'docs/evidence/_tmp_b3095_yang_evidence.json';

describe('b3095 yang home recheck lock', () => {
  it('evidence json 存在且 11/11 全 pass', () => {
    expect(existsSync(EV)).toBe(true);
    const ev = JSON.parse(readFileSync(EV, 'utf-8'));
    expect(ev.results.length).toBe(11);
    for (const r of ev.results) {
      expect({ name: r.name, pass: r.pass }).toEqual({ name: r.name, pass: true });
    }
    expect(ev.summary).toEqual({ total: 11, pass: 11 });
  });

  it('六截图非空（>100KB）', () => {
    for (const f of ['result', '效果图', '真3d', '气场模拟', '家具五行', '平面图']) {
      const p = `docs/_b3095_yang_${f}.png`;
      expect(existsSync(p), p).toBe(true);
      expect(statSync(p).size, p).toBeGreaterThan(100000);
    }
  });

  it('pageerror=0（evidence 记录）', () => {
    const ev = JSON.parse(readFileSync(EV, 'utf-8'));
    expect(ev.pageErrors).toEqual([]);
  });
});
