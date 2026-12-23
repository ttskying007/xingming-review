/**
 * fix5（#5/#6）防回归测试
 *
 * #5 皇极古籍接线：extractHuangjiFeatures 特征提取 + huangji_passages 规则挂载
 *    经 classic_rule_engine 真实触发（剥复警示/消长/元会运世引文）。
 * #6 太阳制煞：太阳黄经→节气→到山查表 + 四格判定（本宫到方/对照/三方/四正）。
 */
import { describe, it, expect } from 'vitest';
import type { HuangjiResult } from '../../src/engine/huangji/huangji_engine';
import {
  extractHuangjiFeatures,
  evaluateHuangjiClassics,
} from '../../src/engine/huangji/huangji_classic_link';
import huangjiPassages from '../../src/engine/classics/huangji_passages';
import {
  getSolarLongitude,
  getSolarTerm,
  getSunMountain,
  evaluateTaiyangZhisha,
} from '../../src/engine/fengshui/taiyang_zhisha';

/** 构造最小 HuangjiResult 片段（仅接线模块读取的字段） */
function makeResult(partial: Partial<HuangjiResult>): HuangjiResult {
  return {
    natalGua: '乾为天',
    annualGua: '坤为地',
    guaSequence: 1,
    upperTrigram: '乾',
    lowerTrigram: '乾',
    bianYao: 3,
    bianYaoEffect: 0,
    guaEnergy: 50,
    direction: '南',
    finalScore: 60,
    yearlyScores: [],
    score: 60,
    ...partial,
  } as HuangjiResult;
}

describe('#5 皇极古籍接线（huangji_classic_link）', () => {
  it('条文库已挂载规则（W5.2 接线不为空）', () => {
    const withRule = huangjiPassages.filter(p => p.rule);
    expect(withRule.length).toBeGreaterThanOrEqual(4);
    expect(withRule.map(p => p.id)).toContain('hj_xt_013');
  });

  it('特征提取：剥复/夬姤/上下卦/变爻/元会运世/消长/卦变', () => {
    const feats = extractHuangjiFeatures(makeResult({
      natalGua: '山地剥',
      annualGua: '天风姤',
      cosmicCycle: { yuan: 1, hui: 7, yun: 180, shi: 2160, yunInHui: 1, shiInYun: 1, yearInShi: 1 },
      annualYinyang: {
        hexagram: '天风姤', hexagramNumber: 44, yinPower: 20, yangPower: 80,
        balance: '阳极转阴', season: '夏至', phase: '收',
        yangYaoCount: 5, yinYaoCount: 1, description: '',
      },
      guaBian: {} as HuangjiResult['guaBian'],
    }));
    expect(feats).toContain('剥复');
    expect(feats).toContain('夬姤');
    expect(feats).toContain('上卦乾');
    expect(feats).toContain('变爻3');
    expect(feats).toContain('元会运世');
    expect(feats).toContain('阳极转阴');
    expect(feats).toContain('消长');
    expect(feats).toContain('卦变');
  });

  it('端到端：剥复夬姤触发 hj_xt_013 扣分警示', () => {
    const { evidences, netAdjustment } = evaluateHuangjiClassics(makeResult({
      natalGua: '山地剥',
      annualGua: '泽天夬',
    }));
    const hit = evidences.find(e => e.passageId === 'hj_xt_013');
    expect(hit).toBeDefined();
    expect(hit!.scoreDelta).toBeLessThan(0);
    expect(netAdjustment).toBeLessThan(0);
  });

  it('端到端：元会运世产出零分引文型证据（hj_xs_006）', () => {
    const { evidences } = evaluateHuangjiClassics(makeResult({
      cosmicCycle: { yuan: 1, hui: 7, yun: 180, shi: 2160, yunInHui: 1, shiInYun: 1, yearInShi: 1 },
    }));
    const hit = evidences.find(e => e.passageId === 'hj_xs_006');
    expect(hit).toBeDefined();
    expect(hit!.scoreDelta).toBe(0);
  });

  it('无特殊卦象时不误触发剥复规则', () => {
    const { evidences } = evaluateHuangjiClassics(makeResult({
      natalGua: '乾为天',
      annualGua: '坤为地',
    }));
    expect(evidences.find(e => e.passageId === 'hj_xt_013')).toBeUndefined();
  });
});

describe('#6 太阳制煞（taiyang_zhisha）', () => {
  it('太阳黄经：冬至前后约 270°，夏至前后约 90°', () => {
    // UTC 正午取样避开时区边界
    const winter = getSolarLongitude(new Date(Date.UTC(2026, 11, 22, 12)));
    const summer = getSolarLongitude(new Date(Date.UTC(2026, 5, 21, 12)));
    expect(Math.abs(winter - 270)).toBeLessThan(1.5);
    expect(Math.abs(summer - 90)).toBeLessThan(1.5);
  });

  it('黄经→节气：0°春分 / 270°冬至 / 315°立春', () => {
    expect(getSolarTerm(0.5)).toBe('春分');
    expect(getSolarTerm(271)).toBe('冬至');
    expect(getSolarTerm(316)).toBe('立春');
  });

  it('节气→到山：环表与二十四山壬起对齐', () => {
    expect(getSunMountain('雨水')).toBe('壬');
    expect(getSunMountain('冬至')).toBe('巽');
    expect(getSunMountain('大寒')).toBe('巳');
    expect(getSunMountain('不存在')).toBeNull();
  });

  it('四格判定：本宫到方最吉、对照次之、三方又次之、四正可用', () => {
    // 2026-01-08 处于小寒气内（黄经约 287°）→ 太阳到亥山
    const date = new Date(2026, 0, 8, 10);
    const term = getSolarTerm(getSolarLongitude(date));
    expect(term).toBe('小寒');
    const sun = getSunMountain(term)!;
    expect(sun).toBe('亥');

    const benGong = evaluateTaiyangZhisha(date, '亥');       // 同宫
    expect(benGong.grade).toBe('本宫到方');
    expect(benGong.bonus).toBe(8);

    const duiZhao = evaluateTaiyangZhisha(date, '巳');       // 对宫(+12)
    expect(duiZhao.grade).toBe('对照');
    expect(duiZhao.bonus).toBe(5);

    const sanFang = evaluateTaiyangZhisha(date, '卯');       // 三合(±8)
    expect(sanFang.grade).toBe('三方');

    const siZheng = evaluateTaiyangZhisha(date, '寅');       // 四正(±6)
    expect(siZheng.grade).toBe('四正');

    const wuGuan = evaluateTaiyangZhisha(date, '子');        // 无关
    expect(wuGuan.grade).toBe('无关');
    expect(wuGuan.bonus).toBe(0);
    expect(wuGuan.analysis).toContain('小寒');
  });

  it('评估结果为确定性输出（同输入同结果）', () => {
    const a = evaluateTaiyangZhisha(new Date(2026, 7, 8, 10), '子');
    const b = evaluateTaiyangZhisha(new Date(2026, 7, 8, 10), '子');
    expect(a).toEqual(b);
  });
});
