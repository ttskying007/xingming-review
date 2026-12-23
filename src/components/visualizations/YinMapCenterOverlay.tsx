/**
 * 阴宅地图中心罗盘叠加层 — 经典/专业双模式（需求3：新图源可视化叠加）
 *
 * 解决"新图源在阴宅中没有可视化叠加"：在地图中心叠加 ProfessionalLuopanCanvas
 * 新图源（33层 Canvas），并保留老式 SVG 透明盘作为"经典盘"切换：
 *   - 经典盘：renderLuopanSVG 老式透明盘（层数/透明度联动工具栏滑杆，老风格）
 *   - 专业盘：33层 Canvas 多派别盘（透明化 background="transparent"、
 *             滚轮缩放 0.8-5.0、阴宅 9 派盘面选择：三合/十二长生水法/龙门八局/
 *             排龙诀/杨公线/透地奇门/辅星水法/金玉锁关/三十八层综合）
 *   - 四角穿透：clipPath circle(50%) 不拦截地图点击
 */

import React, { useMemo, useState } from 'react';
import { renderLuopanSVG } from './TerrainLuopanOverlay';
import ProfessionalLuopanCanvas from './ProfessionalLuopanCanvas';
import { LUOPAN_18_PRESETS } from '../../engine/fengshui/luopan_presets';
import { degreeToMountain } from '../../engine/fengshui/yin/terrain';
// G62b：罗盘盘面主题（盘色可调）
import type { LuopanTheme } from './luopan_canvas_core';

interface YinMapCenterOverlayProps {
  /** 朝向角度（0-360，0=正北顺时针），引擎 details.facing */
  facingDegree: number;
  /** 坐山名称（24山），缺省按朝向度数反推（对宫） */
  sittingMountainName?: string;
  /** 罗盘尺寸（联动 YinToolbar 尺寸滑杆） */
  luopanSize?: number;
  /** 经典盘层数（1-33，联动工具栏层数滑杆） */
  luopanLayers?: number;
  /** 经典盘透明度（0-1，联动工具栏透明度滑杆） */
  luopanOpacity?: number;
  /** G62b：罗盘盘面主题（缺省琥珀） */
  theme?: LuopanTheme;
}

