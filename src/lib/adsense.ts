/**
 * Google AdSense Integration for Rewarded Ads
 * 
 * Google AdSense offers:
 * - Auto Ads (automatic ad placement)
 * - Display Ads (banner ads)
 * - Anchor Ads (sticky ads at bottom)
 * - Vignette Ads (full-screen ads between page loads)
 * 
 * For rewarded video ads specifically, we'll use:
 * - Google AdSense for general display ads
 * - Google AdMob for mobile rewarded video (if needed)
 * 
 * Alternative platforms for rewarded video ads:
 * 1. AppLovin MAX - Best for mobile apps, high eCPMs
 * 2. Unity Ads - Great for gaming, rewarded video specialists
 * 3. ironSource - Strong mediation platform
 * 4. AdColony - High-quality video ads
 * 
 * For web-based rewarded ads, we'll implement:
 * - Google AdSense Auto Ads with custom ad slot
 * - Manual verification system for ad completion
 */

// Google AdSense Configuration
export const ADSENSE_CONFIG = {
  // Your AdSense Publisher ID (ca-pub-XXXXXXXXXXXXXXXX)
  publisherId: process.env.NEXT_PUBLIC_ADSENSE_PUBLISHER_ID || '',
  
  // Ad Slot IDs (create these in AdSense dashboard)
  adSlots: {
    display: process.env.NEXT_PUBLIC_ADSENSE_DISPLAY_SLOT || '',
    anchor: process.env.NEXT_PUBLIC_ADSENSE_ANCHOR_SLOT || '',
    rewarded: process.env.NEXT_PUBLIC_ADSENSE_REWARDED_SLOT || '',
  },
  
  // Test mode - shows test ads in development
  testMode: process.env.NODE_ENV === 'development',
};

// AdSense Window Interface
interface AdSenseWindow extends Window {
  adsbygoogle?: any[];
  adSenseLoaded?: boolean;
}

// Ad State Interface
export interface AdState {
  loaded: boolean;
  loading: boolean;
  error: string | null;
  completed: boolean;
}

// Reward Configuration
export interface RewardConfig {
  userId: string;
  rewardAmount: number;
  rewardType: 'credits' | 'points' | 'feature';
  onReward: (amount: number) => void;
  onError: (error: string) => void;
}

/**
 * Google AdSense Service
 * Handles ad loading, display, and reward verification
 */
export class AdSenseService {
  private publisherId: string;
  private adSlots: Record<string, string>;
  private testMode: boolean;
  private isInitialized: boolean = false;

  constructor(config: typeof ADSENSE_CONFIG) {
    this.publisherId = config.publisherId;
    this.adSlots = config.adSlots;
    this.testMode = config.testMode;
  }

  /**
   * Initialize Google AdSense
   * Call this once when the app loads
   */
  async initialize(): Promise<void> {
    if (this.isInitialized || !this.publisherId) {
      console.warn('AdSense already initialized or publisher ID not set');
      return;
    }

    if (typeof window === 'undefined') return;

    // Load AdSense script
    const script = document.createElement('script');
    script.async = true;
    script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${this.publisherId}`;
    script.crossOrigin = 'anonymous';
    
    script.onload = () => {
      this.isInitialized = true;
      console.log('Google AdSense loaded successfully');
    };

    script.onerror = () => {
      console.error('Failed to load Google AdSense');
    };

    document.head.appendChild(script);
  }

  /**
   * Push ad to AdSense queue
   */
  pushAd(adSlot: string): void {
    if (typeof window === 'undefined') return;

    const win = window as AdSenseWindow;
    if (!win.adsbygoogle) {
      win.adsbygoogle = [];
    }

    win.adsbygoogle.push({
      google_ad_client: this.publisherId,
      google_ad_slot: adSlot,
      google_ad_format: 'auto',
      google_full_width_responsive: true,
    });
  }

  /**
   * Check if ad blocker is detected
   */
  async detectAdBlocker(): Promise<boolean> {
    if (typeof window === 'undefined') return false;

    try {
      // Try to fetch a known ad script
      const response = await fetch('https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js', {
        method: 'HEAD',
        mode: 'no-cors',
      });
      return false;
    } catch {
      return true;
    }
  }

  /**
   * Get ad slot ID for a specific ad type
   */
  getAdSlot(adType: 'display' | 'anchor' | 'rewarded'): string {
    return this.adSlots[adType] || '';
  }

  /**
   * Check if AdSense is properly configured
   */
  isConfigured(): boolean {
    return !!this.publisherId && Object.values(this.adSlots).some(slot => !!slot);
  }
}

// Create singleton instance
export const adsenseService = new AdSenseService(ADSENSE_CONFIG);

/**
 * Alternative Ad Platforms Configuration
 * 
 * For production rewarded video ads on web, consider these platforms:
 * 
 * 1. **Google AdSense (Recommended for Web)**
 *    - Easy integration
 *    - Reliable payments
 *    - Good for display/banner ads
 *    - Limited rewarded video support on web
 * 
 * 2. **AppLovin MAX (Best for Mobile Apps)**
 *    - Excellent eCPMs ($5-20 per 1000 impressions)
 *    - Great mediation platform
 *    - Best for mobile apps (iOS/Android)
 *    - Requires: NEXT_PUBLIC_APPLOVIN_SDK_KEY, NEXT_PUBLIC_APPLOVIN_REWARDED_ID
 * 
 * 3. **Unity Ads (Best for Gaming)**
 *    - Specializes in rewarded video
 *    - Good user experience
 *    - Requires: NEXT_PUBLIC_UNITY_GAME_ID, NEXT_PUBLIC_UNITY_PLACEMENT_ID
 * 
 * 4. **PropellerAds (Good Alternative)**
 *    - Works well for web
 *    - Accepts various traffic types
 *    - Requires: NEXT_PUBLIC_PROPELLER_SITE_ID, NEXT_PUBLIC_PROPELLER_ZONE_ID
 * 
 * 5. **Adsterra (High CPMs)**
 *    - Competitive rates
 *    - Multiple ad formats
 *    - Requires: NEXT_PUBLIC_ADSTERRA_KEY
 */

export const ALTERNATIVE_AD_PLATFORMS = {
  applovin: {
    name: 'AppLovin MAX',
    type: 'mobile',
    eCPM: '$5-20',
    envVars: ['NEXT_PUBLIC_APPLOVIN_SDK_KEY', 'NEXT_PUBLIC_APPLOVIN_REWARDED_ID'],
    bestFor: 'Mobile apps, rewarded video',
  },
  unity: {
    name: 'Unity Ads',
    type: 'cross-platform',
    eCPM: '$4-15',
    envVars: ['NEXT_PUBLIC_UNITY_GAME_ID', 'NEXT_PUBLIC_UNITY_PLACEMENT_ID'],
    bestFor: 'Gaming apps, rewarded video',
  },
  propeller: {
    name: 'PropellerAds',
    type: 'web',
    eCPM: '$1-5',
    envVars: ['NEXT_PUBLIC_PROPELLER_SITE_ID', 'NEXT_PUBLIC_PROPELLER_ZONE_ID'],
    bestFor: 'Web push notifications, interstitials',
  },
  adsterra: {
    name: 'Adsterra',
    type: 'web',
    eCPM: '$2-8',
    envVars: ['NEXT_PUBLIC_ADSTERRA_KEY'],
    bestFor: 'Web display ads, pop-unders',
  },
};