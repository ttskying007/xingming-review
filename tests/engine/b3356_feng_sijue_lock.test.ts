import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { assessFengSiJue } from '../../src/engine/qizheng/qizheng_guanxing_mifa';

/**
 * B3356 — 果老《观星要诀》第 16 线「逢死绝」静态面实装
 *
 * 语证（zhangguo_xingzong L1132）：
 *  「命坐败宫，身入死绝，纵吉亦贫，大限又在死绝之地，小限犯原流旬空，太岁天空，决死之兆。」
 *  「死绝休囚不足观，宫身度主怕相干，若逢二限行空地，薤露歌声日落山。」
 *
 * 静态判面：命宫支 × 命宫主五行 = 沐浴（败宫）；身宫支 × 身宫主五行 = 死/绝。
 *  二者俱见 → 「纵吉亦贫」；单项 → 休囚提示（不断纵吉亦贫）。
 * 限运层（二限行空/太岁天空 → 决死）**未实装**（无二限入参），已登记。
 */

const SRC = readFileSync(join(__dirname, '../../src/engine/qizheng/qizheng_guanxing_mifa.ts'), 'utf8');

describe('B3356 逢死绝（观星要诀第 16 线）', () => {
  it('锁1：命败（木沐浴=子）+ 身死绝（火死=酉? 火长生寅→死=酉）→ 纵吉亦贫', () => {
    // 木长生亥 → 沐浴=子；火长生寅 → 死=酉、绝=申
    const r = assessFengSiJue('子', '木星', '酉', '火星');
    expect(r).toHaveLength(1);
    expect(r[0].verdict).toContain('命坐败宫身入死绝');
    expect(r[0].verdict).toContain('纵吉亦贫');
    expect(r[0].quote).toContain('纵吉亦贫');
  });

  it('锁2：绝地亦算（身宫入绝）', () => {
    const r = assessFengSiJue('子', '木', '申', '火');
    expect(r[0].verdict).toContain('纵吉亦贫');
  });

  it('锁3：单项只出休囚提示，不作纵吉亦贫断', () => {
    const mingOnly = assessFengSiJue('子', '木星', '午', '火星');
    expect(mingOnly).toHaveLength(1);
    expect(mingOnly[0].verdict).toContain('坐败宫');
    // 单项不得给出合断（合断文案含「命坐败宫身入死绝」）
    expect(mingOnly[0].verdict).not.toContain('命坐败宫身入死绝');
    expect(mingOnly[0].quote).not.toContain('纵吉亦贫');

    const shenOnly = assessFengSiJue('午', '木星', '酉', '火星');
    expect(shenOnly[0].verdict).toContain('入死地');
    expect(shenOnly[0].verdict).not.toContain('命坐败宫身入死绝');
    expect(shenOnly[0].quote).not.toContain('纵吉亦贫');
  });

  it('锁3b：命身俱败绝 + 原空已犯 → 合断追加「原空已犯」且标注限运待复核', () => {
    const r = assessFengSiJue('子', '木星', '酉', '火星', ['命宫子']);
    expect(r[0].verdict).toContain('已犯年柱旬空（原空）');
    expect(r[0].verdict).toContain('限运层待复核');
  });

  it('锁3c：未传原空时不得出现「原空已犯」字样', () => {
    const r = assessFengSiJue('子', '木星', '酉', '火星');
    expect(r[0].verdict).not.toContain('原空');
  });

  it('锁4：俱不见则不注', () => {
    // 木：长生亥、帝旺卯；火：长生寅、帝旺午
    expect(assessFengSiJue('亥', '木', '午', '火')).toHaveLength(0);
  });

  it('锁5：主引擎接线 + 头注更新为 16 线/7 缺口', () => {
    expect(SRC).toContain('assessFengSiJue(chart.mingGongName, chart.mingGongRuler, chart.shenGongName, chart.shenGongRuler, fengSiYuanKong)');
    expect(SRC).toContain('扩到 **19 线**');
    expect(SRC).toContain('逢死绝 / 考伏逆（17）');
    expect(SRC).toContain('克命度 / 煞迭煞 / 鬼见鬼 / 三灭关（4）');
  });
});
