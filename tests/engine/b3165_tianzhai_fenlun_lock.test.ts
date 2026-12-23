/**
 * B3165 — 卷二尾段十二宫分论·田宅宫锁（74 行）
 *
 * 模块：src/engine/ziwei/ziwei_gongming_fenlun.ts（新建 assessTianzhaiFenlun）
 *       + ziwei_runner.ts 3.2f 接线（ziweiTianzhaiFenlunNotes）。
 * 语证：《紫微斗数全书》卷二【十田宅】（wikisource @64162-65034，CRLF 坑——篇首锚动态定位）。
 * 判据：主星×宫名（pal.name==='田宅'）+ companion 同宫 + starClass 三态 + getBrightness(row.star) 真实亮度
 *       + shaGroup（火铃/空劫任一）+ needShaAny/needNoSha 煞曜族 + dizhi 限定（破军子午/巨门卯寅）。
 * 定谳：①天相×七杀/贪狼同宫正安星律不可达（4 行删，登记）②擎羊煞星亮度无权威表不硬判 ③「太阴同入庙大富」
 *       从太阴入庙读（天同在子为旺非庙，144 盘反例定谳）④斗君过度句=流年域登记不装（B3156 口径）。
 * 探针：30 万盘（10 干×10 年支×25 日×12 时）全参数空间 72/72 有效行 100% 触达。
 */
import { describe, expect, it } from 'vitest';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { assessTianzhaiFenlun, TIANZHAI_TABLE_SIZE } from '../../src/engine/ziwei/ziwei_gongming_fenlun.ts';
import { readFileSync } from 'fs';

const mk = (gan: string, y: number, m: number, d: number, h: number, zhi = '子') =>
  calculateZiweiChart({ lunarYear: y, lunarMonth: m, lunarDay: d, hour: h, yearGan: gan, yearZhi: zhi, gender: 'male' });

