# `scripts/probe_*.mjs` 索引（B5173 生成）

> **为什么有这份**：`probe_*.mjs` 是历史批次的一次性实机探针（UI/AB/网络），大多**没有 npm script**，
> 只能靠"记得路径"手跑（B5118 记过这个毛病）。这里按**批次号**排一张表，找"某批怎么验的"时先查它。
> **本文件由 `node scripts/gen_probe_index.mjs` 生成**；新增探针后重跑即可，锁 `b5173` 会对拍"每个 probe 文件都在表里"。

共 **129** 个探针。

| 文件 | 批次 | 用途（取自文件头注释） |
|---|---|---|
| `probe_analyze_memory.mjs` | — | — |
| `probe_b3416_strict_circle_api.mjs` | B3416 | — |
| `probe_b3419_yin_strict_ui.mjs` | B3419 | — |
| `probe_b3427_rich_text_editor.mjs` | B3427 | — |
| `probe_b3428_rich_text_interaction.mjs` | B3428 | — |
| `probe_b3429_case_persist.mjs` | B3429 | — |
| `probe_b3430_rich_text_image.mjs` | B3430 | — |
| `probe_b3432_rich_text_undo_paste.mjs` | B3432 | — |
| `probe_b3433_rich_text_img_resize.mjs` | B3433 | — |
| `probe_b3435_bazhai_dirs.mjs` | B3435 | — |
| `probe_b3437_schools_detail.mjs` | B3437 | — |
| `probe_b3438_store_schools_detail.mjs` | B3438 | — |
| `probe_b3439_yin_exports.mjs` | B3439 | — |
| `probe_b3442_report_pdf_export.mjs` | B3442 | — |
| `probe_b3444_html_word_export.mjs` | B3444 | — |
| `probe_b3453_yang_print_export.mjs` | B3453 | — |
| `probe_b3494_main_report_ui.mjs` | B3494 | 主链路 UI 端到端（真实分析 → 八字/摘要面板渲染）探针 |
| `probe_b3509_stale_chunk_selfheal.mjs` | B3509 | 陈旧 chunk 自愈探针（补齐 unhandledrejection / vite:preloadError 两条通道） |
| `probe_b3558_archived_e2e.mjs` | B3558 | 归档端点 |
| `probe_b3558b_archived_ui.mjs` | B3558 | — |
| `probe_b3563_copernicus_latency.mjs` | B3563 | `/api/dem/copernicus` 大而粗的 bbox 实测（基线 / 优化后 / 精度对照） |
| `probe_b3568_chat_error_mapping.mjs` | B3568 | 「服务端分类文案 → 客户端展示文案」端到端（不依赖 UI 导航） |
| `probe_b3573_imagery_parallel.mjs` | B3573 | `/api/imagery/analyze` 瓦片取数： |
| `probe_b3580_live_render.mjs` | B3580 | — |
| `probe_b3588_history_meta_ui.mjs` | B3588 | — |
| `probe_b3630_satellite_overlay.mjs` | B3630 | — |
| `probe_b3637_yin3d_phases.mjs` | B3637 | — |
| `probe_b3641_yin3d_cpu_profile.mjs` | B3641 | — |
| `probe_b3642_satellite_idb_cache.mjs` | B3642 | — |
| `probe_b3657_yin_2d_map.mjs` | B3657 | — |
| `probe_b3709_post_endpoints_sweep.mjs` | B3709 | — |
| `probe_b3716_birth_guard_ui.mjs` | B3716 | — |
| `probe_b3718_error_detail_ui.mjs` | B3718 | — |
| `probe_b3720_cache_quota.mjs` | B3720 | — |
| `probe_b3723_cache_hit_ui.mjs` | B3723 | — |
| `probe_b3724_client_error_code_ui.mjs` | B3724 | — |
| `probe_b3730_first_load_bundle.mjs` | B3730 | — |
| `probe_b3732_reverse_dialog_ui.mjs` | B3732 | — |
| `probe_b3733_settings_drawer_ui.mjs` | B3733 | — |
| `probe_b3734_prefetch_pause.mjs` | B3734 | — |
| `probe_b3738_history_persist_e2e.mjs` | B3738 | — |
| `probe_b3741_yin3d_alignment.mjs` | B3741 | — |
| `probe_b3797_depression_pick.mjs` | B3797 | 洼地拾取 |
| `probe_b3832_client_304.mjs` | B3833 | 真实浏览器： |
| `probe_b4074_yang_sanyao_ui.mjs` | B4074 | 实机验证 B4072（八宅「门主灶」三要可选采集） |
| `probe_b4288_batch_ming_css.mjs` | B4288 | — |
| `probe_b4291_key_entry.mjs` | B4291 | — |
| `probe_b4293_yin_event_loop.mjs` | B4293 | — |
| `probe_b4295_yin_real_dem.mjs` | B4295 | — |
| `probe_b4303_yin_two_runs.mjs` | B4303 | — |
| `probe_b4365_trails_shot.mjs` | B4365 | B4364（尾迹按跨度补偿）的 |
| `probe_b4371_flowtrail_hug.mjs` | B4371 | 用户反馈两条的 |
| `probe_b4372_xingjia_layer.mjs` | B4372 | 真机验证： |
| `probe_b4382_dem_warning.mjs` | B4382 | — |
| `probe_b4384_trail_contrast.mjs` | B4384 | 用户说"风的粒子 |
| `probe_b4392_font_fallback.mjs` | B4392 | 外部字体取不到时，标题/正文必须落到 |
| `probe_b4397_endpoint_mutation_sweep.mjs` | B4397 | — |
| `probe_b4409_tomb_center_vs_best.mjs` | B4409 | — |
| `probe_b4427_tomb_vein_distance.mjs` | B4427 | 帝陵墓位低分的归因： |
| `probe_b4431_lowest_reason_ui.mjs` | B4431 | 「最低项 N（x 分）为什么」的 |
| `probe_b4435_register_verify_identity.mjs` | B4435 | 注册「验证码不正确」的真因： |
| `probe_b4437_water_cross_ui.mjs` | B4437 | 交叉校验块的 |
| `probe_b4438_theme_default.mjs` | B4438 | — |
| `probe_b4439_vein_path_deviation.mjs` | B4439 | — |
| `probe_b4451_yin2d_overlay_alignment.mjs` | B4451 | — |
| `probe_b4457_road_cross.mjs` | B4457 | 道路 OSM × 影像交叉校验的 |
| `probe_b4457_road_cross_ui.mjs` | B4457 | 道路交叉校验块的 |
| `probe_b4462_gateway_retry.mjs` | B4462 | 网关重试的 |
| `probe_b4463_osm_prefetch_cache.mjs` | B4463 | 浏览器侧 OSM 预取缓存的 |
| `probe_b4464_register_ui.mjs` | B4464 | 注册按钮"填完也点不动、还不告诉你为什么" 的 |
| `probe_b4465_phone_normalize.mjs` | B4465 | 注册手机号写法归一化的 |
| `probe_b4466_register_login_ui.mjs` | B4466 | 用户那句话的 |
| `probe_b4483_life_dimensions.mjs` | B4483 | 综合报告「人生维度评分」的 |
| `probe_b4484_ziwei_jiazhao_ui.mjs` | B4484 | 紫微面板「夹照（前后两宫）」的 |
| `probe_b4502_display.mjs` | B4502 | 紫微 / 八字 / 七政「新展示块」真机取证 |
| `probe_b4504_family_ui.mjs` | B4504 | 择日「家庭成员」真机取证 |
| `probe_b4505_yang_family_ui.mjs` | B4505 | 阳宅「家庭成员冲煞」真机取证（内容级） |
| `probe_b4508_yin_family_ui.mjs` | B4508 | 阴宅「家庭成员」真机取证（内容级） |
| `probe_b4513_buildings_inject.mjs` | B4513 | 3D「高建筑盒体」渲染验证（ |
| `probe_b4515_qizheng_eycn_basis.mjs` | B4515 | 七政「恩用仇难」逐星依据真机取证 |
| `probe_b4516_ziwei_breakdown.mjs` | B4516 | 紫微「综合分构成」真机取证（内容级：`[data-testid=ziwei_score_breakdown]` 出现且含权重百分比） |
| `probe_b4517_yin_score_explanation.mjs` | B4517 | 阴宅「分数构成」真机取证：选中穴位 → 展开 → `[data-testid=yin_score_explanation]` 含「加权」「=」 |
| `probe_b4596_layer_isolate.mjs` | B4596 | 定位"竖直尖刺"： |
| `probe_b4596b_tall_objects.mjs` | B4596 | — |
| `probe_b4601_zeri_unresolved_ui.mjs` | B4601 | 择日「资料不全」徽标（`zeri_family_unresolved`） |
| `probe_b4602_family_unresolved_ui.mjs` | B4602 | 阴宅/阳宅「资料不全」徽标 |
| `probe_b4609_exag_compare.mjs` | B4609 | 为"陡坡水带三选一"的 |
| `probe_b4620_qizheng_xianlun_ui.mjs` | B4620 | 七政「限运神煞」 |
| `probe_b4642_yin2d_elements.mjs` | B4642 | 阴宅 |
| `probe_b4759_dem_wait.mjs` | B4759 | — |
| `probe_b4765_dem_badge.mjs` | B4765 | — |
| `probe_b4772_suilong_yuanchen.mjs` | B4772 | 随龙水 / 元辰水 |
| `probe_b4776_store_notices.mjs` | B4776 | 门店布局「推定输入」提示真机证据。 |
| `probe_b4780_yin2d_shot.mjs` | B4780 | 阴宅 2D「九星水法扇形 / 随龙·元辰水」 |
| `probe_b4781_yin3d_ninestar_layer.mjs` | B4781 | 九星水法扇形 / 黄泉方位在 |
| `probe_b4784_wuyishan_mingtang.mjs` | B4784 | 武夷山「明堂不纳气」硬否决： |
| `probe_b4797_calc_perf_machine_e2e.mjs` | B4797 | `calc_perf.jsonl` 的 `machine` 快照 |
| `probe_b4901_home_layout_panel.mjs` | B4901 | 「住宅布局」（`fengshuiHomeLayout`）实机复检 |
| `probe_b4908_hidden_modules.mjs` | B4908 | — |
| `probe_b5037_bounded_prefetch.mjs` | B5037 | — |
| `probe_b5075_batch_ming_lazy_chunk.mjs` | B5075 | — |
| `probe_b5096_font_histogram.mjs` | B5096 | — |
| `probe_b5244_text_clip.mjs` | B5244 | 字号放大后被容器裁掉了没有？ |
| `probe_b5247_panel_content.mjs` | B5247 | 面板"内容级"盘点（覆盖命理之外的那一片） |
| `probe_b5248_xingming_input.mjs` | B5248 | 把"待输入"面板真的喂进去一次：姓名学端到端 |
| `probe_b5249_zeri_input.mjs` | B5249 | 「待输入」第二块：开业择日端到端（11→16 流派综合评分） |
| `probe_b5254_lowest_reason_ui.mjs` | B5254 | B5242 的实机验证：`yin_xue_lowest_reason` 不许出现"不计分"因子 |
| `probe_b5266_page_batch_ids.mjs` | B5266 | 真机扫"页面上有没有批次号"（`Bxxxx`） |
| `probe_b5276_summary_report.mjs` | B5276 | 「综合报告」新版内容/布局/导出样式的真机判据 |
| `probe_b5293_pdf_pages.mjs` | B5293 | — |
| `probe_b5600_print_sheet.mjs` | B5600 | — |
| `probe_b5651_lifekline_coverage.mjs` | B5651 | 人生 K 线「有效系统 N/7」端到端（B5649 的 UI 面） |
| `probe_b5674_yin3d_revision.mjs` | B5674 | — |
| `probe_b5685_fiveview_matrix.mjs` | B5685 | — |
| `probe_b5693_surface_perf_percentiles.mjs` | B5693 | — |
| `probe_b5697_map_control_points.mjs` | B5697 | — |
| `probe_calc_latency.mjs` | B4369 | `/api/calculate` |
| `probe_grave_relocation_recheck.mjs` | — | — |
| `probe_home_layout_recheck.mjs` | — | — |
| `probe_home_layout_views.mjs` | — | — |
| `probe_mingli_panels_content.mjs` | — | — |
| `probe_panels_all.mjs` | B4641 | B4668 的改动都在这里，必须进常规复检，否则将来静默回归没人发现） |
| `probe_store_layout_recheck.mjs` | — | — |
| `probe_store_subviews_recheck.mjs` | — | — |
| `probe_vite7_panel_smoke.mjs` | B4811 | 补齐「显示中但从未被点过」的 4 项。 |
| `probe_yin3d_3d_recheck.mjs` | — | — |
| `probe_yin3d_fps.mjs` | — | — |
| `probe_yin3d_layer_stats.mjs` | B3802 | 3D 图层 |
| `probe_yin_plain_dragon.mjs` | — | — |
