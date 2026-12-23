/**
 * B4246 — **批命运行时提示词的十干四化表，必须与引擎默认表逐干一致**
 *
 * ## 现场（本批实测发现）
 * `批命/prompts.ts` 的十干四化表写 `壬：…**左辅**化科`，而引擎默认表
 * （`SIHUA_TABLE = SIHUA_TABLE_BEIPAI`，依据《紫微斗数全书》「壬梁紫府武宿是」）是 `**天府**化科`。
 * 后果：**AI 阐释会把化科星讲错** —— 用户盘上看到天府化科，解释里却是左辅
 * （而提示词正是给 LLM 读的"事实底稿"，错了没有任何报错）。
 *
 * 同一项目里 `批命/ziweiPrompt.json` 写的是「壬: 梁禄 紫权 **府科** 武忌」（B838 改过），
 * 也就是说**两份提示词互相矛盾**，且运行时用的那份是错的那份。
 *
 * ## 引擎侧的口径（不是笔误，是三派有据的差异）
 * `src/engine/ziwei/ziwei_stars.ts` 有三张表：北派/中州（壬科=天府）、钦天（壬科=左辅）。
 * 引擎**默认用北派** ⇒ 提示词必须跟默认表对齐，并把门派差异注明（本批已在 prompts.ts 注释里写清）。
 */
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';

const GANS = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'] as const;

