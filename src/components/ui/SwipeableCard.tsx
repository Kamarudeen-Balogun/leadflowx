'use client'

import { useState, useRef, useCallback, useEffect } from 'react'

interface SwipeableCardProps {
  children: React.ReactNode
  onSwipeLeft?: () => void
  onSwipeRight?: () => void
  leftAction?: {
    label: string
    icon: string
    color: string
  }
  rightAction?: {
    label: string
    icon: string
    color: string
  }
  className?: string
  threshold?: number
}

/**
 * SwipeableCard - A mobile-friendly card with swipe gestures
 * 
 * Swipe left to reveal right action (e.g., delete)
 * Swipe right to reveal left action (e.g., archive)
 * 
 * Example:
 * <SwipeableCard
 *   onSwipeLeft={() => handleDelete()}
 *   leftAction={{ label: 'Delete', icon: 'delete', color: 'bg-red-500' }}
 * >
 *   <div>Card content</div>
 * </SwipeableCard>
 */
export function SwipeableCard({
  children,
  onSwipeLeft,
  onSwipeRight,
  leftAction,
  rightAction,
  className = '',
  threshold = 100,
}: SwipeableCardProps) {
  const [translateX, setTranslateX] = useState(0)
  const [isDragging, setIsDragging] = useState(false)
  const [startX, setStartX] = useState(0)
  const [showLeftAction, setShowLeftAction] = useState(false)
  const [showRightAction, setShowRightAction] = useState(false)
  const cardRef = useRef<HTMLDivElement>(null)
  
  // Handle touch start
  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    setStartX(e.touches[0].clientX)
    setIsDragging(true)
  }, [])
  
  // Handle touch move
  const handleTouchMove = useCallback((e: React.TouchEvent) => {
    if (!isDragging) return
    
    const currentX = e.touches[0].clientX
    const diff = currentX - startX
    
    // Limit the swipe distance
    const maxSwipe = 120
    const limitedDiff = Math.max(-maxSwipe, Math.min(maxSwipe, diff))
    
    setTranslateX(limitedDiff)
    
    // Show action indicators
    setShowLeftAction(limitedDiff > threshold / 2)
    setShowRightAction(limitedDiff < -threshold / 2)
  }, [isDragging, startX, threshold])
  
  // Handle touch end
  const handleTouchEnd = useCallback(() => {
    setIsDragging(false)
    
    // Check if threshold was exceeded
    if (translateX > threshold && onSwipeRight) {
      onSwipeRight()
    } else if (translateX < -threshold && onSwipeLeft) {
      onSwipeLeft()
    }
    
    // Reset position with animation
    setTranslateX(0)
    setShowLeftAction(false)
    setShowRightAction(false)
  }, [translateX, threshold, onSwipeLeft, onSwipeRight])
  
  // Handle mouse events for desktop testing
  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    setStartX(e.clientX)
    setIsDragging(true)
  }, [])
  
  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (!isDragging) return
    
    const currentX = e.clientX
    const diff = currentX - startX
    
    const maxSwipe = 120
    const limitedDiff = Math.max(-maxSwipe, Math.min(maxSwipe, diff))
    
    setTranslateX(limitedDiff)
    setShowLeftAction(limitedDiff > threshold / 2)
    setShowRightAction(limitedDiff < -threshold / 2)
  }, [isDragging, startX, threshold])
  
  const handleMouseUp = useCallback(() => {
    if (!isDragging) return
    setIsDragging(false)
    
    if (translateX > threshold && onSwipeRight) {
      onSwipeRight()
    } else if (translateX < -threshold && onSwipeLeft) {
      onSwipeLeft()
    }
    
    setTranslateX(0)
    setShowLeftAction(false)
    setShowRightAction(false)
  }, [isDragging, translateX, threshold, onSwipeLeft, onSwipeRight])
  
  // Add global mouse up listener
  useEffect(() => {
    if (isDragging) {
      const handleGlobalMouseUp = () => {
        setIsDragging(false)
        setTranslateX(0)
        setShowLeftAction(false)
        setShowRightAction(false)
      }
      
      window.addEventListener('mouseup', handleGlobalMouseUp)
      return () => window.removeEventListener('mouseup', handleGlobalMouseUp)
    }
  }, [isDragging])
  
  return (
    <div className="relative overflow-hidden rounded-xl">
      {/* Left action background (revealed when swiping right) */}
      {leftAction && (
        <div
          className={`absolute inset-y-0 left-0 flex items-center justify-start pl-4 transition-opacity duration-200 ${
            showLeftAction ? 'opacity-100' : 'opacity-0'
          } ${leftAction.color}`}
          style={{ width: Math.max(0, translateX) }}
        >
          <span className="material-symbols-outlined text-white">{leftAction.icon}</span>
          <span className="ml-2 text-xs font-medium text-white">{leftAction.label}</span>
        </div>
      )}
      
      {/* Right action background (revealed when swiping left) */}
      {rightAction && (
        <div
          className={`absolute inset-y-0 right-0 flex items-center justify-end pr-4 transition-opacity duration-200 ${
            showRightAction ? 'opacity-100' : 'opacity-0'
          } ${rightAction.color}`}
          style={{ width: Math.max(0, -translateX) }}
        >
          <span className="text-xs font-medium text-white mr-2">{rightAction.label}</span>
          <span className="material-symbols-outlined text-white">{rightAction.icon}</span>
        </div>
      )}
      
      {/* Main card content */}
      <div
        ref={cardRef}
        className={`relative transition-transform ${isDragging ? '' : 'transition-transform duration-300'} ${className}`}
        style={{ transform: `translateX(${translateX}px)` }}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
      >
        {children}
      </div>
    </div>
  )
}

/**
 * SwipeableLeadCard - Pre-configured swipeable card for lead items
 */
interface SwipeableLeadCardProps {
  children: React.ReactNode
  onDelete?: () => void
  onArchive?: () => void
  onMove?: () => void
  className?: string
}

export function SwipeableLeadCard({
  children,
  onDelete,
  onArchive,
  onMove,
  className = '',
}: SwipeableLeadCardProps) {
  return (
    <SwipeableCard
      onSwipeLeft={onDelete}
      onSwipeRight={onMove || onArchive}
      leftAction={onMove ? { label: 'Move', icon: 'arrow_forward', color: 'bg-primary' } : onArchive ? { label: 'Archive', icon: 'archive', color: 'bg-secondary' } : undefined}
      rightAction={onDelete ? { label: 'Delete', icon: 'delete', color: 'bg-red-500' } : undefined}
      className={className}
      threshold={80}
    >
      {children}
    </SwipeableCard>
  )
}

export default SwipeableCard