/**
 * AppLovin MAX Integration
 * 
 * AppLovin MAX is an all-in-one ad mediation platform that supports:
 * - Banner Ads
 * - Interstitial Ads
 * - Rewarded Video Ads
 * - Native Ads
 * 
 * Key Features:
 * - Automatic ad mediation across multiple networks (AdSense, AdMob, Unity, etc.)
 * - Smart ad placement optimization
 * - Revenue analytics and reporting
 * - A/B testing for ad placements
 * 
 * Integration Methods:
 * 1. Web Integration (for web apps): Use AppLovin Web SDK
 * 2. API Integration: Use AppLovin API for server-side verification
 * 3. Mediation: Configure multiple ad networks through MAX dashboard
 */

// AppLovin MAX Configuration
export const APPLOVIN_CONFIG = {
  // Get these from your AppLovin MAX dashboard
  // For now, using placeholder values
  apiKey: process.env.NEXT_PUBLIC_APPLOVIN_API_KEY || '',
  sdkKey: process.env.NEXT_PUBLIC_APPLOVIN_SDK_KEY || '',
  
  // Ad Unit IDs (configure these in AppLovin dashboard)
  adUnitIds: {
    banner: process.env.NEXT_PUBLIC_APPLOVIN_BANNER_ID || '',
    interstitial: process.env.NEXT_PUBLIC_APPLOVIN_INTERSTITIAL_ID || '',
    rewarded: process.env.NEXT_PUBLIC_APPLOVIN_REWARDED_ID || '',
  },
  
  // Ad settings
  settings: {
    testMode: process.env.NODE_ENV === 'development',
    userId: null, // Set per user
    consent: null, // GDPR/CCPA consent status
  },
};

// AppLovin MAX API Endpoints
export const APPLOVIN_API = {
  // Base URL for AppLovin API
  baseUrl: 'https://api.applovin.com',
  
  // Get ad inventory
  getInventory: (apiKey: string) => `${APPLOVIN_API.baseUrl}/v1/inventory?key=${apiKey}`,
  
  // Get ad unit performance
  getPerformance: (apiKey: string, adUnitId: string) => 
    `${APPLOVIN_API.baseUrl}/v1/performance?key=${apiKey}&adUnitId=${adUnitId}`,
  
  // Verify ad completion (for rewarded ads)
  verifyCompletion: (apiKey: string, userId: string, rewardAmount: number) =>
    `${APPLOVIN_API.baseUrl}/v1/rewards/verify?key=${apiKey}`,
};

// Ad Types
export type AdType = 'banner' | 'interstitial' | 'rewarded' | 'native';

// Ad State
export interface AdState {
  loaded: boolean;
  loading: boolean;
  error: string | null;
}

// Rewarded Video Configuration
export interface RewardedVideoConfig {
  userId: string;
  rewardAmount: number;
  rewardName: string;
  adUnitId: string;
}

// AppLovin MAX Window Interface
interface AppLovinWindow extends Window {
  AppLovin?: {
    MAX: {
      displayBanner: (adUnitId: string) => void;
      loadInterstitial: (adUnitId: string) => void;
      showInterstitial: (adUnitId: string) => Promise<void>;
      loadRewardedVideo: (adUnitId: string) => void;
      showRewardedVideo: (adUnitId: string, callbacks: any) => void;
      isBannerAdLoaded: (adUnitId: string) => boolean;
      isInterstitialAdLoaded: (adUnitId: string) => boolean;
      isRewardedVideoAdLoaded: (adUnitId: string) => boolean;
      trackImpression: (adUnitId: string, eventType: string) => void;
      setUserId: (userId: string) => void;
    };
  };
}

// AppLovin MAX Integration Service
export class AppLovinService {
  private apiKey: string;
  private sdkKey: string;
  private adUnitIds: Record<string, string>;
  private testMode: boolean;

  constructor(config: typeof APPLOVIN_CONFIG) {
    this.apiKey = config.apiKey;
    this.sdkKey = config.sdkKey;
    this.adUnitIds = config.adUnitIds;
    this.testMode = config.settings.testMode;
  }

