# 数据完整性报告_B1520_阴宅条文幽灵token全量审计（2026-10-02）

## 背景与方法
- B1518/B1519 先后发现 2 个幽灵 token（taiji_halo_present / ancestor_peak_majestic，registry 无登记、引擎零产出、永不触发）并已撤除。
- 本轮全量扫描：passages 中 applicableTo 含 yin 的 feature_match 条文 608 条，提取全部 features token，对照 ①feature_registry 登记表 ②引擎全目录（fengshui/ 含 yin/yang、runners/，排除 passages）字符串产出。
- 动态注入源（terrainFeatureList 硬编码产出、osmAtXue.tokens、extendedAnalysis.features、environFeatures、NINE_STAR_TOKEN、RUSHOU_TOKEN）均已覆盖——即扫描是保守上界：列表内 token 确无任何产出链。

## 结果
- 疑似幽灵 token 去重 213 个，按文件分布：
  - fengshui_longxue.ts: 44
  - dili_wujue.ts: 33
  - luantou_zhimi.ts: 25
  - hanlongjing.ts: 22
  - sand_method_expanded.ts: 19
  - shuilong_jing.ts: 17
  - doutian_baozhao.ts: 14
  - dragon_method_expanded.ts: 11
  - kanyu_shuoyuan.ts: 7
  - pingyang_long_passages.ts: 7
  - zangshu.ts: 6
  - kanyu_jing.ts: 5
  - xuexin_fu.ts: 4
  - qingnang_aoyu.ts: 1
  - xiaosha_dili_jueyao.ts: 1

## 修复策略（三档，渐进执行）
- A 档（已完成）：语义完全等价且 registry 有据的——本批零个（two_waters_converge≠two_waters_embrace，语义有差，不做牵强映射）。
- B 档（后续波次渐进）：条文语义可锚到 registry 已登记 token 的，按覆盖波次节奏改挂（每次 3-5 条 + 幽灵清单缩减断言）。
- C 档（据实不挂）：引擎根本不算的观测（土色 soil_color_auspicious、罗盘读数 compass_reading_valid、五色土等）→ 撤 rule 并在本表登记，待引擎具备观测能力后重挂。
- 防增量锁：tests/engine/b1520_ghost_token_snapshot_lock.test.ts 锁幽灵集快照（数量与按文件计数），任何新增挂载必须可产出，防幽灵再膨胀。

