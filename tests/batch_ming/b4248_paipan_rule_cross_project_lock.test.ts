/**
 * B4248 —— 批命提示词里的**排盘规则**与引擎对拍
 *
 * 现场（`批命/prompts.ts`，给 LLM 当"事实底稿"自算紫微盘）：
 *   ① 命宫 = (出生月数 + 出生时辰数) mod 12        ← 错（应「寅起正月顺数至生月，再逆数至生时」）
 *   ② 身宫 = (命宫 + 生年数 mod 12) mod 12          ← 错（应「自生月宫顺数至生时」，与生年无关）
 *   ③ 十二宫「顺时针排兄弟…」                      ← 方向反了（《全书》「男女俱从逆转切忌莫顺去」，兄弟在命宫前一位）
 *   ④ 「流年四化飞星以流年地支为基准」              ← 错（四化只由天干定，与地支无关）
 *   ⑤ 「（完整天干四化表需补全）」                  ← 同一文件前文已有完整十干表，教模型"缺表"会诱发臆测
 *
 * 后果：AI 自算的宫位与 App 盘面**整体错位**（命宫错则十二宫全错；布向错则兄弟/父母颠倒）,
 * 而界面照常显示、不会报错 —— 静默降质。
 *
 * 本锁两半：①文本侧（错写法不许复活、正确规则必须在场）；②**行为侧**（引擎实算的
 * 命宫/身宫/兄弟宫与提示词描述的规则同一套，用真实出生数据锚定）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';

const PROMPT = '批命/prompts.ts';
const SRC = fs.readFileSync(PROMPT, 'utf8');

/** 取包含某关键词的第一行（去缩进） */
function lineOf(keyword: string): string {
  const ln = SRC.split('\n').find((l) => l.includes(keyword));
  return ln ? ln.trim() : '';
}

/** 农历月(1-12) + 时辰序(0=子) → 命宫/身宫地支索引（0=子），按《全书》安命身宫诀 */
function mingShenByRule(lunarMonth: number, hourIdx: number): { ming: number; shen: number } {
  const monthPos = (2 + (lunarMonth - 1)) % 12; // 寅(2) 起正月，顺数至生月
  return { ming: (monthPos - hourIdx + 120) % 12, shen: (monthPos + hourIdx) % 12 };
}

describe('B4248 批命提示词排盘规则 ↔ 引擎对拍', () => {
  it('① 错公式不许复活：命宫写「月数+时辰数」/ 身宫写「+生年数」都是错的', () => {
    expect(SRC).not.toContain('命宫 = (出生月数 + 出生时辰数) mod 12');
    expect(SRC).not.toContain('身宫 = (命宫 + 生年数');
  });

  it('② 正确规则必须在场：寅宫起正月 / 命宫逆数 / 身宫顺数 / 十二宫逆行', () => {
    // 规则横跨 3 行（标题 + 安命身宫诀 + 十二宫布向），整块取
    const lines = SRC.split('\n');
    const start = lines.findIndex((l) => l.includes('命宫/身宫确定'));
    expect(start, '找不到「命宫/身宫确定」小节').toBeGreaterThan(-1);
    const block = lines.slice(start, start + 4).join('\n').replace(/[\s*]/g, '');
    expect(block).toContain('寅宫起正月');
    expect(block).toContain('命宫＝自生月宫逆数至生时');
    expect(block).toContain('身宫＝自生月宫顺数至生时');
    expect(block).toContain('十二宫布向：逆行');
    expect(SRC).not.toContain('顺时针排兄弟');
  });

  it('③ 流年四化按天干（不是地支），且不再教模型"表需补全"', () => {
    expect(SRC).not.toContain('流年四化飞星以流年地支为基准');
    const l = lineOf('流年四化飞星');
    expect(l).toContain('流年天干');
    expect(SRC).not.toContain('需补全');
    expect(lineOf('完整表见前文')).toContain('完整表');
  });

  it('④ 行为侧：引擎实算的命宫/身宫 = 提示词描述的规则（两组真实农历输入）', () => {
    // 正月子时（lunarMonth=1, hour=0）
    const c1 = calculateZiweiChart({
      lunarYear: 1990, lunarMonth: 1, lunarDay: 15, hour: 0,
      yearGan: '庚', yearZhi: '午', gender: 'male',
    });
    const r1 = mingShenByRule(1, 0);
    expect(c1.mingGong).toBe(r1.ming); // 正月子时 → 寅(2)
    expect(c1.shenGong).toBe(r1.shen);
    expect(c1.mingGong).toBe(2);

    // 六月亥时（lunarMonth=6, hour=11）
    const c2 = calculateZiweiChart({
      lunarYear: 1990, lunarMonth: 6, lunarDay: 15, hour: 11,
      yearGan: '庚', yearZhi: '午', gender: 'male',
    });
    const r2 = mingShenByRule(6, 11);
    expect(c2.mingGong).toBe(r2.ming);
    expect(c2.shenGong).toBe(r2.shen);
  });

  it('⑤ 行为侧：十二宫逆行 —— 兄弟宫在命宫前一位，父母宫在命宫后一位', () => {
    const chart = calculateZiweiChart({
      lunarYear: 1990, lunarMonth: 1, lunarDay: 15, hour: 0,
      yearGan: '庚', yearZhi: '午', gender: 'male',
    });
    const byName = (n: string) => chart.palaces.find((p) => p.name === n)!;
    const ming = byName('命宫').index;
    expect(byName('兄弟').index).toBe((ming - 1 + 12) % 12);
    expect(byName('父母').index).toBe((ming + 1) % 12);
    // 反证：若按"顺时针"排，兄弟就该在命宫后一位 —— 断言它不是
    expect(byName('兄弟').index).not.toBe((ming + 1) % 12);
  });
});
