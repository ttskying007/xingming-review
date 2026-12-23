/**
 * B933 永久测试：阴宅侧显示缺口（用户指令③ 风水优先）
 *
 * 背景：用户指令③「发现迭代的很多内容在前端UI中并无显示出来……只要有参与了并计算了和
 * 新增进来的，都要显示出来」。对拍阴宅结果接口（src/engine/fengshui/types.ts 的
 * YinAnalysisResult / XuePoint 字段）与 src/components/ 的消费面，唯一零引用字段为
 * **`veto`（硬否决信息：selectBestXuePoints 格局有破时降档标注）** → 本批在
 * YinResultsPanel「外煞与格局」区块补建展示。
 *
 * 本测试同时建立**阴宅字段显示覆盖率锁**：接口字段若在组件层零引用即失败，防止后续
 * 再产生「算了但不显示」的断链。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const readSrc = (p: string) => readFileSync(join(ROOT, p), 'utf8');

/** 递归收集 src/components 下所有 ts/tsx 源码文本 */
function collectComponentSources(dir = 'src/components'): string {
  let out = '';
  for (const e of readdirSync(join(ROOT, dir))) {
    const rel = `${dir}/${e}`;
    if (statSync(join(ROOT, rel)).isDirectory()) out += collectComponentSources(rel);
    else if (/\.tsx?$/.test(e)) out += readSrc(rel);
  }
  return out;
}

describe('B933: 阴宅硬否决（veto）显示补建', () => {
  it('YinResultsPanel 渲染 veto / 硬否决', () => {
    const s = readSrc('src/components/panels/yin/YinResultsPanel.tsx');
    expect(s).toContain('veto');
    expect(s).toContain('硬否决');
    expect(s).toContain('vetoReasons');
  });

  it('引擎侧确实产出 veto（selectBestXuePoints 降档标注）', () => {
    const s = readSrc('src/engine/fengshui/yin/point_selection.ts');
    expect(s).toMatch(/veto/);
    expect(s).toMatch(/vetoed/);
  });

  it('阴宅结果接口字段全部在组件层有消费（显示覆盖率锁）', () => {
    const fields = [
      // YinAnalysisResult 顶层
      'mountainLayers', 'daozhang', 'wuxingValidation', 'scoreBreakdowns',
      'waterShapes', 'pitfalls', 'shaDetected', 'veto',
      'starPeaks', 'dragonPattern', 'sanShiSanLuo', 'dragonRoute',
      // XuePoint
      'ancestorChain', 'sanheResult', 'xueType', 'terrainSlope', 'xueShape',
      'xueShapeConfidence', 'leShanDetail', 'guiShanDetail', 'dragonFeatures',
    ];
    const comps = collectComponentSources();
    const missing = fields.filter((f) => !comps.includes(f));
    expect(missing, `以下阴宅字段在组件层零引用（算了但不显示）：${missing.join(', ')}`).toEqual([]);
  });
});