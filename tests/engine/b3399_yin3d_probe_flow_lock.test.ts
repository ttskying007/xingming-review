/**
 * B3399：阴宅 3D 探针「读数流程」锁
 *
 * 事故链：B3398 复检时读 `window.__yin3dDebug` 得到空值，一度误判为「引擎 debug 字段面漂移」。
 * 实因是**流程缺失**：点「寻龙点穴」只做分析，3D 场景尚未挂载（`__yin3dDebug` 为 undefined）；
 * 必须先等分析完成、再点「🐲 寻龙」切到 3D 五要素视图，读数才成立。
 *
 * 本锁把修复后的流程与基线口径固定下来，防止下次又按「空读数=引擎坏了」误判。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const probe = readFileSync(join(ROOT, 'scripts/probe_yin3d_3d_recheck.mjs'), 'utf8');

describe('B3399 阴宅 3D 探针流程', () => {
  it('锁1：分析完成后必须切「🐲 寻龙」3D 视图再读数', () => {
    expect(probe).toContain("button:has-text(\"寻龙\")");
    expect(probe).toContain("hasNotText: '点穴'");
    expect(probe.indexOf('view3d.click()')).toBeLessThan(probe.indexOf('window.__yin3dDebug'));
  });

  it('锁2：等待分析完成的判据是「龙脉 N 条」且不在「分析中」', () => {
    expect(probe).toContain('/龙脉\\s*\\d+\\s*条/');
    expect(probe).toContain("!/分析中/");
  });

  it('锁3：输出走 UTF-8 文件（Windows 控制台 GBK 会破坏 JSON），hasDem 用 terrainMesh 判据', () => {
    expect(probe).toContain("writeFileSync('_probe_yin3d_out.json', payload, 'utf8')");
    expect(probe).toContain('inst?.terrainMesh');
  });
});
