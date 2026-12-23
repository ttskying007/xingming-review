/**
 * B157 《皇极经世心易发微》对拍测试
 * 语料：docs/gj/txt/huangji_xinyi.txt（B155a 采集）
 * 数据表：src/engine/huangji/huangji_xinyi_table.ts
 * 对拍面：
 *  1. 十二会主卦（消息卦）vs 引擎 deriveWorldHexagrams 会卦；
 *  2. 历史锚点（黄帝/少昊/尧/禹八年/汉高祖/唐宋元明纪年）vs locateCosmicPosition；
 *  3. 运干支/世干支自洽（(N-1) mod 60）；
 *  4. 节气闰爻表落档回归（含原文存疑项诚实登记）。
 * 诚实化：洪武元年差 1 世、帝舜锚点讹误——只登记不断言吻合、不改引擎。
 */
import { describe, it, expect } from 'vitest';
import { locateCosmicPosition } from '../../src/engine/huangji/huangji_cycles';
import { deriveWorldHexagrams } from '../../src/engine/huangji/huangji_cycles';
import {
  XINYI_HUI_GUA,
  XINYI_JIEHOU_RUNYAO,
  XINYI_ANCHORS,
  getXinyiRunYao,
  getXinyiHuiGua,
} from '../../src/engine/huangji/huangji_xinyi_table';

const GANZHI60 = '甲子,乙丑,丙寅,丁卯,戊辰,己巳,庚午,辛未,壬申,癸酉,甲戌,乙亥,丙子,丁丑,戊寅,己卯,庚辰,辛巳,壬午,癸未,甲申,乙酉,丙戌,丁亥,戊子,己丑,庚寅,辛卯,壬辰,癸巳,甲午,乙未,丙申,丁酉,戊戌,己亥,庚子,辛丑,壬寅,癸卯,甲辰,乙巳,丙午,丁未,戊申,己酉,庚戌,辛亥,壬子,癸丑,甲寅,乙卯,丙辰,丁巳,戊午,己未,庚申,辛酉,壬戌,癸亥'.split(',');
const ganzhiOf = (n: number): string => GANZHI60[(n - 1) % 60]!;

// ═══════════════════════════════════════════
// 1. 十二会主卦对拍
// ═══════════════════════════════════════════

describe('十二会主卦 vs 引擎会卦（消息卦）', () => {
  it('心易发微 12 会主卦与引擎会卦逐会全等', () => {
    // 每会取会内第 1 年：会起年 = EPOCH + (hui-1)*10800
    for (const entry of XINYI_HUI_GUA) {
      const huiStartYear = -67017 + (entry.hui - 1) * 10800;
      const cycle = locateCosmicPosition(huiStartYear);
      expect(cycle.hui).toBe(entry.hui);
      const world = deriveWorldHexagrams(cycle);
      expect(world.huiGuaName).toBe(entry.gua);
    }
  });

  it('会累计运数/年数与引擎几何一致（30运/10800年每会）', () => {
    for (const entry of XINYI_HUI_GUA) {
      expect(entry.yunTotal).toBe(30 * entry.hui);
      expect(entry.yearTotal).toBe(10800 * entry.hui);
    }
  });
});

// ═══════════════════════════════════════════
// 2. 历史锚点对拍
// ═══════════════════════════════════════════

