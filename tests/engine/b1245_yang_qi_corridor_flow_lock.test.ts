import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { DEFAULT_QI_SIM_CONFIG } from '../../src/engine/fengshui/qi_simulation/types.ts';

const PHYS = readFileSync(resolve(__dirname, '../../src/engine/fengshui/qi_simulation/physarum_field.ts'), 'utf-8');
const VIEW = readFileSync(resolve(__dirname, '../../src/components/panels/yang/QiFieldSimView.tsx'), 'utf-8');

/**
 * B1245：阳宅 2D 气场动线——用户参考图1 反馈三态对照落锁。
 * ① 红色高亮路径沿走廊流动 = 信息素高密度路径（B1202 经典热力色带 红=高/绿=低 已对标）；
 * ② 绿色扩散区 = 色带低值端 + pheromoneDiffusion 扩散；
 * ③ 热力连续场脉动 = ImageData 连续场 + 渲染层 pulse；
 * ④ 不能穿墙 = 信息素硬约束（damping>0.5 不沉积/不进入）+ 速度场 wallDamping 0.985（B1245 收紧）。
 */
describe('B1245 阳宅 2D 气场动线锁（用户反馈三态对照）', () => {
  it('① 红色高密度走廊路径：B1202 经典色带（红=高/绿=低）仍挂载于信息素层', () => {
    expect(VIEW).toContain('对标用户参考图1');
    expect(VIEW).toContain('layers.pheromone');
  });

  it('② 连续场脉动：渲染层 pulse 正弦调制存在', () => {
    expect(VIEW).toContain('0.5 + 0.5 * Math.sin(phase)');
  });

  it('③ 不穿墙（信息素侧）：墙格不沉积/探向重选', () => {
    expect(PHYS).toContain('this.damping[i] > 0.5) return -1');
    expect(PHYS).toContain('damping[gi] > 0.5');
  });

  it('④ 不穿墙（速度场侧）：wallDamping 收紧 0.92→0.985（B1245）', () => {
    expect(DEFAULT_QI_SIM_CONFIG.wallDamping).toBe(0.985);
  });
});
