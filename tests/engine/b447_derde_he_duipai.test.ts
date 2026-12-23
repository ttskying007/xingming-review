/**
 * B447 择日天德/月德体系修复对拍
 *
 * 审计发现（2026-09-11）：
 * 1. utils.isTianDe v1 三重错误：①德干与日支跨轴比对恒 false；②`|| Object.values.includes` 回退
 *    使全年任意德干日皆判天德日（系统性过标记）；③月键未按公历月偏移。
 *    → v1 废弃（恒 false），全部 10 个调用方迁移 isTianDeV2/isYueDeV2。
 * 2. 天德合/月德合引擎从未实装 → 据考原 zr_ky_002/004 逐字月例新增 isTianDeHe/isYueDeHe。
 *    语料「二六十月在巳」系「己」形讹（按注明言「各以月德所合之干为之」，甲合己）。
 * 3. zeri_classic_link 特征污染：天德合日同时推「天德」+「天德合」特征（德日与德合日不同干互斥）。
 * 4. classic_rule_engine 触发匹配宽松 includes：trigger「天德」误命中特征「天德合」→ 新增 exact 精确匹配。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import {
  isTianDe, isYueDe, isTianDeHe, isYueDeHe, isTianDeV2,
} from '../../src/engine/date_selection/utils';
import { extractZeriFeatures } from '../../src/engine/date_selection/zeri_classic_link';
import { evaluateClassicRules } from '../../src/engine/common/classic_rule_engine';
import { zeriPassages } from '../../src/engine/classics/zeri_passages';

describe('B447: v1 天德/月德废弃壳（消除系统性过标记）', () => {
  it('v1 恒 false（无法从日支正确判定，调用方必须迁移 V2）', () => {
    expect(isTianDe('丁', 2)).toBe(false);
    expect(isTianDe('坤', 2)).toBe(false);
    expect(isYueDe('丙', 2)).toBe(false);
  });

  it('V2 权威基准仍正确（月键：1=丑月庚）', () => {
    expect(isTianDeV2('庚', '午', 1)).toBe(true);
    expect(isTianDeV2('庚', '午', 2)).toBe(false); // 寅月天德丁
  });
});

describe('B447: 天德合/月德合逐字月例对拍（考原 zr_ky_002/004）', () => {
  it('天德合：正月(公历2)壬 三月(4)丁 四月(5)丙 六月(7)己 七月(8)戊 九月(10)辛 十月(11)庚 十二月(1)乙', () => {
    expect(isTianDeHe('壬', 2)).toBe(true);
    expect(isTianDeHe('丁', 4)).toBe(true);
    expect(isTianDeHe('丙', 5)).toBe(true);
    expect(isTianDeHe('己', 7)).toBe(true);
    expect(isTianDeHe('戊', 8)).toBe(true);
    expect(isTianDeHe('辛', 10)).toBe(true);
    expect(isTianDeHe('庚', 11)).toBe(true);
    expect(isTianDeHe('乙', 1)).toBe(true);
  });

  it('天德合四仲月无合（卯午酉子=公历3/6/9/12），非合干 false', () => {
    for (const m of [3, 6, 9, 12]) {
      for (const g of ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸']) {
        expect(isTianDeHe(g, m)).toBe(false);
      }
    }
    expect(isTianDeHe('壬', 3)).toBe(false); // 正月壬不落于三月
  });

  it('月德合：寅午戌月辛 卯未亥月己（语料「巳」为形讹，按注「所合之干」）辰申子月丁 巳酉丑月乙', () => {
    expect(isYueDeHe('辛', 2)).toBe(true);
    expect(isYueDeHe('辛', 6)).toBe(true);
    expect(isYueDeHe('辛', 10)).toBe(true);
    expect(isYueDeHe('己', 3)).toBe(true);
    expect(isYueDeHe('己', 7)).toBe(true);
    expect(isYueDeHe('己', 11)).toBe(true);
    expect(isYueDeHe('丁', 4)).toBe(true);
    expect(isYueDeHe('丁', 8)).toBe(true);
    expect(isYueDeHe('丁', 12)).toBe(true);
    expect(isYueDeHe('乙', 1)).toBe(true);
    expect(isYueDeHe('乙', 5)).toBe(true);
    expect(isYueDeHe('乙', 9)).toBe(true);
    // 形讹字「巳」为地支，绝不与任何日干相等
    expect(isYueDeHe('巳', 3)).toBe(false);
    expect(isYueDeHe('辛', 3)).toBe(false);
  });
});

describe('B447: extractZeriFeatures 德/德合互斥去污染', () => {
  const mk = (bag: string) => ({
    auspiciousFactors: [bag],
    inauspiciousFactors: [] as string[],
    overallAnalysis: '',
  }) as never as Parameters<typeof extractZeriFeatures>[0];

  it('天德合日只推「天德合」，不再推「天德」', () => {
    const f = extractZeriFeatures(mk('天德合日'));
    expect(f).toContain('天德合');
    expect(f).not.toContain('天德');
  });

  it('天德日只推「天德」', () => {
    const f = extractZeriFeatures(mk('天德日'));
    expect(f).toContain('天德');
    expect(f).not.toContain('天德合');
  });

  it('月德/月德合同理互斥', () => {
    expect(extractZeriFeatures(mk('月德合日'))).not.toContain('月德');
    expect(extractZeriFeatures(mk('月德日'))).not.toContain('月德合');
  });

  it('天赦日/天乙贵人到日特征补全（B447 新增 LUCKY_STARS 项）', () => {
    expect(extractZeriFeatures(mk('天赦日'))).toContain('天赦');
    expect(extractZeriFeatures(mk('天乙贵人到日'))).toContain('天乙贵人');
  });
});

describe('B447: classic_rule_engine exact 精确匹配 + 考原规则接线', () => {
  const rule = (id: string) => zeriPassages.find((p) => p.id === id)?.rule;
  const evalOn = (features: string[]) =>
    evaluateClassicRules(zeriPassages as never, features).map((e) => e.passageId ?? '');

  it('exact 语义：特征「天德合」只触发 zr_ky_002，不误触发 zr_ky_001「天德」', () => {
    expect(rule('zr_ky_001')).toMatchObject({ exact: true, triggers: ['天德'] });
    const hits = evalOn(['天德合']);
    expect(hits).toContain('zr_ky_002');
    expect(hits).not.toContain('zr_ky_001');
  });

  it('天德日触发 zr_ky_001；天赦日触发 zr_xj_007；天乙贵人触发 zr_ky_009', () => {
    expect(evalOn(['天德'])).toContain('zr_ky_001');
    expect(evalOn(['天赦'])).toContain('zr_xj_007');
    expect(evalOn(['天乙贵人'])).toContain('zr_ky_009');
  });

  it('协纪意译天德/月德条（zr_xj_005/006）不设规则，避免与考原逐字条双重计分', () => {
    for (const id of ['zr_xj_005', 'zr_xj_006', 'zr_xj_011']) {
      expect(rule(id), `${id} 应无 rule（纯引文条）`).toBeUndefined();
    }
  });

  it('宽松匹配路径不受影响（无 exact 的既有规则仍可子串触发）', () => {
    // zr_ts_002 触发词「建日」，特征恰为「建日」→ 命中
    expect(evalOn(['建日'])).toContain('zr_ts_002');
  });
});

describe('B447: 考原逐字防回归（引用原文不变）', () => {
  it('天德合历例逐字仍在 zr_ky_002 条文中', () => {
    const p = zeriPassages.find((x) => x.id === 'zr_ky_002');
    expect(p?.text).toContain('正月壬三月丁四月丙六月己七月戊九月辛十月庚十二月乙');
    const p4 = zeriPassages.find((x) => x.id === 'zr_ky_004');
    expect(p4?.text).toContain('二六十月在巳');
  });

  it('语料原文锚定（xingli_kaoyuan.txt）', () => {
    const src = readFileSync(path.resolve(process.cwd(), 'docs/gj/txt/xingli_kaoyuan.txt'), 'utf-8')
      .replace(/[\r\n]/g, '');
    for (const id of ['zr_ky_001', 'zr_ky_002', 'zr_ky_004']) {
      const p = zeriPassages.find((x) => x.id === id);
      expect(p, id).toBeTruthy();
      const core = (p!.text.match(/[^\u25cb\u3002]{8,}/g) ?? []).slice(0, 1).join('');
      expect(src.includes(core), `${id} 核心句须锚定语料`).toBe(true);
    }
  });
});
