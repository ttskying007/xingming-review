/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * B1225 锁：帝陵坐向网采数据落表（N6 专项·立向真值数据第一层）
 *
 * 数据源：Magli《Astronomy and Feng Shui in the project of the Tang, Ming and
 * Qing royal mausoleums: a satellite imagery approach》（米兰理工，Google Earth
 * 卫星影像 AutoCAD 量测 + 现场精密罗盘抽检校正，Table 1-5）。
 * 口径：sittingFacing = 坐山方位角（轴线指向靠山方向的真北方位角）。
 * 红线：仅落有公开学术实测数据者；无可信记载者诚实留空，
 * 不得臆造；每条 filled 坐向必须带 sittingFacingSource 分级标注。
 * 锁演进：B1225 基线 12 座 → B1234 扩库 23 座（Magli Table 1/2/4/5 全表
 * 逐陵落数：唐 3（乾/昭/桥）+ 明 14（十三陵 + 显陵）+ 明祖陵 1 + 清 4 = 23，坐标 Wikipedia/geohack
 * 精确值，Magli azimuth 无向轴线口径见 tomb_presets 头注）。真值扩充非调参。
 */
import { describe, it, expect } from 'vitest';
import { TOMB_PRESETS } from '../../src/data/tomb_presets';

const SAT_LEVEL = '卫星判读实测（学术）';

describe('B1225 帝陵坐向网采数据（Magli 卫星判读实测）', () => {
  it('23 座帝陵已落坐向且全部带来源分级标注（B1234 扩库）', () => {
    const filled = TOMB_PRESETS.filter((t) => t.sittingFacing != null);
    expect(filled.length, '有实测数据者已填').toBe(41);
    for (const t of filled) {
      expect(t.sittingFacingSource, `${t.name} 坐向必须有来源`).toBeTruthy();
      expect(t.sittingFacingSource, `${t.name} 来源等级须为卫星判读实测`).toContain(SAT_LEVEL);
      expect(t.sittingFacing!, `${t.name} 方位角域 0-360`).toBeGreaterThanOrEqual(0);
      expect(t.sittingFacing!, `${t.name} 方位角域 0-360`).toBeLessThan(360);
    }
  });

  it('Magli Table 锚点：孝陵 0° / 长陵 6° / 定陵 299° / 清孝陵 334° / 泰陵 347°', () => {
    const byId = new Map(TOMB_PRESETS.map((t) => [t.id, t] as const));
    expect(byId.get('mingxiaoling')!.sittingFacing).toBe(0);
    expect(byId.get('mingchanglin')!.sittingFacing).toBe(6);
    expect(byId.get('mingdingling')!.sittingFacing).toBe(299);
    expect(byId.get('qingxiaoling')!.sittingFacing).toBe(334);
    expect(byId.get('qingtaoling')!.sittingFacing).toBe(347);
    // 清沈阳昭陵 357 / 福陵 344 / 唐乾陵 354 / 桥陵 356 / 明显陵 31 / 明祖陵 2
    expect(byId.get('qingzhaoling_shenyang')!.sittingFacing).toBe(357);
    expect(byId.get('qingfuling')!.sittingFacing).toBe(344);
    expect(byId.get('tangqianling')!.sittingFacing).toBe(354);
    expect(byId.get('qiaoling')!.sittingFacing).toBe(356);
    expect(byId.get('xianling')!.sittingFacing).toBe(31);
    expect(byId.get('zhuling')!.sittingFacing).toBe(2);
    // 唐昭陵孤例：神道自北向南 190°（地形所迫），带特殊说明
    expect(byId.get('tangzhaoling')!.sittingFacing).toBe(190);
    expect(byId.get('tangzhaoling')!.sittingFacingSource).toContain('特殊');
  });

  it('诚实留空：宋陵群组/黄帝陵等无可信实测者不得填值（B1238 西汉封土与北宋神道已有学术真值）', () => {
    const byId = new Map(TOMB_PRESETS.map((t) => [t.id, t] as const));
    for (const id of ['songling', 'huangdiling', 'chengjisihan', 'guanlin', 'xixia_wangling', 'yongling_wangjian']) {
      expect(byId.get(id)!.sittingFacing, `${id} 无可信实测应留空`).toBeUndefined();
      expect(byId.get(id)!.sittingFacingSource, `${id} 无坐向不得有来源标注`).toBeUndefined();
    }
  });

  it('B1238 扩库锚点：秦182/西汉封土（长167 安166 阳179 茂172 平171 杜180）+ 北宋神道 7 例（183/185/184/184/184/183/180）；B1239 补渭179 延170 义180 康180', () => {
    const byId = new Map(TOMB_PRESETS.map((t) => [t.id, t] as const));
    // Magli arXiv:1612.05985 Table 1（封土纵向边方位角，无向轴线）
    expect(byId.get('qinshihuang')!.sittingFacing).toBe(182);
    expect(byId.get('hanchanglin')!.sittingFacing).toBe(167);
    expect(byId.get('hananling')!.sittingFacing).toBe(166);
    expect(byId.get('hanyangling')!.sittingFacing).toBe(179);
    expect(byId.get('hanmaoling')!.sittingFacing).toBe(172);
    expect(byId.get('hanpingling')!.sittingFacing).toBe(171);
    expect(byId.get('handuling')!.sittingFacing).toBe(180);
    expect(byId.get('hanweiling')!.sittingFacing).toBe(179);
    expect(byId.get('hanyanling')!.sittingFacing).toBe(170);
    expect(byId.get('hanyiling')!.sittingFacing).toBe(180);
    expect(byId.get('hankangling')!.sittingFacing).toBe(180);
    // Magli arXiv:1612.05985 Table 2（神道轴线，无向）
    expect(byId.get('songyongchang')!.sittingFacing).toBe(183);
    expect(byId.get('songyongxi')!.sittingFacing).toBe(185);
    expect(byId.get('songyongding')!.sittingFacing).toBe(184);
    expect(byId.get('songyongzhao')!.sittingFacing).toBe(184);
    expect(byId.get('songyonghou')!.sittingFacing).toBe(184);
    expect(byId.get('songyongyu')!.sittingFacing).toBe(183);
    expect(byId.get('songyongtai')!.sittingFacing).toBe(180);
    // B1238 新条目必须带双源互证标注（西汉安陵双源；平/杜 OSM 单源待补；宋 7 例全双源）
    for (const id of ['songyongchang', 'songyongxi', 'songyongding', 'songyongzhao', 'songyonghou', 'songyongyu', 'songyongtai']) {
      expect(byId.get(id)!.sittingFacingSource!, `${id} 须含双源互证标注`).toContain('OSM');
    }
    // B1239：平/杜由 OSM 单源升级为 OSM+wiki 双源；渭/延/义/康为 wiki geohack 单源（西汉九陵经度单调自洽）
    for (const id of ['hanpingling', 'handuling']) {
      expect(byId.get(id)!.sittingFacingSource!, `${id} 须已升级双源`).toContain('Chinese pyramids');
    }
  });

  it('不变式：sittingFacing 与 sittingFacingSource 严格成对（防半截记载）', () => {
    for (const t of TOMB_PRESETS) {
      expect((t.sittingFacing != null) === (t.sittingFacingSource != null), `${t.name} 坐向/来源须成对`).toBe(true);
    }
  });
});
