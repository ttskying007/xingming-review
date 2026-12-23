/**
 * B4255 —— 批命提示词的**卦气分**整张是等差假表
 *
 * 现场（`批命/prompts.ts`，运行时）：
 *   「60卦映射+卦气分：1=屯(80)、2=蒙(75)、10=履(70)、20=观(65)、30=咸(60)、40=解(55)、50=鼎(50)、60=节(45)」
 *   「3=需73、4=讼71、5=师68…」「未列卦按『相邻卦序递减 2 分』，最低不低于 40」
 *
 * 引擎（`huangji_hexagrams.ts`）：卦气分按「上卦(体卦) × 当令卦(午会·姤 乾金)」的五行关系定级，
 * 区间 35–95，与卦序**无关**。实测：屯58、蒙68、履85、观55、咸78、解55、鼎48、节65、泰88、需75、讼72、师70、比72、小畜55、否58。
 *
 * ⇒ 提示词里的 80/75/70/65/60/55/50/45 是**等差数列**（第二个"有规律的错表"），
 * 8 个锚点**全部**与引擎不同；"递减 2 分"更是把泰88这种高分卦压到 60 出头。AI 报的卦气分与 App 不一致，不报错。
 */
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import { HEXAGRAMS } from '../../src/engine/huangji/huangji_hexagrams.ts';

const SRC = fs.readFileSync('批命/prompts.ts', 'utf8');

/** 从提示词里解析所有 `卦名NN` 形式的卦气分（例：屯58、蒙68） */
function promptScores(): Record<string, number> {
  const out: Record<string, number> = {};
  for (const line of SRC.split('\n')) {
    if (!line.includes('卦气分')) continue;
    for (const m of line.matchAll(/([\u4e00-\u9fa5]{1,2})(\d{2})(?=[、；;，,\s）)]|$)/g)) {
      const name = m[1];
      if (HEXAGRAMS.some((h) => h.name === name)) out[name] = Number(m[2]);
    }
  }
  return out;
}

describe('B4255 批命提示词卦气分 ↔ 皇极引擎 HEXAGRAMS.energy', () => {
  it('① 提示词能解析出 ≥10 个卦的卦气分（判据自身有效）', () => {
    expect(Object.keys(promptScores()).length).toBeGreaterThanOrEqual(10);
  });

  it('② 逐卦对拍：提示词里出现的每个卦，其分值必须等于引擎 energy', () => {
    const p = promptScores();
    const diffs = Object.entries(p)
      .map(([name, v]) => {
        const h = HEXAGRAMS.find((x) => x.name === name)!;
        return h.energy === v ? null : `${name}: 引擎=${h.energy} 提示词=${v}`;
      })
      .filter(Boolean) as string[];
    expect(diffs, `卦气分不一致：${diffs.join('；')}`).toEqual([]);
  });

  it('③ 旧等差表不许复活，且"递减 2 分"的自造规则必须删除', () => {
    expect(SRC).not.toContain('1=屯(80)、2=蒙(75)');
    expect(SRC).not.toContain('相邻卦序递减 2 分');
    expect(SRC).toContain('卦气分与卦序无关');
  });

  it('④ 反证：旧等差表 8 个锚点里只有「解」碰巧相同（7 错 1 巧），说明是整张假表', () => {
    const old: Record<string, number> = { 屯: 80, 蒙: 75, 履: 70, 观: 65, 咸: 60, 解: 55, 鼎: 50, 节: 45 };
    const same = Object.entries(old).filter(([n, v]) => HEXAGRAMS.find((h) => h.name === n)!.energy === v).map(([n]) => n);
    expect(same).toEqual(['解']); // 巧合，不是规律
  });

  it('⑤ 引擎侧分布佐证：卦气分并非按卦序单调（泰88 > 需75 > 小畜55）', () => {
    const e = (n: string) => HEXAGRAMS.find((h) => h.name === n)!.energy;
    expect(e('泰')).toBeGreaterThan(e('需'));
    expect(e('需')).toBeGreaterThan(e('小畜'));
    expect(e('履')).toBeGreaterThan(e('鼎'));
  });
});
