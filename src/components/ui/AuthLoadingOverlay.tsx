"use client";

import { useEffect, useState } from "react";

interface AuthLoadingOverlayProps {
  isLoading: boolean;
  message?: string;
}

/**
 * A professional, lightweight loading overlay for authentication flows.
 * Features a centered animated logo with smooth orbiting elements.
 * Uses CSS animations only - no heavy dependencies.
 */
export function AuthLoadingOverlay({ isLoading, message = "Loading" }: AuthLoadingOverlayProps) {
  const [dots, setDots] = useState("");

  // Animate dots with minimal overhead
  useEffect(() => {
    if (!isLoading) {
      setDots("");
      return;
    }

    const interval = setInterval(() => {
      setDots((prev) => (prev.length >= 3 ? "" : prev + "."));
    }, 400);

    return () => clearInterval(interval);
  }, [isLoading]);

  if (!isLoading) return null;

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-bg-deep/90 backdrop-blur-sm">
      <div className="flex flex-col items-center justify-center gap-6 p-8">
        {/* Logo Container - perfectly centered */}
        <div className="relative w-20 h-20 flex items-center justify-center">
          {/* Outer orbit ring */}
          <div className="absolute inset-0 rounded-full border-2 border-primary/20" />
          
          {/* Spinning outer orbit */}
          <div 
            className="absolute inset-0 rounded-full border-2 border-transparent border-t-primary"
            style={{ animation: "spin 1.2s linear infinite" }}
          />
          
          {/* Middle orbit ring */}
          <div className="absolute inset-2 rounded-full border-2 border-secondary/20" />
          
          {/* Spinning middle orbit - reverse direction */}
          <div 
            className="absolute inset-2 rounded-full border-2 border-transparent border-t-secondary"
            style={{ animation: "spin 1.8s linear infinite reverse" }}
          />
          
          {/* Inner orbit ring */}
          <div className="absolute inset-4 rounded-full border-2 border-tertiary/20" />
          
          {/* Spinning inner orbit */}
          <div 
            className="absolute inset-4 rounded-full border-2 border-transparent border-t-tertiary"
            style={{ animation: "spin 2.4s linear infinite" }}
          />

          {/* Center logo container */}
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-primary via-secondary to-tertiary p-0.5 animate-pulse">
              <div className="w-full h-full rounded-[6px] bg-bg-deep flex items-center justify-center">
                <img 
                  src="/logo.svg" 
                  alt="" 
                  className="w-5 h-5"
                  style={{ filter: "brightness(1.2)" }}
                />
              </div>
            </div>
          </div>

          {/* Orbiting dots - positioned on the orbit path */}
          <div 
            className="absolute w-full h-full"
            style={{ animation: "spin 3s linear infinite" }}
          >
            <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1 w-2 h-2 rounded-full bg-primary shadow-lg shadow-primary/50" />
          </div>
          <div 
            className="absolute w-full h-full"
            style={{ animation: "spin 3s linear infinite", animationDelay: "-1s" }}
          >
            <div className="absolute bottom-0 left-1/2 -translate-x-1/2 translate-y-1 w-2 h-2 rounded-full bg-secondary shadow-lg shadow-secondary/50" />
          </div>
          <div 
            className="absolute w-full h-full"
            style={{ animation: "spin 3s linear infinite", animationDelay: "-2s" }}
          >
            <div className="absolute left-0 top-1/2 -translate-x-1 -translate-y-1/2 w-2 h-2 rounded-full bg-tertiary shadow-lg shadow-tertiary/50" />
          </div>
        </div>

        {/* Loading text */}
        <div className="flex flex-col items-center gap-2">
          <span className="text-text-primary font-medium text-sm tracking-wide">
            {message}
            <span className="inline-block w-8 text-left">{dots}</span>
          </span>
        </div>
      </div>
    </div>
  );
}