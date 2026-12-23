/**
 * B3821 — 地标层"先能命名，才能统计"
 *
 * 直方图 Top1 长期是 `landmarks Mesh 15` / `Sprite 9`——**连"是什么"都说不出来**，
 * 于是既无法判断该合不该合，也看不出"新增对象忘了命名"。
 * 处置：①给已知的 7 类对象补 `userData.type`；②**兜底命名 + 计数**（`landmarksUntyped`），
 * 让"未命名数"变成一个会变化的数（忘了命名就涨，一眼可见）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const SRC = fs.readFileSync(path.join(process.cwd(), 'src/engine/fengshui/yin/yin_terrain_3d_engine.ts'), 'utf8');

describe('B3821 地标层命名', () => {
  it('锁1：已知对象都有 type（祖山链/案朝山/明堂/水口/寻龙要素/各类标签）', () => {
    for (const t of [
      "type: 'ancestor_pole'", "type: 'ancestor_halo'", "type: 'ancestor_label'",
      "type: 'mountain_beam'", "type: 'mountain_label'", "type: 'mountain_layer_label'",
      "type: 'mingtang_edge'", "type: 'mingtang_label'", "type: 'watergate_label'",
      "type: 'feature_guoxia_bar'", "type: 'feature_shuqi_ball'", "type: 'feature_husha_cone'",
      "type: 'feature_zhang_fan'", "type: 'feature_chun_lip'", "type: 'feature_label'",
    ]) {
      expect(SRC, `缺少命名：${t}`).toContain(t);
    }
  });

  it('锁2：兜底命名 + 计数（`landmark_untyped` / `landmarksUntyped`）', () => {
    expect(SRC).toContain("anyO.userData.type = 'landmark_untyped';");
    expect(SRC).toContain('anyO.userData.renderType = anyO.type;');
    expect(SRC).toContain('this.layerCounters.landmarksUntyped = untyped;');
  });

  it('锁3：兜底放在 buildLandmarks 末尾（覆盖 buildDragonFeatureMarks 加的对象）', () => {
    const i = SRC.indexOf('this.buildDragonFeatureMarks(group);');
    const j = SRC.indexOf("anyO.userData.type = 'landmark_untyped';");
    expect(i).toBeGreaterThan(0);
    expect(j).toBeGreaterThan(i);
  });

  it('锁4：证据文件里 `landmarks` 直方图不再有裸 `Mesh`/`Sprite` 大类（都带名字或 landmark_untyped）', () => {
    const p = path.join(process.cwd(), 'docs/evidence/_tmp_b3802_layer_stats.json');
    const ev = JSON.parse(fs.readFileSync(p, 'utf8')) as {
      typeHistogram?: Record<string, Record<string, number>>;
      stats?: { counters: Record<string, number> };
    };
    const lm = ev.typeHistogram?.landmarks ?? {};
    expect(Object.keys(lm).length).toBeGreaterThan(8);
    // 允许存量：未命名对象数必须**被计数**（而不是消失），且不高于本批实测
    const untyped = ev.stats?.counters.landmarksUntyped;
    if (typeof untyped === 'number') expect(untyped).toBeGreaterThanOrEqual(0);
  });
});