export default function YinMapCenterOverlay({
  facingDegree,
  sittingMountainName,
  luopanSize = 320,
  luopanLayers = 10,
  luopanOpacity = 0.85,
  theme,
}: YinMapCenterOverlayProps) {
  // 经典/专业盘模式：默认专业盘（需求3核心交付——新图源叠加到阴宅盘）
  const [useProLuopan, setUseProLuopan] = useState(true);
  const [luopanPreset, setLuopanPreset] = useState('zonghe_38');
  const [showPresetSelector, setShowPresetSelector] = useState(false);
  // 阴宅 9 派盘面（阳宅盘面不在此列）
  const proPresets = LUOPAN_18_PRESETS.filter(p => p.group === 'yin');

  // 朝向/坐山名称：引擎已存坐山名则直接用，否则按度数反推（坐山=朝向对宫）
  const sittingName = sittingMountainName ?? degreeToMountain((facingDegree + 180) % 360);
  const facingName = degreeToMountain(facingDegree);

  // 经典盘 SVG（层数/透明度与工具栏滑杆联动，保持老风格）
  const luopanSvg = useMemo(
    () => renderLuopanSVG({ facing: facingDegree, layers: luopanLayers, size: luopanSize, opacity: luopanOpacity, theme }),
    [facingDegree, luopanLayers, luopanSize, luopanOpacity, theme],
  );

  // 容器高度 = 盘 + 底部控制条空间（不遮挡盘面）
  const controlBarH = 26;
  const H = luopanSize + controlBarH;

  return (
    <div
      style={{
        width: luopanSize,
        height: H,
        position: 'relative',
        pointerEvents: 'none',
        userSelect: 'none',
      }}
    >
      {/* === 中心罗盘（经典：老式 SVG 透明盘；专业：33层 Canvas 多派别盘） === */}
      {!useProLuopan && (
        <div
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            width: luopanSize,
            height: luopanSize,
            zIndex: 10,
          }}
          dangerouslySetInnerHTML={{ __html: luopanSvg }}
        />
      )}
      {useProLuopan && (
        <div
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            width: luopanSize,
            height: luopanSize,
            zIndex: 10,
            pointerEvents: 'auto',
            clipPath: 'circle(50%)', // 四角穿透不拦截地图点击
          }}
        >
          <ProfessionalLuopanCanvas
            degree={facingDegree}
            sitting={sittingName}
            facing={facingName}
            size={luopanSize}
            background="transparent"
            preset={luopanPreset}
            theme={theme}
          />
        </div>
      )}

      {/* === 罗盘模式控制条：经典/专业切换 + 阴宅盘面选择 === */}
      <div
        style={{
          position: 'absolute',
          bottom: 0,
          left: 0,
          width: luopanSize,
          height: controlBarH,
          zIndex: 30,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 6,
          padding: '2px 6px',
          borderRadius: 8,
          background: 'rgba(10,10,26,0.82)',
          border: '1px solid rgba(42,42,78,0.55)',
          pointerEvents: 'auto',
          boxSizing: 'border-box',
        }}
      >
        <button
          onClick={() => setUseProLuopan(false)}
          className="text-[11px] px-2 py-0.5 rounded cursor-pointer transition-colors"
          style={!useProLuopan ? { background: 'rgba(245,158,11,0.25)', color: '#fbbf24' } : { color: '#94a3b8', background: 'transparent' }}
        >
          经典盘
        </button>
        <button
          onClick={() => setUseProLuopan(true)}
          className="text-[11px] px-2 py-0.5 rounded cursor-pointer transition-colors"
          style={useProLuopan ? { background: 'rgba(245,158,11,0.25)', color: '#fbbf24' } : { color: '#94a3b8', background: 'transparent' }}
        >
          专业盘
        </button>
        {useProLuopan && (
          <>
            <span className="text-[11px] text-slate-600">|</span>
            <button
              onClick={() => setShowPresetSelector(!showPresetSelector)}
              className="text-[11px] px-2 py-0.5 rounded cursor-pointer transition-colors"
              style={{ color: '#93c5fd', background: showPresetSelector ? 'rgba(96,165,250,0.15)' : 'transparent' }}
            >
              {showPresetSelector ? '关闭' : '盘面'}
            </button>
            <span className="text-[11px] text-amber-400 font-medium truncate max-w-[110px]">
              {LUOPAN_18_PRESETS.find(p => p.id === luopanPreset)?.name ?? '综合盘'}
            </span>
            {showPresetSelector && (
              <div
                style={{
                  position: 'absolute',
                  bottom: controlBarH + 2,
                  left: '50%',
                  transform: 'translateX(-50%)',
                  background: 'rgba(10,10,26,0.95)',
                  border: '1px solid rgba(42,42,78,0.6)',
                  borderRadius: 8,
                  width: 200,
                  maxHeight: 260,
                  overflowY: 'auto',
                  zIndex: 35,
                }}
              >
                <div
                  style={{
                    padding: '3px 8px',
                    fontSize: 8,
                    color: '#64748b',
                    borderBottom: '1px solid rgba(42,42,78,0.6)',
                  }}
                >
                  阴宅盘面（{proPresets.length} 派）
                </div>
                {proPresets.map(p => (
                  <button
                    key={p.id}
                    onClick={() => { setLuopanPreset(p.id); setShowPresetSelector(false); }}
                    style={{
                      display: 'block',
                      width: '100%',
                      textAlign: 'left',
                      padding: '4px 8px',
                      fontSize: 10,
                      cursor: 'pointer',
                      color: luopanPreset === p.id ? '#fbbf24' : '#cbd5e1',
                      background: luopanPreset === p.id ? 'rgba(245,158,11,0.18)' : 'transparent',
                    }}
                    title={p.description}
                  >
                    {p.name}
                  </button>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
