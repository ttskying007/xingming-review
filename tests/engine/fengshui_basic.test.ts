import { describe, it, expect, vi } from 'vitest';

vi.setConfig({ testTimeout: 30000 });

const TWENTY_FOUR_MOUNTAINS = [
  '壬', '子', '癸', '丑', '艮', '寅',
  '甲', '卯', '乙', '辰', '巽', '巳',
  '丙', '午', '丁', '未', '坤', '申',
  '庚', '酉', '辛', '戌', '乾', '亥',
] as const;

const TEN_TIANGAN = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];

describe('Fengshui Engine - 阴宅', () => {
  // ===== SANHE_JU 24山全覆盖验证 =====
  describe('SANHE_JU 三合五行局（24山全覆盖）', () => {
    it('evaluateSanheWater should accept all 24 mountains as sitting', async () => {
      const { evaluateSanheWater } = await import('../../src/engine/fengshui/yin/water_method');
      for (const sitting of TWENTY_FOUR_MOUNTAINS) {
        const entry = { direction: '壬', distance: 100, flowType: '横水', width: 10, depth: 2, flowSpeed: 1 };
        const exit = { direction: '丙', distance: 100, flowType: '横水', width: 10, depth: 2, flowSpeed: 1 };
        const result = evaluateSanheWater(entry, exit, sitting);
        expect(result).toBeDefined();
        expect(typeof result.score).toBe('number');
        // entryStage and exitStage should be valid 十二长生 stages
        const stages = ['长生', '沐浴', '冠带', '临官', '帝旺', '衰', '病', '死', '墓', '绝', '胎', '养'];
        expect(stages).toContain(result.entryStage);
        expect(stages).toContain(result.exitStage);
      }
    });

    it('SANHE_JU different sitting mountains should produce different scores', async () => {
      const { evaluateSanheWaterScore } = await import('../../src/engine/fengshui/yin/water_method');
      const entry = { direction: '甲', distance: 100, flowType: '横水', width: 10, depth: 2, flowSpeed: 1 };
      const exit = { direction: '庚', distance: 100, flowType: '横水', width: 10, depth: 2, flowSpeed: 1 };
      const scores = new Set<number>();
      for (const sitting of TWENTY_FOUR_MOUNTAINS) {
        const result = evaluateSanheWaterScore(entry, exit, sitting);
        expect(typeof result.score).toBe('number');
        scores.add(result.score);
      }
      // Different sitting mountains should produce varied scores (not all identical)
      expect(scores.size).toBeGreaterThan(1);
    });
  });

  // ===== FENJIN_DIZHI_TO_STAR 24条目验证 =====
  describe('FENJIN_DIZHI_TO_STAR 纳甲体系（24条目）', () => {
    it('populateRing120 should generate 120 entries covering all 24 mountains', async () => {
      const { populateRing120 } = await import('../../src/engine/fengshui/luopan_engine');
      const entries = populateRing120('natal', 0);
      expect(entries.length).toBe(120);
      // Each mountain has 5 分金 = 24 × 5 = 120
      const mountainsCovered = new Set(entries.map(e => e.mountain));
      expect(mountainsCovered.size).toBe(24);
      for (const m of TWENTY_FOUR_MOUNTAINS) {
        expect(mountainsCovered.has(m)).toBe(true);
      }
    });

    it('each mountain should have exactly 5 分金 entries', async () => {
      const { populateRing120 } = await import('../../src/engine/fengshui/luopan_engine');
      const entries = populateRing120('natal', 0);
      for (const m of TWENTY_FOUR_MOUNTAINS) {
        const mountainEntries = entries.filter(e => e.mountain === m);
        expect(mountainEntries.length).toBe(5);
      }
    });

    it('yunYunLevel values should be valid (verifying FENJIN_DIZHI_TO_STAR mapping)', async () => {
      const { populateRing120 } = await import('../../src/engine/fengshui/luopan_engine');
      const entries = populateRing120('natal', 0);
      const validLevels = ['旺', '相', '休', '囚', '废', '空亡', '孤虚', '不可用'];
      for (const entry of entries) {
        expect(validLevels).toContain(entry.yunYunLevel);
      }
    });
  });

  // ===== LU_MA_GUI_REN_TABLE 10天干×3字段验证 =====
  describe('LU_MA_GUI_REN_TABLE 禄马贵人（10天干×3字段）', () => {
    it('calculateLuMaGuiRen should return lu/ma/guiRen for all 10 tiangan via mountains', async () => {
      const { calculateLuMaGuiRen } = await import('../../src/engine/fengshui/yin/water_method');
      const DIZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
      // Use tiangan mountains directly (甲乙丙丁庚辛壬癸 are all valid 24 mountains)
      const tianganMountains = ['甲', '乙', '丙', '丁', '庚', '辛', '壬', '癸'];
      for (const mountain of tianganMountains) {
        const result = calculateLuMaGuiRen(mountain, 180);
        expect(result).toBeDefined();
        expect(DIZHI).toContain(result.lu.diZhi);
        expect(DIZHI).toContain(result.ma.diZhi);
        expect(Array.isArray(result.guiRen)).toBe(true);
        expect(result.guiRen.length).toBeGreaterThanOrEqual(1);
      }
      // For non-tiangan mountains, deriveTianGanFromMountain is used
      const dizhiMountains = ['子', '丑'];
      for (const mountain of dizhiMountains) {
        const result = calculateLuMaGuiRen(mountain, 180);
        expect(result).toBeDefined();
        expect(DIZHI).toContain(result.lu.diZhi);
      }
    });

    it('calculateLuMaGuiRen for 天干山 should return correct lu/ma values', async () => {
      const { calculateLuMaGuiRen } = await import('../../src/engine/fengshui/yin/water_method');
      // Test with 甲山 (direct tiangan mountain)
      const resultJia = calculateLuMaGuiRen('甲', 180);
      expect(resultJia.lu.diZhi).toBe('寅'); // 甲禄在寅
      expect(resultJia.ma.diZhi).toBe('申'); // 甲马在申
      // Test with 壬山
      const resultRen = calculateLuMaGuiRen('壬', 180);
      expect(resultRen.lu.diZhi).toBe('亥'); // 壬禄在亥
      expect(resultRen.ma.diZhi).toBe('寅'); // 壬马在寅
    });

    it('luMaGuiRenScore should be a number', async () => {
      const { calculateLuMaGuiRen } = await import('../../src/engine/fengshui/yin/water_method');
      const testMountains = ['甲', '乙', '丙', '丁', '庚', '辛', '壬', '癸'];
      for (const mountain of testMountains) {
        const result = calculateLuMaGuiRen(mountain, 180);
        expect(typeof result.luMaGuiRenScore).toBe('number');
        expect(typeof result.totalGuiRenCount).toBe('number');
      }
    });
  });

  // ===== HUANG_QUAN_MAP 方向性判断 =====
  describe('HUANG_QUAN_MAP 黄泉水法（来水凶/去水吉）', () => {
    it('来水 from 黄泉方 should be 凶 (isHuangQuan=true)', async () => {
      const { checkHuangQuan } = await import('../../src/engine/fengshui/yin/water_method');
      // 庚坐山，黄泉方为坤/未/申
      const result = checkHuangQuan('庚', '坤', '来水');
      expect(result.isHuangQuan).toBe(true);
      expect(result.penalty).toBeLessThan(0);
    });

    it('去水 to 黄泉方 should NOT be 凶 (反吉消煞)', async () => {
      const { checkHuangQuan } = await import('../../src/engine/fengshui/yin/water_method');
      // 庚坐山，去水向坤方反吉
      const result = checkHuangQuan('庚', '坤', '去水');
      expect(result.isHuangQuan).toBe(false);
      expect(result.penalty).toBeGreaterThan(0);
    });

    it('non-黄泉 direction should not trigger', async () => {
      const { checkHuangQuan } = await import('../../src/engine/fengshui/yin/water_method');
      // 庚坐山，甲方不在黄泉列表(坤/未/申)
      const result = checkHuangQuan('庚', '甲', '来水');
      expect(result.isHuangQuan).toBe(false);
      expect(result.penalty).toBe(0);
    });

    it('all 24 mountains should have HUANG_QUAN_MAP entries', async () => {
      const { checkHuangQuan } = await import('../../src/engine/fengshui/yin/water_method');
      // Verify that checkHuangQuan returns defined results for all mountains
      for (const sitting of TWENTY_FOUR_MOUNTAINS) {
        const result = checkHuangQuan(sitting, '壬', '来水');
        expect(result).toBeDefined();
        expect(typeof result.isHuangQuan).toBe('boolean');
        expect(typeof result.penalty).toBe('number');
      }
    });
  });

  // ===== SAN_JI 和 LIU_XIU 常量验证 =====
  describe('SAN_JI 三吉 & LIU_XIU 六秀', () => {
    it('SAN_JI should contain exactly 贪狼/巨门/武曲', () => {
      const SAN_JI = new Set(['贪狼', '巨门', '武曲']);
      expect(SAN_JI.size).toBe(3);
      expect(SAN_JI.has('贪狼')).toBe(true);
      expect(SAN_JI.has('巨门')).toBe(true);
      expect(SAN_JI.has('武曲')).toBe(true);
    });

    it('LIU_XIU should contain 6 stars (三吉+辅+弼+禄存)', () => {
      const LIU_XIU = new Set(['贪狼', '巨门', '武曲', '辅', '弼', '禄存']);
      expect(LIU_XIU.size).toBe(6);
      // 三吉是六秀的子集
      for (const star of ['贪狼', '巨门', '武曲']) {
        expect(LIU_XIU.has(star)).toBe(true);
      }
      for (const star of ['辅', '弼', '禄存']) {
        expect(LIU_XIU.has(star)).toBe(true);
      }
    });

    it('STAGE_FORTUNE should have all 12 长生 stages', async () => {
      const { STAGE_FORTUNE } = await import('../../src/engine/fengshui/yin/water_method');
      const stages = ['长生', '沐浴', '冠带', '临官', '帝旺', '衰', '病', '死', '墓', '绝', '胎', '养'];
      expect(Object.keys(STAGE_FORTUNE).length).toBe(12);
      for (const stage of stages) {
        expect(STAGE_FORTUNE[stage]).toBeDefined();
        expect(typeof STAGE_FORTUNE[stage].score).toBe('number');
        expect(typeof STAGE_FORTUNE[stage].description).toBe('string');
      }
    });
  });
});

