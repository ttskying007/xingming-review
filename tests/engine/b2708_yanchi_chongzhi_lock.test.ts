/**
 * B2708 永久锁：七政流年「掩蚀冲制」注记（《张果星宗·通元赋》郑希诚注 L1038 第三片实装）
 *
 * 语证：zhangguo_xingzong.txt L1038 掩蚀冲制段：「罗计拦截即掩也，日月遇朔朢则蚀……
 *   凡对宫有克星曰冲，如木在丑，金在未，对克之类。凡克本命及身度主之星曰制，如金为命，
 *   罗火制之；月为身，土计伤之之类。若仇害之星，得此冲制反吉。」
 * 口径：掩=罗/计入命宫；蚀=流年日月朔(<3°)/朢(>177°)且日/月躔命宫；冲=仇难星在对宫被克星
 *   对冲；制=克命主/身主五行之星躔命宫或身宫；仇害得冲制反吉升级注。纯注记不改评分。
 */
import { describe, it, expect } from 'vitest';
import { analyzeQizhengLiunianYear } from '../../src/engine/qizheng/qizheng_liunian_engine.ts';
import { generateAstroChart } from '../../src/engine/processor_natal.ts';
import { getTongyuanFu } from '../../src/engine/qizheng/qizheng_tongyuan_fu.ts';

describe('B2708 掩蚀冲制注记', () => {
  const chart = generateAstroChart('1980-03-15 00:00:00', 116.4, 39.9, {}, 'Asia/Shanghai', '男', '未婚');

  it('锁1：语证锚——B2705 落表掩蚀冲制段四义原文齐备', () => {
    const seg = getTongyuanFu('掩蚀冲制');
    expect(seg?.raw).toContain('罗计拦截即掩也');
    expect(seg?.raw).toContain('日月遇朔朢则蚀');
    expect(seg?.raw).toContain('凡对宫有克星曰冲');
    expect(seg?.raw).toContain('凡克本命及身度主之星曰制');
    expect(seg?.raw).toContain('若仇害之星，得此冲制反吉');
  });

  it('锁2：锚盘命中——1980 盘 2026 制（月孛克太阳躔命宫）', () => {
    const r = analyzeQizhengLiunianYear(chart, 2026)!;
    const yc = r.yanchichongzhi!;
    expect(yc).toBeDefined();
    expect(yc.note).toContain('张果星宗·通元赋 L1038');
    expect(yc.zhiStars.length).toBeGreaterThanOrEqual(1);
    expect(yc.zhiStars.join()).toContain('月孛（克太阳');
    expect(yc.note).toContain('仇害之星得冲制反吉');
  });

  it('锁3：冲注记——2027 月孛被计都对宫克冲（木丑金未同构：对宫克冲）', () => {
    const r = analyzeQizhengLiunianYear(chart, 2027)!;
    const yc = r.yanchichongzhi!;
    expect(yc.chongStars.length).toBeGreaterThanOrEqual(1);
    expect(yc.chongStars.join()).toContain('对宫');
  });

  it('锁4：掩注记——2030 罗睺拦截入命宫', () => {
    const r = analyzeQizhengLiunianYear(chart, 2030)!;
    const yc = r.yanchichongzhi!;
    expect(yc.note).toContain('罗睺拦截入命宫');
  });

  it('锁5：蚀窗口径常量锁——朔<3°朢>177°（源码锚）+去重（制条目不重复）', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const src = require('fs').readFileSync('src/engine/qizheng/qizheng_liunian_engine.ts', 'utf-8').replace(/\r\n/g, '\n');
    expect(src).toContain('B2708 掩蚀冲制注记');
    expect(src).toContain('isShuo8 = elu8 < 3');
    expect(src).toContain('isWang8 = elu8 > 177');
    expect(src).toContain('if (!zhiStars.includes(tag8)) zhiStars.push(tag8);');
    // 制条目去重不变式
    for (let y = 2024; y <= 2040; y++) {
      const yc = analyzeQizhengLiunianYear(chart, y)?.yanchichongzhi;
      if (!yc) continue;
      expect(new Set(yc.zhiStars).size).toBe(yc.zhiStars.length);
    }
  });
});
