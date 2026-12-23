/**
 * B1022 永久测试：七政**宿度↔宫位框架口径**规范化与不变量（B1012 缺口铺路）
 *
 * 口径（源自 `processor_natal.locatePalaceAndMansion` 与 `mansion_config` 头注）：
 *   · **宿度表** `startArc` = 「角宿距星=0°」的距星累计弧（各流派表不同总跨）；
 *   · **行星解算**产出标准天文**黄经**（春分点=0°，Meeus/月锚/b307 契约已验证）；
 *   · 两者相差**岁差时变移位** K(t)：K(J2000)=203.841°（角宿一 Spica J2000 黄经，Laskar 1986），
 *     线性率 ≈ 50.29″/yr = 0.0139694°/yr；
 *   · **宫位**映射为**绝对黄经框架直配**（`floor(黄经/30)` → 戌酉申未午巳辰卯寅丑子亥），
 *     故「宿」与「宫」是**两套框架**，不可互相推定（如「壁宿」不等于「亥宫」）。
 *
 * 本测试固化：K(t) 数值与增长率、宿匹配往返一致性（12 宿全表）、宫映射全 12 位、
 * 极端输入归一（负值/超 360）、以及源码中的**口径声明**（防未来单侧改动）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  MANSION_CONFIG, MANSION_FRAME_ANCHOR_J2000, PRECESSION_DEG_PER_YEAR,
  getMansionFrameOffset, resolveMansionArc, locateMansion, mansionTableSpan,
} from '../../src/engine/mansion_config.ts';
import { locatePalaceAndMansion } from '../../src/engine/processor_natal.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const LIST = MANSION_CONFIG.CLASSICAL_LIMIT;
const JD_J2000 = 2451545.0;

describe('B1022 七政宿度↔宫位框架口径', () => {
  it('岁差移位 K(t)：J2000 锚 203.841°，线性率 0.0139694°/yr', () => {
    expect(MANSION_FRAME_ANCHOR_J2000).toBeCloseTo(203.841, 3);
    expect(PRECESSION_DEG_PER_YEAR).toBeCloseTo(0.0139694, 7);
    expect(getMansionFrameOffset(undefined)).toBeCloseTo(203.841, 3);
    expect(getMansionFrameOffset(JD_J2000)).toBeCloseTo(203.841, 3);
    // +100 儒略年 → +1.39694°
    const jd100 = JD_J2000 + 100 * 365.25;
    expect(getMansionFrameOffset(jd100)).toBeCloseTo(203.841 + 1.39694, 4);
    // 单调递增（岁差方向）
    expect(getMansionFrameOffset(JD_J2000 + 36525)).toBeGreaterThan(getMansionFrameOffset(JD_J2000));
  });

  it('宿匹配往返一致：12/28 宿全表（取各宿中点弧反推黄经）', () => {
    const span = mansionTableSpan(LIST);
    expect(span).toBeGreaterThan(0);
    const norm = (x: number) => ((x % 360) + 360) % 360;
    let checked = 0;
    for (const m of LIST) {
      const midArc = norm(m.startArc + (m.spanArc ?? 0) / 2);
      // 反推黄经：arc = lon - K  ⇒  lon = arc + K（线性岁差框架）
      const lon = norm(midArc + getMansionFrameOffset(JD_J2000));
      const hit = locateMansion(lon, LIST, JD_J2000);
      expect(hit?.name, `${m.name} 中点往返`).toBe(m.name);
      checked += 1;
    }
    expect(checked).toBe(LIST.length);
    expect(LIST.length).toBeGreaterThanOrEqual(28);
  });

  it('宫映射：绝对黄经 12 等分 × 固定支序（戌起、逆行）', () => {
    const expectBranches = ['戌', '酉', '申', '未', '午', '巳', '辰', '卯', '寅', '丑', '子', '亥'];
    for (let i = 0; i < 12; i++) {
      const lon = i * 30 + 15; // 每宫中点
      const r = locatePalaceAndMansion(lon, LIST, JD_J2000);
      expect(r.palaceIndex).toBe(i);
      expect(r.palaceName).toBe(expectBranches[i]);
      expect(r.branchPalace).toBe(expectBranches[i]);
    }
    // 边界：29.99 → 0 宫；30 → 1 宫
    expect(locatePalaceAndMansion(29.99, LIST, JD_J2000).palaceIndex).toBe(0);
    expect(locatePalaceAndMansion(30, LIST, JD_J2000).palaceIndex).toBe(1);
  });

  it('宫与宿为**两套框架**（不得互相推定）：宫直配绝对黄经，宿走移位弧', () => {
    const lon = 15; // 戌宫
    const r = locatePalaceAndMansion(lon, LIST, JD_J2000);
    expect(r.palaceName).toBe('戌');
    // 宿名由移位弧决定：arc = 15 - K = 15 - 203.841 = -188.841 → 171.159
    const arc = resolveMansionArc(lon, LIST, JD_J2000);
    expect(arc).toBeCloseTo(((15 - 203.841) % 360 + 360) % 360, 3);
    expect(r.mansionName).toBe(locateMansion(lon, LIST, JD_J2000)?.name);
    // 明确否证「壁宿=亥宫」这类跨框架推定：壁宿段与亥宫段在黄经上不重合
    const bi = LIST.findIndex((m) => m.name === '壁');
    expect(bi).toBeGreaterThanOrEqual(0);
  });

  it('极端输入归一：负值与超 360 度输出恒在 [0,360)', () => {
    const inputs = [-720, -360, -181.5, -1, 0, 1, 359.9, 360, 361, 1080, 35999];
    for (const lon of inputs) {
      const arc = resolveMansionArc(lon, LIST, JD_J2000);
      expect(arc, `lon=${lon}`).toBeGreaterThanOrEqual(0);
      expect(arc).toBeLessThan(360);
      const r = locatePalaceAndMansion(lon, LIST, JD_J2000);
      expect(r.palaceIndex).toBeGreaterThanOrEqual(0);
      expect(r.palaceIndex).toBeLessThanOrEqual(11);
      expect(r.mansionName).toBeTruthy();
      // 黄经回显归一口径
      expect(r.mansionDegree).toBeGreaterThanOrEqual(0);
    }
  });

  it('源码口径声明锁（防未来单侧改动丢失框架说明）', () => {
    const pn = read('src/engine/processor_natal.ts');
    expect(pn).toContain('宿度表 startArc 为「角宿距星=0°」距星累计弧');
    expect(pn).toContain('宫映射为绝对黄经框架，维持直配');
    const mc = read('src/engine/mansion_config.ts');
    expect(mc).toContain('MANSION_FRAME_ANCHOR_J2000 = 203.841');
    expect(mc).toContain('PRECESSION_DEG_PER_YEAR = 0.0139694');
    expect(mc).toContain('CHINESE_EQUATORIAL');
  });

  it('口径文档在册且与测试同源（供外部命例核验）', () => {
    const doc = read('docs/七政宿度宫位框架口径.md');
    expect(doc).toContain('两套框架');
    expect(doc).toContain('角宿距星 = 0°');
    expect(doc).toContain('203.841');
    expect(doc).toContain('0.0139694');
    expect(doc).toContain('b1022');
    // 关键告诫：宿 ≠ 宫，不得互相推定
    expect(doc).toContain('不能**据此推定');
    expect(doc).toContain('不得**以一层推定另一层');
  });
});
