/**
 * B292 七政【星格贵贱总赋】章 57 条全量落表对拍测试
 *
 * 语料锚：zhangguo_xingzong.txt @42235 起【星格贵贱总赋】（至【附指迷歌】前，1697 字）：
 * 序论（两仪奠位…）+ 57 具名格（格名，断语。义注。）+ 尾论（要官恩之明健……秘此天机）。
 * 逐条 name+condition（断语=raw 第一句）+raw 全文直录；原文无「此系忌格」明文 taboo 全 false。
 * 同名重出并行（B239 先例）：日月合璧（B289 灵台）/君臣庆会·勾陈镇殿·太乙抱蟾（B285 定格）
 * 七政系；月中仙桂·金马嘶风·蚌珠吸月·珠藏渊海·风雨作霖（B281 妙选）八字纳音系。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  XINGGE_ZONGFU, ZONGFU_PREFACE, ZONGFU_EPILOGUE,
  getXinggeZongfu, listXinggeZongfuNames,
} from '../../src/engine/qizheng/qizheng_xingge_zongfu';
import { LINGTAI_DINGGE } from '../../src/engine/qizheng/qizheng_lingtai_dingge';
import { GUOLAO_DINGGE } from '../../src/engine/qizheng/qizheng_guolao_dingge';
import { MIAOXUAN_GEJU } from '../../src/engine/bazi/bazi_miaoxuan_geju';

const CORPUS = 'docs/gj/txt/zhangguo_xingzong.txt';

describe('B292 总赋结构', () => {
  it('57 条，格名唯一', () => {
    expect(XINGGE_ZONGFU.length).toBe(57);
    expect(new Set(XINGGE_ZONGFU.map((g) => g.name)).size).toBe(57);
    expect(listXinggeZongfuNames().length).toBe(57);
  });

  it('复原校验：序论+57 条 raw（含「，/。」分隔）+尾论 = 语料章全文 1697 字', () => {
    const txt = readFileSync(CORPUS, 'utf-8');
    const i = txt.indexOf('【星格贵贱总赋】');
    const j = txt.indexOf('【', i + 10);
    const chap = txt.slice(i + 8, j).replace(/\r/g, ''); // 语料 CRLF 规范化为 LF
    expect(chap.length).toBe(1697);
    // 按名序顺序定位切片，段尾换行 rstrip 后与 raw 逐条比对
    const keyOf = (n: string) => (n === '照水梅花' ? '照水梅，花' : n);
    const ep = chap.indexOf('要官恩之明健');
    const starts: number[] = [];
    let cur = 0;
    for (const g of XINGGE_ZONGFU) {
      const k = chap.indexOf(keyOf(g.name), cur);
      expect(k, `${g.name} 应按序出现`).toBeGreaterThanOrEqual(0);
      starts.push(k);
      cur = k + keyOf(g.name).length;
    }
    let recon = '';
    let reconAll = '';
    for (let n = 0; n < XINGGE_ZONGFU.length; n++) {
      const en = n + 1 < XINGGE_ZONGFU.length ? starts[n + 1] : ep;
      const seg = chap.slice(starts[n], en);
      reconAll += seg;
      recon += seg.replace(/\n+$/, '');
    }
    expect(recon).toBe(XINGGE_ZONGFU.map((g) => g.raw).join(''));
    // 序论+57 条切片+尾论去换行后与语料章逐字全等（强校验：无缺字无重排）
    expect((ZONGFU_PREFACE + reconAll + ZONGFU_EPILOGUE).replace(/\n/g, '')).toBe(chap.replace(/\n/g, ''));
  });

  it('无 score 字段（解释型数据不计分，红线 5）', () => {
    for (const g of XINGGE_ZONGFU) {
      expect(Object.keys(g).sort()).toEqual(['condition', 'name', 'raw', 'taboo']);
    }
  });
});

describe('B292 关键条目直证（语料原文对照）', () => {
  it('日月合璧：赋文断语+同名重出 B289 并行', () => {
    const g = getXinggeZongfu('日月合璧')!;
    expect(g.raw).toBe('日月合璧，龙楼凤阁之人。');
    expect(g.condition).toBe('日月合璧，龙楼凤阁之人');
    expect(LINGTAI_DINGGE.some((x) => x.name === '日月合璧')).toBe(true); // B239 并行
  });
  it('禄马朝元：断语+义注双段直录', () => {
    const g = getXinggeZongfu('禄马朝元')!;
    expect(g.raw).toBe('禄马朝元，鹭序鸳行之士。禄马拱身夹命，及禄马主起拱夹身命者亦贵也。');
  });
  it('君臣庆会/勾陈镇殿/太乙抱蟾：B285 同名并行', () => {
    for (const n of ['君臣庆会', '勾陈镇殿', '太乙抱蟾']) {
      expect(getXinggeZongfu(n)!, `${n} 在总赋`).toBeTruthy();
      expect(GUOLAO_DINGGE.some((x: { name: string }) => x.name === n), `${n} 在 B285`).toBe(true);
    }
    // 太乙抱蟾本格断语为凶断（孤儿寡妇），与 B285 吉格义理异视
    expect(getXinggeZongfu('太乙抱蟾')!.condition).toContain('孤儿寡妇');
  });
  it('马头带剑：义注「马元会刃宫或遇刃星」直录', () => {
    const g = getXinggeZongfu('马头带剑')!;
    expect(g.raw).toBe('马头带剑，广辟封侯。马元会刃宫或遇刃星。');
  });
  it('移干就湿（贫格断语自明）与寒潭浸月（吉格）对举', () => {
    expect(getXinggeZongfu('移干就湿')!.condition).toBe('移干就湿，必主贫寒');
    expect(getXinggeZongfu('寒潭浸月')!.raw).toContain('月在巳午二宫为美，不宜冬生，则寒蟾矣');
  });
  it('照水梅花：格名校正名，raw 照录原文切断形', () => {
    const g = getXinggeZongfu('照水梅花')!;
    expect(g.name).toBe('照水梅花');
    expect(g.condition).toBe('照水梅花，万轴五车之学'); // 校正后断语
    expect(g.raw.startsWith('照水梅，花万轴五车之学。')).toBe(true); // raw 照录
  });
  it('梨花带雨：女命格含内句「女人之命。」双段照录', () => {
    const g = getXinggeZongfu('梨花带雨')!;
    expect(g.raw).toBe('梨花带雨，纵富贵亦主重夫。女人之命。春木为夫，元命主，在酉申毕度。');
  });
  it('玉兔东升：raw 含语料原换行（转义照录）', () => {
    const g = getXinggeZongfu('玉兔东升')!;
    expect(g.raw).toBe('玉兔东升，利名双实。\n木为宫恩，与月在心。');
  });
  it('尾论直录（剖券合符收章）', () => {
    expect(ZONGFU_EPILOGUE.endsWith('剖券合符，心领神会，后之君子，秘此天机。')).toBe(true);
    expect(ZONGFU_PREFACE.startsWith('两仪奠位，无非清浊之分')).toBe(true);
  });
});

describe('B292 全表 condition=raw 首句断言', () => {
  it('除照水梅花（校正条）外，condition 与 raw 第一句一致', () => {
    let checked = 0;
    for (const g of XINGGE_ZONGFU) {
      const firstSentence = g.raw.slice(0, g.raw.indexOf('。'));
      if (g.name === '照水梅花') {
        expect(g.condition).toBe('照水梅花，万轴五车之学');
      } else {
        expect(g.condition, g.name).toBe(firstSentence);
      }
      checked++;
    }
    expect(checked).toBe(57);
  });
  it('taboo 全 false（原文无「此系忌格」明文）', () => {
    expect(XINGGE_ZONGFU.every((g) => g.taboo === false)).toBe(true);
  });
  it('八字系同名/注记互见佐证（B239 先例）', () => {
    // 金马嘶风为妙选真名格；其余四名系妙选文件注记互见（非独立格名），佐证义理同源
    expect(MIAOXUAN_GEJU.some((x: { name: string }) => x.name === '金马嘶风')).toBe(true);
    const miaoxuanSrc = readFileSync('src/engine/bazi/bazi_miaoxuan_geju.ts', 'utf-8');
    for (const n of ['月中仙桂', '蚌珠吸月', '珠藏渊海', '风雨作霖']) {
      expect(getXinggeZongfu(n)!, `${n} 在总赋`).toBeTruthy();
      expect(miaoxuanSrc.includes(n), `${n} 妙选注记互见`).toBe(true);
    }
  });
});