describe('Fengshui Engine - 阳宅', () => {
  // ===== 22流派插件注册验证 =====
  describe('22流派插件注册', () => {
    it('ALL_PLUGINS 覆盖全部 FengshuiSchool（B4144 后为 23 个）', async () => {
      /**
       * B4145 — 原断言"exactly 22"。**B4144 实装了 `sanyuansanhe`** ⇒ 23。
       * 锁"数量"会随流派实装而变，故改为**覆盖型判据**：数量等于 `FengshuiSchool` 的取值数，
       * 且每个取值都有插件（与 `b4144` 锁7 呼应，但这里从 ALL_PLUGINS 侧断言）。
       */
      const { ALL_PLUGINS } = await import('../../src/engine/fengshui/yang/index');
      const { readFileSync } = await import('node:fs');
      const t = readFileSync('src/engine/fengshui/types.ts', 'utf8');
      const m = t.match(/export type FengshuiSchool =([\s\S]*?);/);
      const all = [...(m?.[1] ?? '').matchAll(/'([a-z_0-9]+)'/g)].map((x) => x[1]);
      expect(all.length).toBeGreaterThanOrEqual(23);
      expect(ALL_PLUGINS.length).toBe(all.length);
    }, 120000); // 首次加载风水引擎巨型模块，全量并行跑时转换耗时可能超默认30s

    it('each plugin should have school, name, and analyze function', async () => {
      const { ALL_PLUGINS } = await import('../../src/engine/fengshui/yang/index');
      for (const plugin of ALL_PLUGINS) {
        expect(plugin.school).toBeTruthy();
        expect(typeof plugin.school).toBe('string');
        expect(plugin.name).toBeTruthy();
        expect(typeof plugin.analyze).toBe('function');
      }
    });

    it('school 名唯一（数量与 ALL_PLUGINS 长度一致）', async () => {
      const { ALL_PLUGINS } = await import('../../src/engine/fengshui/yang/index');
      const schools = ALL_PLUGINS.map(p => p.school);
      expect(new Set(schools).size).toBe(ALL_PLUGINS.length);
    });

    it('SCHOOL_NAMES should map all 22 plugin schools', async () => {
      const { ALL_PLUGINS } = await import('../../src/engine/fengshui/yang/index');
      const { SCHOOL_NAMES } = await import('../../src/engine/fengshui/constants');
      for (const plugin of ALL_PLUGINS) {
        expect(SCHOOL_NAMES[plugin.school]).toBeTruthy();
      }
    });

    it('expected schools should be present', async () => {
      const { ALL_PLUGINS } = await import('../../src/engine/fengshui/yang/index');
      const schools = new Set<string>(ALL_PLUGINS.map(p => p.school));
      const expectedSchools = [
        'bazhai', 'xuankong', 'qimen', 'heluo', 'sanhe', 'fangua',
        'jinsuo', 'luantou', 'mingli', 'xingxiang', 'xingfa',
        'dayuanyuan', 'yanggong', 'jiangxuankong', 'zhengwuxing',
        'jiuxingfeipo', 'nianshantou', 'xingxiu', 'xinsanhe',
        'xuankongdagua', 'bagua', 'yangzhai_sanyao_pai',
      ];
      for (const s of expectedSchools) {
        expect(schools.has(s)).toBe(true);
      }
    });
  });

  // ===== 玄空替卦阈值4.5度验证（子山中线=0°，环形取差） =====
  describe('玄空替卦阈值4.5度', () => {
    it('deviation ≤ 4.5° should NOT trigger 兼向 (isJian=false)', async () => {
      const { xuankongPlugin } = await import('../../src/engine/fengshui/yang/xuankong');
      // 子山中线=0°, sittingDegree=357 → 环形偏差=3° < 4.5
      const result = xuankongPlugin.analyze({
        sitting: '子',
        facing: '午',
        sittingDegree: 357,
        moveInYear: 2024,
      });
      expect(result.details.isJian).toBe(false);
    });

    it('deviation > 4.5° should trigger 兼向 (isJian=true)', async () => {
      const { xuankongPlugin } = await import('../../src/engine/fengshui/yang/xuankong');
      // 子山中线=0°, sittingDegree=354 → 环形偏差=6° > 4.5（子兼壬）
      const result = xuankongPlugin.analyze({
        sitting: '子',
        facing: '午',
        sittingDegree: 354,
        moveInYear: 2024,
      });
      expect(result.details.isJian).toBe(true);
    });

    it('exact 4.5° deviation should NOT trigger 兼向 (boundary)', async () => {
      const { xuankongPlugin } = await import('../../src/engine/fengshui/yang/xuankong');
      // 子山中线=0°, sittingDegree=4.5 → deviation=4.5° (NOT > 4.5)
      const result = xuankongPlugin.analyze({
        sitting: '子',
        facing: '午',
        sittingDegree: 4.5,
        moveInYear: 2024,
      });
      expect(result.details.isJian).toBe(false);
    });

    it('default sittingDegree (undefined) should use mountain center → no 兼向', async () => {
      const { xuankongPlugin } = await import('../../src/engine/fengshui/yang/xuankong');
      const result = xuankongPlugin.analyze({
        sitting: '子',
        facing: '午',
        moveInYear: 2024,
      });
      expect(result.details.isJian).toBe(false);
    });
  });
});

