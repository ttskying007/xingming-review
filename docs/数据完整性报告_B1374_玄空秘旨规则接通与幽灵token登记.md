# 数据完整性报告 B1374 — 玄空秘旨规则接通与幽灵 token 全库登记

日期：2026-10-01 ｜ 批次：B1374 ｜ 方向：B 风水·数据完整性（古籍条文接通）

## 一、本轮接通（玄空秘旨 30 条 → 6 条配规则，unconsumed=0）

### 1.1 幽灵复活（2 条既有规则引用了无产出 token，本轮以语义桥接通）

既有规则 XKMZ_009（回禄）/ XKMZ_010（木火通明）引用 `fire_metal_clash` / `wood_fire_generate`，
但全库无任何产出点。玄空飞星引擎（yang/xuankong_patterns.ts）实际产出的是逐宫组合 token
`combo_ms{m}_xs{x}`（m=元旦盘运星、x=向星）。本轮在 feature_registry.ts DERIVE_RULES
新增 7 条语义桥（双向 ms/xs 枚举），把组合 token 翻译回规则语义 token：

| 桥 token | 触发组合（双向） | 对应规则 | 语义依据 |
|---|---|---|---|
| fire_metal_clash | ms9_xs7、ms9_xs6 及反向 | XKMZ_009 回禄 | 「九紫遇七赤/六白，火金相战主回禄」 |
| wood_fire_generate | ms3_xs9、ms4_xs9 及反向 | XKMZ_010 木火通明 | 「三碧四绿遇九紫，木火相生」 |
| metal_earth_rich | ms6_xs8/ms6_xs2/ms6_xs5、ms7_* 及反向 | XKMZ_025 坚金遇土主富 | 「坚金遇土，富比王谢」 |
| zhen_geng_marshal | ms3_xs7 及反向 | XKMZ_026 震庚会局 | 「震庚会局主武贵」 |
| wu_you_wine | ms9_xs7 及反向 | XKMZ_006 午酉花酒 | 「午酉逢而江湖花酒」（与回禄可在 9/7 共存） |
| ji_shu_banish | ms7_xs1 及反向 | XKMZ_008 鸡鼠徒流（句1） | 「鸡交鼠而徒流」 |
| lei_di_shackle | ms3_xs2 及反向 | XKMZ_008 雷地相冲（句2） | 「雷出地而相冲」 |

### 1.2 新配规则（4 条）

XKMZ_006（-6, 0.7）、XKMZ_008（-8, 0.75）、XKMZ_025（+8, 0.75）、XKMZ_026（+8, 0.75）。
约束：|delta|≤10、confidence 0.7–0.8、applicableTo 仅 ['yang']（阴宅引擎不产飞星组合 token）。

### 1.3 端到端验证（tsx 探针，全通）

- XKMZ total 30，ruled 6（006/008/009/010/025/026），unconsumed 0
- combo_ms9_xs7 → XKMZ_009(-6.4=-8×0.8) + XKMZ_006(-4.2=-6×0.7)
- combo_ms3_xs9 → XKMZ_010(+4.5) ；combo_ms6_xs8 → XKMZ_025(+6)
- combo_ms3_xs7 → XKMZ_026(+6) ；combo_ms7_xs1 → XKMZ_008(-6)
- 负对照（无组合 token）→ 无 XKMZ 证据

### 1.4 诚实登记不配（feature_match=AND 无法表达，22 条）

XKMZ_022（峦头定位类）、XKMZ_027（三星複杂结构）、XKMZ_006 泉石膏肓句、XKMZ_008 雷地句已配句2
（句1鸡鼠句已配）、XKMZ_025 贵比王谢句、XKMZ_026 丁丙朝乾句等次要子句——单一 AND 条件无法表达
OR/位置/三星复合语义，禁止臆造，留待条件引擎支持 OR 后接通。

## 二、幽灵 token 全库登记（新发现，未接通，非本轮修复）

### 2.1 现状

对 passages 全部规则条件 token（2336 个）做产出点反查（排除 passages 目录与 feature_registry
派生桥，全 src/**/*.ts[x] 字面量+模板前缀索引）：

- 有派生桥消费：232
- 有真实字面产出：~191 其余（≈159 个直接命中）
- **无产出幽灵（死规则）：2145 个** —— 规则引用的 token 引擎从未 push，条件永不满足，
  条文永不触发（不影响评分正确性，属「条文未接通」数据完整性缺口）

