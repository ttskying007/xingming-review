/**
 * B949 永久测试：紫微四化表 完整性 + 版本一致性（准确性审计）
 *
 * 一、**表格勘验**（三版本 × 10 干 × 4 化）
 *   - 完整性：10 干齐备、每干 4 化非空且互不重复、星名合法（16 个合法星名）。
 *   - **古籍对拍（关键）**：《紫微斗数全书·安星诀》四化诀
 *     「戊贪月弼机为主，己武贪梁曲最平，庚日武阴同为首，辛巨阳曲昌至临，
 *       壬梁紫府武宿是，癸破巨阴贪狼停」（另甲乙丙丁见同书 mnemonics
 *       「甲廉破武阳／乙机梁紫阴／丙同机昌廉／丁阴同机巨」）
 *     → **默认表（北派）逐干一致 ✓**（默认口径为古籍级正确）。
 *   - 三版本差异集中于**戊科 / 庚科 / 壬科**（中州派：戊科太阳、庚科天府；钦天门：壬科左辅）
 *     —— 各派系通行变体，按 B519 版本标注保留。
 *
 * 二、**版本一致性缺陷（本批修复）**：分析模块曾硬编码 `SIHUA_TABLE`（= 北派别名），
 *     在 `sihuaVersion = zhongzhou | qintian` 配置下产出**错版四化**：
 *       - `ziwei_dayun_enhanced.ts` 三处（detectKeyYearTags / analyzeLiunianDetails /
 *         evaluateDayunPatterns）→ 改为 `getSihuaTable(chart.sihuaVersion)`（缺项回退北派）
 *       - `ziwei_yearly_strength.ts` buildNatalMap（注释自称「复用北派」）→ 同上
 *     另清理 `ziwei_dayun_report.ts` 未使用的 SIHUA_TABLE 导入。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  SIHUA_TABLE,
  SIHUA_TABLE_BEIPAI,
  SIHUA_TABLE_ZHONGZHOU,
  SIHUA_TABLE_QINTIAN,
  getSihuaTable,
} from '../../src/engine/ziwei/ziwei_stars.ts';
import { TIANGAN } from '../../src/engine/constants.ts';

const TABLES: Array<[string, Record<string, { lu: string; quan: string; ke: string; ji: string }>]> = [
  ['北派', SIHUA_TABLE_BEIPAI],
  ['中州派', SIHUA_TABLE_ZHONGZHOU],
  ['钦天门', SIHUA_TABLE_QINTIAN],
];

/** 《紫微斗数全书·安星诀》四化诀逐干表（禄/权/科/忌） */
const GUJI_TABLE: Record<string, [string, string, string, string]> = {
  甲: ['廉贞', '破军', '武曲', '太阳'],
  乙: ['天机', '天梁', '紫微', '太阴'],
  丙: ['天同', '天机', '文昌', '廉贞'],
  丁: ['太阴', '天同', '天机', '巨门'],
  戊: ['贪狼', '太阴', '右弼', '天机'],   // 戊贪月弼机
  己: ['武曲', '贪狼', '天梁', '文曲'],   // 己武贪梁曲
  庚: ['太阳', '武曲', '太阴', '天同'],   // 庚日武阴同
  辛: ['巨门', '太阳', '文曲', '文昌'],   // 辛巨阳曲昌
  壬: ['天梁', '紫微', '天府', '武曲'],   // 壬梁紫府武
  癸: ['破军', '巨门', '太阴', '贪狼'],   // 癸破巨阴贪
};