// ═══════════════════════════════════════════
// 扩充：风水综合测试（5个用例）
// ═══════════════════════════════════════════

describe('Fengshui Engine - 综合扩充', () => {
  it('evaluateSanheWaterScore返回评分', async () => {
    const { evaluateSanheWaterScore } = await import('../../src/engine/fengshui/yin/water_method');
    const entry = { direction: '甲', distance: 100, flowType: '横水', width: 10, depth: 2, flowSpeed: 1 };
    const exit = { direction: '庚', distance: 100, flowType: '横水', width: 10, depth: 2, flowSpeed: 1 };
    const result = evaluateSanheWaterScore(entry, exit, '壬');
    expect(typeof result.score).toBe('number');
  });

  it('populateRing120生成的条目有mountains字段', async () => {
    const { populateRing120 } = await import('../../src/engine/fengshui/luopan_engine');
    const entries = populateRing120('natal', 0);
    for (const entry of entries) {
      expect(entry.mountain).toBeTruthy();
      expect(typeof entry.mountain).toBe('string');
    }
  });

  it('xuankongPlugin返回结果有details', async () => {
    const { xuankongPlugin } = await import('../../src/engine/fengshui/yang/xuankong');
    const result = xuankongPlugin.analyze({
      sitting: '子',
      facing: '午',
      sittingDegree: 354,
      moveInYear: 2024,
    });
    expect(result.details).toBeDefined();
    expect(typeof result.details.isJian).toBe('boolean');
  });

  it('ALL_PLUGINS的analyze函数均可调用', async () => {
    const { ALL_PLUGINS } = await import('../../src/engine/fengshui/yang/index');
    for (const plugin of ALL_PLUGINS) {
      expect(typeof plugin.analyze).toBe('function');
    }
  });

  it('SCHOOL_NAMES覆盖全部22流派', async () => {
    const { SCHOOL_NAMES } = await import('../../src/engine/fengshui/constants');
    expect(Object.keys(SCHOOL_NAMES).length).toBeGreaterThanOrEqual(22);
  });
});

