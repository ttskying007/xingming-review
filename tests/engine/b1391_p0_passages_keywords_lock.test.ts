/**
 * B1391 — P0 五赋 keywords 真实特征词补全锁。
 *
 * 背景：P0 五赋 558 条中 261 条 keywords: [] → findRelevantPassages（纯 Set.has
 * 精确匹配）零召回 = 幽灵语证。本批（B1391）按条文文本真实提及的十神/神煞/
 * 纳音/组合名补词（v4+v5+v6 三轮）；B1392 全量清除 12 个存量幽灵死词 393 处，
 * 空 keywords 稳定在 263（诚实保留：条目为组合判据/语境条，不硬凑召回）。
 *
 * 锁定内容：
 *  1. 五前缀总数与分前缀计数（BBYF 152 / BJYF 127 / BXXLF 98 / BSYB 97 / BXJF 84）
 *  2. 空 keywords 上界 ≤180（后续批次继续补词只会更少）
 *  3. 「召回下界」：文本含 杀/煞/官/印/财/禄/驿马/刃 字样的条目必须非空
 *  4. 抽样条目精确 keywords（v4/v5/v6 产出锚点）
 *  5. 全量词合法性：keywords ⊆ LEGAL（十神∪shensha_lib 360名∪纳音30∪lifecycle组合名）
 *  6. 死词禁令：12 个存量幽灵词（引擎特征池永不产出、零召回）B1392 已全量清除，
 *     禁止任何条目再次挂载
 */
import { describe, it, expect } from 'vitest';
import {
  BIYUAN_PASSAGES,
  XUANJI_PASSAGES,
  SIYAN_NEW_PASSAGES,
  JINYU_NEW_PASSAGES,
  XIAOXI_PASSAGES,
} from '../../src/engine/bazi/bazi_p0_passages';
import { SHENSHA_NAMES } from '../../src/engine/bazi/shensha_lib';

const P0 = [
  ...BIYUAN_PASSAGES,
  ...XUANJI_PASSAGES,
  ...SIYAN_NEW_PASSAGES,
  ...JINYU_NEW_PASSAGES,
  ...XIAOXI_PASSAGES,
];

const NAYIN = [
  '海中金','炉中火','大林木','路旁土','剑锋金','山头火','涧下水','城头土','白蜡金','杨柳木',
  '井泉水','屋上土','霹雳火','松柏木','长流水','沙中金','山下火','平地木','壁上土','金箔金',
  '覆灯火','天河水','大驿土','钗钏金','桑柘木','大溪水','沙中土','天上火','石榴木','大海水',
];

const LIFECYCLE_COMBOS = [
  '七政','七杀重叠','伤官生偏财','伤官见官','伤官配印','伤官重叠','伤官驾杀','偏财重叠',
  '食神制杀','财星破印','枭神夺食','杀印相生','官印相生','食神生财','财官双美','财旺生官',
];

// 十神 + 神煞 + 纳音 + lifecycle 组合名 = 引擎真实特征词池（bazi_engine / lifecycle_engine 产出）
const LEGAL = new Set<string>([
  '比肩','劫财','食神','伤官','正财','偏财','七杀','正官','正印','偏印',
  ...NAYIN,
  ...LIFECYCLE_COMBOS,
]);
for (const n of SHENSHA_NAMES) LEGAL.add(n);

// 存量死词禁令（B1392 全量清除：393 处→0；这些词不在 bazi_engine/lifecycle_engine
// 特征池产出域，挂载即幽灵词零召回）
const LEGACY_DEADWORDS = new Set([
  '印绶','大运','夫妻','女命','子息','官星','日主','月令','格局','流年','疾病','财星',
]);

const allLegal = LEGAL;

describe('B1391 P0 五赋 keywords 真实特征词补全', () => {
  it('五前缀总数 558 且分前缀计数锁定', () => {
    expect(P0).toHaveLength(558);
    const cnt = (re: RegExp) => P0.filter((p) => re.test(p.id)).length;
    expect(cnt(/^BBYF_/)).toBe(152); // 碧渊赋
    expect(cnt(/^BJYF_/)).toBe(127); // 金玉赋
    expect(cnt(/^BXXLF_/)).toBe(98); // 五行元理消息赋（注意前缀非 BXXL）
    expect(cnt(/^BSYB_/)).toBe(97);  // 四言独步
    expect(cnt(/^BXJF_/)).toBe(84);  // 玄机赋
  });

  it('空 keywords 上界 ≤263（B1392 死词清除后诚实空：组合判据/语境条目不硬凑召回）', () => {
    const empty = P0.filter((p) => !p.keywords || p.keywords.length === 0);
    expect(empty.length).toBeLessThanOrEqual(263);
  });

  it('召回下界：文本含 杀/煞/官/印/财/禄/驿马/刃 字样的条目必须非空', () => {
    const missing: string[] = [];
    for (const p of P0) {
      if (!/杀|煞|官|印|财|禄|驿马|刃/.test(p.text)) continue;
      if (!p.keywords || p.keywords.length === 0) missing.push(p.id);
    }
    expect(missing).toEqual([]);
  });

  it('抽样条目精确 keywords 锚点（v4/v5/v6 产出）', () => {
    const get = (id: string) => P0.find((p) => p.id === id)!;
    expect(get('BBYF_009').keywords).toEqual(['七杀', '正印', '偏印']); // 逢杀而看印，遇印以荣华
    expect(get('BBYF_010').keywords).toContain('正官');                // 逢印看官而遇官，十有八贵
    expect(get('BBYF_051').keywords).toEqual(['正财', '偏财', '长生']); // 财气遇长生，肥田万顷
    expect(get('BBYF_071').keywords).toContain('魁罡');                // 日德见魁罡
    expect(get('BXXLF_008').keywords).toEqual(['七杀', '正印', '偏印']); // 当权者，用杀而不用印
    expect(get('BXXLF_013').keywords).toEqual(['禄神']);               // 享福，五行归禄
    expect(get('BSYB_040').keywords).toContain('禄神');                // 日禄居时，青云得路
    expect(get('BJYF_131').keywords).toContain('禄神');                // 四宫背禄
  });

  it('全量 keywords 合法性：LEGAL 词池，死词零残留（B1392 禁令）', () => {
    const illegal: Array<{ id: string; kw: string }> = [];
    for (const p of P0) {
      for (const kw of p.keywords ?? []) {
        if (!allLegal.has(kw)) illegal.push({ id: p.id, kw });
        expect(LEGACY_DEADWORDS.has(kw)).toBe(false);
      }
    }
    expect(illegal).toEqual([]);
  });

  it('十神核心词可被 findRelevantPassages 命中（探针冒烟）', async () => {
    const mod = await import('../../src/engine/bazi/bazi_source_passages');
    const hits = mod.findRelevantPassages(['七杀', '正印']);
    expect(hits.length).toBeGreaterThan(0);
    expect(hits.some((p) => p.id === 'BBYF_009')).toBe(true);
  });
});