### 2.2 死 token 分布（前 20 桶，共 ~2000）

| 桶文件 | 幽灵数 | 桶文件 | 幽灵数 |
|---|---|---|---|
| genYzFull.ts | 144 | genChangSheng.ts | 96 |
| genWaterMouth.ts | 144 | genMingDir.ts | 96 |
| genYueJian.ts | 144 | genRoomLayout.ts | 85 |
| genHuajie.ts | 115 | genFlying81.ts | 81 |
| genYearMonth.ts | 108 | genYangHouseA.ts / genBed.ts / genMingZhai.ts / genStove.ts | 64×4 |
| genYzGeju.ts | 104 | genHetuLuoshu.ts | 61 |
| genLingZheng.ts 54 / genChouYao.ts 48 / genSha50.ts 48 / genFacingA.ts 45 / genWaterA.ts 44 等 | | | |

典型形态：genYzGeju.ts 规则引用 `altar_0..7`（神位方位），shop_layout_engine.ts 产出侧仅 push
`shop`/`storefront`/行业 token，从未产出 altar_N → 全部沉默。

### 2.3 处置决策

- 死规则**不产生错误证据**（条件不满足→无 delta），无准确性风险，无紧急性；
- 按桶逐批接通：优先级 = 用户可见维度（神位/床位/灶位 → 门店摆件 → 阴宅峦头），
  每批按「产出侧补 push 或语义桥」两种模式接通并配锁测试；
- 本批次（B1374）只接通玄空秘旨组合 token（用户反馈明确指向玄空条文未触发），
  2145 死 token 登记为后续批次工作清单。

## 三、用户反馈对照（三态结论）

| 反馈要点 | 结论 |
|---|---|
| 玄空秘旨条文配置了却从不出现在报告里 | **本轮修复**：2 幽灵复活 + 4 新配，6/30 条接通、unconsumed=0、端到端证据链全通 |
| 条文库应尽量接通古籍条文而非只入库 | **诚实说明差距**：2336 条件 token 中 2145 无产出（generated 条文桶为主），已全量登记本报告，按桶逐批接通 |

## 四、验证与回归

- 锁测试：tests/engine/b1374_xuankong_mizhi_rule_wiring.test.ts（9 断言组：复活、5 组 combo 证据、负对照、约束锁、登记落盘锁）
- tsc --noEmit 0 错误；vitest 增量全过；build 通过（见批次提交）。

---

## 追记：B1381-B1386 幽灵桶接通进度（2026-10-02）

| 桶 | 条数 | 接通批次 | 方式 | 数据修正 |
|---|---|---|---|---|
| genBed | 64 | B1381 | 床位配命 token（主卧八方位×命卦） | 无 |
| genStove | 64 | B1382 | 灶位配命 token（厨房八方位×命卦） | 无 |
| genMingZhai | 64 | B1383 | 命宅配合 token（sitting 首字宅卦×命卦） | 32 条吉凶矩阵错误（坤宅误判东四），按八宅东西四原理修正 |
| genMingDir | 96 | B1384 | 命方吉凶 token（主卧八方位→干维山代位） | 18 条：巽方 8 条文本内部矛盾（首句巽后半句火）+ 10 条生我误标克我 |
| genChangSheng | 96 | B1385 | feature_registry 别名派生（income_/mouth_→cs_） | 无（矩阵自洽） |
| genRoomLayout | 85 | B1386 | 房间布局宜忌 token（RoomDesign×八方位） | 无（含 5 条 _fix 化解条联动） |
| genFlying81 | 81 | B1388 | 玄空飞星盘山星/向星×九宫 token；伪盘 fallback 不产（防伪证据） | 无（静态星性论简化，同口径诚实登记） |
| genYzFull | 144 | B1389 | 家具布位 token（furnitureItems 相对房间中心八方位） | 无（多义 type 按 roomType 消歧；未收录家具诚实缺省） |

B1381-B1390 累计复活 **902 条** 死规则条文（B1390 月紫白 108 + WATERMOUTH income/mouth 96 经查实已被 B1378 token 激活之幽灵账修正）。剩余大桶：genHuajie 115（需煞型检测+化解物状态源，登记为待深化）、genYangHouseA 70（named features 需逐条另类接通）、genWaterMouth hall_ 48（朝堂水无独立水法产出，诚实缺省）等。
