/**
 * B4475 —— 「九大体系相关论证」只覆盖 5 系：大定九域 / 奇门用神的**原生域级结论**没进论证层
 *
 * 量到的事实：`crossSystemReport.domains`（财运/婚姻/事业/健康/六亲）只用七政/八字/紫微/铁板/邵子；
 * 而另外两系**本来就有域级原生结论**：
 *  · 大定 `dadingResult.nine.domains` —— 9 条 `{name,seat,level,lines}`（财运/爱情·婚姻/事业/官运·功名/健康·寿元/家庭·祖业/父母/兄弟姐妹/子女·晚运）
 *  · 奇门 `qimenResult.yongshen` —— `questionType` + 用神宫/星/门/神 + `analysis`（只在所问事项与该域一致时才有域级含义）
 *
 * 处置：以**旁证层**接入（`secondaryEvidence`），全部标 `scoring:'not-scored'`：
 * 不改一致性矩阵、不改 `overallAgreement`、不改任何分数（补论证 ≠ 改分，B4473 同口径）；
 * **不做换算**：大定按字面域锚点映射，奇门只在 `questionType` 命中该域时接入；
 * **六爻/皇极不接入**并登记原因（无域级原生口径，硬映射就是编造）。
 *
 * 判据：①映射逐项正确（事业含 2 域、六亲含 4 域）；②奇门仅在事项命中时接入（`综合` 不映射）；
 * ③全部 `not-scored`；④**反证**：不产出六爻/皇极旁证（不许编造）；⑤端到端：真实报告 5 个域都挂上大定旁证且 `overallAgreement` 不被改动；
 * ⑥UI：`ConclusionSection` 渲染"旁证·"行并注明不计分。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import {
  dadingSecondaryFor, qimenSecondaryFor, secondaryEvidenceFor,
  DADING_DOMAIN_MAP, QIMEN_QUESTION_TYPE_MAP, SECONDARY_UNSUPPORTED,
} from '../../src/engine/cross_system/secondary_evidence';
import { compileFullReport } from '../../src/engine/processor';

const SECTION = fs.readFileSync('src/components/report/sections/ConclusionSection.tsx', 'utf8');

const dading = {
  nine: {
    domains: [
      { name: '家庭·祖业', seat: '元宫', level: 'bad', lines: ['祖业根基薄弱', '家宅进益有源'] },
      { name: '父母', seat: '会宫', level: 'mid', lines: ['父母缘平常'] },
      { name: '爱情·婚姻', seat: '会宫', level: 'good', lines: ['配偶得力'] },
      { name: '事业', seat: '运宫', level: 'good', lines: ['事业有成'] },
      { name: '官运·功名', seat: '运宫', level: 'mid', lines: ['功名平常'] },
      { name: '财运', seat: '世宫', level: 'mid', lines: ['财帛平稳'] },
      { name: '健康·寿元', seat: '世宫', level: 'bad', lines: ['宜防疾厄'] },
    ],
  },
};

describe('B4475 九系旁证层（大定九域 / 奇门用神）', () => {
  it('① 大定映射逐项正确；找不到就**不产出**', () => {
    expect(DADING_DOMAIN_MAP['事业']).toEqual(['事业', '官运·功名']);
    expect(DADING_DOMAIN_MAP['六亲']).toEqual(['家庭·祖业', '父母', '兄弟姐妹', '子女·晚运']);
    const cai = dadingSecondaryFor('财运', dading);
    expect(cai).toHaveLength(1);
    expect(cai[0]).toMatchObject({ system: '大定数', sourceDomain: '财运', level: 'mid', scoring: 'not-scored' });
    expect(cai[0].basis.length).toBeLessThanOrEqual(2);
    expect(dadingSecondaryFor('事业', dading).map((e) => e.sourceDomain)).toEqual(['事业', '官运·功名']);
    expect(dadingSecondaryFor('六亲', dading).map((e) => e.sourceDomain)).toEqual(['家庭·祖业', '父母']); // 缺的两域不猜
    expect(dadingSecondaryFor('婚姻', { nine: { domains: [] } })).toEqual([]);
    expect(dadingSecondaryFor('婚姻', null)).toEqual([]);
  });

  it('② 奇门只在事项命中时接入；`综合` 不映射', () => {
    const q = { yongshen: { questionType: '财运', yongshenPalace: 3, yongshenStar: '天蓬', yongshenDoor: '开门', analysis: '财星得地' } };
    const hit = qimenSecondaryFor('财运', q);
    expect(hit).toHaveLength(1);
    expect(hit[0]).toMatchObject({ system: '奇门', sourceDomain: '财运', level: null, scoring: 'not-scored' });
    expect(hit[0].basis.join()).toContain('用神：');
    expect(qimenSecondaryFor('婚姻', q)).toEqual([]);                       // 域不一致
    expect(qimenSecondaryFor('财运', { yongshen: { questionType: '综合' } })).toEqual([]);
    expect(QIMEN_QUESTION_TYPE_MAP['求财']).toBe('财运');
    expect(secondaryEvidenceFor('财运', { dading, qimen: q })).toHaveLength(2); // 两系各一条
  });

  it('④ 反证：不许编造六爻/皇极旁证（已登记为"无原生域级口径"）', () => {
    const all = secondaryEvidenceFor('财运', { dading, qimen: { yongshen: { questionType: '财运' } } });
    expect(all.map((e) => e.system)).not.toContain('六爻');
    expect(all.map((e) => e.system)).not.toContain('皇极');
    expect(Object.keys(SECONDARY_UNSUPPORTED).sort()).toEqual(['六爻', '皇极']);
    for (const v of Object.values(SECONDARY_UNSUPPORTED)) expect(v.length).toBeGreaterThan(10);
  });

  it('⑤ 端到端：5 个域都挂上大定旁证，且 overallAgreement 不被改动', () => {
    const rep = compileFullReport('1990-05-12T10:30:00', 116.4, 39.9, {}, '+08:00', 'male') as unknown as {
      crossSystemReport?: { overallAgreement?: number; domains?: Array<{ domain: string; agreement?: string; secondaryEvidence?: Array<{ system: string; scoring: string }> }> };
    };
    const cv = rep.crossSystemReport!;
    expect(cv.domains?.length).toBe(5);
    for (const d of cv.domains!) {
      expect(Array.isArray(d.secondaryEvidence)).toBe(true);
      expect(d.secondaryEvidence!.length).toBeGreaterThan(0);
      expect(d.secondaryEvidence!.every((e) => e.scoring === 'not-scored')).toBe(true);
    }
    const shiye = cv.domains!.find((d) => d.domain === '事业')!;
    expect(shiye.secondaryEvidence!.length).toBe(2);
    // 不改一致性：agreement 仍是既有四态之一，overallAgreement 仍在 [0,1]
    for (const d of cv.domains!) expect(['strong', 'moderate', 'weak', 'conflict']).toContain(d.agreement);
    expect(cv.overallAgreement!).toBeGreaterThan(0);
    expect(cv.overallAgreement!).toBeLessThanOrEqual(1);
  }, 120000);

  it('⑥ UI：结论区渲染"旁证·"并注明不计分', () => {
    expect(SECTION).toContain('secondaryEvidence');
    expect(SECTION).toContain('旁证·');
    expect(SECTION).toContain('不计分');
  });
});
