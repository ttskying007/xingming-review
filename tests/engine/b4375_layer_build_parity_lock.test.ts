/**
 * B4375 —— **图层构建的"两条链"必须等价**（构造链 vs `updateTerrain` 重建链）
 *
 * 由来：B4372（`xingjia` 没进类型表）与 B4374（`buildXingjia` 没进 updateTerrain）连续两批栽在同一处 ——
 * 而它们的**共同形态**是"图层的构建函数只在一处被调用"。
 *
 * 判据（`scripts/audit_layer_build_parity.mjs`）：
 *  对每个 `private/public buildXxx()`，从 `updateTerrain()` 出发做**传递闭包**（builder 之间互调也算），
 *  不可达者必须在白名单里写明"为什么不需要重建"（现只有 `buildSkyDome`：纯静态几何）。
 *
 * 真反证：把 `this.buildXingjia();` 从 updateTerrain 里删掉 ⇒ 闸门必须 **exit 1 并点名**（本锁会真跑一次）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { analyze, WHITELIST } from '../../scripts/audit_layer_build_parity.mjs';

const SCRIPT = 'scripts/audit_layer_build_parity.mjs';
const ENGINE = 'src/engine/fengshui/yin/yin_terrain_3d_engine.ts';

const run = (env: Record<string, string> = {}) => {
  try {
    const out = execFileSync(process.execPath, [SCRIPT, '--gate'], { encoding: 'utf8', env: { ...process.env, ...env } });
    return { code: 0, out };
  } catch (e: any) {
    return { code: e.status ?? 1, out: String(e.stdout ?? '') + String(e.stderr ?? '') };
  }
};

describe('B4375 图层构建两链一致', () => {
  it('① 清仓：当前只有 `buildSkyDome` 允许不重建（其余全部传递可达）', () => {
    const r = run();
    expect(r.code).toBe(0);
    expect(r.out).toMatch(/不可达 1（白名单 1）/);
    expect(r.out).toContain('buildSkyDome');
  });

  it('② 白名单必须写理由（不是空字符串/占位符）', () => {
    for (const [k, v] of Object.entries(WHITELIST)) {
      expect(typeof v).toBe('string');
      expect(v.length).toBeGreaterThan(10);
      expect(v).toMatch(/静态|不依赖|一次/);   // 必须说明"为什么不重建"
      expect(k).toMatch(/^build[A-Za-z0-9_]+$/);
    }
  });

  it('③ **真反证**：删掉 `this.buildXingjia();` ⇒ 闸门 exit 1 且点名（B4372/B4374 同族）', () => {
    const src = fs.readFileSync(ENGINE, 'utf8');
    const marker = "this.buildXingjia();\n    mark('xingjia', tb);";
    expect(src).toContain(marker.replace('\n', src.includes('\r\n') ? '\r\n' : '\n'));

    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'b4375-'));
    try {
      const broken = src.replace(
        marker.replace('\n', src.includes('\r\n') ? '\r\n' : '\n'),
        '// drill: 故意移出重建链\n',
      );
      const f = path.join(dir, 'engine.ts');
      fs.writeFileSync(f, broken, 'utf8');
      const r = run({ ENGINE_FILE: f });
      expect(r.code).toBe(1);
      expect(r.out).toContain('buildXingjia');
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('④ 解析器自检：`updateTerrain` 的函数体要够长（否则闭包会空 ⇒ 假绿）', () => {
    const src = fs.readFileSync(ENGINE, 'utf8');
    const { updateCalls, updateBodyLen, declared, reachable } = analyze(src);
    expect(updateBodyLen).toBeGreaterThan(2000);   // 实测 ~10k；<2k 说明正则取错函数体
    expect(updateCalls).toBeGreaterThan(15);
    expect(declared.length).toBeGreaterThan(25);
    expect(reachable.length).toBeGreaterThanOrEqual(declared.length - Object.keys(WHITELIST).length);
  });

  it('⑤ 已接进 preflight 代码卫生（第 13 条）且 npm 入口存在', () => {
    const cy = fs.readFileSync('scripts/preflight_code_hygiene.mjs', 'utf8');
    expect(cy).toContain('audit_layer_build_parity.mjs');
    expect(cy).toContain('B4375');
    const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
    expect(pkg.scripts['audit:layer-parity']).toBe('node scripts/audit_layer_build_parity.mjs --gate');
  });

  /**
   * B4376 —— 第二条判据：**引擎注册的每个图层都必须有面板开关**（用户："很多可视化没有开关"）。
   * 反向不要求（开关可以绑非图层的东西）。
   */
  it('⑥ 引擎图层 ⊆ 面板开关（无开关 = 0），且死图层 `mountains` 已从引擎类型表移除', () => {
    const { engineLayerTypes, sceneToggleIds } = require('../../scripts/audit_layer_build_parity.mjs');
    const eng = fs.readFileSync(ENGINE, 'utf8');
    const scene = fs.readFileSync('src/components/visualizations/YinTerrain3DScene.tsx', 'utf8');
    const types: string[] = engineLayerTypes(eng);
    const toggles: string[] = sceneToggleIds(scene);
    expect(types.length).toBeGreaterThanOrEqual(20);
    expect(toggles.length).toBeGreaterThanOrEqual(20);
    expect(types.filter((t) => !toggles.includes(t))).toEqual([]);
    // B4376：mountains 是死图层（0 写入 + 无开关）⇒ 已从注册表移除
    expect(types).not.toContain('mountains');
    // 反向不要求：开关里可以有不属于 3D 图层的东西（如 2D 的 compassClassic/rain 等其实都属于 3D）
    const r = execFileSync(process.execPath, [SCRIPT, '--gate'], { encoding: 'utf8' });
    expect(r).toMatch(/无开关\*\* 0/);
  });

  it('⑦ **反证**：把一个开关从面板里删掉 ⇒ 闸门 exit 1 并点名该图层', () => {
    const scene = fs.readFileSync('src/components/visualizations/YinTerrain3DScene.tsx', 'utf8');
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'b4376-'));
    try {
      // 删掉 `{ id: 'rain', ... }` 这一条
      const broken = scene.replace(/\s*\{ id: 'rain',[^}]*\},/, '');
      expect(broken.length).toBeLessThan(scene.length);
      const f = path.join(dir, 'scene.tsx');
      fs.writeFileSync(f, broken, 'utf8');
      const r = run({ SCENE_FILE: f });
      expect(r.code).toBe(1);
      expect(r.out).toContain('rain');
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