describe('B949 紫微四化表 完整性 + 古籍对拍', () => {
  it('三版本均 10 干 × 4 化齐备、同干四化不重复', () => {
    for (const [name, t] of TABLES) {
      expect(Object.keys(t).sort(), `${name} 干数`).toEqual([...TIANGAN].sort());
      for (const g of TIANGAN) {
        const v = t[g];
        expect(v, `${name} ${g} 缺失`).toBeTruthy();
        const arr = [v.lu, v.quan, v.ke, v.ji];
        expect(arr.every((x) => !!x), `${name} ${g} 有空值`).toBe(true);
        expect(new Set(arr).size, `${name} ${g} 四化重复：${arr.join(',')}`).toBe(4);
      }
    }
  });

  it('默认表（北派）与《紫微斗数全书·安星诀》四化诀**逐干一致**', () => {
    for (const g of TIANGAN) {
      const v = SIHUA_TABLE_BEIPAI[g];
      const expected = GUJI_TABLE[g];
      expect([v.lu, v.quan, v.ke, v.ji], `${g}干四化与古籍不符`).toEqual(expected);
    }
  });

  it('默认导出即北派（古籍口径）且 getSihuaTable 分派正确', () => {
    expect(SIHUA_TABLE).toBe(SIHUA_TABLE_BEIPAI);
    expect(getSihuaTable('beipai')).toBe(SIHUA_TABLE_BEIPAI);
    expect(getSihuaTable('zhongzhou')).toBe(SIHUA_TABLE_ZHONGZHOU);
    expect(getSihuaTable('qintian')).toBe(SIHUA_TABLE_QINTIAN);
    expect(getSihuaTable()).toBe(SIHUA_TABLE_BEIPAI); // 缺省北派
  });

  it('版本差异仅在 戊科/庚科/壬科（各派通行变体，B519 标注保留）', () => {
    const diffs: string[] = [];
    for (const g of TIANGAN) {
      const uniq = new Set(TABLES.map(([, t]) => [t[g].lu, t[g].quan, t[g].ke, t[g].ji].join('|')));
      if (uniq.size > 1) diffs.push(g);
    }
    expect(diffs.sort()).toEqual(['戊', '庚', '壬'].sort());
    // 具体差异（防未来误改）
    expect(SIHUA_TABLE_ZHONGZHOU['戊'].ke).toBe('太阳');
    expect(SIHUA_TABLE_BEIPAI['戊'].ke).toBe('右弼');
    expect(SIHUA_TABLE_ZHONGZHOU['庚'].ke).toBe('天府');
    expect(SIHUA_TABLE_BEIPAI['庚'].ke).toBe('太阴');
    expect(SIHUA_TABLE_QINTIAN['壬'].ke).toBe('左辅');
    expect(SIHUA_TABLE_BEIPAI['壬'].ke).toBe('天府');
  });
});

describe('B949 四化版本一致性（分析模块不得硬编码北派）', () => {
  const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

  it('ziwei_dayun_enhanced 三处已版本感知', () => {
    const s = read('src/engine/ziwei/ziwei_dayun_enhanced.ts');
    expect(s).toContain('getSihuaTable(chart.sihuaVersion)');
    // 三处调用点（两处 liunianSihua + 一处 liunianSihuaRaw 表）
    expect((s.match(/getSihuaTable\(chart\.sihuaVersion\)/g) ?? []).length).toBeGreaterThanOrEqual(3);
    expect(s).not.toMatch(/const liunianSihua = SIHUA_TABLE\[/);
  });

  it('ziwei_yearly_strength.buildNatalMap 已版本感知', () => {
    const s = read('src/engine/ziwei/ziwei_yearly_strength.ts');
    expect(s).toContain('getSihuaTable(chart.sihuaVersion)');
    expect(s).not.toContain('const t = SIHUA_TABLE[gan]');
  });

  it('全局扫描：分析模块不得以 SIHUA_TABLE[…] 直接取表（engine 主入口例外：版本感知+回退）', () => {
    const files = [
      'src/engine/ziwei/ziwei_dayun_enhanced.ts',
      'src/engine/ziwei/ziwei_yearly_strength.ts',
      'src/engine/ziwei/ziwei_flying_star.ts',
      'src/engine/ziwei/ziwei_engine.ts',
    ];
    for (const f of files) {
      const s = read(f);
      const bare = [...s.matchAll(/=\s*SIHUA_TABLE\[/g)];
      expect(bare.length, `${f} 存在硬编码北派取表`).toBe(0);
    }
  });

  it('ziwei_dayun_report 未使用导入已清理', () => {
    const s = read('src/engine/ziwei/ziwei_dayun_report.ts');
    expect(s.includes('SIHUA_TABLE')).toBe(false);
  });
});
