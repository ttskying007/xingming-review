/**
 * B4244 — 命理面板只有"能渲染"级冒烟，**缺"内容级"**
 *
 * ## 缺口
 * 面板冒烟判据 = 「渲染出文本 + 无 pageerror」（B3879 修过"白屏被判成功"），
 * 但**不看内容对不对**：一个面板只要标题渲染出来就算过 ⇒
 * 「报告里算了、面板没显示」这类缺口（B3813/B4241/B4242 那几族）一个都抓不到。
 *
 * ## 处置
 * `scripts/probe_mingli_panels_content.mjs`：真排一次盘（`#calculate_btn`），
 * 再逐面板断言**必须出现的要素**：八字四柱+十神 / 紫微命宫+四化 / 果老星宗宿度 / 神数命数条文；
 * 接进 `smoke_prod`（`SMOKE_SKIP_MINGLI=1` 可跳过，exit 3 = 不适用）。
 *
 * ## 首跑即踩的两个坑（都写进代码注释了）
 * 1. 用"当前页出现四柱"当完成判据 ⇒ 排盘后默认停在总览，四柱在「八字」面板里 ⇒ **假超时**；
 *    改为「`#calculate_btn` 重新可用」+ 再确认八字面板有内容。
 * 2. `page.evaluate` 的回调跑在浏览器里，**不能写 TS 类型断言**（`(b as HTMLButtonElement)` 直接语法错）。
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

const PROBE = readFileSync(new URL('../../scripts/probe_mingli_panels_content.mjs', import.meta.url), 'utf8');
const SMOKE = readFileSync(new URL('../../scripts/smoke_prod.mjs', import.meta.url), 'utf8');

describe('B4244 锁1：探针判据（内容级）', () => {
  it('四个面板各自的"必须要素"都写死在探针里', () => {
    expect(PROBE).toContain("['八字', ['年柱', '月柱', '日柱', '时柱']");
    expect(PROBE).toContain("['紫微', ['命宫'], /化禄|化权|化科|化忌/]");
    expect(PROBE).toContain("['果老星宗', [], /宿|七政|太阴|罗睺|计都/]");
    expect(PROBE).toContain("['神数', [], /铁板|邵子|命数|条文/]");
    // B4245：两个"点开才看"的重字段面板（periodReading 8.4MB / lifecycleReport 5.18MB 的唯一读者）
    expect(PROBE).toContain("['综合报告', [], /运限详批|证据全链路|流月触发分解/]");
    expect(PROBE).toContain("['百年批算', [], /");
  });

  it('B4245：综合报告的「深度数据」默认折叠 —— 必须先点开再断言', () => {
    expect(PROBE).toContain('async function clickText(fragment)');
    expect(PROBE).toContain("if (panel === '综合报告') {");
    expect(PROBE).toContain("await clickText('深度数据');");
    // 反证：不许在未展开的情况下直接断言（那就退化成"测折叠状态"）
    const at = PROBE.indexOf("if (panel === '综合报告') {");
    const clickIdx = PROBE.indexOf("await clickText('深度数据');", at);
    const reReadIdx = PROBE.indexOf('txt = await page.evaluate', clickIdx);
    expect(clickIdx).toBeGreaterThan(at);
    expect(reReadIdx).toBeGreaterThan(clickIdx);
  });

  it('完成判据是"按钮重新可用"，不是"当前页出现四柱"（首跑假超时的原因）', () => {
    expect(PROBE).toContain("document.querySelector('#calculate_btn')");
    expect(PROBE).toContain('return b ? b.disabled : false;');
    expect(PROBE).toContain('await openPanelLoose');
  });

  it('反证：`page.evaluate` 里不许出现 TS 类型断言（会在 Node 侧语法错）', () => {
    const evals = PROBE.split('page.evaluate(').slice(1);
    for (const block of evals) {
      const body = block.slice(0, 400);
      expect(body).not.toContain(' as HTML');
      expect(body).not.toContain(' as unknown');
    }
  });

  it('必须有 PROBE_ASSERT 且 exit 语义正确（finish() 返回布尔，不能直接 process.exit(布尔)）', () => {
    expect(PROBE).toContain('createProbeReport(');
    expect(PROBE).toContain('const __ok = report.finish();');
    expect(PROBE).toContain('process.exit(__ok ? 0 : 1);');
  });

  it('排盘用 probe- 前缀 deviceId（不写历史库，B3662）', () => {
    expect(PROBE).toContain("deviceId: 'probe-b4244'");
  });
});

describe('B4244 锁2：接进发布门禁（可跳过、exit 3 不判失败）', () => {
  it('smoke_prod 调用它并区分 0/3/其它', () => {
    expect(SMOKE).toContain("spawn(process.execPath, ['scripts/probe_mingli_panels_content.mjs']");
    expect(SMOKE).toContain("process.env.SMOKE_SKIP_MINGLI === '1'");
    expect(SMOKE).toContain('命理面板内容级未通过');
    expect(SMOKE).toContain('命理面板内容级：不适用');
  });
});
