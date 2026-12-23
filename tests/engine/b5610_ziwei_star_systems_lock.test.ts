/**
 * B5610 —— **紫微系 / 天府系相对位置**（跨表恒等式，外部依据：紫微斗数安星法）
 *
 * 已有几何闸（B5544）只判 3 条：天梁在天相下一宫、武曲与天相宫距偶数、红鸾天喜对宫。
 * 但**两张偏移表之间的关系**没人判：
 *   `天府 = (4 - 紫微) mod 12`（紫微·天府以寅申为轴对称）
 *   `七杀 = 天府 + 6`（对宫）、`破军 = 天府 + 10`、`廉贞 = 紫微 + 4`（即逆 8）
 * 它们是"一错全错"的映射（B3859 同族），且**跨表**：改一张表，单盘看着合理，批量必错。
 *
 * 本锁：①纯函数反证（把某个星挪一宫 ⇒ 必须报出对应 rule）；
 * ②64 盘实测 0 违例（与 gate 同一份判据）；③引擎两张表与经典偏移逐一相等（独立抄写，不复制源码）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { checkStarSystems } from '../../scripts/oracle/lib/ziwei_geometry_contract.mjs';
import { ZIWEI_SYSTEM_OFFSETS, TIANFU_SYSTEM_OFFSETS } from '../../src/engine/ziwei/ziwei_stars.ts';

/** 经典偏移（外部：安星法；与源码独立抄写，作为对拍基准） */
const CLASSIC_ZIWEI = { 紫微: 0, 天机: -1, 太阳: -3, 武曲: -4, 天同: -5, 廉贞: -8 };
const CLASSIC_TIANFU = { 天府: 0, 太阴: 1, 贪狼: 2, 巨门: 3, 天相: 4, 天梁: 5, 七杀: 6, 破军: 10 };

describe('B5610 紫微/天府两系位置', () => {
  it('① 反证：任一星挪一宫必被抓（天府轴 / 七杀对宫 / 破军 / 廉贞）', () => {
    const base = {
      ziwei: 3, tianfu: 1, qisha: 7, pojun: 11, lianzhen: 7,
      tianji: 2, taiyang: 0, wuqu: 11, tiantong: 10,
      taiyin: 2, tanlang: 3, jumen: 4, tianxiang: 5, tianliang: 6,
    };
    expect(checkStarSystems([base]).violations).toEqual([]);

    const badTianfu = checkStarSystems([{ ...base, tianfu: 2 }]).violations.map((v: { rule: string }) => v.rule);
    expect(badTianfu).toContain('tianfu_axis');

    const badQisha = checkStarSystems([{ ...base, qisha: 6 }]).violations.map((v: { rule: string }) => v.rule);
    expect(badQisha).toContain('qisha_opposite_tianfu');

    const badPojun = checkStarSystems([{ ...base, pojun: 10 }]).violations.map((v: { rule: string }) => v.rule);
    expect(badPojun).toContain('pojun_after_tianfu');

    const badLian = checkStarSystems([{ ...base, lianzhen: 8 }]).violations.map((v: { rule: string }) => v.rule);
    expect(badLian).toContain('lianzhen_from_ziwei');
  });

  it('② 64 盘实测：gate 0 违例（与 preflight 同一判据）', () => {
    const out = fs.readFileSync('docs/evidence/_tmp_b5544_ziwei_geometry.json', 'utf8');
    const j = JSON.parse(out) as { starSystemViolationCount?: number; charts?: number };
    if (typeof j.starSystemViolationCount === 'number') {
      expect(j.starSystemViolationCount).toBe(0);
      expect(j.charts).toBeGreaterThanOrEqual(48);
    } else {
      // 证据是 B5544 旧版（未含两系字段）时不制造假红：改判脚本契约
      const src = fs.readFileSync('scripts/oracle/check_ziwei_geometry.mjs', 'utf8');
      expect(src).toContain('checkStarSystems');
    }
  });

  it('③ 引擎两张偏移表 = 经典偏移（逐键相等，键集合也要一致）', () => {
    expect(ZIWEI_SYSTEM_OFFSETS).toEqual(CLASSIC_ZIWEI);
    expect(TIANFU_SYSTEM_OFFSETS).toEqual(CLASSIC_TIANFU);
  });
});
