'use client'

import { useState, useRef, useCallback, useEffect, ReactNode } from 'react'

interface PullToRefreshProps {
  children: ReactNode
  onRefresh: () => Promise<void>
  threshold?: number
  className?: string
}

/**
 * PullToRefresh - A mobile-friendly pull-to-refresh component
 * 
 * Pull down on the content to trigger a refresh action.
 * Shows a loading indicator while refreshing.
 * 
 * Example:
 * <PullToRefresh onRefresh={async () => { await fetchData() }}>
 *   <div>Your content here</div>
 * </PullToRefresh>
 */
export function PullToRefresh({
  children,
  onRefresh,
  threshold = 80,
  className = '',
}: PullToRefreshProps) {
  const [isPulling, setIsPulling] = useState(false)
  const [pullDistance, setPullDistance] = useState(0)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [startY, setStartY] = useState(0)
  const containerRef = useRef<HTMLDivElement>(null)
  
  // Check if we're at the top of the scrollable content
  const isAtTop = useCallback(() => {
    if (!containerRef.current) return true
    return containerRef.current.scrollTop <= 0
  }, [])
  
  // Handle touch start
  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    if (isRefreshing || !isAtTop()) return
    setStartY(e.touches[0].clientY)
    setIsPulling(true)
  }, [isRefreshing, isAtTop])
  
  // Handle touch move
  const handleTouchMove = useCallback((e: React.TouchEvent) => {
    if (!isPulling || isRefreshing) return
    
    const currentY = e.touches[0].clientY
    const diff = currentY - startY
    
    // Only allow pulling down (positive diff)
    if (diff > 0 && isAtTop()) {
      // Apply resistance to make it feel natural
      const resistance = 0.5
      const distance = Math.min(diff * resistance, threshold * 1.5)
      setPullDistance(distance)
    } else {
      setPullDistance(0)
    }
  }, [isPulling, isRefreshing, startY, threshold, isAtTop])
  
  // Handle touch end
  const handleTouchEnd = useCallback(async () => {
    if (!isPulling) return
    
    setIsPulling(false)
    
    // Check if threshold was exceeded
    if (pullDistance >= threshold && !isRefreshing) {
      setIsRefreshing(true)
      setPullDistance(threshold) // Keep indicator visible while refreshing
      
      try {
        await onRefresh()
      } catch (error) {
        console.error('Refresh failed:', error)
      } finally {
        setIsRefreshing(false)
        setPullDistance(0)
      }
    } else {
      setPullDistance(0)
    }
  }, [isPulling, pullDistance, threshold, isRefreshing, onRefresh])
  
  // Calculate indicator progress (0 to 1)
  const progress = Math.min(pullDistance / threshold, 1)
  
  return (
    <div
      ref={containerRef}
      className={`relative overflow-auto ${className}`}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
    >
      {/* Pull indicator */}
      <div
        className="absolute top-0 left-0 right-0 flex items-center justify-center overflow-hidden z-10 pointer-events-none"
        style={{
          height: pullDistance,
          opacity: progress,
        }}
      >
        <div
          className={`flex items-center justify-center w-10 h-10 rounded-full bg-surface-container-high border border-border-subtle shadow-lg ${
            isRefreshing ? 'animate-spin' : ''
          }`}
          style={{
            transform: `scale(${0.5 + progress * 0.5}) rotate(${progress * 360}deg)`,
          }}
        >
          <span className="material-symbols-outlined text-primary">
            {isRefreshing ? 'progress_activity' : 'refresh'}
          </span>
        </div>
      </div>
      
      {/* Content */}
      <div
        style={{
          transform: `translateY(${pullDistance}px)`,
          transition: isPulling ? 'none' : 'transform 0.3s ease-out',
        }}
      >
        {children}
      </div>
    </div>
  )
}

/**
 * usePullToRefresh - Hook for pull-to-refresh functionality
 * 
 * Returns props to spread on a container element.
 * 
 * Example:
 * const { containerProps, isRefreshing } = usePullToRefresh({ onRefresh: fetchData })
 * <div {...containerProps}>Content</div>
 */
export function usePullToRefresh({
  onRefresh,
  threshold = 80,
}: {
  onRefresh: () => Promise<void>
  threshold?: number
}) {
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [pullDistance, setPullDistance] = useState(0)
  const [isPulling, setIsPulling] = useState(false)
  const startYRef = useRef(0)
  const containerRef = useRef<HTMLDivElement>(null)
  
  const isAtTop = useCallback(() => {
    if (!containerRef.current) return true
    return containerRef.current.scrollTop <= 0
  }, [])
  
  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    if (isRefreshing || !isAtTop()) return
    startYRef.current = e.touches[0].clientY
    setIsPulling(true)
  }, [isRefreshing, isAtTop])
  
  const handleTouchMove = useCallback((e: React.TouchEvent) => {
    if (!isPulling || isRefreshing) return
    
    const currentY = e.touches[0].clientY
    const diff = currentY - startYRef.current
    
    if (diff > 0 && isAtTop()) {
      const resistance = 0.5
      const distance = Math.min(diff * resistance, threshold * 1.5)
      setPullDistance(distance)
    } else {
      setPullDistance(0)
    }
  }, [isPulling, isRefreshing, threshold, isAtTop])
  
  const handleTouchEnd = useCallback(async () => {
    if (!isPulling) return
    
    setIsPulling(false)
    
    if (pullDistance >= threshold && !isRefreshing) {
      setIsRefreshing(true)
      setPullDistance(threshold)
      
      try {
        await onRefresh()
      } finally {
        setIsRefreshing(false)
        setPullDistance(0)
      }
    } else {
      setPullDistance(0)
    }
  }, [isPulling, pullDistance, threshold, isRefreshing, onRefresh])
  
  return {
    containerRef,
    isRefreshing,
    pullDistance,
    containerProps: {
      onTouchStart: handleTouchStart,
      onTouchMove: handleTouchMove,
      onTouchEnd: handleTouchEnd,
    },
  }
}

export default PullToRefresh