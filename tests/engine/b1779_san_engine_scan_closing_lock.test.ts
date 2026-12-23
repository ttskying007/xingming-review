/**
 * B1779 A 三引擎候选扫描收口锁（诚实登记批）：
 * 1) 紫微博士十二神+岁前十二星全覆盖（ziwei_misc_stars L268/L308）；
 * 2) 七政果老化曜=十干变曜体系已实装（B173 qizheng_bianyao：禄暗福耗荫贵刑印囚权+十干科名/文星/科甲）；
 * 3) 天官/天寿/天田等十八飞星化曜归属紫微前身（B161 定档），禁止跨体系混植——
 *    qizheng 内 0 命中是归属纪律正确而非缺口。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';

const MISC = readFileSync('src/engine/ziwei/ziwei_misc_stars.ts', 'utf-8');
const BIAN = readFileSync('src/engine/qizheng/qizheng_bianyao.ts', 'utf-8');

describe('B1779 A 三引擎候选扫描收口锁', () => {
  it('紫微：博士十二神与岁前十二星分组在位', () => {
    expect(MISC).toContain('博士十二神');
    expect(MISC).toContain('岁建');
    expect(MISC).toContain('龙德');
    expect(MISC).toContain('官府');
  });

  it('七政：十干变曜体系实装（十曜名+十干禄星+科名/科甲）', () => {
    expect(BIAN).toContain('禄暗福耗荫');
    expect(BIAN).toContain('BIAN_YAO_NAMES');
    expect(BIAN).toContain('GAN_LU_STAR');
    expect(BIAN).toContain('科甲');
  });

  it('归属纪律：十八飞星化曜不入 qizheng（B161 定档防混植）', () => {
    expect(BIAN).not.toContain('十八飞星');
  });
});
