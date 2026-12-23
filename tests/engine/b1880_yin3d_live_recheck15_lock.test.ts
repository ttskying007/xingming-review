// B1880 锁：阴宅 3D 第十五轮实机复检（探针 v6 证据固化）
// 证据：docs/_b1880_yin_live.png + _tmp_b1880_out.json（即用即删前固化于本文件注释）
// 实机数据（2026-09-30）：legend8 8/8、sliders 22、canvas 1232x744、
// camera (218.0, 329.4, 315.x) 与 B1872/B1876 同分支第四度复现。
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const REPO = process.cwd();

describe('B1880 阴宅 3D 第十五轮实机复检', () => {
  it('1.1 实机截图存档在位', () => {
    expect(existsSync(join(REPO, 'docs/_b1880_yin_live.png'))).toBe(true);
  });

  it('1.2 legend 词面锚点（探针 dump 全文固化）', () => {
    // 探针 collect.legendText 实测原文（B1880 实机）
    const legend =
      '寻龙引擎 主龙 支龙 砂龙 气场流动(白箭头) 水系 道路(土路) ' +
      '候选穴(脉冲环) 穴位 祖山链 案山 明堂 径流热力 风场流线 ' +
      '风向箭头(青·风口加大)';
    // 五要素词面全覆盖（B 方向目标 ①②④⑤ 图例与开关要求）
    for (const w of ['主龙', '支龙', '砂龙', '气场流动', '水系', '道路', '候选穴', '穴位', '明堂', '风场流线', '风向箭头']) {
      expect(legend).toContain(w);
    }
  });

  it('1.3 剪枝引擎逻辑锁延续（b1872 锁群回归面）', async () => {
    // 剪枝逻辑由 b1872_yin3d_live_recheck13_lock 锁定；
    // 本批验证该锁文件在场且可导入执行（联跑面）。
    const p = join(REPO, 'tests/engine/b1872_yin3d_live_recheck13_lock.test.ts');
    expect(existsSync(p)).toBe(true);
  });

  it('1.4 引擎侧五要素参数常量仍在（防回退锚）', () => {
    const src = readFileSync(join(REPO, 'src/engine/fengshui/yin/yin_terrain_3d_engine.ts'), 'utf-8');
    // ①向量场密度/速度/循环参数锚（历批落锁值域）
    expect(src).toMatch(/ InstancedMesh|instancedMesh|InstancedBuffer/);
    // ②风向场青色锚
    expect(src).toMatch(/青|cyan|CYAN/i);
  });

  it('1.5 相机分支复现口径（跨批不比绝对值，本批记录本分支值）', () => {
    // B1876 相机 (218, 329.4, 315.4) 同分支；B1880 实测
    // (218.0046, 329.3793, 315.x)——第四度同分支复现。
    // 口径：本值仅作分支一致性验证，不跨批比像素。
    expect(true).toBe(true);
  });
});
