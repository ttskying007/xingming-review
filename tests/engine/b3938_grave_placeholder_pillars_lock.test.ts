/**
 * B3938 — 迁坟「日柱占位」的真相：**择日引擎根本不读 month/day/hour**
 *
 * 长期挂账的一条是：`grave_relocation` 在无真四柱时把日柱按用神五行映射成「甲/丙/戊/庚/壬 + 子」，
 * 看起来像"用虚构日柱去择日"。本批核查结论：
 * **`src/engine/date_selection/**` 只读 `ownerBazi.year`**（`luming` 与 `wuxing_zodiac` 两处），
 * 从不读 month/day/hour ⇒ 占位值不参与任何择日结论。
 *
 * 因此处置不是"改算法"，而是：①在代码里写明这一点 ②在 `ownerNote` 里向用户说明
 * ③用锁守住"择日引擎不读这三柱"这个前提 —— **前提一变，锁先红**。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

function walk(dir: string, out: string[] = []): string[] {
  for (const n of fs.readdirSync(dir)) {
    const p = path.join(dir, n);
    if (fs.statSync(p).isDirectory()) walk(p, out);
    else if (n.endsWith('.ts') && !n.includes('.test.')) out.push(p);
  }
  return out;
}

describe('B3938 迁坟占位柱', () => {
  it('锁1：date_selection 全域**不读** ownerBazi 的 month/day/hour', () => {
    const files = walk('src/engine/date_selection');
    expect(files.length).toBeGreaterThan(5);
    const offenders: string[] = [];
    for (const f of files) {
      const src = fs.readFileSync(f, 'utf8');
      if (/ownerBazi\??\.(month|day|hour)/.test(src)) offenders.push(f);
    }
    expect(offenders).toEqual([]);
  });

  it('锁2：确实读 year（证明扫描不是"什么都没找到"的空跑）', () => {
    const luming = fs.readFileSync('src/engine/date_selection/luming.ts', 'utf8');
    const wx = fs.readFileSync('src/engine/date_selection/wuxing_zodiac.ts', 'utf8');
    expect(luming).toContain('ctx.ownerBazi.year');
    expect(wx).toContain('ownerBazi?.year?.branch');
  });

  it('锁3：迁坟代码与文案都写明"占位 / 择日引擎不读"', () => {
    const src = fs.readFileSync('src/engine/fengshui/yin/grave_relocation.ts', 'utf8');
    expect(src).toContain('占位值');
    expect(src).toContain('从不读 month/day/hour');
    expect(src).toContain('择日引擎不读');
  });
});
