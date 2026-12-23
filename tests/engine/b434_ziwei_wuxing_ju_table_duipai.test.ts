/**
 * B434 紫微五行局表 WUXING_JU_TABLE + 纳音表 NAYIN_MAP 全表守门
 *
 * 语料/通行锚：《紫微斗数全书》定五行局法——以命宫干支纳音五行定局：
 * 水二局、木三局、金四局、土五局、火六局（60 甲子纳音歌通行口径）。
 * 此前零测试覆盖（WUXING_JU_TABLE 若错一项即整局紫微错位，属系统性风险点）。
 */
import { describe, it, expect } from 'vitest';
import { WUXING_JU_TABLE } from '../../src/engine/ziwei/ziwei_palace_config';
import { NAYIN_MAP } from '../../src/engine/bazi/ganzhi';

// 标准纳音五行（60 甲子纳音歌通行口径，与《全书》五行局法一致）
const NAYIN_WUXING: Record<string, string> = {
  海中金: '金', 炉中火: '火', 大林木: '木', 路旁土: '土', 剑锋金: '金',
  山头火: '火', 涧下水: '水', 城头土: '土', 白蜡金: '金', 杨柳木: '木',
  泉中水: '水', 屋上土: '土', 霹雳火: '火', 松柏木: '木', 长流水: '水',
  砂石金: '金', 山下火: '火', 平地木: '木', 壁上土: '土', 金箔金: '金',
  覆灯火: '火', 天河水: '水', 大驿土: '土', 钗钏金: '金', 桑柘木: '木',
  大溪水: '水', 沙中土: '土', 天上火: '火', 石榴木: '木', 大海水: '水',
};
const JU_OF_WUXING: Record<string, number> = { 水: 2, 木: 3, 金: 4, 土: 5, 火: 6 };

describe('B434 五行局法全表守门', () => {
  it('NAYIN_MAP：60 干支全覆盖、每纳音恰配 2 干支、首尾锚', () => {
    expect(Object.keys(NAYIN_MAP).length).toBe(60);
    const counts: Record<string, number> = {};
    for (let i = 0; i < 60; i++) {
      const gan = '甲乙丙丁戊己庚辛壬癸'[i % 10];
      const zhi = '子丑寅卯辰巳午未申酉戌亥'[i % 12];
      const gz = gan + zhi;
      expect(NAYIN_MAP[gz], `${gz} 应有纳音`).toBeTruthy();
      counts[NAYIN_MAP[gz]] = (counts[NAYIN_MAP[gz]] ?? 0) + 1;
    }
    for (const nayin of Object.keys(NAYIN_WUXING)) {
      expect(counts[nayin], `${nayin} 应恰配 2 干支`).toBe(2);
    }
    expect(NAYIN_MAP['甲子']).toBe('海中金');
    expect(NAYIN_MAP['庚午']).toBe('路旁土');
    expect(NAYIN_MAP['戊戌']).toBe('平地木');
    expect(NAYIN_MAP['壬戌']).toBe('大海水');
  });

  it('WUXING_JU_TABLE：30 纳音全覆盖且局数 = 纳音五行映射（水2木3金4土5火6）', () => {
    expect(Object.keys(WUXING_JU_TABLE).length).toBe(30);
    for (const [nayin, ju] of Object.entries(WUXING_JU_TABLE)) {
      const wx = NAYIN_WUXING[nayin];
      expect(wx, `${nayin} 应在标准纳音五行表`).toBeTruthy();
      expect(ju, `${nayin}(${wx}) 局数`).toBe(JU_OF_WUXING[wx]);
    }
  });

  it('交叉不变量：任一干支经纳音→局数 ∈ {2..6}', () => {
    for (let i = 0; i < 60; i++) {
      const gan = '甲乙丙丁戊己庚辛壬癸'[i % 10];
      const zhi = '子丑寅卯辰巳午未申酉戌亥'[i % 12];
      const ju = WUXING_JU_TABLE[NAYIN_MAP[gan + zhi]];
      expect([2, 3, 4, 5, 6]).toContain(ju);
    }
  });
});
