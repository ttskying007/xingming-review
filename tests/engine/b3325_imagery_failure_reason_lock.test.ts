import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildYinDataCompleteness } from '../../src/components/panels/yin/yin_data_completeness.ts';

/**
 * B3325 — 影像完整性「失败原因细分」（B3322 登记差距闭环）
 *
 * B3322 的文案是「范围内无水体，或影像分析未取到」——两种可能并列，用户无法判断该等数据
 * 还是该重试。本轮由 imagery_client 记录最近一次失败原因（401/5xx/timeout/network/not_ok），
 * 经 useYinAnalysis → 面板 → 完整性纯函数透传，按原因给出可执行提示。
 */

const baseMissing = {
  dragonVeins: [{}], waterFeatureCount: 3,
  osmWaterData: [{}], osmRoadData: [{}], osmBridgesData: [{}], osmTowersData: [{}],
  osmRailwaysData: [{}], osmBuildingsData: [{}],
  fourSymbolsData: {}, mingTangData: {},
  ancientCriteria: { dragon: { references: [{}] }, sand: { references: [{}] }, water: { references: [{}] }, xue: { references: [{}] }, facing: { references: [{}] } },
  dragonClassificationData: {},
  buildingCoverageCross: null, satelliteWaterEdge: null, satelliteBuiltUp: null, satelliteShorelineShape: null,
};

describe('B3325 影像失败原因细分', () => {
  it('锁1：401 → 「鉴权失败（401）——请重新登录后重试」', () => {
    const out = buildYinDataCompleteness({ ...baseMissing, imageryFailure: 'http_401' } as never);
    expect(out).toHaveLength(4);
    expect(out.join('|')).toContain('鉴权失败（401）');
    expect(out.join('|')).toContain('请重新登录后重试');
  });

  it('锁2：超时 → 「超时（60s）——可缩小范围后重试」；网络 → 「网络失败」', () => {
    const t = buildYinDataCompleteness({ ...baseMissing, imageryFailure: 'timeout' } as never).join('|');
    expect(t).toContain('超时（60s）');
    expect(t).toContain('缩小范围后重试');
    const n = buildYinDataCompleteness({ ...baseMissing, imageryFailure: 'network' } as never).join('|');
    expect(n).toContain('网络失败——检查连接后重试');
  });

  it('锁3：无失败原因 → 维持原并列文案（不臆断）', () => {
    const out = buildYinDataCompleteness({ ...baseMissing } as never).join('|');
    expect(out).toContain('范围内无水体，或影像分析未取到');
    expect(out).not.toContain('重试');
  });

  it('锁4：有影像数据时不输出影像四项（不论失败原因）', () => {
    const out = buildYinDataCompleteness({
      ...baseMissing,
      buildingCoverageCross: { status: 'confirm' }, satelliteWaterEdge: {}, satelliteBuiltUp: {}, satelliteShorelineShape: {},
      imageryFailure: 'http_401',
    } as never);
    expect(out).toHaveLength(0);
  });

  it('锁5：接线锚——client 记录 / hook 状态 / 面板透传', () => {
    const client = readFileSync(join(__dirname, '../../src/engine/fengshui/yin/imagery_client.ts'), 'utf-8');
    expect(client).toContain('export type ImageryFailureReason');
    expect(client).toContain('export function getLastImageryFailure');
    expect(client).toContain("res.status === 401 ? 'http_401'");
    expect(client).toContain("'AbortError' ? 'timeout' : 'network'");
    const hook = readFileSync(join(__dirname, '../../src/components/panels/yin/useYinAnalysis.ts'), 'utf-8');
    expect(hook).toContain('const [imageryFailure, setImageryFailure]');
    expect(hook).toContain('imageryFailure, setReport');
    const panel = readFileSync(join(__dirname, '../../src/components/panels/FengshuiYinPanel.tsx'), 'utf-8');
    expect(panel).toContain('imageryFailure={imageryFailure}');
    const results = readFileSync(join(__dirname, '../../src/components/panels/yin/YinResultsPanel.tsx'), 'utf-8');
    expect(results).toContain('imageryFailure,');
  });
});
