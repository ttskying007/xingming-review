/**
 * B1036 永久测试：形法研判成果接入 **3D 标注**（与 B1030 标签体系统一）
 *
 * 背景：B1034（龙水交会）与 B1035（峡中水法）先在**面板**给出判读文案；本批把同一结论
 * 挂到**空间位置**上（3D 文本 sprite），使用户在三维中直接定位「交会点 / 过峡」及其性质。
 *
 * 设计：
 *   · 引擎新增通用配置 `fengshuiAnnotations: { pos, text, tone }[]`，渲染并入 `dragonVeins` 图层
 *     （随「龙脉」开关联动），复用 B1030 的 `makeTextSprite`（统一字号/底色/朝向）；
 *   · tone → 语义配色：good 绿 / caution 琥珀 / bad 红 / neutral 灰；
 *   · 上限 40 条（防标注淹没场景）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const ENGINE = read('src/engine/fengshui/yin/yin_terrain_3d_engine.ts');
const SCENE = read('src/components/visualizations/YinTerrain3DScene.tsx');

describe('B1036 形法标注接入 3D', () => {
  it('引擎：配置项 + 渲染（dragonVeins 图层 + makeTextSprite 复用 + 上限 40）', () => {
    expect(ENGINE).toContain('fengshuiAnnotations?: Array<{ pos: [number, number]; text: string; tone?');
    expect(ENGINE).toContain('fengshuiAnnotations: config.fengshuiAnnotations ?? [],');
    expect(ENGINE).toContain("const groupAnn = this.layers.get('dragonVeins')!;");
    expect(ENGINE).toContain('for (const ann of anns.slice(0, 40))');
    // 复用 B1030 标签体系（不另起一套 canvas 逻辑）
    expect(ENGINE).toContain("const sp = this.makeTextSprite(ann.text, {");
    expect(ENGINE).toContain("type: 'fengshui_annotation'");
  });

  it('引擎：tone → 语义配色四档齐备', () => {
    expect(ENGINE).toContain('good: \'#86efac\', caution: \'#fcd34d\', bad: \'#fca5a5\', neutral: \'#cbd5e1\'');
    expect(ENGINE).toContain("COLOR_OF_TONE[ann.tone ?? 'neutral']");
  });

  it('场景：按龙水交会与峡中水法结论生成标注（位置取自交会点/过峡）', () => {
    expect(SCENE).toContain('const fengshuiAnnotations = useMemo(');
    expect(SCENE).toContain('const m = analyzeDragonWaterMeeting({ veinPath: vein.path, waterPath, xuePos });');
    expect(SCENE).toContain('pos: m.at,');
    expect(SCENE).toContain('const gw = analyzeGorgeWaterRelation({ gorgePos: gorge, veinPath: vein?.path, waterPaths });');
    expect(SCENE).toContain('out.push({ pos: gorge, text: tag, tone });');
    // 依赖项完整（数据变化需重算）；B1037 追加 facing / waterGateEstimate（坐向-水口方位标注）
    // b2771 锚演进：B2606-B2607 龙真伪角标批追加 dragonAuthenticity 依赖（数据变化需重算）
    expect(SCENE).toContain('}, [dem, dragonVeins, waterFeatures, xuePoints, activeXueIndex, dragonFeatures, facing, waterGateEstimate, dragonAuthenticity]);');
    // 构造器传参
    const ctor = SCENE.slice(SCENE.indexOf('new YinTerrain3DEngine({'));
    expect(ctor.slice(0, ctor.indexOf('});'))).toContain('fengshuiAnnotations,');
  });

  it('场景：tone 映射与面板语义一致（交会=good / 顺行=bad / 正交=caution / 护送=good / 横交=bad）', () => {
    expect(SCENE).toContain("m.relation === 'meet' ? 'good' : m.relation === 'parallel' ? 'bad' : m.relation === 'perpendicular' ? 'caution' : 'neutral'");
    expect(SCENE).toContain("gw.relation === 'water-along' ? 'good' : gw.relation === 'water-cross' ? 'bad' : gw.relation === 'water-near' ? 'caution' : 'neutral'");
    // 标签文案含量化信息（间距与交会角）
    expect(SCENE).toContain('${tag}（${m.gapM}m / ${Math.round(m.crossingAngleDeg)}°）');
  });

  it('健壮性：无 DEM / 异常时不抛出（返回已收集标注）', () => {
    expect(SCENE).toContain('if (!dem) return [];');
    // B3415：视图文件为 CRLF，逐字锚点改为空白不敏感匹配（锁意=异常时返回已收集标注）
    expect(SCENE).toMatch(/\} catch \{\s+return out;\s+\}/);
    // 3D 引擎侧：无标注时不进入循环
    expect(ENGINE).toContain('if (anns.length) {');
    expect(ENGINE).toContain('if (!ann?.pos || !ann?.text) continue;');
  });
});
