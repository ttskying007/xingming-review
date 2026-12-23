import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * B3343 — 住宅布局（阳宅）实机复检证据锁（B3186 后周期回归）
 *
 * 实机证据：docs/_b3343_evidence.json + docs/_b3343_home_layout.png
 * 探针：scripts/probe_home_layout_recheck.mjs
 *
 * 稳定锚（B2942/B2951/B3030 定谳，参数无关部分）：
 *  - 气场评分 52/100、路径 28 条、太极场 5 个
 *  - 词面：缺角缺卦检测 / 流派详批（22 门派合参）/ 综合评分
 *  - pageerror = 0
 * 诚实登记：
 *  - 布局方案综合评分随「预设户型 × 坐向」参数变（本轮两室一厅默认坐向 67；B2942 乾山巽向 75）——不作稳定锚
 *  - 本轮未展开八宅手风琴，八方位星值未逐位核验（登记，下次补）
 */

const EV = JSON.parse(readFileSync(join(__dirname, '../../docs/_b3343_evidence.json'), 'utf8'));
const PROBE = readFileSync(join(__dirname, '../../scripts/probe_home_layout_recheck.mjs'), 'utf8');

describe('B3343 住宅布局实机复检（证据锁）', () => {
  it('锁1：气动三锚与基线逐字一致（52/28/5）', () => {
    expect(EV.words.qi).toBe('气场评分: 52/100');
    expect(EV.words.paths).toBe('路径: 28条');
    expect(EV.words.taiji).toBe('太极场: 5个');
  });

  it('锁2：结果区词面在位（缺角 / 流派 22 门派 / 综合评分）', () => {
    expect(EV.words.missing).toContain('缺角');
    expect(EV.words.schools).toContain('22 门派');
    expect(EV.words.layoutScore).toMatch(/综合评分\s*\d+\/100/);
  });

  it('锁3：预设选用与零 pageerror', () => {
    expect(EV.steps[0].v).toContain('两室一厅');
    expect(EV.pageerrorCount).toBe(0);
  });

  it('锁4：探针配方锚点（懒加载标题 / 预设展开 / 推算按钮 / 真3D tab）', () => {
    expect(PROBE).toContain('住宅风水设计');
    expect(PROBE).toContain('预设户型模板');
    expect(PROBE).toContain('启动多维风水推算');
    expect(PROBE).toContain('气场评分');
  });
});