  // Initialize AppLovin SDK
  async initialize(): Promise<void> {
    if (!this.sdkKey) {
      console.warn('AppLovin SDK key not configured');
      return;
    }

    // Load AppLovin SDK dynamically
    if (typeof window !== 'undefined' && !('AppLovin' in window)) {
      const script = document.createElement('script');
      script.src = 'https://sdk.applovin.com/applovin.js';
      script.async = true;
      script.onload = () => {
        console.log('AppLovin SDK loaded');
      };
      script.onerror = () => {
        console.error('Failed to load AppLovin SDK');
      };
      (document.head as HTMLElement).appendChild(script);
    }
  }

  // Load banner ad
  loadBanner(adUnitId: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const win = window as AppLovinWindow;
      if (!win.AppLovin) {
        reject(new Error('AppLovin SDK not loaded'));
        return;
      }

      win.AppLovin.MAX.displayBanner(adUnitId);
      resolve();
    });
  }

  // Load interstitial ad
  loadInterstitial(adUnitId: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const win = window as AppLovinWindow;
      if (!win.AppLovin) {
        reject(new Error('AppLovin SDK not loaded'));
        return;
      }

      win.AppLovin.MAX.loadInterstitial(adUnitId);
      resolve();
    });
  }

  // Show interstitial ad
  showInterstitial(adUnitId: string): Promise<boolean> {
    return new Promise((resolve, reject) => {
      const win = window as AppLovinWindow;
      if (!win.AppLovin) {
        reject(new Error('AppLovin SDK not loaded'));
        return;
      }

      win.AppLovin.MAX.showInterstitial(adUnitId)
        .then(() => resolve(true))
        .catch((err: Error) => reject(err));
    });
  }

  // Load rewarded video
  loadRewardedVideo(adUnitId: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const win = window as AppLovinWindow;
      if (!win.AppLovin) {
        reject(new Error('AppLovin SDK not loaded'));
        return;
      }

      win.AppLovin.MAX.loadRewardedVideo(adUnitId);
      resolve();
    });
  }

  // Show rewarded video
  showRewardedVideo(
    adUnitId: string, 
    config: RewardedVideoConfig
  ): Promise<{ success: boolean; reward: number }> {
    return new Promise((resolve, reject) => {
      const win = window as AppLovinWindow;
      if (!win.AppLovin) {
        reject(new Error('AppLovin SDK not loaded'));
        return;
      }

      // Set user ID for reward tracking
      win.AppLovin.MAX.setUserId(config.userId);

      // Show the ad with reward callback
      win.AppLovin.MAX.showRewardedVideo(adUnitId, {
        onReward: () => {
          resolve({ success: true, reward: config.rewardAmount });
        },
        onVideoComplete: () => {
          console.log('Video completed');
        },
        onVideoClose: () => {
          resolve({ success: false, reward: 0 });
        },
      });
    });
  }

  // Get ad availability
  async getAdAvailability(adUnitId: string): Promise<boolean> {
    const win = window as AppLovinWindow;
    if (!win.AppLovin) return false;
    return win.AppLovin.MAX.isBannerAdLoaded(adUnitId) || 
           win.AppLovin.MAX.isInterstitialAdLoaded(adUnitId) ||
           win.AppLovin.MAX.isRewardedVideoAdLoaded(adUnitId);
  }

  // Track ad impression
  trackImpression(adUnitId: string, eventType: string): void {
    const win = window as AppLovinWindow;
    if (!win.AppLovin) return;
    win.AppLovin.MAX.trackImpression(adUnitId, eventType);
  }

  // Get ad performance metrics
  async getPerformanceMetrics(): Promise<any> {
    if (!this.apiKey) return null;

    try {
      const response = await fetch(
        `${APPLOVIN_API.baseUrl}/v1/performance?key=${this.apiKey}`
      );
      return await response.json();
    } catch (error) {
      console.error('Failed to fetch performance metrics:', error);
      return null;
    }
  }
}

// Create singleton instance
export const applovinService = new AppLovinService(APPLOVIN_CONFIG);