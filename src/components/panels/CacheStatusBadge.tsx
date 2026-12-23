/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 缓存状态指示器组件
 *
 * 展示当前数据是否来自缓存，并提供清除缓存按钮和统计信息。
 * 所有异步操作均有 try-catch 防护，不会向外抛出异常。
 */

import React, { useState, useEffect, useCallback } from 'react';
import { Database, Trash2, CheckCircle, Loader2 } from 'lucide-react';
import { Button } from '../ui/button.tsx';
import { cacheManager, type CacheStats } from '../../utils/cache_service';
import logger from '../../utils/logger';

interface CacheStatusBadgeProps {
  /** 当前数据是否来自缓存 */
  cacheHit?: boolean;
  /** 是否显示统计信息 */
  showStats?: boolean;
}

export default function CacheStatusBadge({ cacheHit, showStats = false }: CacheStatusBadgeProps) {
  const [stats, setStats] = useState<CacheStats | null>(null);
  const [clearing, setClearing] = useState(false);

  const refreshStats = useCallback(async () => {
    if (!showStats) return;
    try {
      const s = await cacheManager.getStats();
      setStats(s);
    } catch (err) {
      logger.warn("cacheBadge",'[CacheStatusBadge] 获取统计失败:', err);
    }
  }, [showStats]);

  useEffect(() => {
    refreshStats();
  }, [refreshStats, cacheHit]);

  const handleClear = useCallback(async () => {
    setClearing(true);
    try {
      await cacheManager.clearAll();
      await refreshStats();
    } catch (err) {
      logger.warn("cacheBadge",'[CacheStatusBadge] 清除缓存失败:', err);
    } finally {
      setClearing(false);
    }
  }, [refreshStats]);

  return (
    <div style={{
      display: 'inline-flex',
      alignItems: 'center',
      gap: '6px',
      padding: '2px 8px',
      borderRadius: '12px',
      fontSize: '11px',
      background: cacheHit ? 'rgba(34, 197, 94, 0.15)' : 'rgba(100, 116, 139, 0.15)',
      color: cacheHit ? '#4ade80' : '#94a3b8',
      border: `1px solid ${cacheHit ? 'rgba(34, 197, 94, 0.3)' : 'rgba(100, 116, 139, 0.25)'}`,
      fontFamily: 'system-ui, sans-serif',
    }}>
      {cacheHit ? (
        <CheckCircle size={12} style={{ color: '#4ade80' }} />
      ) : (
        <Database size={12} />
      )}
      <span>{cacheHit ? '数据已缓存' : '实时计算'}</span>

      {showStats && stats && (
        <span style={{ opacity: 0.7, marginLeft: '4px' }}>
          ({stats.memoryEntries}M / {stats.persistentEntries}P)
        </span>
      )}

      <Button
        variant="ghost"
        size="icon"
        onClick={handleClear}
        disabled={clearing}
        title="清除所有缓存"
        className="h-auto w-auto p-0 text-inherit opacity-60 hover:opacity-100 hover:bg-transparent"
      >
        {clearing ? <Loader2 size={11} className="animate-spin" /> : <Trash2 size={11} />}
      </Button>
    </div>
  );
}
