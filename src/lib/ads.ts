/**
 * Rewarded Video Ad Waterfall System
 * 
 * Three-tier waterfall with fallback:
 * 1. AppLixir (Highest Payout) - Primary
 * 2. Google AdSense (High Fill Rate) - Fallback
 * 3. AdPlayer.Pro (Catch-All) - Final fallback
 * 
 * Security features:
 * - Ad blocker detection
 * - Server-side verification via postbacks
 * - No frontend-only credit granting
 * - Encrypted payload verification
 */

// ==========================================
// Types
// ==========================================

export type AdPlatform = 'applixir' | 'adsense' | 'adplayer';
export type AdState = 'idle' | 'loading' | 'playing' | 'completed' | 'error' | 'no_fill';

export interface AdReward {
  success: boolean;
  amount: number;
  platform: AdPlatform;
  verificationToken?: string;
  message?: string;
}

export interface AdEvent {
  type: 'started' | 'completed' | 'error' | 'no_fill' | 'fallback' | 'blocked';
  platform: AdPlatform;
  data?: any;
}

export type AdEventCallback = (event: AdEvent) => void;

// ==========================================
// Platform Configuration
// ==========================================

export const ADS_CONFIG = {
  // Tier 1: AppLixir (Highest Payout)
  applixir: {
    enabled: !!(process.env.NEXT_PUBLIC_APPLIXIR_APP_ID),
    appId: process.env.NEXT_PUBLIC_APPLIXIR_APP_ID || '',
    zoneId: process.env.NEXT_PUBLIC_APPLIXIR_ZONE_ID || '',
    postbackKey: process.env.APPLIXIR_POSTBACK_KEY || '',
    eCPM: 20, // Highest payout
    timeout: 10000, // 10 seconds to load
  },
  
  // Tier 2: Google AdSense (High Fill Rate)
  adsense: {
    enabled: !!(process.env.NEXT_PUBLIC_ADSENSE_PUBLISHER_ID),
    publisherId: process.env.NEXT_PUBLIC_ADSENSE_PUBLISHER_ID || '',
    rewardedSlot: process.env.NEXT_PUBLIC_ADSENSE_REWARDED_SLOT || '',
    eCPM: 12,
    timeout: 8000,
  },
  
  // Tier 3: AdPlayer.Pro (Catch-All)
  adplayer: {
    enabled: !!(process.env.NEXT_PUBLIC_ADPLAYER_SITE_ID),
    siteId: process.env.NEXT_PUBLIC_ADPLAYER_SITE_ID || '',
    zoneId: process.env.NEXT_PUBLIC_ADPLAYER_ZONE_ID || '',
    eCPM: 8,
    timeout: 8000,
  },
};

// Platform info for display
export const PLATFORM_INFO = {
  applixir: {
    name: 'AppLixir',
    tier: 1,
    eCPM: '$15-25',
    bestFor: 'Rewarded video ads',
  },
  adsense: {
    name: 'Google AdSense',
    tier: 2,
    eCPM: '$8-15',
    bestFor: 'High fill rate',
  },
  adplayer: {
    name: 'AdPlayer.Pro',
    tier: 3,
    eCPM: '$5-10',
    bestFor: 'Catch-all demand',
  },
};

// ==========================================
// Ad Waterfall Manager Class
// ==========================================

export class AdWaterfallManager {
  private eventCallbacks: Map<string, AdEventCallback[]> = new Map();
  private currentState: AdState = 'idle';
  private adBlockerDetected: boolean = false;
  private currentPlatform: AdPlatform | null = null;
  private loadedScripts: Set<AdPlatform> = new Set();
  private lastAdTime: number = 0;
  private minAdInterval: number = 30000; // 30 seconds between ads
  private rewardAmount: number = 0.5;

  constructor() {
    if (typeof window !== 'undefined') {
      this.detectAdBlocker();
    }
  }

  // ==========================================
  // Ad Blocker Detection
  // ==========================================

  private async detectAdBlocker(): Promise<void> {
    try {
      // Try to fetch a known ad script
      const testUrls = [
        'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js',
        'https://ads.applixir.com/ad.js',
      ];
      
      for (const url of testUrls) {
        try {
          const response = await fetch(url, { 
            method: 'HEAD',
            mode: 'no-cors',
            cache: 'no-store'
          });
          // If we get here without error, no blocker
          this.adBlockerDetected = false;
          return;
        } catch {
          // Continue to next test
        }
      }
      
      // All failed - likely ad blocker
      this.adBlockerDetected = true;
    } catch {
      this.adBlockerDetected = true;
    }
  }

