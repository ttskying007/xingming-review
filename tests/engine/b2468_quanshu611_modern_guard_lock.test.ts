/** B2468 锁：第611篇「看命捷法」庚/辛段现代适配守卫
 *
 * 第611篇八段中两段按项目红线**有意不实装**（本锁固化该决策防未来误实装）：
 * - 庚段「看命要辨男女生死之说」：死亡断语属体系性禁输出（B2462 卒年红线同口径），
 *   大限小限死亡判定不做。
 * - 辛段「看女命……斯为淫贱下断」「俱作淫论」：封建贬损判据，刘韫龄原注已明言
 *   「现代社会不然」——实装即违背现代适配与项目诚实化原则。
 * 甲段两格局（纳音主星得地/刑忌）为 B2467 已实装面（b2467 锁覆盖）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { ZIWEI_PATTERNS } from '../../src/engine/ziwei/ziwei_patterns';

const SRC = resolve(__dirname, '../../src/engine/ziwei/ziwei_patterns.ts');

describe('B2468 第611篇庚/辛段现代适配守卫锁', () => {
  it('锁1 紫微格局库无死亡断语格局（庚段红线同 B2462）', () => {
    const banned = ['决死', '死无疑', '丧命', '毙命', '夭亡格', '死格'];
    for (const p of ZIWEI_PATTERNS) {
      for (const w of banned) {
        expect(`${p.name}|${p.description}|${p.interpretation}`).not.toContain(w);
      }
      expect(p.name).not.toMatch(/死|丧/);
    }
  });

  it('锁2 紫微格局库无封建贬损判据（辛段现代适配）', () => {
    for (const p of ZIWEI_PATTERNS) {
      expect(p.name).not.toMatch(/淫|贱/);
      expect(`${p.description}|${p.interpretation}`).not.toContain('淫贱');
      expect(`${p.description}|${p.interpretation}`).not.toContain('作淫论');
    }
  });

  it('锁3 第611篇实装面含甲段两格局（白名单演化后 ≥3，恰值由 b2474 锁4 接管）', () => {
    const src = readFileSync(SRC, 'utf-8');
    expect(src).toContain("'纳音主星得地', '纳音主星刑忌'");
    const names = ZIWEI_PATTERNS.filter((p) => p.source.includes('看命捷法')).map((p) => p.name);
    expect(names).toContain('纳音主星得地');
    expect(names).toContain('纳音主星刑忌');
    expect(names.length).toBeGreaterThanOrEqual(3); // B2474 乙段命主得地续增后下限
  });
});
