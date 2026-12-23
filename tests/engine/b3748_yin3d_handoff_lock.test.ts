/**
 * B3748 交接一致性锁：`docs/交接_20261026_阴宅3D_贴合与性能.md`
 *
 * 文档里写的"可照抄命令"必须真实存在；宣称的机制必须仍在代码里。
 * （B3735 同款：交接文档最容易越写越飘。）
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const DOC = () => fs.readFileSync(path.join(process.cwd(), 'docs', '交接_20261026_阴宅3D_贴合与性能.md'), 'utf8');

describe('B3748 交接文档一致性', () => {
  it('锁1：覆盖全部 7 个批次（B3741–B3747）', () => {
    const s = DOC();
    for (const b of ['B3741', 'B3742', 'B3743', 'B3744', 'B3745', 'B3746', 'B3747']) {
      expect(s).toContain(b);
    }
  });

  it('锁2：文档里的验证脚本必须真实存在', () => {
    const s = DOC();
    for (const f of ['probe_b3741_yin3d_alignment.mjs', 'audit_yin3d_element_accuracy.mjs', 'probe_yin3d_fps.mjs']) {
      expect(s).toContain(f);
      expect(fs.existsSync(path.join(process.cwd(), 'scripts', f))).toBe(true);
    }
  });

  it('锁3：宣称的引擎自证接口仍在（文档不许比代码超前）', () => {
    const eng = fs.readFileSync(path.join(process.cwd(), 'src', 'engine', 'fengshui', 'yin', 'yin_terrain_3d_engine.ts'), 'utf8');
    expect(eng).toContain('getSatelliteUvInfo()');
    expect(eng).toContain('getElementAccuracy()');
    expect(eng).toContain('probeRebuildSatelliteTexture()');
  });

  it('锁4：宣称的数值必须与最近一次证据文件对得上（允许小误差）', () => {
    const ev = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'docs', 'evidence', '_tmp_yin3d_fps.json'), 'utf8'));
    const best = ev.best;
    expect(best.calls).toBeLessThan(1000);
    // B3784 教训：**fps 是噪声指标**（同版本两次实测 58.2 / 26.8，取决于机器负载与沉降窗口），
    // 不能拿它当"文档与证据一致"的判据；改用稳定的 calls / 对象数，并保留一个宽松下限兜底。
    expect(best.fps).toBeGreaterThan(10);
    expect(best.objs).toBeLessThan(1200);
    const doc = DOC();
    expect(doc).toContain('649');   // draw calls 结论
  });

  it('锁5：未决项要与文档一致（A/C 与深度优化）', () => {
    const s = DOC();
    expect(s).toContain('山脊山谷');
    expect(s).toContain('bazi综合报告');
  });
});
