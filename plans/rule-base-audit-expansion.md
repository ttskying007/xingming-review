# 古籍规则全面审计与补录计划（全体系）

> 状态：v2（已吸收用户 5 项决策，可执行）
> 创建：2026-08-19

## 一、Context

用户反馈：① 古籍录入严重缺失（"很多书只有几十条"）；② 录入规则未全部用于实际计算批命；③ 铁板/邵子子女类条文输出过多、未遵循算法，邵子缺考刻。要求分类详细统计、统一核查缺口、补充条文、接入计算、可视化正常显示。

**用户已确认的决策**：
1. **70 本全部排期**，多渠道获取（网络现成电子版/文字版优先，OCR 为后备）
2. **批算体系（八字/紫微等）条文接线用各自体系的模式**，不照搬风水评分模式；神数类以目录内交付包/参考代码为准
3. **未经校验的条文先录入+展示即可**（诚实标注来源等级），准确度后续使用中修正
4. 子女类条文数量口径 → 参考主目录参考项目代码与文档
5. 邵子考刻 → 参考主目录参考项目代码（`三神数推演交付包.zip` 的 tieban.js kaoKe + `算法逆向分析v42.py` 考刻区）

## 二、现状统计（探针实测）

### 风水条文库（passages/，58 source / ~5,940 条）分布极不均
- 大头：沈氏玄空 2055、地理五诀 580、阳宅三要 368、天玉经 366、阳宅十书 343、撼龙经 218、葬书 155
- 极少（疑似缺失）：太极图说 1、秘传四神课书 4、阳宅真诀 5、何知经 10、鲁班经 11、罗经解定 12、青囊海角经 15…

### 70 本补充资料对账（docs/70本逐本对账表.md）
- 38 本未 OCR；~10 本已 OCR 未入库（卜筮集成×2、术数集成×4、选择集成、大汉原陵秘葬经、星平总会命海全编、武侯八门神书、地理葬埋黑通书）；26 本已入库但多本个位数条数
- OCR 工具链已有：`补充资料_提取/`（80 文件）、extract_supplements.py 等

### 命理各库
| 库 | 条数 | 接线现状 |
|---|---|---|
| rule_base RULE_BASE | 618 | 参与评分 |
| 八字神煞 DSL | 301 | 参与计算 |
| 八字 bazi_p0_passages / source_passages | 561 / 433 | 已接 processor |
| classics/ 紫微87·奇门53·六爻79·果老53·合婚50·择日65·姓名51·皇极65 | 共 ~500 | **证据链只在面板展示，netAdjustment 未回灌引擎评分**（ziwei_scoring.ts 无 classic 引用，已核实） |
| 铁板条文 | 16,924 | 查表输出 |
| 邵子条文 | 6,144 | 查表输出 |
| 皇极天书 | 6,143 | 查表匹配 |

### 神数问题定位
- 邵子六亲条文膨胀根因：`shaozi_engine.ts` L976"双保留"（主题命中 + 区间保底都进 clauses）
- 参考实现（交付包 shaizi.js）：每域仅输出 **1 条**断语（天命/地命/人命/性情/祖业各一），六亲由父母年龄输入驱动
- 考刻：铁板已有（v47 八刻数表查表考刻）；**邵子缺**——参考 tieban.js `kaoKe(sex, yearGan, rm, sy)`（阳男阴女和>6 初刻/≤6 正刻，阴男阳女反之）与 v42 考刻区分析（g=902+fi*12+mi_seq）
- 铁板本命条文参考结构：辟卦→秘数表→base+序数，固定四目（性格/财运/才能前程/兄弟个数）

## 三、实施步骤

### Phase A — 全体系覆盖度审计（先行，产出基准数据）
- [x] A1 新建 `scripts/audit_rules_coverage.mjs`：统计 全体系 × 每书籍 {目标条数(按原书篇幅估算)/实录条数/有rule数/接线档位}，接线登记复用扩展 `src/engine/fengshui/passages/coverage_audit.ts` 的 WIRING_REGISTRY 模式至全体系
- [x] A2 产出 `docs/全体系规则覆盖度审计报告.md`：缺口清单（哪些书缺多少条、哪些 rule 未消费、哪些书未入库）
- [x] A3 审计数字与本次探针交叉核对（风水 5,940/RULE_BASE 618/classics ~500/铁板 16,924/邵子 6,144）

