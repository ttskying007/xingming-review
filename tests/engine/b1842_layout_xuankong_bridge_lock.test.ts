// ===================================================================
// B1842（三百九十六）锁测试：居家/门店布局引擎接入真玄空飞星数据
// 缺陷：FengshuiHomeLayoutPanel / FengshuiStoreLayoutPanel 恒传
// 空壳 mockReport 给 designResidentialLayout / designShopLayout
// → extractPalaceStars(report) 零产出 → 星{N}_palace{M} token、
// computeEnergyDistribution 玄空输入从未生效（B1394 修的契约形
// 状无真实数据流过）。
// 修复：两面板改从 report_data_bridge.yangReport 取真阳宅报告
// （useYangHouse 分析完成后写入），无数据时保留空壳兜底。
// ===================================================================
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { designResidentialLayout } from '../../src/engine/fengshui/yang/residential_layout_engine.ts';
import { designShopLayout } from '../../src/engine/fengshui/yang/shop_layout_engine.ts';

const ROOT = resolve(__dirname, '../..');
const homeSrc = readFileSync(resolve(ROOT, 'src/components/panels/FengshuiHomeLayoutPanel.tsx'), 'utf-8');
const storeSrc = readFileSync(resolve(ROOT, 'src/components/panels/FengshuiStoreLayoutPanel.tsx'), 'utf-8');

/** 构造含 xuankong schoolResults 的真报告形状（B1394 契约） */
function makeXuankongReport() {
  const palaces = Array.from({ length: 9 }, (_, i) => ({
    position: i + 1,
    direction: ['北', '东北', '东', '东南', '南', '西南', '西', '西北', '中'][i],
    mountainStar: (i % 9) + 1,
    facingStar: ((i + 2) % 9) + 1,
    periodStar: 4,
  }));
  return {
    schoolResults: [
      { school: 'xuankong', schoolName: '玄空飞星', score: 80, details: { flyingStars: { palaces } }, auspicious: [], inauspicious: [], recommendations: [] },
    ],
    summary: { overallScore: 80, recommendations: [] },
  };
}

describe('B1842 面板接线锁（源码断言）', () => {
  it('1.1 居家布局面板从 report_data_bridge 取真报告', () => {
    expect(homeSrc).toContain("import { getReportBridge } from '../../utils/report_data_bridge'");
    expect(homeSrc).toContain('getReportBridge().yangReport');
    expect(homeSrc).toMatch(/bridgeReport\?\.schoolResults\?\.length/);
  });

  it('1.2 门店布局面板同修', () => {
    expect(storeSrc).toContain("import { getReportBridge } from '../../utils/report_data_bridge'");
    expect(storeSrc).toContain('getReportBridge().yangReport');
    expect(storeSrc).toMatch(/bridgeReport\?\.schoolResults\?\.length/);
  });

  it('1.3 空壳兜底保留（bridge 无数据时不崩）', () => {
    expect(homeSrc).toContain("results: [], summary: { overallScore: 0, recommendations: [] }");
    expect(storeSrc).toContain("results: [], summary: { overallScore: 0, recommendations: [] }");
  });
});

describe('B1842 引擎行为锁（真玄空报告 vs 空壳）', () => {
  const baseInput = {
    floorPlan: {
      id: 'fp-b1842', name: 'B1842探针户型',
      rooms: [], doors: [],
      dimensions: { width: 10, height: 12 },
      orientation: 180,
      furniture: [],
    } as any,
    sitting: '子', facing: '午',
    moveInYear: 2024, ownerBirthYear: 1984, ownerGender: 'male',
    favorableElements: [] as string[],
  } as any;

  it('2.1 空壳报告不抛错（降级路径稳定）', () => {
    const mock = { results: [], summary: { overallScore: 0, recommendations: [] } } as any;
    const r = designResidentialLayout(baseInput, mock);
    expect(r).toBeTruthy();
    expect(r.overallScore).toBeGreaterThanOrEqual(0);
  });

  it('2.2 真玄空报告可被引擎消费（palaceStars 提取不抛错）', () => {
    const r = designResidentialLayout(baseInput, makeXuankongReport() as any);
    expect(r).toBeTruthy();
    expect(typeof r.overallScore).toBe('number');
  });

  it('2.3 门店引擎同路径', () => {
    const shopInput = { businessType: '餐饮', ...baseInput } as any;
    const mock = { results: [], summary: { overallScore: 0, recommendations: [] } } as any;
    const r = designShopLayout(shopInput, mock);
    expect(r).toBeTruthy();
    expect(r.cashRegister).toBeTruthy();
    const r2 = designShopLayout(shopInput, makeXuankongReport() as any);
    expect(r2).toBeTruthy();
    expect(r2.cashRegister).toBeTruthy();
  });

  it('2.4 洛书九宫 id 判定门向逻辑稳定（palaceId 域 1-9）', () => {
    const shopInput = { businessType: '零售', ...baseInput } as any;
    const r = designShopLayout(shopInput, makeXuankongReport() as any);
    expect(r.cashRegister.palaceId).toBeGreaterThanOrEqual(1);
    expect(r.cashRegister.palaceId).toBeLessThanOrEqual(9);
    if ((r.altar as any)?.palaceId != null) {
      expect(r.altar.palaceId).toBeGreaterThanOrEqual(1);
      expect(r.altar.palaceId).toBeLessThanOrEqual(9);
    }
  });
});
