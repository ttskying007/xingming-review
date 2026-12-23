import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * B3354 — 果老《观星要诀》24 秘法装机状态对账锁
 *
 * 语证目录（zhangguo_xingzong L1098）：
 *  观星要诀、看三主、论四时、分昼夜、辨阴阳、推迟留、考伏逆、明禄贵、利生旺、
 *  忌断躔、逢死绝、太岁冲、神煞露、寿令泄、克命度、六甲空、四刑忌、值难枵、怒失令、
 *  煞迭煞、鬼见鬼、利添利、空中空、扶阳势、三灭关
 *
 * 锁语义（防「以为全装了」与「以为都没装」两种误判）：
 *  - 14 条本命可判线必须仍在本引擎（rule 字符串存在）
 *  - 9 条限运/度级线必须在头注标 ❌ 且写明共性原因（限行/流年二限数据）
 *  - 「论四时」须标注另域评估（不属本引擎），不列入缺口
 */

const SRC = readFileSync(join(__dirname, '../../src/engine/qizheng/qizheng_guanxing_mifa.ts'), 'utf8');

const IMPLEMENTED = [
  '看三主', '分昼夜', '辨阴阳', '推迟留', '明禄贵', '忌断躔', '神煞露',
  '寿令泄', '六甲空', '四刑忌', '值难枵', '怒失令', '利添利', '扶阳势', '利生旺', '逢死绝', '考伏逆', '空中空', '太岁冲',
];

// B3355 利生旺/B3356 逢死绝/B3358 空中空·太岁冲/B3359 考伏逆 已实装（19 线），缺口降至 4
// 注：空中空/太岁冲 实现于 qizheng_xianlun_shensha.ts（非本文件 rule 字符串）
const GAPS = ['克命度', '煞迭煞', '鬼见鬼', '三灭关'];

describe('B3354 观星要诀 24 秘法状态对账', () => {
  it('锁1：17 条本命线 rule 字符串在位（限运两法在姊妹模块）', () => {
    for (const r of IMPLEMENTED.filter((x) => !['空中空', '太岁冲'].includes(x))) {
      expect(SRC.includes(`rule: '${r}'`), `缺 rule: ${r}`).toBe(true);
    }
    const SIB = readFileSync(join(__dirname, '../../src/engine/qizheng/qizheng_xianlun_shensha.ts'), 'utf8');
    for (const r of ['空中空', '太岁冲']) expect(SIB.includes(`'${r}'`), `姊妹模块缺 ${r}`).toBe(true);
  });

  it('锁2：4 条度级/限运线在头注点名且写明原因', () => {
    for (const g of GAPS) expect(SRC.includes(g), `头注缺 ${g}`).toBe(true);
    expect(SRC).toContain('限行/流年二限 + 度级躔度对撞');
  });

  it('锁3：论四时标注为另域（四时赋/寒暖燥湿），不列入缺口', () => {
    expect(SRC).toContain('论四时');
    expect(SRC).toContain('另在四时赋');
  });

  it('锁4：19 + 4 + 1 = 24（秘法全覆盖，无漏项）', () => {
    expect(IMPLEMENTED.length + GAPS.length + 1).toBe(24);
  });
});