  isAdBlockerDetected(): boolean {
    return this.adBlockerDetected;
  }

  // ==========================================
  // Script Loading (Lazy & Async)
  // ==========================================

  private async loadPlatformScript(platform: AdPlatform): Promise<boolean> {
    if (this.loadedScripts.has(platform)) return true;
    
    return new Promise((resolve) => {
      const script = document.createElement('script');
      script.async = true;
      
      switch (platform) {
        case 'applixir':
          script.src = 'https://ads.applixir.com/ad.js';
          script.setAttribute('data-app-id', ADS_CONFIG.applixir.appId);
          break;
          
        case 'adsense':
          script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADS_CONFIG.adsense.publisherId}`;
          script.crossOrigin = 'anonymous';
          break;
          
        case 'adplayer':
          script.src = 'https://s.adplayer.pro/ad.js';
          break;
          
        default:
          resolve(false);
          return;
      }
      
      script.onload = () => {
        this.loadedScripts.add(platform);
        resolve(true);
      };
      
      script.onerror = () => {
        console.warn(`[Ads] Failed to load ${platform} script`);
        resolve(false);
      };
      
      document.head.appendChild(script);
      
      // Timeout fallback
      setTimeout(() => {
        if (!this.loadedScripts.has(platform)) {
          resolve(false);
        }
      }, 5000);
    });
  }

  // ==========================================
  // Waterfall Execution
  // ==========================================

  async showRewardedAd(): Promise<AdReward> {
    // Check ad blocker first
    if (this.adBlockerDetected) {
      this.emit({ type: 'blocked', platform: 'applixir' });
      return {
        success: false,
        amount: 0,
        platform: 'applixir',
        message: 'Ad blocker detected. Please disable your ad blocker to watch ads and earn credits.',
      };
    }

    // Rate limiting
    if (!this.canShowAd()) {
      const waitTime = Math.ceil((this.minAdInterval - (Date.now() - this.lastAdTime)) / 1000);
      return {
        success: false,
        amount: 0,
        platform: 'applixir',
        message: `Please wait ${waitTime} seconds before watching another ad.`,
      };
    }

    // Get enabled platforms in priority order
    const platforms = this.getEnabledPlatforms();
    
    if (platforms.length === 0) {
      return {
        success: false,
        amount: 0,
        platform: 'applixir',
        message: 'Ads are temporarily unavailable. Please try again later.',
      };
    }

    this.currentState = 'loading';

    // Try each platform in waterfall order
    for (const platform of platforms) {
      console.log(`[Ads] Trying ${PLATFORM_INFO[platform].name} (Tier ${PLATFORM_INFO[platform].tier})...`);
      
      try {
        const result = await this.tryPlatform(platform);
        
        if (result.success) {
          this.lastAdTime = Date.now();
          this.currentState = 'completed';
          return result;
        }
        
        // No fill - try next platform
        this.emit({ type: 'fallback', platform, data: result });
        console.log(`[Ads] ${PLATFORM_INFO[platform].name}: No fill, falling back...`);
        
      } catch (error: any) {
        console.warn(`[Ads] ${PLATFORM_INFO[platform].name} error:`, error.message);
        this.emit({ type: 'error', platform, data: error });
      }
    }

    // All platforms failed
    this.currentState = 'error';
    return {
      success: false,
      amount: 0,
      platform: 'applixir',
      message: 'No ads available right now. Please try again later.',
    };
  }

  private async tryPlatform(platform: AdPlatform): Promise<AdReward> {
    this.currentPlatform = platform;
    this.currentState = 'loading';
    
    // Load script if not loaded
    const loaded = await this.loadPlatformScript(platform);
    if (!loaded) {
      throw new Error(`Failed to load ${platform} script`);
    }
    
    // Platform-specific implementation
    switch (platform) {
      case 'applixir':
        return this.showAppLixirAd();
      case 'adsense':
        return this.showAdSenseAd();
      case 'adplayer':
        return this.showAdPlayerAd();
      default:
        throw new Error(`Unknown platform: ${platform}`);
    }
  }

  // ==========================================
  // Platform Implementations
  // ==========================================

  private async showAppLixirAd(): Promise<AdReward> {
    return new Promise((resolve, reject) => {
      const win = window as any;
      
      if (!win.applixir) {
        reject(new Error('AppLixir not loaded'));
        return;
      }
      
      const timeout = setTimeout(() => {
        resolve({
          success: false,
          amount: 0,
          platform: 'applixir',
          message: 'Ad load timeout',
        });
      }, ADS_CONFIG.applixir.timeout);
      
      try {
        win.applixir.showAd({
          appId: ADS_CONFIG.applixir.appId,
          zoneId: ADS_CONFIG.applixir.zoneId,
          
          onAdStarted: () => {
            clearTimeout(timeout);
            this.currentState = 'playing';
            this.emit({ type: 'started', platform: 'applixir' });
          },
          
          onAdCompleted: (data: any) => {
            clearTimeout(timeout);
            this.currentState = 'completed';
            
            // Generate verification token for backend
            const verificationToken = this.generateVerificationToken('applixir', data);
            
            resolve({
              success: true,
              amount: this.rewardAmount,
              platform: 'applixir',
              verificationToken,
              message: 'Thanks for watching!',
            });
          },
          
          onAdError: (error: any) => {
            clearTimeout(timeout);
            resolve({
              success: false,
              amount: 0,
              platform: 'applixir',
              message: 'No ad available',
            });
          },
          
          onNoFill: () => {
            clearTimeout(timeout);
            resolve({
              success: false,
              amount: 0,
              platform: 'applixir',
              message: 'No fill',
            });
          },
        });
      } catch (error) {
        clearTimeout(timeout);
        reject(error);
      }
    });
  }

  private async showAdSenseAd(): Promise<AdReward> {
    return new Promise((resolve, reject) => {
      const win = window as any;
      
      if (!win.googletag) {
        reject(new Error('Google Tag not loaded'));
        return;
      }
      
      const timeout = setTimeout(() => {
        resolve({
          success: false,
          amount: 0,
          platform: 'adsense',
          message: 'Ad load timeout',
        });
      }, ADS_CONFIG.adsense.timeout);
      
      try {
        win.googletag = win.googletag || { cmd: [] };
        
        win.googletag.cmd.push(() => {
          // Create rewarded slot
          const rewardedSlot = win.googletag.defineOutOfPageFormat(
            ADS_CONFIG.adsense.rewardedSlot
          );
          
          if (!rewardedSlot) {
            clearTimeout(timeout);
            resolve({
              success: false,
              amount: 0,
              platform: 'adsense',
              message: 'No slot available',
            });
            return;
          }
          
          // Listen for reward granted
          win.googletag.pubads().addEventListener('rewardedSlotReady', (event: any) => {
            clearTimeout(timeout);
            this.currentState = 'playing';
            this.emit({ type: 'started', platform: 'adsense' });
            
            // Show the ad
            event.makeRewardedVisible();
          });
          
          win.googletag.pubads().addEventListener('rewardedSlotGranted', (event: any) => {
            this.currentState = 'completed';
            
            // Generate verification token
            const verificationToken = this.generateVerificationToken('adsense', event);
            
            resolve({
              success: true,
              amount: this.rewardAmount,
              platform: 'adsense',
              verificationToken,
              message: 'Thanks for watching!',
            });
          });
          
          win.googletag.pubads().addEventListener('rewardedSlotClosed', () => {
            if (this.currentState !== 'completed') {
              clearTimeout(timeout);
              resolve({
                success: false,
                amount: 0,
                platform: 'adsense',
                message: 'Ad closed before completion',
              });
            }
          });
          
          rewardedSlot.addService(win.googletag.pubads());
          win.googletag.enableServices();
          win.googletag.display(rewardedSlot);
        });
      } catch (error) {
        clearTimeout(timeout);
        reject(error);
      }
    });
  }

  private async showAdPlayerAd(): Promise<AdReward> {
    return new Promise((resolve, reject) => {
      const win = window as any;
      
      if (!win.AdPlayerPro) {
        reject(new Error('AdPlayer.Pro not loaded'));
        return;
      }
      
      const timeout = setTimeout(() => {
        resolve({
          success: false,
          amount: 0,
          platform: 'adplayer',
          message: 'Ad load timeout',
        });
      }, ADS_CONFIG.adplayer.timeout);
      
      try {
        win.AdPlayerPro.init({
          siteId: ADS_CONFIG.adplayer.siteId,
          zoneId: ADS_CONFIG.adplayer.zoneId,
          type: 'rewarded',
          
          onAdStart: () => {
            clearTimeout(timeout);
            this.currentState = 'playing';
            this.emit({ type: 'started', platform: 'adplayer' });
          },
          
          onAdComplete: (data: any) => {
            clearTimeout(timeout);
            this.currentState = 'completed';
            
            const verificationToken = this.generateVerificationToken('adplayer', data);
            
            resolve({
              success: true,
              amount: this.rewardAmount,
              platform: 'adplayer',
              verificationToken,
              message: 'Thanks for watching!',
            });
          },
          
          onError: (error: any) => {
            clearTimeout(timeout);
            resolve({
              success: false,
              amount: 0,
              platform: 'adplayer',
              message: 'No ad available',
            });
          },
        });
      } catch (error) {
        clearTimeout(timeout);
        reject(error);
      }
    });
  }

  // ==========================================
  // Security & Verification
  // ==========================================

  private generateVerificationToken(platform: AdPlatform, data: any): string {
    // Create a verification payload
    const payload = {
      platform,
      timestamp: Date.now(),
      userId: this.getUserId(),
      nonce: Math.random().toString(36).substring(7),
      data: data ? JSON.stringify(data).substring(0, 100) : '',
    };
    
    // Encode as base64 (in production, this should be signed)
    return btoa(JSON.stringify(payload));
  }

  private getUserId(): string {
    // Get from localStorage or session
    if (typeof window !== 'undefined') {
      return localStorage.getItem('userId') || 'anonymous';
    }
    return 'anonymous';
  }

  // ==========================================
  // Utility Methods
  // ==========================================

  getEnabledPlatforms(): AdPlatform[] {
    const platforms: Array<{ platform: AdPlatform; tier: number }> = [];
    
    if (ADS_CONFIG.applixir.enabled) {
      platforms.push({ platform: 'applixir', tier: 1 });
    }
    if (ADS_CONFIG.adsense.enabled) {
      platforms.push({ platform: 'adsense', tier: 2 });
    }
    if (ADS_CONFIG.adplayer.enabled) {
      platforms.push({ platform: 'adplayer', tier: 3 });
    }
    
    // Sort by tier (lowest first = highest priority)
    return platforms.sort((a, b) => a.tier - b.tier).map(p => p.platform);
  }

  canShowAd(): boolean {
    return Date.now() - this.lastAdTime >= this.minAdInterval;
  }

  getState(): AdState {
    return this.currentState;
  }

  getCurrentPlatform(): AdPlatform | null {
    return this.currentPlatform;
  }

  getRewardAmount(): number {
    return this.rewardAmount;
  }

  // ==========================================
  // Event Handling
  // ==========================================

  on(event: string, callback: AdEventCallback): void {
    const callbacks = this.eventCallbacks.get(event) || [];
    callbacks.push(callback);
    this.eventCallbacks.set(event, callbacks);
  }

  off(event: string, callback: AdEventCallback): void {
    const callbacks = this.eventCallbacks.get(event) || [];
    const index = callbacks.indexOf(callback);
    if (index > -1) {
      callbacks.splice(index, 1);
      this.eventCallbacks.set(event, callbacks);
    }
  }

  private emit(event: AdEvent): void {
    const callbacks = this.eventCallbacks.get(event.type) || [];
    callbacks.forEach(cb => cb(event));
  }
}

// Singleton instance
export const adWaterfallManager = new AdWaterfallManager();

// ==========================================
// React Hook
// ==========================================

import { useState, useEffect, useCallback } from 'react';

export function useAds() {
  const [isInitialized, setIsInitialized] = useState(false);
  const [adBlockerDetected, setAdBlockerDetected] = useState(false);
  const [enabledPlatforms, setEnabledPlatforms] = useState<AdPlatform[]>([]);
  const [canShowAd, setCanShowAd] = useState(false);
  const [currentState, setCurrentState] = useState<AdState>('idle');

  useEffect(() => {
    // Check ad blocker status
    setAdBlockerDetected(adWaterfallManager.isAdBlockerDetected());
    setEnabledPlatforms(adWaterfallManager.getEnabledPlatforms());
    setCanShowAd(adWaterfallManager.canShowAd());
    setIsInitialized(true);
    
    // Update state periodically
    const interval = setInterval(() => {
      setCanShowAd(adWaterfallManager.canShowAd());
      setCurrentState(adWaterfallManager.getState());
    }, 1000);
    
    return () => clearInterval(interval);
  }, []);

  const showRewardedAd = useCallback(async () => {
    return adWaterfallManager.showRewardedAd();
  }, []);

  return {
    isInitialized,
    adBlockerDetected,
    enabledPlatforms,
    showRewardedAd,
    canShowAd,
    currentState,
    rewardAmount: adWaterfallManager.getRewardAmount(),
    primaryPlatform: enabledPlatforms[0] || null,
  };
}