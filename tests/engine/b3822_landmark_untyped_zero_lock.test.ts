/**
 * B3822 — `landmarksUntyped` 归零：子组带 section + 兜底命名继承祖先
 *
 * B3821 把"未命名数"变成会变化的数（实测 25）。本批把它降到 **0**：
 * ①深要素（出脉/入首/星峰/龙格/七要/水口砂/官鬼禽曜）的**子组**带 `userData = {type:'deep_marks', section}`；
 * ②兜底扫描改为**继承最近的有名祖先**（组内对象不必逐件命名），找不到才落 `landmark_untyped`；
 * ③探针直方图把 section 拼进类别名（`deep_marks:星峰`），一眼看出是哪一类标注。
 *
 * `landmarksUntyped === 0` 就是本批的验收数字；以后谁新加对象忘了命名，它会涨。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const SRC = fs.readFileSync(path.join(process.cwd(), 'src/engine/fengshui/yin/yin_terrain_3d_engine.ts'), 'utf8');
const PROBE = fs.readFileSync(path.join(process.cwd(), 'scripts/probe_yin3d_layer_stats.mjs'), 'utf8');

describe('B3822 地标层未命名归零', () => {
  it('锁1：深要素子组带 type+section', () => {
    expect(SRC).toContain("sub.userData = { type: 'deep_marks', section: key };");
    expect(SRC).toContain('this.deepMarkGroups.set(key, sub);');
  });

  it('锁2：兜底扫描改为继承祖先（找不到才 landmark_untyped）', () => {
    expect(SRC).toContain('let inherited: Record<string, unknown> | null = null;');
    expect(SRC).toContain('if (p.userData?.type) inherited = p.userData;');
    expect(SRC).toContain("anyO.userData.type = inherited.type;");
    expect(SRC).toContain("anyO.userData.inherited = true;");
    expect(SRC).toContain("anyO.userData.type = 'landmark_untyped';");
  });

  it('锁3：探针直方图按 section 分类（`deep_marks:星峰`）', () => {
    expect(PROBE).toContain("if (section) t = base + ':' + section;");
    expect(PROBE).toContain('const section = o?.userData?.section;');
  });

  it('锁4：证据文件里 landmarksUntyped === 0，且能看到 deep_marks 的 section 分布', () => {
    const p = path.join(process.cwd(), 'docs/evidence/_tmp_b3802_layer_stats.json');
    const ev = JSON.parse(fs.readFileSync(p, 'utf8')) as {
      typeHistogram?: Record<string, Record<string, number>>;
      stats?: { counters: Record<string, number> };
    };
    expect(ev.stats?.counters.landmarksUntyped).toBe(0);
    const keys = Object.keys(ev.typeHistogram?.landmarks ?? {});
    expect(keys.filter((k) => k.startsWith('deep_marks:')).length).toBeGreaterThanOrEqual(3);
    expect(keys.filter((k) => k.includes('untyped')).length).toBe(0);
  });
});