describe('历史锚点 vs locateCosmicPosition', () => {
  it('夏禹王八年=午会第1运第1世（甲子运181世2161）', () => {
    const c = locateCosmicPosition(-2217);
    expect(c.hui).toBe(7);
    expect(c.yun).toBe(181);
    expect(c.yunInHui).toBe(1);
    expect(c.shi).toBe(2161);
    expect(c.shiInYun).toBe(1);
    expect(c.yearInShi).toBe(1);
  });

  it('黄帝即位（BC2697）落在世2145戊申，且为甲子年', () => {
    const c = locateCosmicPosition(-2697);
    expect(c.hui).toBe(6); // 巳会
    expect(c.shi).toBe(2145);
    expect(ganzhiOf(c.shi)).toBe('戊申');
    // 甲子年：offset 为 60 整数倍（64320）
    expect((-2697 - (-67017)) % 60).toBe(0);
  });

  it('少昊（BC2598）世2148辛亥；帝尧（BC2356 甲辰年）世2156己未', () => {
    const shaoHao = locateCosmicPosition(-2598);
    expect(shaoHao.shi).toBe(2148);
    expect(ganzhiOf(shaoHao.shi)).toBe('辛亥');
    const yao = locateCosmicPosition(-2356);
    expect(yao.hui).toBe(6);
    expect(yao.shi).toBe(2156);
    expect(ganzhiOf(yao.shi)).toBe('己未');
  });

  it('汉高祖元年（BC205）世2228；唐高祖武德元年（618）世2255运188', () => {
    const han = locateCosmicPosition(-205);
    expect(han.hui).toBe(7);
    expect(han.shi).toBe(2228);
    expect(han.yun).toBe(186);
    expect(ganzhiOf(han.yun)).toBe('己巳');
    const tang = locateCosmicPosition(618);
    expect(tang.shi).toBe(2255);
    expect(tang.yun).toBe(188);
    expect(ganzhiOf(tang.yun)).toBe('辛未');
  });

  it('宋太祖（960）世2266运189壬申；天圣二年（1024）运190癸酉；至元元年（1264）世2277', () => {
    const song = locateCosmicPosition(960);
    expect(song.shi).toBe(2266);
    expect(song.yun).toBe(189);
    expect(ganzhiOf(song.yun)).toBe('壬申');
    const tiansheng = locateCosmicPosition(1024);
    expect(tiansheng.yun).toBe(190);
    expect(ganzhiOf(tiansheng.yun)).toBe('癸酉');
    const zhiyuan = locateCosmicPosition(1264);
    expect(zhiyuan.shi).toBe(2277);
  });

  it('洪武十七年（1384 甲子年）运191甲戌世2281', () => {
    const c = locateCosmicPosition(1384);
    expect(c.yun).toBe(191);
    expect(ganzhiOf(c.yun)).toBe('甲戌');
    expect(c.shi).toBe(2281);
    expect(ganzhiOf(c.shi)).toBe('甲子');
  });

  it('洪武元年（1368）引擎归世2280/运190，与书"第11运甲子世"差1世——诚实断言差异', () => {
    const c = locateCosmicPosition(1368);
    expect(c.shi).toBe(2280);
    expect(ganzhiOf(c.shi)).toBe('癸亥');
    expect(c.yun).toBe(190);
    // 登记差异：书归 2281 世（甲子）/191 运（甲戌），引擎差 1 世
    const anchor = XINYI_ANCHORS.find((a) => a.label === '明洪武元年')!;
    expect(anchor.confidence).toBe('diff');
  });

  it('锚点表 exact 项与引擎逐项吻合（自动化全量对拍）', () => {
    for (const a of XINYI_ANCHORS) {
      if (a.confidence !== 'exact') continue;
      const c = locateCosmicPosition(a.year);
      if (a.yun != null) expect(c.yun, `${a.label} 运`).toBe(a.yun);
      if (a.shi != null) expect(c.shi, `${a.label} 世`).toBe(a.shi);
      // 干支按标注语义分别断言（运干支=(yun-1)%60，世干支=(shi-1)%60，甲子=第1）
      const yunM = a.ganzhi.match(/(..)运/);
      const shiM = a.ganzhi.match(/(..)世/);
      if (yunM) expect(ganzhiOf(c.yun), `${a.label} 运干支`).toBe(yunM[1]!);
      if (shiM) expect(ganzhiOf(c.shi), `${a.label} 世干支`).toBe(shiM[1]!);
    }
  });

  it('帝舜锚点存疑不改引擎（confidence=存疑，无世序断言）', () => {
    const a = XINYI_ANCHORS.find((x) => x.label === '帝舜即位')!;
    expect(a.confidence).toBe('存疑');
    expect(a.shi).toBeNull();
    // 引擎对帝舜时代（BC2255）的客观定位，仅登记不断言吻合
    const c = locateCosmicPosition(-2255);
    expect(c.shi).toBe(2159);
  });
});

// ═══════════════════════════════════════════
// 3. 节气闰爻表落档回归
// ═══════════════════════════════════════════

describe('节气闰爻表（藏闰法落档）', () => {
  it('二十四节气齐全（冬至→大雪）', () => {
    expect(XINYI_JIEHOU_RUNYAO).toHaveLength(24);
    expect(XINYI_JIEHOU_RUNYAO[0]!.jie).toBe('冬至');
    expect(XINYI_JIEHOU_RUNYAO[23]!.jie).toBe('大雪');
  });

  it('大运四节卦首（泰/损/大畜）在闰爻表中（冬至泰/春分损/夏至大畜）', () => {
    expect(getXinyiRunYao('冬至')?.runYaoGua).toBe('泰');
    expect(getXinyiRunYao('春分')?.runYaoGua).toBe('损');
    expect(getXinyiRunYao('夏至')?.runYaoGua).toBe('大畜');
  });

  it('原文存疑项诚实落档：秋分疑讹重文、小雪缺文', () => {
    const qiufeng = getXinyiRunYao('秋分')!;
    expect(qiufeng.flag).toBe('疑讹');
    expect(qiufeng.runYaoGua).toBe('升');
    const xiaoxue = getXinyiRunYao('小雪')!;
    expect(xiaoxue.flag).toBe('缺文');
  });

  it('会序归属：夏至属午会（7）、冬至属子会（1）', () => {
    expect(getXinyiRunYao('夏至')?.hui).toBe(7);
    expect(getXinyiRunYao('冬至')?.hui).toBe(1);
  });
});

// ═══════════════════════════════════════════
// 4. 辅助函数
// ═══════════════════════════════════════════

describe('辅助函数', () => {
  it('getXinyiHuiGua 按会序取卦', () => {
    expect(getXinyiHuiGua(7)?.gua).toBe('姤');
    expect(getXinyiHuiGua(1)?.gua).toBe('复');
    expect(getXinyiHuiGua(13)).toBeNull();
  });

  it('getXinyiRunYao 无匹配节气返回 null', () => {
    expect(getXinyiRunYao('不存在的节气')).toBeNull();
  });
});