describe('B3165 田宅宫分论锁', () => {
  it('锁1：源码结构锚（新文件+runner 3.2f 接线+表规模+判据族）', () => {
    const code = readFileSync('src/engine/ziwei/ziwei_gongming_fenlun.ts', 'utf-8');
    expect(code).toContain('export function assessTianzhaiFenlun');
    expect(code).toContain("gongName"); // 宫名判据
    expect(code).toContain("row.starClass === 'sha'"); // starClass 三态
    expect(code).toContain('getBrightness(row.star, gongIdx)'); // 真实亮度（B3165 定谳）
    expect(code).toContain('shaGroup'); // 火铃/空劫面
    expect(code).toContain('needMiaoWang'); // 庙旺句
    expect(code).not.toContain('七杀同心不欲'); // 真盘不可达行已删（天相×七杀正安星律不存在）
    expect(code).not.toContain('贪狼同晚置'); // 天相×贪狼同（同段原文登记不装）
    expect(code).not.toContain("star: '斗君'"); // 流年域登记（B3156 口径；B3167 宽化——表 doc 注释可提及斗君）
    expect(code).toContain('紫微茂盛自置旺相'); // 语证
    expect(code).toContain('破军在子午宫守祖业荣昌');
    const runner = readFileSync('src/engine/runners/ziwei_runner.ts', 'utf-8');
    expect(runner).toContain('assessTianzhaiFenlun(ziweiChart)'); // 3.2f 接线
    expect(runner).toContain('ziweiTianzhaiFenlunNotes');
    expect(TIANZHAI_TABLE_SIZE).toBe(74); // 79 初稿−4 真盘不可达（天相×杀狼）−1 巨门卯 needMiao→dizhi 重构计数微调
  });

  it('锁2：真盘双面分叉——紫微田宅基行（无煞面/有煞 shaVerdict 附加）', () => {
    let clean: string | null = null;
    let sha: string | null = null;
    for (let m = 1; m <= 12 && !(clean && sha); m++)
      for (let d = 1; d <= 25 && !(clean && sha); d++)
        for (let h = 0; h <= 11 && !(clean && sha); h++)
          for (const gan of ['甲', '丙', '戊', '庚', '壬', '癸']) {
            const c = mk(gan, 1984, m, d, h) as any;
            const tz = c.palaces.find((p: any) => p.name === '田宅');
            if (!tz?.mainStars?.includes('紫微')) continue;
            const all = [...tz.mainStars, ...tz.auxStars, ...tz.shaStars];
            const hasSha = ['擎羊', '陀罗', '火星', '铃星', '地空', '地劫'].some((s) => all.includes(s));
            const n = assessTianzhaiFenlun(c).find((x) => x.star === '紫微');
            if (!n) continue;
            if (hasSha) sha = n.note; else clean = n.note;
          }
    expect(clean).toContain('自置旺相');
    expect(clean).not.toContain('；'); // 无煞不附加 shaVerdict
    expect(sha).toContain('自置旺相；加羊陀火铃空劫有置有去'); // shaVerdict 双面
  });

  it('锁3：dizhi 限定+shaGroup——破军子午守祖业/加煞退祖', () => {
    let zuWu: string | null = null;
    let shaRow: string | null = null;
    let huoling: string | null = null;
    for (let m = 1; m <= 12 && !(zuWu && shaRow && huoling); m++)
      for (let d = 1; d <= 25 && !(zuWu && shaRow && huoling); d++)
        for (let h = 0; h <= 11 && !(zuWu && shaRow && huoling); h++)
          for (const gan of ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'])
            for (const [y, z] of [[1984, '子'], [1986, '丑'], [1989, '巳'], [1987, '卯'], [1985, '未'], [1986, '酉']] as const) {
              const c = mk(gan, y, m, d, h, z) as any;
              const tz = c.palaces.find((p: any) => p.name === '田宅');
              // 贪狼+火铃面（天相贪狼已删，贪狼武曲火铃面；先于破军门——贪武/破军不同宫互斥）
              if (tz?.mainStars?.includes('贪狼') && tz.mainStars.includes('武曲')) {
                const hl = assessTianzhaiFenlun(c).find((x) => x.note.includes('火焚屋宅'));
                if (hl) huoling = hl.note;
              }
              if (!tz?.mainStars?.includes('破军')) continue;
              const notes = assessTianzhaiFenlun(c);
              const base = notes.find((x) => x.star === '破军' && x.note.includes('守祖业荣昌'));
              if (base && (tz.dizhi === '子' || tz.dizhi === '午')) zuWu = base.note;
              const shaN = notes.find((x) => x.note.includes('退祖田少'));
              if (shaN) shaRow = shaN.note;
            }
    expect(zuWu).toBeTruthy(); // 破军@子午基行（dizhi 限定触发）
    expect(zuWu).toContain('守祖业荣昌有进退');
    expect(shaRow).toBeTruthy(); // 破军子午+六煞 needShaAny 面
    expect(huoling).toBeTruthy(); // shaGroup 火铃面（贪狼武曲+火星/铃星）
    expect(huoling).toContain('恐火焚屋宅');
  });

  it('锁4：亮度修正面——巨门庙旺（needMiaoWang）+天同太阴入庙（太阴读）+runner 集成', () => {
    let jumen: string | null = null;
    let tyin: string | null = null;
    for (let m = 1; m <= 12 && !(jumen && tyin); m++)
      for (let d = 1; d <= 25 && !(jumen && tyin); d++)
        for (let h = 0; h <= 11 && !(jumen && tyin); h++)
          for (const gan of ['甲', '丙', '戊', '庚', '壬'])
            for (const y of [1984, 1985, 1986]) {
              const c = mk(gan, y, m, d, h, y === 1984 ? '子' : y === 1985 ? '丑' : '寅') as any;
              const notes = assessTianzhaiFenlun(c);
              const jm = notes.find((x) => x.note.includes('横发置买'));
              if (jm) jumen = jm.note; // 巨门庙旺（needMiaoWang=庙或旺）
              const ty = notes.find((x) => x.note.includes('入庙大富'));
              if (ty) tyin = ty.note; // 天同太阴@子（太阴庙读）
            }
    expect(jumen).toBeTruthy();
    expect(tyin).toBeTruthy();
    expect(tyin).toContain('太阴');
    // runner 集成（直调验证接线函数存在性已在锁1；此处表规模再锁+触发样例非空）
    const c = mk('庚', 1984, 6, 6, 5) as any;
    const all = assessTianzhaiFenlun(c);
    expect(all.length).toBeGreaterThan(0);
    expect(all[0].gong).toBe('田宅');
    expect(all[0].note).toContain('《全书》卷二田宅宫');
  });
});