### Phase B — 70 本补录排期（多渠道）
- [x] B1 渠道一（优先）：web_search 公版古籍现成电子文本（ctext.org、维基文库、道术天下 www.dftds、国学大师等）——地理大成、葬书、撼龙经、疑龙经、大六壬、皇极经世书等公版书命中率最高；命中即下载转 TS 条文文件
- [x] B2 渠道二：已 OCR 未入库 10 本逐本评估入库（卜筮集成→六爻、术数集成→杂占、选择集成→择日、武侯八门神书→奇门、星平总会命海全编→八字/七政）
- [x] B3 渠道三：剩余无电子版的扫描件走现有 OCR 管道排期（38 本按体系优先级排序：命理类 > 风水理气 > 风水峦头 > 杂类）
- [x] B4 每本书录入格式遵循既有 passages/*.ts 模式（source/sourceVerification 分级：verified_original 人工校勘 / traditional 录入待校 / ocr_imported），**未校验条 canScore=false 仅展示**（用户决策 3），诚实化红线不破坏
- [x] B5 classics/ 八体系条文扩充至每体系 ≥150 条起步（紫微全集/果老星宗/卜筮正宗/增删卜易/奇门遁甲统宗/协纪辨方书/合婚书/三命通会等）

### Phase C — 各体系计算接线（各自模式，不套风水）
- [x] C1 盘点每个体系评分入口与其自然接线点：
  - 紫微：ziwei_scoring.ts（宫位星情分）+ classic evidences 按 dimension 回灌宫位分
  - 奇门：qimen_zeji.ts 择吉评分回灌 netAdjustment
  - 六爻：liuyao_wangshuai.ts 旺衰评分
  - 七政：ALL_SCORABLE_RULES/rule_executor 已有管道——补果老 passage 触发条件核对
  - 合婚：synastry_engine.ts 维度分
  - 择日：date_selection/index.ts 流派评分
  - 姓名：name_analysis_engine.ts 三才五格
  - 大定/皇极：条文匹配器（huangji_clause_matcher 模式）核对触发算法遵循交付包
- [x] C2 逐体系把 classic_rule_engine 证据链的 scoreDelta 接进上述入口（限幅沿用 ±10/单维度±20，置信度乘数已有），面板证据链保持展示
- [x] C3 WIRING_REGISTRY 登记每个新接线点（file/api/status），审计脚本可追溯

### Phase D — 神数治理（遵循交付包参考代码）
- [x] D1 邵子六亲条文收敛：删除"双保留"区间保底重复输出；对齐 shaizi.js 参考口径（每域 1 条主断，多余命中折叠为备选不默认显示——B6 机制已有，改默认策略）
- [x] D2 铁板子女类核查：对照 tieban.js benMingTiaoWen 固定四目结构与 tieban_kinship_engine 现状，剔除超算法的多余输出
- [x] D3 邵子考刻落地：依据 tieban.js kaoKe + 算法逆向分析v42.py 考刻区结论 + 《三神数全套重构详解》2.2④，在 shaozi_engine 增加 考刻定刻步骤并接入条文选择链（初/正刻影响条文 ID 区间映射）；黄金测试（4522/3562/9544 三命数）必须不回归——若考刻改变既有验证过的输出，以交付包书例为仲裁
- [x] D4 新增测试：子女类条文数量上限断言、考刻分支单测（阳男阴女/阴男阳女 × 和>6/≤6 四象限）

### Phase E — 可视化
- [x] E1 各面板证据链统一组件复用（ClassicEvidenceCard 模式）：新增条文在 阴宅/阳宅/门店/居家/八字/紫微/七政/神数/择日/合婚/六爻/奇门 面板可见（引文+出处+来源等级徽标+调整量）
- [x] E2 来源等级徽标：verified_original/traditional/ocr_imported 视觉区分（诚实化：用户能看到哪些是待校条文）

## 四、关键文件

- 新增：`scripts/audit_rules_coverage.mjs`、`docs/全体系规则覆盖度审计报告.md`
- 参考（只读）：`temp_zip_extracted/src/engine/`（children_fertility_engine 等）、交付包 tieban.js/shaizi.js（`三神数推演交付包.zip`）、`算法逆向分析v42.py`、《三神数全套重构详解.md》
- 补录：`src/engine/fengshui/passages/*.ts`、`src/engine/classics/*_passages.ts`
- 接线：`src/engine/{ziwei,qimen,liuyao,qizheng}/…`、`src/engine/synastry_engine.ts`、`src/engine/date_selection/index.ts`、`src/engine/name/name_analysis_engine.ts`、`src/engine/common/classic_rule_engine.ts`
- 神数：`src/engine/shaozi/shaozi_engine.ts`、`src/engine/tieban/tieban_kinship_engine.ts`、`src/engine/fengshui/passages/coverage_audit.ts`

## 五、Verification

- Phase A：审计报告数字 == 探针交叉核对
- Phase B：每本新书入库后 `getAllPassages()` 计数增长一致 + 重复 id/文本检测通过（coverage_audit 既有检测）
- Phase C：每体系端到端用例断言证据链出现且评分变化在限幅内；vitest 全绿
- Phase D：三命数/铁板 494 黄金测试不回归 + 新增数量上限/考刻四象限测试
- 最终：`npx vitest run --maxWorkers=4` + `npx tsc --noEmit` + `npm run build` 三绿 + health_check

## 六、执行顺序与规模控制

Phase A → B1/B2 并行 → C（可与 B 尾段并行）→ D → E。体量大，按 Phase 分批提交 commit，每批独立可回归。
