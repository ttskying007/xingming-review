---
name: Astrolabe Dark
colors:
  primary: "#d97706"       # 星命金 (Astro Gold) - 象征日、木吉星与至尊度度主
  secondary: "#6366f1"     # 星云紫 (Nebula Violet) - 象征太阴、身命与深邃宇宙
  background: "#02040a"    # 深空黑 (Cosmic Void) - 吸收杂光的极简深色背景
  card: "rgba(7, 11, 26, 0.6)" # 磨砂蓝黑 (Glassmorphic Midnight) - 包含模糊背景的卡片基础底色
  border: "rgba(217, 119, 6, 0.15)" # 金迹线 (Astro golden border) - 黄金轨迹线条
  text-primary: "#f8fafc"  # 恒星白 (Slate 50)
  text-secondary: "#94a3b8"# 尘埃灰 (Slate 400)
  success: "#10b981"       # 翡翠绿 (Mint Emerald) - 吉曜与顺利关口
  warning: "#f59e0b"       # 琥珀黄 (Warm Amber) - 变动与中和调理
  danger: "#ef4444"        # 朱砂红 (Crimson Red) - 刑克、胎损与恶煞关口
typography:
  title:
    fontFamily: "Cinzel, Noto Serif SC, serif"
  body:
    fontFamily: "Outfit, Inter, system-ui, sans-serif"
  h1:
    fontSize: "2.25rem"
    fontWeight: "700"
    letterSpacing: "-0.02em"
  h2:
    fontSize: "1.5rem"
    fontWeight: "600"
  h3:
    fontSize: "1.125rem"
    fontWeight: "600"
  body-md:
    fontSize: "0.875rem"
    lineHeight: "1.5"
  caption:
    fontSize: "0.75rem"
    fontFamily: "Courier New, monospace"
rounded:
  sm: "4px"
  md: "8px"
  lg: "12px"
  xl: "16px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "32px"
effects:
  blur: "backdrop-filter: blur(12px)"
  glow-gold: "box-shadow: 0 0 15px rgba(217, 119, 6, 0.1)"
  glow-violet: "box-shadow: 0 0 15px rgba(99, 102, 241, 0.1)"
---

# 星轨浑仪深邃风格 (Astrolabe Dark) 设计指南

本设计指南依托于《星命溯源》所传述的经典天星与数理文化，将科学严密的物理计算与深邃的传统美学进行交融。整体风格呈现为暗色调宇宙深空，通过黄金与紫罗兰的流光交织，展现严谨的术数学术质感。

## 视觉原则 (Core Visual Guidelines)

1. **宇宙深空感 (Cosmic Immersion)**: 
   全站背景使用 `#02040a`。拒绝纯黑，而是一种略带幽蓝的高级深空暗调。卡片和内容托盘均使用半透明的 `cosmic-card`（`rgba(7, 11, 26, 0.6)`），并配以中等强度的背景模糊（`backdrop-filter: blur(12px)`），营造出漂浮于星河之上的悬浮透光卡片。

2. **黄金与紫罗兰双螺旋 (Gold & Violet Spirals)**:
   - **黄金 (`primary / #d97706`)**: 代表太阳、木星与吉曜的核心驱动力。作为首要高亮交互色、激活标签及表彰结论。
   - **紫罗兰 (`secondary / #6366f1`)**: 代表太阴、身度与星轨轨迹。作为流曜运行、流月轮转及辅助证据链的主要色彩。
   - 黄金与紫罗兰的强烈对比，代表了星命学中“太阳（日）与太阴（月）”、“体与用”、“大运与流岁”的阴阳对立与互补。

3. **学术印鉴与衬线规范 (Editorial Austerity)**:
   核心标题和古籍原文引用段落必须采用衬线字体（ Serif ），英文字体优先选用古典雕刻体 `Cinzel`，中文字体优先选用 `Noto Serif SC`。正文数据段落使用圆润清晰的无衬线体 `Outfit`。这赋予了本报告如同一本在深空实验室中翻开的古老星历手稿般的仪式感。

4. **发光与轨迹 (Glows & Trails)**:
   重要的交互点（如排盘按钮、当前行限卡片）应辅以微弱的渐变发光（`glow-gold` / `glow-violet`）以及极其微弱的 `1px` 黄金微渐变边框，引导用户的视觉聚焦点。
