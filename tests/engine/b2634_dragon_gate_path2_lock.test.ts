/**
 * B2634 永久锁：龙法深化/龙真伪裁断主脉门槛修复（FN 闭环，⑥寻龙点穴精准度）
 *
 * 审计发现（端到端实机）：主脉 path.length=4（<5 门槛）时 extended_analysis E1.1 整段跳过
 *   → dragonClassification=null + dragonAuthenticity=null → 前端 3D 角标（B2610）+面板
 *   「龙真伪」行（B2608）双双静默缺失。而《人子须知》辨龙真假「只入首近穴数节内察之」：
 *   近穴数节即可察——classifyRushou 对 path<3 自带 fallback（"龙脉路径过短，默认按直龙处理"）、
 *   analyzeDragonDirection 对 path<2 自带 fallback、computeDragonMorphology 纯算术鲁棒。
 *
 * 修复：门槛 path≥5 → ≥2；FS_ENGINE_CACHE_VERSION bump 2026-10-09-1（旧缓存含无裁断结果）。
 *
 * 实证（64×64 Copernicus DEM，西安 34.478/108.941，主脉 4 点）：
 *   修复前 dragonAuthenticity=null；修复后 verdict=真（85%），primary=入首直龙（85%），
 *   tertiary=穴候选 5（最优 56 分）。
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { verdictDragonAuthenticity } from "../../src/engine/fengshui/yin/dragon_classify";
import { FS_ENGINE_CACHE_VERSION } from "../../server/fengshui_cache";

const EXT = () =>
  readFileSync("src/engine/fengshui/yin/extended_analysis.ts", "utf-8").replace(/\r\n/g, "\n");

describe("B2634 龙法深化/龙真伪主脉门槛修复", () => {
  it("锁1 门槛 path≥5 → ≥2（人子须知「只入首近穴数节内察之」语义对齐）", () => {
    const src = EXT();
    expect(src).toContain("mainVein.path.length >= 2");
    expect(src).not.toContain("mainVein.path.length >= 5");
    expect(src).toContain("B2634：主脉门槛 path≥5 → ≥2");
  });

  it("锁2 verdict 对短路径 rushou fallback 裁断『假』（龙脉路径过短默认直龙 conf 0.3 → fakeGate）", () => {
    const v = verdictDragonAuthenticity(
      { type: "直龙入首", confidence: 0.3 },
      null,
      { candidateCount: 0, topScore: 0 },
    );
    expect(v.verdict).toBe("假");
    expect(v.confidence).toBe(0);
  });

  it("锁3 缓存版本 bump 2026-10-09-1（旧缓存含无裁断 dragonAuthenticity=null 的结果）", () => {
    // B3415：版本随引擎变更持续 bump（B3387 起按规则推进）；锁意=不再是旧版且格式合法
    expect(FS_ENGINE_CACHE_VERSION).not.toBe('2026-10-09-1');
    expect(FS_ENGINE_CACHE_VERSION).toMatch(/^\d{4}-\d{2}-\d{2}-\d+$/);
  });
});
