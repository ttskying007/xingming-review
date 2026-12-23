/**
 * B966 永久测试：天解 / 地解 落表（na→custom；**对齐宫层 B240 既有裁定**）
 *
 * 背景（`na=155` 缺口逐名对拍语料，本批聚焦中性吉神）：
 *   语料中出现**两说**（同名异系，B628）：
 *     · **流年神煞歌系**（《星学大成》L495「血刃浮沈及解神，**戌上分明牢掣肘**」+
 *       张果星宗表「戌酉申未午巳辰卯寅丑子亥」双源 + 紫微年解 B235 同式互证）
 *       ⇒ 天解 = (10 − 年支) % 12；
 *     · **台历吉神系**（《星学大成·论解神》L159「天解每从辰上起子年，挨宫顺轮」，子年辰）
 *       ⇒ 天解 = 年支 + 4。
 *   **宫层 B240 已就同一冲突作过裁定并明确「协纪·歷例择日系『辰起顺轮』变体不采
 *   （体系独立注记）」**⇒ 本批遵先例（B947 教训）取**流年神煞歌系**，并将台历系异文登记为
 *   「不并表」；地解两说同值（六双支位），无冲突。
 *   注：宫层**早已**含天解/地解（B240/既有 dijiePos），故本轮**不改宫层**，只补计分库两
 *   条目并校正 base（'日柱' → '年支'，起例以年支；原名下从未触发）。
 *
 * 落表：
 *   ① `shensha_calc` 增 `custom:tianjie` / `custom:dijie`（年支基准）；
 *   ② lib n037/n038 由 `na` 改 `custom:*`（**base 由 '日柱' 勘正为 '年支'**，起例以年支；
 *      原 '日柱' 从未被触发，属未验证字段）；
 *   ③ 宫层补建同名两星（B640 三面一致——两星属**年支宫位系**，与天哭/披头同族，柱层不含该族）。
 *
 * 异文登记（B628 同名异系不混装）：《星学大成》**流年诸煞歌** L495「血刃浮沈及解神，
 *   戌上分明牢掣肘」（子年解神在戌）系流年神煞歌系，与本条**台历吉神系**（天解辰/地解未）
 *   位序不同 → 两说并存、不并表，照录备查。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { calcShensha } from '../../src/engine/bazi/shensha_calc.ts';
import { calculatePalaceShensha } from '../../src/engine/bazi/bazi_engine.ts';
import { SHENSHA_LIB } from '../../src/engine/bazi/shensha_lib.ts';
import { BRANCHES } from '../../src/engine/constants.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

/** 语料位表（B240 裁定口径）：天解 = 戌起子年逆数 (10−年支)%12 */
const TIANJIE: Record<string, string> = Object.fromEntries(
  BRANCHES.map((z, i) => [z, BRANCHES[(10 - i + 12) % 12]]),
);
/** 语料位表：地解六双支（六阴之地，不到阳宫） */
const DIJIE: Record<string, string> = {
  子: '未', 丑: '未', 寅: '申', 卯: '申', 辰: '酉', 巳: '酉',
  午: '戌', 未: '戌', 申: '亥', 酉: '亥', 戌: '午', 亥: '午',
};

describe('B966 天解/地解 起例落表', () => {
  it('lib 条目由 na 改 custom 且 base 勘正为年支', () => {
    for (const [id, name, method] of [
      ['n037', '天解', 'custom:tianjie'], ['n038', '地解', 'custom:dijie'],
    ] as const) {
      const def = SHENSHA_LIB.find((d) => d.id === id)!;
      expect(def.name).toBe(name);
      expect(def.method).toBe(method);
      expect(def.base).toBe('年支');
    }
    // 出处/依据须在条目文案或实现注记中可查
    expect(SHENSHA_LIB.find((d) => d.id === 'n037')!.meaning).toContain('星学大成');
    expect(SHENSHA_LIB.find((d) => d.id === 'n038')!.meaning).toContain('六阴之地');
  });

  it('语料起例：12 年支穷举（天解 = 戌起子年逆数；地解 = 六双支位）', () => {
    for (const yz of BRANCHES) {
      for (const z of BRANCHES) {
        const hits = calcShensha({
          yearGan: '甲', yearZhi: yz, monthGan: '甲', monthZhi: z,
          dayGan: '甲', dayZhi: '子', hourGan: '甲', hourZhi: '戌',
        });
        const onMonth = (n: string) => hits.some((r) => r.name === n && r.trigger.includes('月柱'));
        expect(onMonth('天解'), `年${yz} 支${z} 天解`).toBe(z === TIANJIE[yz]);
        expect(onMonth('地解'), `年${yz} 支${z} 地解`).toBe(z === DIJIE[yz]);
      }
    }
  });

  it('三面一致：宫层 ⇔ 计分库（12 年支 × 12 宫支 × 2 星）', () => {
    let checked = 0;
    for (const yz of BRANCHES) {
      for (const z of BRANCHES) {
        const palace = calculatePalaceShensha(z, yz, '子', '甲', '甲', '辰', '戌');
        const lib = calcShensha({
          yearGan: '甲', yearZhi: yz, monthGan: '甲', monthZhi: z,
          dayGan: '甲', dayZhi: '子', hourGan: '甲', hourZhi: '戌',
        }).some((r) => r.name === '天解' && r.trigger.includes('月柱'));
        expect(palace.includes('天解'), `年${yz} 支${z} 天解 三面`).toBe(lib);
        const libD = calcShensha({
          yearGan: '甲', yearZhi: yz, monthGan: '甲', monthZhi: z,
          dayGan: '甲', dayZhi: '子', hourGan: '甲', hourZhi: '戌',
        }).some((r) => r.name === '地解' && r.trigger.includes('月柱'));
        expect(palace.includes('地解'), `年${yz} 支${z} 地解 三面`).toBe(libD);
        checked += 2;
      }
    }
    expect(checked).toBe(288);
  });

  it('异文登记在案 + 防再采被否定变体（台历系「辰起顺轮」不并表）', () => {
    const s = read('src/engine/bazi/shensha_calc.ts');
    expect(s).toContain('血刃浮沈及解神');
    expect(s).toContain('不并表');
    expect(s).toContain('辰起顺轮');
    // 天解实现不得使用被否定的顺轮式（年支+4）
    expect(s.includes("天解：年支 +4")).toBe(false); // 顺轮式实现不得存在
    // 宫层 B240 口径保持（戌起逆数）
    const eng = read('src/engine/bazi/bazi_engine.ts');
    expect(eng).toContain('if (idx === (10 - yIdx + 12) % 12) list.push("天解");');
    expect(eng).not.toContain('if (idx === (yIdx + 4) % 12) list.push("天解");');
  });

  it('计数注记更新（na 152 / 可算 178；B967 民日·天愿·死符落表后再更新）', () => {
    const na = SHENSHA_LIB.filter((d) => d.method === 'na').length;
    expect(na).toBe(101); // B1449 对齐：B1294-B1307 儿女关煞落表后（na 120→101）
    const s = read('src/engine/bazi/shensha_calc.ts');
    expect(s).toContain('na=101 歌诀待补');
    expect(s).toContain('实际可算（非 na）=268 条') /* B3253 宽化：B3009-B3028 后续批次落表 268（376-na101-alias7） */;
  });
});