## 快照清单（去重 token）
```
arms_stiff_coarse
auxiliary_support
back_embracing_water
back_empty_no_support
back_mountain_drooping
back_mountain_support
back_mountain_upright
back_water_wrapping
belt_water_embrace
borrowed_treasury_drain
both_arms_embrace
boundary_straddling
bowing_sand
branch_balanced
bright_hall_flat
bright_hall_upright
buildings_as_sand
bulge_point
center_accumulation
chain_star_dragon
compass_reading_valid
crane_knee_form
curtain_piercing_center
desk_mountain_broken
desk_mountain_proper_height
direct_spirit_correct
direction_reversal_auspicious
downstream_no_lock
dragon_against_current
dragon_converging
dragon_higher_tiger_lower
dragon_isolated
dragon_lively_undulating
dragon_noble_spirit
dragon_old_stiff
dragon_playing_water
dragon_stiff_dead
dragon_stiff_straight
dragon_tower_formation
dragon_transformation
dragon_vigorous
dragon_water_mutual
dragon_water_opposite
dragon_water_same_bureau
dragon_within_mountains
dragon_zigzag_active
earth_shaped_sand
elevated_exposed
elevated_pool_clear
enclosure_complete
entry_direction_prosperous
entry_node_true
exposed_xue
facing_back_side
facing_prosperous_star
facing_retreat_god
facing_star_prosperous
fetal_direction_drain
fine_bright_soil
fire_shaped_sand
five_element_harmony
five_star_body_clear
flatland_water_dragon
floating_boat_terrain
form_and_theory_combined
four_hills_aligned
four_tomb_water_strike
full_body_embrace_water
ghost_mountain_behind
grave_walled_enclosed
guan_gui_qin_yao
guarded_by_ranges
guardian_peaks_present
hall_low_inside_high_outside
heaven_gate_open_earth_door_closed
hidden_star_link
high_upright_xue
horizontal_dragon_no_ghost
horizontal_dragon_no_support
host_guest_confused
inner_outer_gates_locked
inner_outer_sand_ordered
layered_worship_sand
leaping_dragon
left_auxiliary_form
lip_present
lotus_water_pattern
lower_hand_sand_tight
lower_sand_reverse_lock
lying_dragon_flat
major_water_course_parallel
metal_shaped_sand
micro_elevation
mingtang_broken
mingtang_gathering
mingtang_locked
mingtang_regular
mountain_approach
mountain_collected_sha_released
mountain_elegant
mountain_water_both_present
mountain_water_harmony
mountain_water_mismatch
multi_layer_lock
multi_layer_screens
multiple_branches
multiple_points_possible
narrow_pass
nine_curves_water
no_ancestral_trace
no_front_table
no_water_lock
noble_direction_gap
noble_peaks_facing
off_center_xue
one_sided_branches
open_amid_dense
open_outlet
open_water_gate
oppressive_hill_nearby
outer_city_wall_complete
outer_wall_sand
palm_center_point
parent_mountain_upright
pass_protected
pass_wind_exposed
plump_dragon
point_too_high_exposed
qi_vein_strong
rear_high_pressing
return_dragon_water
reverse_bow_dragon
reverse_water_receiving
reversed_sand
ridge_cut
river_escort
rivers_converge
ru_xue_exposed
ruhsou_clear
rushing_dragon_stopped
salary_flanked_by_auspicious
sand_all_facing_point
sand_flying
sand_height_balanced
sand_layered_proper
sand_protection_complete
sand_sharp_shooting
sand_too_high_pressing
sand_water_embrace
screen_piercing_center
screen_shaped_peak
soil_color_auspicious
soil_loose_wet
special_among_many
spirit_quality_combined
star_body_deformed
star_body_degenerate
star_body_no_opening
star_body_xue_match
storehouse_hills
subtle_mound
swallow_nest_form
table_hill_close
table_hill_close_embrace
tent_screen_layers
thick_soil
thread_like_connection
three_fork_water_front
three_layer_sand
three_terrace_ancestor
tilted_xue_star
triple_convergence_clear
trunk_dragon_long_range
two_waters_converge
two_waters_merge_front
underground_water_present
waist_narrowing
warm_qi_spot
water_approaching
water_as_sand
water_bay_present
water_breaks_birth
water_breaks_linguan
water_city_golden
water_confluence_proof
water_cutting_foot
water_divide_join
water_dripping_head
water_exit_heavenly_stem
water_facing_embrace
water_gate_direction_match
water_gate_guardian_peaks
water_gate_guardian_stone
water_gate_identified
water_jumping_away
water_leaving
water_not_returning_treasury
water_passes_without_stopping
water_piercing_heart
water_pooling
water_returning_treasury
water_reverse_bow
water_rushing_straight
water_shaped_sand
water_splitting_away
water_splitting_front
water_straight_out
winding_water_approach
wo_xue
wo_xue_rim_complete
wood_shaped_sand
worship_water_approaching
wrapping_mountains_layers
```
## 补记：多行 rule 盲区与运行时全集（同日补扫）

- 首轮按源码行扫描存在盲区：多行 rule 对象（dimension/condition/effect/applicableTo 分行）未被行级匹配捕获。
- 以 feature_registry 为唯一准绳、经 getAllPassages() 运行时全量校验后，幽灵 token 全集为 **1080 个**（= 首轮 213 + 补扫 867）。
- 按书分布（Top）：地理五诀 243、催官篇 227、沈氏玄空学 111、天玉经 98、水龙经 55、风水龙穴 44、撼龙经 35、地理正宗 33、都天宝照经 29、葬书 28、地理水龙经 26、人子须知 26、峦头指迷 25、疑龙经 23、紫白诀 21、青囊经/雪心赋各 11、其余 8 以下。
- 根因：早期规则接通波次（约 B1363-B1443）挂载 feature_match 条文时未校验 token 在 registry/引擎端的可达性；本会话 B1509-B1519 起已固化为「防幽灵三验」前置 grep。
- 防增量锁：tests/engine/b1520_ghost_token_snapshot_lock.test.ts 以 1080 全集为快照，subset 断言只减不增。
- 修复策略维持三档：B 档（语义可锚 registry 已登记 token，按覆盖波次渐进改挂，每波 2-5 条并同步下调快照）；C 档（引擎无观测路径——土色/罗盘读数/理气组合类——据实撤 rule 登记）；A 档零个（无完全同义映射）。
- 工程判断：1080 规模不可单批修复；本批交付 = 审计事实 + 防增量锁 + 渐进修复规程。热点书（地理五诀/催官篇）优先安排后续波次。
## 补记二：B1523 口径修正（同日）

- 运行时全集 1080 仍含两类误判：①income/mouth 家族 96 条（B1378 三合水法十二长生来水/水口，yin/index.ts L757 **动态拼接产出**，静态 grep 不可见）；②引擎产出但 registry 未登记的 34 个合法 token。
- 修正后**真幽灵快照 = 945**（945 = 1080 − 96 动态 − 34 引擎未登记 − 5 本会话已修）。
- b1520 快照锁升级：DYNAMIC_PREFIXES 白名单 + subset 断言 + 引擎全目录产出校验（ENGINE_TOKENS）双保险，4 it 全过。
- 分书分布按比例同步缩减（地理五诀/催官篇仍为 Top2）。

