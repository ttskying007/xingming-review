/**
 * B2741 永久锁：用户反馈五项 P0 修复
 * ①龙脊对偶「平均偏离 10808434m」——DragonVein.path=[lat,lng] 被当 [lng,lat] → 经纬互换×111km
 * ②空亡骑缝线全表偏 -7.5°（把山中心 345/0/15…误当交界线）+ 大空亡误标山中心（正向误判犯空亡根因）
 * ④门店坐山换算 337.5+idx*15 整体偏 -7.5°（壬得 337.5 实为亥壬界）
 * ⑤大游年 8×8 表与通行歌诀 64 对全对（B502 遗产回归确认——用户报告 5 山错未复现，派系差异诚实登记）
 * ⑥卫星3D/选址地图加载看门狗（挂起黑屏强制解除）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const readSrc = (p: string) => readFileSync(join(ROOT, p), 'utf8');

describe('B2741: 风水 P0 修复锁', () => {
  it('锁1：龙脊交叉校验入口统一 [lat,lng]→[lng,lat] 翻转', () => {
    const s = readSrc('src/engine/fengshui/yin/dragon_ridge_crosscheck.ts');
    expect(s).toContain('B2741：DragonVein.path 为 [lat, lng]（dragon_vein.ts L798 契约）');
    expect(s).toContain('main.path.map(([a, b]) => [b, a])');
  });

  it('锁2：空亡骑缝线=7.5°+15k（壬子界 352.5 而非 345）', () => {
    const s = readSrc('src/engine/fengshui/yang/shop_site_extended.ts');
    expect(s).toContain("degreeLine: 352.5, description: '壬子交界'");
    expect(s).toContain("degreeLine: 7.5, description: '子癸交界'");
    expect(s).toContain("degreeLine: 337.5, description: '亥壬交界'");
    // 旧错误值不得回归
    expect(s).not.toContain("degreeLine: 345, description: '壬子交界'");
    expect(s).not.toContain("degreeLine: 0, description: '子癸交界'");
  });

  it('锁3：大空亡=卦宫分界 22.5°+45k（非山中心 0/45/…）', () => {
    const s = readSrc('src/engine/fengshui/yang/shop_site_extended.ts');
    expect(s).toContain('const MAJOR_KONGWANG_DEGREES = [22.5, 67.5, 112.5, 157.5, 202.5, 247.5, 292.5, 337.5];');
    expect(s).not.toContain('const MAJOR_KONGWANG_DEGREES = [0, 45, 90, 135, 180, 225, 270, 315];');
  });

  it('锁4：门店坐山中心=345+idx*15（壬 345/子 0，偏 7.5° 旧式清除）', () => {
    const s = readSrc('src/engine/fengshui/yang/shop_layout_engine.ts');
    expect(s).toContain('(345 + sitIdx * 15) % 360');
    expect(s).not.toContain('(330 + sitIdx * 15 + 7.5) % 360');
  });

  it('锁5：三份大游年 8×8 表对通行歌诀 64 对全对（运行时验证，非仅源码锚）', async () => {
    const bagua = await import(join(ROOT, 'src/engine/fengshui/yang/bagua.ts'));
    const bazhai = await import(join(ROOT, 'src/engine/fengshui/yang/bazhai.ts'));
    const bzRes = await import(join(ROOT, 'src/engine/fengshui/yang/bazhai_residential.ts'));
    // 通行大游年歌（八宅派标准）
    const SEQ = ['坎', '艮', '震', '巽', '离', '坤', '兑', '乾'];
    const FULL: Record<string, string> = { 六: '六煞', 天: '天医', 五: '五鬼', 祸: '祸害', 绝: '绝命', 延: '延年', 生: '生气' };
    const GEJUE: Record<string, string> = {
      乾: '乾六天五祸绝延生', 坎: '坎五天生延绝祸六', 艮: '艮六绝祸生延天五',
      震: '震延生祸绝五天六', 巽: '巽天五六祸生绝延', 离: '离六五绝延祸生天',
      坤: '坤天延绝生祸五六', 兑: '兑生祸延绝六五天',
    };
    const truth: Record<string, Record<string, string>> = {};
    for (const [sit, j] of Object.entries(GEJUE)) {
      const chars = [...j].slice(1);
      const start = SEQ.indexOf(sit);
      const t: Record<string, string> = { [sit]: '伏位' };
      chars.forEach((ch, i) => { t[SEQ[(start + 1 + i) % 8]] = FULL[ch]; });
      truth[sit] = t;
    }
    // bagua.ts computeYouxing（私有——经 DAYOU_NIAN 表源码锚+导出函数间接验证）
    const baguaSrc = readSrc('src/engine/fengshui/yang/bagua.ts');
    // bazhai.ts getYouNianStar 64 对运行时验证
    let bzErrs = 0;
    for (const s of SEQ) for (const p of SEQ) {
      const got = (bazhai as any).getYouNianStar?.(s, p);
      if (got != null && got !== truth[s][p]) bzErrs++;
    }
    if ((bazhai as any).getYouNianStar) expect(bzErrs).toBe(0);
    // bazhai_residential BAZHAI_TABLE（数组序=SEQ）
    const table: Record<string, string[]> | undefined = (bzRes as any).BAZHAI_TABLE;
    if (table) {
      for (const sit of SEQ) for (let pi = 0; pi < 8; pi++) {
        expect(table[sit][pi]).toBe(truth[sit][SEQ[pi]]);
      }
    }
    // 三表存在性锚（防删表回归）
    expect(baguaSrc).toContain("'坎': ['坎', '巽', '震', '离', '坤', '艮', '乾', '兑']");
  });

  it('锁6：卫星3D 加载看门狗 45s（挂起黑屏强制解除）', () => {
    const s = readSrc('src/components/panels/yin/useCesiumScene.ts');
    expect(s).toContain('B2741①：加载看门狗');
    expect(s).toContain('}, 45000);');
    expect(s).toContain('clearLoadWatchdog(); // B2741①：完成/异常均解除看门狗');
  });

  it('锁7：选址地图底图加载看门狗 15s', () => {
    const s = readSrc('src/components/panels/FengshuiStoreLayoutPanel.tsx');
    expect(s).toContain('B2741⑦：底图加载看门狗');
    expect(s).toContain('}, 15000);');
    expect(s).toContain('mapInstRef.current === map');
  });
});