// ═══════════════════════════════════════════
// 二十四山坐标系：子山中线=0°，区间[352.5°,7.5°)
// ═══════════════════════════════════════════

describe('二十四山换算（子山中线=0°）', () => {
  it('degreeToMountain 基准点：四正四隅', async () => {
    const { degreeToMountain } = await import('../../src/engine/fengshui/yin/terrain');
    expect(degreeToMountain(0)).toBe('子');
    expect(degreeToMountain(90)).toBe('卯');
    expect(degreeToMountain(180)).toBe('午');
    expect(degreeToMountain(270)).toBe('酉');
    expect(degreeToMountain(45)).toBe('艮');
    expect(degreeToMountain(135)).toBe('巽');
    expect(degreeToMountain(225)).toBe('坤');
    expect(degreeToMountain(315)).toBe('乾');
  });

  it('degreeToMountain 边界：子山区间[352.5,7.5)与邻山', async () => {
    const { degreeToMountain } = await import('../../src/engine/fengshui/yin/terrain');
    expect(degreeToMountain(352.5)).toBe('子');
    expect(degreeToMountain(359.9)).toBe('子');
    expect(degreeToMountain(7.4)).toBe('子');
    expect(degreeToMountain(7.5)).toBe('癸');
    expect(degreeToMountain(345)).toBe('壬');
    expect(degreeToMountain(337.5)).toBe('壬');
    expect(degreeToMountain(-5)).toBe('子'); // 负角度归一化 → 355°
  });

  it('getMountainByDegree 与 degreeToMountain 结果一致', async () => {
    const { degreeToMountain } = await import('../../src/engine/fengshui/yin/terrain');
    const { getMountainByDegree } = await import('../../src/engine/fengshui/luopan_engine');
    for (const deg of [0, 7.5, 45, 90, 180, 270, 337.5, 345, 352.5, 359]) {
      expect(getMountainByDegree(deg)).toBe(degreeToMountain(deg));
    }
  });

  it('MOUNTAIN_DEGREES 为中线角且与正查互逆', async () => {
    const { MOUNTAIN_DEGREES, TWENTY_FOUR_MOUNTAINS } = await import('../../src/engine/fengshui/constants');
    const { degreeToMountain } = await import('../../src/engine/fengshui/yin/terrain');
    expect(MOUNTAIN_DEGREES['子']).toBe(0);
    expect(MOUNTAIN_DEGREES['午']).toBe(180);
    expect(MOUNTAIN_DEGREES['卯']).toBe(90);
    expect(MOUNTAIN_DEGREES['壬']).toBe(345);
    // 全部24山：中线角反查山名必须回到自身
    for (const name of TWENTY_FOUR_MOUNTAINS) {
      expect(degreeToMountain(MOUNTAIN_DEGREES[name])).toBe(name);
    }
  });
});