/** 解析引擎默认表（`export const SIHUA_TABLE_BEIPAI = { "甲": { lu: "…", … }, … }`） */
function engineDefaultTable() {
  const src = fs.readFileSync('src/engine/ziwei/ziwei_stars.ts', 'utf8');
  const at = src.indexOf('export const SIHUA_TABLE_BEIPAI');
  expect(at, '找不到引擎默认表 SIHUA_TABLE_BEIPAI').toBeGreaterThan(-1);
  const block = src.slice(at, src.indexOf('};', at));
  const out: Record<string, { lu: string; quan: string; ke: string; ji: string }> = {};
  for (const m of block.matchAll(/"([甲乙丙丁戊己庚辛壬癸])":\s*\{\s*lu:\s*"([^"]+)",\s*quan:\s*"([^"]+)",\s*ke:\s*"([^"]+)",\s*ji:\s*"([^"]+)"/g)) {
    out[m[1]] = { lu: m[2], quan: m[3], ke: m[4], ji: m[5] };
  }
  return out;
}

/** 解析批命提示词里的十干表（`甲：廉贞化禄、破军化权、武曲化科、太阳化忌…`） */
function promptTable() {
  const src = fs.readFileSync('批命/prompts.ts', 'utf8');
  const out: Record<string, { lu: string; quan: string; ke: string; ji: string }> = {};
  const re = /([甲乙丙丁戊己庚辛壬癸])：([^\n]+)/g;
  for (const m of src.matchAll(re)) {
    const line = m[2];
    const pick = (k: string) => {
      // 星名在「化」之前：`廉贞化禄` → 取 廉贞
      const x = new RegExp(`([^、\s（）;；]+)化${k}`).exec(line);
      return x ? x[1] : '';
    };
    const lu = pick('禄'), quan = pick('权'), ke = pick('科'), ji = pick('忌');
    if (lu && quan && ke && ji) out[m[1]] = { lu, quan, ke, ji };
  }
  return out;
}

describe('B4246 跨项目一致性：批命提示词 ↔ 引擎默认四化表', () => {
  const engine = engineDefaultTable();
  const prompt = promptTable();

  it('两侧都能解析出十干（判据自身先有效）', () => {
    expect(Object.keys(engine).sort()).toEqual([...GANS].sort());
    expect(Object.keys(prompt).sort()).toEqual([...GANS].sort());
  });

  it('逐干逐项必须完全一致（不一致就是"AI 会说错"）', () => {
    const diffs: string[] = [];
    for (const g of GANS) {
      for (const k of ['lu', 'quan', 'ke', 'ji'] as const) {
        if (engine[g][k] !== prompt[g][k]) {
          diffs.push(`${g}.${k} 引擎=${engine[g][k]} vs 提示词=${prompt[g][k]}`);
        }
      }
    }
    expect(diffs, `十干四化不一致：${diffs.join('；')}`).toEqual([]);
  });

  it('回归锚点：壬干化科 = 天府（北派/中州口径），且注明钦天门作左辅', () => {
    expect(engine['壬'].ke).toBe('天府');
    expect(prompt['壬'].ke).toBe('天府');
    const src = fs.readFileSync('批命/prompts.ts', 'utf8');
    expect(src).toContain('钦天门作左辅化科');
  });

  it('反证：解析器确实能抓出差异（把壬科改回左辅 → 断言必须红）', () => {
    const fake = { ...prompt, '壬': { ...prompt['壬'], ke: '左辅' } };
    const diffs = GANS.filter((g) => engine[g].ke !== fake[g].ke);
    expect(diffs).toEqual(['壬']);
  });

  it('姊妹提示词文件（ziweiPrompt.json）的壬干也是府科（同项目不许互相矛盾）', () => {
    const j = JSON.parse(fs.readFileSync('批命/ziweiPrompt.json', 'utf8')) as unknown;
    const s = JSON.stringify(j);
    expect(s).toContain('府科');
    expect(s).not.toContain('辅科');
  });
});

// ─────────────────────────────────────────────────────────────
// B4247：**纳音 60 甲子**也要对拍（同一类"盘上一种、解释另一种"）
//
// 现场：`批命/prompts.ts` 写「甲午/乙未=沙中金」，而引擎（`getNayin`）是「砂石金」。
// 这是**有意抉择**不是笔误：`b603` 锁钉的是《协纪辨方书》实锚
// 「甲午乙未砂石金者……故曰砂石金也」（三命通会/寿星历作沙中金）。
// ⇒ 应用显示的是砂石金，提示词必须跟着；否则 AI 又把纳音讲成另一个名字。
// ─────────────────────────────────────────────────────────────
import { getNayin } from '../../src/engine/bazi/bazi_nayin.ts';

describe('B4247 跨项目一致性：批命提示词纳音 60 项 ↔ 引擎 getNayin', () => {
  const GAN = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
  const ZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

  /** 从提示词里解析 `甲子/乙丑=海中金、…` 形式的纳音对 */
  function promptNayin(): Record<string, string> {
    const src = fs.readFileSync('批命/prompts.ts', 'utf8');
    const out: Record<string, string> = {};
    for (const m of src.matchAll(/([甲乙丙丁戊己庚辛壬癸])([子丑寅卯辰巳午未申酉戌亥])\/([甲乙丙丁戊己庚辛壬癸])([子丑寅卯辰巳午未申酉戌亥])=([^\s、，；\n]+)/g)) {
      out[m[1] + m[2]] = m[5];
      out[m[3] + m[4]] = m[5];
    }
    return out;
  }

  it('提示词里能解析出 60 项（判据自身先有效）', () => {
    const p = promptNayin();
    expect(Object.keys(p).length).toBe(60);
  });

  it('60 甲子逐项与引擎 getNayin 一致', () => {
    const p = promptNayin();
    const diffs: string[] = [];
    for (const g of GAN) {
      for (const z of ZHI) {
        // 只有「阳干配阳支 / 阴干配阴支」的 60 组是合法干支（另 60 组不存在，getNayin 会返回"未知"）
        if (GAN.indexOf(g) % 2 !== ZHI.indexOf(z) % 2) continue;
        const gz = g + z;
        const e = getNayin(gz);
        if (p[gz] !== e) diffs.push(`${gz}: 引擎=${e} 提示词=${p[gz]}`);
      }
    }
    expect(diffs, `纳音不一致：${diffs.join('；')}`).toEqual([]);
  });

  it('回归锚点：甲午/乙未 = 砂石金（b603 的《协纪辨方书》抉择），提示词不许写沙中金', () => {
    expect(getNayin('甲午')).toBe('砂石金');
    expect(getNayin('乙未')).toBe('砂石金');
    const p = promptNayin();
    expect(p['甲午']).toBe('砂石金');
    expect(p['乙未']).toBe('砂石金');
  });

  it('反证：把提示词改回沙中金 ⇒ 上面那条对拍必须红', () => {
    const p = promptNayin();
    const fake = { ...p, 甲午: '沙中金', 乙未: '沙中金' };
    const diffs = Object.keys(p).filter((k) => fake[k] !== getNayin(k));
    expect(diffs.sort()).toEqual(['乙未', '甲午']);
  });
});

// ─────────────────────────────────────────────────────────────
// B4261：同一份四化信息在 `prompts.ts` 里出现了**三次**
//   ① 十干全表（B4246 已锁）② 「流年天干定四化：甲廉贞化禄/破军化权/武曲化科/太阳化忌；乙…」
//   ③ 「大限四化规则：…（如大限宫天干为丙→天同化禄、天机化权）」
// ②③ 是**叙述式副本**——今天恰好对，但没有任何锁。凡是副本都会漂移（B3858 同族）。
// 本组把"文件里所有 `X干 → 星化禄/权/科/忌` 的叙述"逐个抽出来与引擎对拍。
// ─────────────────────────────────────────────────────────────
import { SIHUA_TABLE_BEIPAI } from '../../src/engine/ziwei/ziwei_stars.ts';

describe('B4261 提示词内**重复叙述**的四化示例也必须与引擎一致', () => {
  const P_SRC = fs.readFileSync('批命/prompts.ts', 'utf8');
  const KINDS: Array<['禄' | '权' | '科' | '忌', 'lu' | 'quan' | 'ke' | 'ji']> = [
    ['禄', 'lu'], ['权', 'quan'], ['科', 'ke'], ['忌', 'ji'],
  ];

  /** 抽出「干…星化X」形式的全部声明（同一行内可含多个干） */
  function narrativeClaims(): Array<{ gan: string; kind: string; star: string }> {
    const out: Array<{ gan: string; kind: string; star: string }> = [];
    for (const raw of P_SRC.split(String.fromCharCode(10))) {
      const line = raw.replace(/（[^）]*）/g, ''); // 括号内门派注记不算本派声明
      if (!line.includes('化禄') && !line.includes('化权') && !line.includes('化科') && !line.includes('化忌')) continue;
      // 按「干支标记」切段：`甲廉贞化禄` / `丙→天同化禄`
      for (const m of line.matchAll(/([甲乙丙丁戊己庚辛壬癸])(?:→)?((?:[^；;。\n]*?化(?:禄|权|科|忌))+)/g)) {
        const gan = m[1];
        const seg = m[2];
        for (const c of seg.matchAll(/([\u4e00-\u9fa5]{2})化(禄|权|科|忌)/g)) {
          out.push({ gan, kind: c[2], star: c[1] });
        }
      }
    }
    return out;
  }

  it('能抽出 ≥6 条叙述式声明（判据自身有效：甲/乙各 4 项 + 丙 2 项）', () => {
    const claims = narrativeClaims();
    expect(claims.length).toBeGreaterThanOrEqual(6);
    expect(new Set(claims.map((c) => c.gan)).size).toBeGreaterThanOrEqual(3);
  });

  it('每条叙述式声明都等于引擎北派表（不允许副本漂移）', () => {
    const diffs: string[] = [];
    for (const { gan, kind, star } of narrativeClaims()) {
      const idx = KINDS.find(([k]) => k === kind)![1];
      const want = SIHUA_TABLE_BEIPAI[gan]?.[idx];
      if (want !== star) diffs.push(`${gan}化${kind}: 引擎=${want} 提示词=${star}`);
    }
    expect(diffs, `叙述式四化与引擎不一致：${diffs.join('；')}`).toEqual([]);
  });

  it('反证：把叙述里的「太阳化忌」改成「太阴化忌」⇒ 上面那条必须红', () => {
    const tampered = P_SRC.replace('太阳化忌', '太阴化忌');
    const diffs: string[] = [];
    for (const line of tampered.split('\n')) {
      if (!line.includes('化忌')) continue;
      for (const m of line.matchAll(/([甲乙丙丁戊己庚辛壬癸])(?:→)?((?:[^；;。\n]*?化(?:禄|权|科|忌))+)/g)) {
        for (const c of m[2].matchAll(/([\u4e00-\u9fa5]{2})化(忌)/g)) {
          if (SIHUA_TABLE_BEIPAI[m[1]]?.ji !== c[1]) diffs.push(`${m[1]}化忌: ${c[1]}`);
        }
      }
    }
    expect(diffs.length).toBeGreaterThan(0);
  });
});
