/**
 * B3055 巫咸「官印有伤」细法锁（assessWuXianCuoyao 第 29 判）
 * 语证（通会巫咸撮要 380499±）：「格局无破无刑名利成就官印有伤有损爵位亏停」
 * 机判口径（定谳）：官干（克我异性）+伤官干（我生异性）同柱群=伤官见官势；
 * 有印无财=「官印有伤有损爵位亏停」；无印无财=伤官犯官轻案；见财=财化伤生官
 * =jingfang_1 解救侧不立案。
 */
import { describe, it, expect } from 'vitest';
import { assessWuXianCuoyao } from '../../src/engine/bazi/bazi_wuxian_cuoyao.ts';
import type { PillarLite } from '../../src/engine/bazi/bazi_wuxing_shidi.ts';

const p = (gan: string, zhi: string): PillarLite => ({ gan, zhi });

describe('B3055 官印有伤 1 判', () => {
  it('㉙a 官印有伤：甲日+辛官+丁伤官+癸印（无财）→有损爵位亏停', () => {
    // 甲日：官=辛金（克我异性）✓ 伤官=丁火（我生异性）✓ 印=癸水 ✓ 财=土无 ✓
    const out = assessWuXianCuoyao([p('辛', '未'), p('丁', '丑'), p('甲', '子'), p('癸', '酉')], '甲');
    expect(out.find((h) => h.grid === '官印有伤')).toBeTruthy();
  });

  it('㉙b 伤官犯官轻案：甲日+辛官+丁伤官无印无财', () => {
    const out = assessWuXianCuoyao([p('辛', '未'), p('丁', '丑'), p('甲', '申'), p('乙', '酉')], '甲');
    const hit = out.find((h) => h.grid === '伤官犯官');
    expect(hit).toBeTruthy();
    // 乙=劫财非印非财，仍触发
  });

  it('㉙c 解救侧不立案：柱见财（戊己土）财化伤生官', () => {
    // 甲日+辛官+丁伤+戊财（土）→ jingfang_1 解救侧
    const out = assessWuXianCuoyao([p('辛', '未'), p('丁', '丑'), p('甲', '辰'), p('戊', '辰')], '甲');
    expect(out.find((h) => h.grid === '官印有伤')).toBeUndefined();
    expect(out.find((h) => h.grid === '伤官犯官')).toBeUndefined();
  });
});
