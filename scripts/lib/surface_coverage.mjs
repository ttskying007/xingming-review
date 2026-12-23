#!/usr/bin/env node
/**
 * B4532 —— **"三面覆盖"清单的唯一真源**（面板 / 报告模式 / PDF）
 *
 * 由来：B4502→B4512→B4520→B4526→B4527→B4530→B4531 七批，每次都发现"面板有、导出没有"或"导出有、PDF 没有"。
 * 每批都靠人记，直到 `b4521` 把清单写进测试。这里把**清单**抽出来，供：
 *   ①`scripts/audit_surface_coverage.mjs` 打印覆盖率；
 *   ②`tests/utils/b4521_*` 断言"三面齐全"。
 *
 * 字段语义：
 *   - `id` 唯一键；
 *   - `label` 在导出 HTML 里应出现的标题（**必须与实现里的字面量一致**）；
 *   - `panel` 面板锚点（`data-testid` 或源码片段），可多个（择日/阳宅/阴宅这类多入口）；
 *   - `surface` 该内容属于哪个报告（`mingli` 命理报告 / `fengshui` 风水报告）。
 */
export const SURFACE_TARGETS = [
  { id: 'ziwei.transitOverlay', label: '流年/流月叠宫', surface: 'mingli', panel: ['ziwei_transit_overlay'] },
  { id: 'ziwei.liuyao', label: '流曜落宫', surface: 'mingli', panel: ['ziwei_liuyao'] },
  { id: 'ziwei.twelveGods', label: '流年十二神落宫', surface: 'mingli', panel: ['ziwei_twelve_gods'] },
  { id: 'ziwei.scoreBreakdown', label: '综合分构成', surface: 'mingli', panel: ['ziwei_score_breakdown'] },
  { id: 'ziwei.dayun', label: '大限详批', surface: 'mingli', panel: ['ziwei_dayun_current'] },   // B4613：面板锚点补齐
  { id: 'ziwei.xiaoxian', label: '小限（虚岁前 12）', surface: 'mingli', panel: ['ziwei_xiaoxian'] },
  { id: 'ziwei.patterns', label: '紫微格局', surface: 'mingli', panel: ['ziwei_patterns'] },   // B4613
  { id: 'bazi.sanyuan', label: '三元年命', surface: 'mingli', panel: ['sanyuan_body'] },
  { id: 'qizheng.eycnBasis', label: '恩用仇难（体用宾主）', surface: 'mingli', panel: ['qizheng_eycn_basis'] },
  { id: 'qizheng.starPowers', label: '星曜力量', surface: 'mingli', panel: ['qizheng_star_powers'] },   // B4614
  // B4632：七政近 10 年流年（导出此前完全没有；面板在「流年详批」页签）
  { id: 'qizheng.recentYears', label: '七政流年（近 ', surface: 'mingli', panel: ['流年详批'] },
  { id: 'yin.scoreExplanation', label: '候选穴分数构成', surface: 'fengshui', panel: ['yin_score_explanation'] },
  { id: 'yin.shaPitfalls', label: '外煞与格局', surface: 'fengshui', panel: ['yin_sha_pitfalls'] },
  /**
   * B5010 —— **「寻龙精度降级」三面都要有**（面板/PDF 早已有，报告模式此前没有）。
   * 现在必须补的理由：B5005/B5006 之后这段提示**带着可执行动作**
   * （"缩到跨度 ≤7km（即半径 ≤3km）再算一次穴场"）。
   */
  { id: 'yin.veinDegradation', label: '数据可信度', surface: 'fengshui', panel: ['寻龙精度降级'] },
  { id: 'fengshui.familyFit', label: '家庭成员冲煞', surface: 'fengshui', panel: ['zeri_family_block', 'yang_family_bar', 'yin_family_bar'] },
  /**
   * B4565 —— **只在一面（面板）出现的内容要写清理由**：
   * 择日没有导出章节（报告模式与两份 PDF 都不含择日），所以 `familyFit` 的择日分支只做面板。
   * 留在这里是为了**显式记录"没有导出"这件事**，而不是让清单悄悄少一项。
   */
  { id: 'zeri.familyFit', label: '家人冲煞（择日）', surface: 'panel-only', panel: ['zeri_family_summary', 'zeri_family_block'], reason: '择日结果不进入任何导出（报告模式与两份 PDF 均无择日章节）' },
  /**
   * B4569 —— 七政**限运神煞**（22 条，B3360–B3365）只在流年面板逐年计算（`qizheng_liunian_engine` 在客户端跑），
   * 报告与 PDF 的七政章节没有这一段。显式登记，避免"清单里没有 = 看不出有没有导出"。
   */
  /**
   * B4586 —— 从 `panel-only` 升级为**三面齐**：引擎新增 `qizhengXianShensha` 摘要（70ms / 失败不阻断），
   * 报告模式与 PDF 的七政章节都渲染（面板仍是逐年滚动版）。
   */
  { id: 'qizheng.xianShensha', label: '限运神煞（', surface: 'mingli', panel: ['限运神煞'] },
  /**
   * B4594 —— 居家「家庭成员命卦」：**居家布局整块没有导出**（报告模式与两份 PDF 都不含住宅布局），
   * 所以它只能在一面（面板）。显式登记 + 理由，避免"清单里没有 = 看不出有没有导出"（B4565 同口径）。
   */
  { id: 'home.familyMingGua', label: '家庭成员命卦', surface: 'panel-only', panel: ['家庭成员命卦适配'], reason: '居家住宅布局整块不进入导出（报告模式与两份 PDF 均无住宅布局章节），仅面板呈现' },
  { id: 'yang.coreSummary', label: '宅盘速览', surface: 'fengshui', panel: ['yang-core-summary', 'yang_core_summary'] },
];
