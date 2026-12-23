/**
 * B4184 — **字段速查表必须与真实字段一致**（文档即契约）
 *
 * B4183 我连踩 3 次字段名误判（`pillars` / `dayun` / `nameAnalysis` 全都不存在），
 * 由此写了 `docs/计算报告字段速查_20261110.md`。文档不锁就会腐化 ——
 * 引擎改了字段名，速查表还写着旧的，下一个人照着它写探针，再踩一次同样的坑。
 *
 * 本锁用**引擎直算**（不走 HTTP、不读报告）验证速查表里的关键字段真的存在。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { calculateBazi } from '../../src/engine/bazi/bazi_engine';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine';

const DOC = 'docs/计算报告字段速查_20261110.md';

describe('B4184 报告字段速查表', () => {
  it('锁1：文档存在且写明了请求契约（birthDateTime + 登录）', () => {
    expect(fs.existsSync(DOC)).toBe(true);
    const s = fs.readFileSync(DOC, 'utf8');
    expect(s).toContain('birthDateTime');
    expect(s).toContain('userLoginRequired');
  });

  it('锁2：八字字段 —— `year/month/day/hour` 存在，且**没有** `pillars`', () => {
    const b = calculateBazi('1990-05-12 10:30', 116.4, 39.9, 'Asia/Shanghai', '男', true, { skipAncientReadings: true }) as any;
    for (const k of ['year', 'month', 'day', 'hour']) {
      expect(b[k], `缺 ${k}`).toBeTruthy();
      expect(typeof (b[k].gan ?? b[k].stem)).toBe('string');
    }
    expect(b.pillars, '`pillars` 不该存在（速查表已注明）').toBeUndefined();
  });

  it('锁3：八字大运是 `majorLucks`（不是 `dayun`），且非空', () => {
    const b = calculateBazi('1990-05-12 10:30', 116.4, 39.9, 'Asia/Shanghai', '男', true, { skipAncientReadings: true }) as any;
    expect(Array.isArray(b.majorLucks)).toBe(true);
    expect(b.majorLucks.length).toBeGreaterThan(0);
    expect(b.dayun, '`dayun` 不该存在').toBeUndefined();
  });

  it('锁4：紫微大运是 `daxian`（`dayun`/`majorLucks` 都不存在），12 宫', () => {
    // B4184：`ZiweiBirthData` 要 `lunarYear/lunarMonth/lunarDay/hour(0-11)/yearGan/yearZhi`
    // （首版只给 `year/month/day/hour=10` ⇒ 命宫干支 NaN ⇒ 抛"不在六十甲子纳音表内"）
    const z = calculateZiweiChart({
      lunarYear: 1990, lunarMonth: 4, lunarDay: 18, hour: 5,
      yearGan: '庚', yearZhi: '午', gender: 'male', isLeapMonth: false,
    } as any) as any;
    expect(Array.isArray(z.palaces)).toBe(true);
    expect(z.palaces.length).toBe(12);
    expect(Array.isArray(z.daxian)).toBe(true);
    expect(z.daxian.length).toBeGreaterThan(0);
    expect(z.dayun).toBeUndefined();
    expect(z.majorLucks).toBeUndefined();
  });

  it('锁5：文档里"不在聚合报告里的"三条仍在文档中（姓名/择日=纯前端、七政=xingqiResult）', () => {
    const s = fs.readFileSync(DOC, 'utf8');
    expect(s).toContain('姓名学');
    expect(s).toContain('纯前端');
    expect(s).toContain('xingqiResult');
  });
});
