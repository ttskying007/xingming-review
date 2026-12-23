# 全系统审计报告（阶段 A）

> 生成时间：2026-08-03
> 审计范围：占位/简单实现（A2）、书籍资料调用（A3）、严重错误（A4）、缺失项评估入口（A5 见独立报告）
> 关联：`docs/问题发现台账.md`（实时登记）、`docs/评审问题修复对照表.md`（历史闭环）、`docs/70本逐本对账表.md`（书籍对账）

## 一、审计方法

1. **静态扫描**：grep 占位模式（TODO/FIXME/占位/临时/硬编码/stub/dummy 等）全 src 扫描
2. **消费链追踪**：条文库（classics/*、passages/*）→ 引擎 import → 面板调用，逐层验证
3. **文档对账**：以 70本逐本对账表、audit_coverage_report.ts（7/25 快照）、评审问题修复对照表为底稿，核对现状
4. **UI 实测**：浏览器端到端验证（户型识别链路已实测通过）

## 二、A2 占位/简单实现审计结果

| # | 位置 | 现象 | 判定 | 建议 |
|---|---|---|---|---|
| A2-1 | `src/engine/huangji/huangji_engine.ts` L861 | TODO：值年卦采用 FANGYUAN_60 方圆图查表，原法元会运世推导结果不一致；原法函数 `deriveYearHexagramByOriginalMethod` 已实现但"已弃用仅作参考"（L784），逐年分值/流年全部走查表法 | P1 原理不一致（技术债） | ✅ 已闭环（B2）：考证确认查表法即邵雍先天方圆图 60 值年卦表（2024 丰/2025 革/2026 同人 权威一致）定为唯一主源；原法降级仅参考；考证固化于 tests/engine/huangji_yearly_hexagram_audit.test.ts（6 项） |
| A2-2 | `src/engine/fengshui/yang/cesium_integration.ts` L164 | TODO：使用自定义地形瓦片服务（当前默认地形） | P2 能力缺口 | 记录跟踪，非阻塞 |
| A2-3 | `src/engine/fengshui/yang/floorplan_ai.ts` L594 | TODO：碎片合并参数按诊断数据调优 | P2 参数优化 | 记录跟踪 |
| A2-4 | `src/components/visualizations/FengshuiLiunianOverlay.tsx` L12 | 注释"当引擎尚未实现时，组件渲染为空占位"——实际引擎（liunian_shensha/feixing/bussha）与面板调用（FengshuiYangPanel L305、YangResultsPanel L579）均已存在 | P2 过时注释 | 修正注释 |
| A2-5 | `src/engine/fengshui/passages/generated_stub.ts` | R8 商业化条文剥离 stub（VITE_STRIP_PASSAGES=1 时生效 + 授权拉取注入） | ✅ 正常机制非缺陷 | 无需处理 |
| A2-6 | `src/engine/qimen/solar_term_calc.ts` L9 | 算法不适用时回退硬编码近似日期表（year<1583） | ✅ 合理回退 | 无需处理 |
| A2-7 | `src/engine/fengshui/luopan_engine.ts` L518/L549 | 七十二龙/一百二十分金改用硬编码表（原线性公式不准） | ✅ 精度改进 | 无需处理 |

## 三、A3 书籍资料调用审计结果

### 3.1 条文库消费链总表（逐一验证 import 与面板调用）

| 系统 | 条文库 | 规模 | 引擎接线 | 面板调用 | 判定 |
|---|---|---|---|---|---|
| 阳宅风水 | passages/（124 文件） | 3500+（含规则 2800） | passage_rule_engine → scoring 限幅管道 | FengshuiYin/YangPanel evidence 区 | ✅ 全通 |
| 八字 | bazi_p0/source_passages | 2000 | bazi_readings/dayun_full_report | 大运流年报告 citations | ✅ 全通 |
| 紫微 | tieban_clauses_full | 17000 | tieban_clause_index | 铁板面板条文 | ✅ 全通 |
| 邵子 | shaozi_clauses_full | 6000 | shaozi_clause_index | 邵子面板 | ✅ 全通 |
| 皇极 | huangji_yao_texts | 600 爻辞 | huangji_engine | HexagramVisualization | ✅ 全通 |
| 紫微经典 | classics/ziwei_passages | 87 | ziwei_classic_link（W5.2） | ZiweiPanel L196 | ✅ 已通 |
| 奇门 | classics/qimen_passages | 46 | qimen_classic_link（W5.2） | QimenPanel L69 | ✅ 已通 |
| 六爻 | classics/liuyao_passages | 50 | liuyao_classic_link（W5.2） | LiuyaoPanel L297 | ✅ 已通 |
| 择日 | classics/zeri_passages | 39 | zeri_classic_link（W5.2） | DateSelectionPanel L78 | ✅ 已通 |
| 果老 | classics/guolao_passages | 33 | qizheng_classic_link（W5.2） | QizhengLiunianPanel L337 | ✅ 已通 |
| 合婚 | classics/hehun_passages | 28 | hehun_classic_link（W5.2） | SynastryPanel L93 | ✅ 已通 |
| 姓名 | classics/xingming_passages | 36 | xingming_classic_link（W5.2） | NameAnalysisPanel L248 | ✅ 已通 |
| **皇极经典** | **classics/huangji_passages** | **—** | **huangji_classic_link（W5.2）已实现** | **NumerologyPanel 皇极区块（B2 接线补全）** | **✅ 已通（6 条 evidence）** |

> 注：audit_coverage_report.ts（7/25）COVERAGE_MATRIX 显示 7 系统 wired:false 为旧快照，W5.2 已全部接通面板（本报告已逐文件核实调用点）；皇极经典条文缺口已于 B2 补全（A3-1）。

### 3.2 发现的问题

| # | 问题 | 判定 | 建议 |
|---|---|---|---|
| A3-1 | **huangji_classic_link 孤儿**：`evaluateHuangjiClassics` 仅被 `huangji/index.ts` re-export（L173），全 src 无任何面板/引擎调用；皇极天书相关条文（huangji_passages.ts）零消费 | P1 功能缺口（需求 3 直接命中） | ✅ 已修复（B2）：NumerologyPanel 皇极区块挂载 ClassicEvidenceSection，实测产出 6 条 evidence（大运/变化 2 条规则条文 + 4 条引文，netAdjustment 0 不影响评分） |
| A3-2 | 70 本对账表：10 本已 OCR 未入库（地理葬埋黑通书/卜筮集成1-2/术数集成1-4/选择集成/大汉原陵秘葬经/星平总会命海全编/武侯八门神书/阴阳秘诀） | P2 待评估 | 纳入 A5：评估入库价值与工作量（内容多为卜筮/选择/杂术，与现有体系重叠度） |
| A3-3 | audit_coverage_report.ts COVERAGE_MATRIX 过时（7/25 快照） | P2 文档 | 审计完成后刷新该矩阵（wired 字段对齐现状） |
| A3-4 | 46 个未对 PDF 的 source（公版电子文本：沈氏玄空学 2055 条/催官篇 1026 条/天玉经 366 条等） | ✅ 已算法化消费（xuankong.ts 替卦/排盘、sha_registry 形煞等） | 无需处理 |

## 四、A4 严重错误审计结果

| # | 位置 | 类型 | 现象 | 判定 |
|---|---|---|---|---|
| A4-1 | huangji_engine.ts L861-896 | 逻辑/原理 | 值年卦与流年评分体系采用查表法，与原法元会运世推导不一致（与 A2-1 同源） | ✅ 已闭环（B2）：同 A2-1，主源定查表法并测试固化 |
| A4-2 | 术数常识抽查（2026-08-03） | 常识/代码/功能 | 六项抽查通过、一项待跟踪：①solar_terms.ts 节气黄经 315° 起立春、节令分月正确 ✅；②ziwei 闰月三派策略（split/next/solar_term）完整非占位 ✅；③tieban BAKE_TABLE 12时辰×8刻结构完整+查表考刻+fallback 链路 ✅；④tieban_kinship_clauses 六亲 ID 区间文档一致（配偶属相 50049-50084/子女 50085-50120/兄弟 50121-50144/数量 50145-50180/事件 50181-50204）✅；⑤3D dispose 完整（digital_twin/yin_terrain：geometry/material traverse + forceContextLoss + controls.dispose）✅；⑥异步竞态防护到位（useYinAnalysis abortRef / useYangDerived cancelled / AbortController）✅；⑦⚠ tieban_engine L18 与 L179-194 注释矛盾（v47 称“丑时公开数据余为占位”，表体称全部来源《铁板神数详细取法》）→ 已登台账 P2 待跟踪 | ✅ 基本通过（7 项中 6 通过）；⑦登台账 P2 跟踪 |

## 五、已确认无问题项（消除误报）

- 户型识别链路：UI 实测通过（下载 4房/19墙/conf83%、u图 7房/27墙/conf88%、重叠≈0、墙线渲染可见）
- LiunianOverlay 引擎齐全且有调用（非占位）
- generated_stub 为商业化机制（非缺陷）
- 七十二龙/分金查表法为精度改进（非缺陷）

## 六、后续批次计划（A4 深入）

1. 术数常识核查：二十四节气交界（solar_terms.ts）、农历/闰月（ziwei 安星）、铁板八刻划分、六亲 ID 区间规则
2. 代码型：3D dispose 审计、异步竞态（识别/查询并发）、空指针防御
3. 功能型：面板按钮逐项核对（142 组件中用户高频面板优先）
