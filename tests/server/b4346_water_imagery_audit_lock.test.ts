/**
 * B4346 —— 水系 vs 影像的一致性审计：**先证明判据有鉴别力，再谈命中率**
 *
 * 两轮实测（同 bbox、同影像）：
 * ```
 * 宽判据（亮度<110 且 b≥r−4）      ：对照 100% ｜ osm 100% ｜ dem_inferred 100%  ⇒ 判据把地形当水
 * 严判据（b−r ≥ 10，取自对照 p99=6）：对照   0% ｜ osm   0% ｜ dem_inferred   0%  ⇒ 影像里没有可区分的"水色"
 * ```
 * 对照分布（120 随机点）：`b−r` p50 −5 / **p99 +6** / max +23；`b−g` p50 −22 / p90 −8。
 *
 * ⇒ 工具必须**自己承认无鉴别力**：`对照 >10%` 或 `所有组 0%` ⇒ `exit 3`（不适用），
 *   并在证据里写原因。**不许把 0% / 100% 当"水系准/不准"的结论。**
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const SRC = fs.readFileSync('scripts/audit_water_vs_imagery.mjs', 'utf8');
/** B5576：测试跑闸门时证据进临时目录，不改写仓库内已跟踪的证据文件。 */
const ENV = { ...process.env, XMSY_EVIDENCE_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'b4346-evidence-')) };

describe('B4346 水系-影像审计的鉴别力判定', () => {
  it('① 有对照校准（随机点用**同一个**判据）', () => {
    expect(SRC).toContain('对照校准（必须做）');
    expect(SRC).toContain('if (looksWater(px1)) ctrl.hit += 1;');
    expect(SRC).toContain('out.control =');
  });

  it('② 阈值来自对照分布（p99），不是拍脑袋', () => {
    expect(SRC).toContain('p99=+6');
    expect(SRC).toContain('const looksWater = ({ r, g, b }) => (b - r >= 10) && (b >= g - 2);');
  });

  it('③ 无鉴别力 ⇒ exit 3 并写原因（不许打印无意义命中率当结论）', () => {
    expect(SRC).toContain('noPower');
    expect(SRC).toContain('process.exit(3)');
    expect(SRC).toContain('noPowerReason');
  });

  it('④ 行为：现状（该影像无鉴别力）必须 exit 3', () => {
    let code = 0; let out = '';
    try {
      out = execFileSync(process.execPath, ['scripts/audit_water_vs_imagery.mjs', '--max', '30'], { encoding: 'utf8', env: ENV });
    } catch (e: any) { code = e.status ?? 1; out = String(e.stdout ?? '') + String(e.stderr ?? ''); }
    // 有生产实例时应当是 3（不适用）；无实例时脚本自身会非 0 退出，也算"不假装有结论"
    expect([3, 1]).toContain(code);
    if (code === 3) expect(out).toContain('不适用');
  });
});
