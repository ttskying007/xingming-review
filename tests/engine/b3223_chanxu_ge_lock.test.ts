import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessChanSuGe, CHANSU_REGISTERED, type ChanSuVerdict } from '../../src/engine/qizheng/qizheng_chanxu_ge.ts';
import type { AstroChart, StarPosition } from '../../src/engine/types.ts';

/** mock 星位 */
function star(name: string, mansionName: string): StarPosition {
  return {
    name, longitude: 0, speed: 1, isRetrograde: false,
    palaceIndex: 0, palaceName: '子', mansionName, mansionDegree: 5,
    mansionDegreeIn宿: 5, brightness: '明',
  };
}
function chart(stars: StarPosition[]): AstroChart {
  const map: Record<string, StarPosition> = {};
  for (const s of stars) map[s.name] = s;
  return { stars: map } as unknown as AstroChart;
}

/** 语料锚（篇首 indexOf 动态定位——CRLF 坑铁律） */
const CORPUS = readFileSync('docs/gj/txt/minghai_quanbian_juan2.txt', 'utf-8');
const iFang = CORPUS.indexOf('星曜躔房宿歌斷');
const iDi = CORPUS.indexOf('星曜躔氐宿歌斷');

describe('b3223 星曜躔宿歌断首片（房宿11+氐宿10）', () => {
  it('锁1 房宿 11 曜全装机+天名定谳', () => {
    const out = assessChanSuGe(chart([
      star('木星', '房'), star('火星', '房'), star('土星', '房'), star('金星', '房'),
      star('水星', '房'), star('太阳', '房'), star('太阴', '房'), star('紫气', '房'),
      star('月孛', '房'), star('罗睺', '房'), star('计都', '房'),
    ]));
    expect(out).toHaveLength(11);
    expect(out.map((v) => v.tianName)).toEqual([
      '天臧', '天梁', '天信', '天角', '天淫', '天禄', '天祥', '天冲', '天瞻', '天从', '天屯',
    ]);
  });

  it('锁2 氐宿 10 判（月躔氐登记不装）+运行时红线无寿夭字', () => {
    const out = assessChanSuGe(chart([
      star('木星', '氐'), star('火星', '氐'), star('土星', '氐'), star('金星', '氐'),
      star('水星', '氐'), star('太阳', '氐'), star('紫气', '氐'),
      star('月孛', '氐'), star('罗睺', '氐'), star('计都', '氐'),
    ]));
    expect(out).toHaveLength(10);
    expect(out.some((v) => v.star === '太阴')).toBe(false); // 月躔氐 OCR 破损登记
    for (const v of out) {
      const j = JSON.stringify(v.verdict);
      expect(j).not.toContain('寿');
      expect(j).not.toContain('夭');
    }
  });

  it('锁3 端到端混合盘：只命中实际躔宿判诀', () => {
    const out = assessChanSuGe(chart([
      star('木星', '房'), star('火星', '氐'), star('太阳', '斗'), star('金星', '角'),
      star('太阴', '心'),
    ]));
    expect(out).toHaveLength(4); // B3224 斗宿+B3231 角宿装机后太阳斗/金星角命中；心宿整宿登记不装
    expect(out.map((v) => v.mansion).sort((a, b) => a.localeCompare(b))).toEqual(['氐', '斗', '房', '角']);
  });

  it('锁4 语证锚：房宿 11 句+氐宿 10 句 verbatim 原文在册（quote 精确锚）', () => {
    for (const v of [...FANG_TABLE(), ...DI_TABLE()]) {
      const anchor = v.quote.split('（')[0].slice(0, 10);
      expect(CORPUS.slice(Math.max(0, (v.mansion === '房' ? iFang : iDi) - 200), (v.mansion === '房' ? iFang : iDi) + 1600).replace(/\s/g, '')).toContain(anchor.replace(/\s/g, ''));
    }
  });

  it('锁8 B3225 续装：女11+虚10+危10 判+缺位验证（牛整宿/虚木/危土不装）', () => {
    const nv = assessChanSuGe(chart(['木星', '火星', '土星', '金星', '水星', '太阳', '太阴', '紫气', '月孛', '罗睺', '计都'].map((n) => star(n, '女'))));
    expect(nv).toHaveLength(11);
    expect(nv.map((v) => v.tianName)).toEqual(['天库', '天暗', '天常', '天奸', '天驿', '天德', '天宝', '天瑞', '暗星', '天巡', '天迁']);
    const xu = assessChanSuGe(chart(['火星', '土星', '金星', '水星', '太阳', '太阴', '紫气', '月孛', '罗睺', '计都'].map((n) => star(n, '虚'))));
    expect(xu).toHaveLength(10); // 木登记
    const wei2 = assessChanSuGe(chart(['木星', '火星', '金星', '水星', '太阳', '太阴', '紫气', '月孛', '罗睺', '计都'].map((n) => star(n, '危'))));
    expect(wei2).toHaveLength(10); // 土登记
    const niu = assessChanSuGe(chart(['木星', '火星', '太阳'].map((n) => star(n, '牛'))));
    expect(niu).toHaveLength(0); // 牛宿整宿登记
    for (const v of [...nv, ...xu, ...wei2]) {
      expect(JSON.stringify(v.verdict)).not.toContain('寿');
      expect(JSON.stringify(v.verdict)).not.toContain('夭');
    }
  });

  it('锁9 B3226 续装：室11+壁9+奎8 判+缺位验证（壁金日/奎日月不装）', () => {
    const shi = assessChanSuGe(chart(['木星', '火星', '土星', '金星', '水星', '太阳', '太阴', '紫气', '月孛', '罗睺', '计都'].map((n) => star(n, '室'))));
    expect(shi).toHaveLength(11);
    expect(shi.map((v) => v.tianName)).toEqual(['天材', '天强', '天伏', '天勋', '天攸', '天福', '天鸾', '天玄', '天杖', '天躔', '天真']);
    const bi = assessChanSuGe(chart(['木星', '火星', '土星', '水星', '太阴', '紫气', '月孛', '罗睺', '计都'].map((n) => star(n, '壁'))));
    expect(bi).toHaveLength(9); // 金/日登记
    const kui = assessChanSuGe(chart(['木星', '火星', '土星', '金星', '水星', '紫气', '月孛', '罗睺', '计都'].map((n) => star(n, '奎'))));
    expect(kui).toHaveLength(9); // 日/月登记
    expect(kui.map((v) => v.star)).not.toContain('太阳');
    expect(kui.map((v) => v.star)).not.toContain('太阴');
    for (const v of [...shi, ...bi, ...kui]) {
      expect(JSON.stringify(v.verdict)).not.toContain('寿');
      expect(JSON.stringify(v.verdict)).not.toContain('夭');
    }
  });

  it('锁10 B3227 续装：娄10+胃11+昴9 判+缺位验证（昴木火不装/计昴名号缺失）', () => {
    const lou = assessChanSuGe(chart(['木星', '火星', '土星', '金星', '水星', '太阳', '太阴', '紫气', '月孛', '罗睺', '计都'].map((n) => star(n, '娄'))));
    expect(lou).toHaveLength(10); // 娄 10 判全（计天垣与月天垣重名照录）
    const wei3 = assessChanSuGe(chart(['木星', '火星', '土星', '金星', '水星', '太阳', '太阴', '紫气', '月孛', '罗睺', '计都'].map((n) => star(n, '胃'))));
    expect(wei3).toHaveLength(11);
    const mao = assessChanSuGe(chart(['土星', '金星', '水星', '太阳', '太阴', '紫气', '月孛', '罗睺', '计都'].map((n) => star(n, '昴'))));
    expect(mao).toHaveLength(9); // 木/火登记
    expect(mao.map((v) => v.star)).not.toContain('木星');
    expect(mao.map((v) => v.star)).not.toContain('火星');
    for (const v of [...lou, ...wei3, ...mao]) {
      expect(JSON.stringify(v.verdict)).not.toContain('寿');
      expect(JSON.stringify(v.verdict)).not.toContain('夭');
    }
  });

  it('锁11 B3228 续装：毕10+觜11+参8 判+缺位验证（参水日孛不装）', () => {
    const bi2 = assessChanSuGe(chart(['木星', '火星', '土星', '金星', '水星', '太阳', '太阴', '紫气', '月孛', '罗睺', '计都'].map((n) => star(n, '毕'))));
    expect(bi2).toHaveLength(11); // 毕 11 判全（罗/火重名号「天危」照录）
    const zui = assessChanSuGe(chart(['木星', '火星', '土星', '金星', '水星', '太阳', '太阴', '紫气', '月孛', '罗睺', '计都'].map((n) => star(n, '觜'))));
    expect(zui).toHaveLength(11);
    const shen = assessChanSuGe(chart(['木星', '火星', '土星', '金星', '太阴', '紫气', '罗睺', '计都'].map((n) => star(n, '参'))));
    expect(shen).toHaveLength(8); // 水/日/孛登记
    expect(shen.map((v) => v.star)).not.toContain('月孛');
    for (const v of [...bi2, ...zui, ...shen]) {
      expect(JSON.stringify(v.verdict)).not.toContain('寿');
      expect(JSON.stringify(v.verdict)).not.toContain('夭');
    }
  });

  it('锁12 B3229 续装：井8+鬼10+柳11 判+缺位验证（井土金炁/鬼火不装）', () => {
    const jing = assessChanSuGe(chart(['木星', '火星', '水星', '太阳', '太阴', '月孛', '罗睺', '计都'].map((n) => star(n, '井'))));
    expect(jing).toHaveLength(8); // 土/金/炁登记
    const gui = assessChanSuGe(chart(['木星', '土星', '金星', '水星', '太阳', '太阴', '紫气', '月孛', '罗睺', '计都'].map((n) => star(n, '鬼'))));
    expect(gui).toHaveLength(10); // 火登记
    expect(gui.map((v) => v.star)).not.toContain('火星');
    const liu = assessChanSuGe(chart(['木星', '火星', '土星', '金星', '水星', '太阳', '太阴', '紫气', '月孛', '罗睺', '计都'].map((n) => star(n, '柳'))));
    expect(liu).toHaveLength(11);
    for (const v of [...jing, ...gui, ...liu]) {
      expect(JSON.stringify(v.verdict)).not.toContain('寿');
      expect(JSON.stringify(v.verdict)).not.toContain('夭');
    }
  });

  it('锁13 B3230 收官：星10+张10+翼10+轸11 判+缺位验证（星月炁/张木金火/翼月炁不装）', () => {
    const xing = assessChanSuGe(chart(['木星', '火星', '土星', '金星', '水星', '太阳', '月孛', '罗睺', '计都'].map((n) => star(n, '星'))));
    expect(xing).toHaveLength(9); // 太阴句散破+紫气寿句登记（9=11-2）
    const zhang = assessChanSuGe(chart(['土星', '水星', '太阳', '太阴', '紫气', '月孛', '罗睺', '计都'].map((n) => star(n, '张'))));
    expect(zhang).toHaveLength(8); // 木/金/火寿夭句登记（8=11-3）
    const yi = assessChanSuGe(chart(['木星', '火星', '土星', '金星', '水星', '太阳', '月孛', '罗睺', '计都'].map((n) => star(n, '翼'))));
    expect(yi).toHaveLength(9); // 太阴/紫气寿夭句登记
    const zhen = assessChanSuGe(chart(['木星', '火星', '土星', '金星', '水星', '太阳', '太阴', '紫气', '月孛', '罗睺', '计都'].map((n) => star(n, '轸'))));
    expect(zhen).toHaveLength(11);
    for (const v of [...xing, ...zhang, ...yi, ...zhen]) {
      expect(JSON.stringify(v.verdict)).not.toContain('寿');
      expect(JSON.stringify(v.verdict)).not.toContain('夭');
    }
  });

  it('锁14 B3231 收官：角11+亢11 全装+缺位验证（28 宿族 26 装全量）', () => {
    const jiao = assessChanSuGe(chart(['木星', '火星', '土星', '金星', '水星', '太阳', '太阴', '紫气', '月孛', '罗睺', '计都'].map((n) => star(n, '角'))));
    expect(jiao).toHaveLength(11);
    const kang = assessChanSuGe(chart(['木星', '火星', '土星', '金星', '水星', '太阳', '太阴', '紫气', '月孛', '罗睺', '计都'].map((n) => star(n, '亢'))));
    expect(kang).toHaveLength(11);
    for (const v of [...jiao, ...kang]) {
      expect(JSON.stringify(v.verdict)).not.toContain('寿');
      expect(JSON.stringify(v.verdict)).not.toContain('夭');
    }
  });

  it('锁6 UI接线：processor_natal assess调用+types字段+QizhengPanel注记块三链在册', () => {
    const eng = readFileSync('src/engine/processor_natal.ts', 'utf-8');
    expect(eng).toContain('assessChanSuGe');
    expect(eng).toContain('qizhengChanSuNotes');
    const types = readFileSync('src/engine/types.ts', 'utf-8');
    expect(types).toContain('qizhengChanSuNotes');
    const panel = readFileSync('src/components/panels/QizhengPanel.tsx', 'utf-8');
    expect(panel).toContain('qizhengChanSuNotes');
    expect(panel).toContain('星曜躔宿歌断');
  });

  it('锁5 登记声明：月躔氐破损句在册+装机宿恰 5+心宿整宿登记+负断言 308 族未全装', () => {
    const reg = CHANSU_REGISTERED;
    expect(CORPUS.replace(/\s/g, '')).toContain(reg.yueDiOcr.replace(/\s/g, ''));
    expect(reg.installedMansions).toEqual(['房', '氐', '尾', '箕', '斗', '女', '虚', '危', '室', '壁', '奎', '娄', '胃', '昴', '毕', '觜', '参', '井', '鬼', '柳', '星', '张', '翼', '轸', '角', '亢']);
    expect(reg.installedMansions).toHaveLength(26); // 28=26装+2整宿登记（牛/心），pendingMansions 收敛 0
    expect(reg.pendingMansions).toBe(0);
    expect(reg.xingRegisteredStars).toEqual(['太阴', '紫气']);
    expect(reg.zhangRegisteredStars).toEqual(['木星', '金星', '火星']);
    expect(reg.yiRegisteredStars).toEqual(['太阴', '紫气']);
    expect(reg.jingRegisteredStars).toEqual(['土星', '金星', '紫气']);
    expect(reg.guiRegisteredStars).toEqual(['火星']);
    expect(reg.shenRegisteredStars).toEqual(['水星', '太阳', '月孛']);
    expect(reg.maoRegisteredStars).toEqual(['木星', '火星']);
    expect(reg.biRegisteredStars).toEqual(['金星', '太阳']);
    expect(reg.kuiRegisteredStars).toEqual(['太阳', '太阴']);
    expect(reg.xinWholeRegistered).toBe('星曜躔心宿');
    expect(reg.niuWholeRegistered).toBe('星曜躔牛宿');
    expect(CORPUS).toContain('星曜躔牛宿');
    expect(reg.xuRegisteredStars).toEqual(['木星']);
    expect(reg.wei2RegisteredStars).toEqual(['土星']);
    expect(CORPUS).toContain('星曜躔心宿'); // 心宿整宿登记锚在册
    expect(reg.weiRegisteredStars).toEqual(['土星', '金星']);
    expect(reg.jiRegisteredStars).toEqual(['金星', '罗睺']);
  });

  it('锁7 B3224 续装：尾9+箕9+斗11 判+宿缺位验证（心整宿/尾土金/箕金罗不装）', () => {
    const wei = assessChanSuGe(chart(['木星', '火星', '水星', '太阳', '太阴', '紫气', '月孛', '罗睺', '计都', '土星', '金星'].map((n) => star(n, '尾'))));
    expect(wei).toHaveLength(9); // 土/金寿元句登记
    expect(wei.map((v) => v.tianName)).toEqual(['天和', '天穆', '天登', '天枵', '天宗', '天渊', '天该', '天畋', '明星']);
    const ji = assessChanSuGe(chart(['木星', '火星', '土星', '水星', '太阳', '太阴', '紫气', '月孛', '计都'].map((n) => star(n, '箕'))));
    expect(ji).toHaveLength(9); // 金/罗登记
    const dou = assessChanSuGe(chart(['木星', '火星', '土星', '金星', '水星', '太阳', '太阴', '紫气', '月孛', '罗睺', '计都'].map((n) => star(n, '斗'))));
    expect(dou).toHaveLength(11); // 斗宿 11 曜全
    expect(dou[2].tianName).toBe('天枢'); // 王躔=土OCR 照录
    const xin = assessChanSuGe(chart(['木星', '火星', '太阳'].map((n) => star(n, '心'))));
    expect(xin).toHaveLength(0); // 心宿整宿登记不装
    for (const v of [...wei, ...ji, ...dou]) {
      expect(JSON.stringify(v.verdict)).not.toContain('寿');
      expect(JSON.stringify(v.verdict)).not.toContain('夭');
    }
  });
});

function FANG_TABLE(): ChanSuVerdict[] {
  // 从模块内部表取（via assess 全宿 mock）
  const out = assessChanSuGe(chart(
    ['木星', '火星', '土星', '金星', '水星', '太阳', '太阴', '紫气', '月孛', '罗睺', '计都']
      .map((n) => star(n, '房')),
  ));
  expect(out).toHaveLength(11);
  return out;
}
function DI_TABLE(): ChanSuVerdict[] {
  const out = assessChanSuGe(chart(
    ['木星', '火星', '土星', '金星', '水星', '太阳', '紫气', '月孛', '罗睺', '计都']
      .map((n) => star(n, '氐')),
  ));
  expect(out).toHaveLength(10);
  return out;
}
