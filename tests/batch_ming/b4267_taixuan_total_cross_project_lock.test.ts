/**
 * B4267 —— 提示词的**太玄总数**多加了"藏干半分"，引擎是八字直加（整数）
 *
 * 现场（`批命/prompts.ts`，运行时）：
 *   「四柱干支太玄数 = 天干数 + 地支本气数 + **地支藏干数（藏干按半分计算）**；
 *     例：甲子柱 → 甲(9)+子(9)+藏干癸(5/2=2.5) = **20.5**」
 *
 * 引擎（`tieban_engine.ts`）：
 *   `taixuanTotal = yearGanTx + yearZhiTx + monthGanTx + monthZhiTx + dayGanTx + dayZhiTx + hourGanTx + hourZhiTx`
 *   —— 八个字各取本气太玄数**直接相加**，**不含藏干**，结果为整数。
 *   例：甲子柱 = 甲9 + 子9 = 18；壬午柱 = 壬6 + 午9 = 15。
 *
 * ⇒ 提示词的 20.5 让**每柱多 2.5**、四柱多 10，于是 `taixuanTotal×7`、`变爻=(太玄总数+刻数)%6`、
 * 流年 ID `8000+((太玄×7+…)%4000)` 全部偏移 ⇒ AI 引用的铁板条文与 App 不是同一条，且不报错。
 */
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import { calculateTieban } from '../../src/engine/tieban/tieban_engine.ts';

const SRC = fs.readFileSync('批命/prompts.ts', 'utf8');
const TX: Record<string, number> = {
  甲: 9, 己: 9, 乙: 8, 庚: 8, 丙: 7, 辛: 7, 丁: 6, 壬: 6, 戊: 5, 癸: 5,
  子: 9, 午: 9, 丑: 8, 未: 8, 寅: 7, 申: 7, 卯: 6, 酉: 6, 辰: 5, 戌: 5, 巳: 4, 亥: 4,
};

const GANZHI = {
  yearGan: '庚', yearZhi: '午', monthGan: '壬', monthZhi: '午',
  dayGan: '甲', dayZhi: '子', hourGan: '庚', hourZhi: '午',
};

describe('B4267 批命提示词太玄总数 ↔ 铁板引擎对拍', () => {
  it('① 行为侧：引擎 taixuanTotal == 八字直加（整数、无藏干）', () => {
    const r = calculateTieban({ ...GANZHI, gender: 'male', birthYear: 1990 } as never) as { taixuanTotal: number };
    const direct = Object.values(GANZHI).reduce((sum, gz) => sum + TX[gz], 0);
    expect(r.taixuanTotal).toBe(direct);
    expect(Number.isInteger(r.taixuanTotal)).toBe(true);
  });

  it('② 行为侧：甲子柱 = 18（不是 20.5）', () => {
    // 用只含甲子日的输入交叉验证单柱口径：引擎不暴露单柱，因此验证"总数 = 直加"即可
    expect(TX['甲'] + TX['子']).toBe(18);
    const r = calculateTieban({ ...GANZHI, gender: 'male', birthYear: 1990 } as never) as { taixuanTotal: number };
    // 庚8+午9(17) + 壬6+午9(15) + 甲9+子9(18) + 庚8+午9(17) = 67（庚=8 乙庚合，不是 9）
    expect(r.taixuanTotal).toBe(67);
  });

  it('③ 文本侧：旧的"藏干半分/20.5"写法不许复活', () => {
    expect(SRC).not.toContain('地支藏干数（藏干按半分计算）');
    expect(SRC).not.toContain('藏干癸(5/2=2.5) = 20.5');
  });

  it('④ 文本侧：整数直加口径必须在场（含甲子=18/壬午=15 两个锚点）', () => {
    expect(SRC).toContain('不加藏干、不做半分');
    expect(SRC).toContain('甲子柱 = 甲9 + 子9 = 18');
    expect(SRC).toContain('壬午 = 壬6 + 午9 = 15');
    expect(SRC).toContain('太玄总数 = 年柱+月柱+日柱+时柱四个柱值之和');
  });

  it('⑤ 反证：旧口径每柱多 2.5 ⇒ 四柱多 10，且 (总数×7) 相差 70（足以改变 %4000 落点）', () => {
    const direct = 67; // 17+15+18+17
    const oldTotal = direct + 4 * 2.5; // 每柱都"藏干半分"
    expect(Math.round((oldTotal - direct) * 10) / 10).toBe(10);
    expect((oldTotal * 7) % 4000).not.toBe((direct * 7) % 4000);
  });
});
