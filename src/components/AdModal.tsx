"use client";

import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { adWaterfallManager, PLATFORM_INFO, type AdReward, type AdPlatform } from '@/lib/ads';

// LocalStorage key for ad consent
const AD_CONSENT_KEY = 'leadflow_ad_consent';

interface AdModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAdComplete: (rewardAmount: number, verificationToken?: string) => void;
  rewardAmount?: number;
}

export function AdModal({ 
  isOpen, 
  onClose, 
  onAdComplete, 
  rewardAmount = 0.5,
}: AdModalProps) {
  const [adError, setAdError] = useState<string | null>(null);
  const [showFinishButton, setShowFinishButton] = useState(false);
  const [adResult, setAdResult] = useState<AdReward | null>(null);
  const [isWatching, setIsWatching] = useState(false);
  const [currentPlatform, setCurrentPlatform] = useState<AdPlatform | null>(null);
  const [adContainerReady, setAdContainerReady] = useState(false);
  const [hasConsent, setHasConsent] = useState(false);
  const [showConsentModal, setShowConsentModal] = useState(false);
  
  const adContainerRef = useRef<HTMLDivElement>(null);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Check for existing consent on mount
  useEffect(() => {
    if (isOpen) {
      const consent = localStorage.getItem(AD_CONSENT_KEY);
      if (consent === 'true') {
        setHasConsent(true);
        setShowConsentModal(false);
      } else {
        setShowConsentModal(true);
        setHasConsent(false);
      }
    }
  }, [isOpen]);

  // Reset state when modal opens
  useEffect(() => {
    if (isOpen) {
      setAdError(null);
      setShowFinishButton(false);
      setAdResult(null);
      setIsWatching(false);
      setCurrentPlatform(null);
      setAdContainerReady(true);
    }
    
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, [isOpen]);

  // Handle consent acceptance
  const handleAcceptConsent = () => {
    localStorage.setItem(AD_CONSENT_KEY, 'true');
    setHasConsent(true);
    setShowConsentModal(false);
  };

  // Handle consent decline
  const handleDeclineConsent = () => {
    setShowConsentModal(false);
    onClose();
  };

  // Handle watching ad
  const handleWatchAd = async () => {
    if (!hasConsent) {
      setShowConsentModal(true);
      return;
    }
    
    setIsWatching(true);
    setAdError(null);
    
    try {
      const result = await adWaterfallManager.showRewardedAd();
      setAdResult(result);
      
      if (result.success) {
        setCurrentPlatform(result.platform);
        setShowFinishButton(true);
      } else {
        setAdError(result.message || 'Failed to load ad. Please try again.');
      }
    } catch (error: any) {
      setAdError(error.message || 'An error occurred. Please try again.');
    } finally {
      setIsWatching(false);
    }
  };

  // Handle ad completion
  const handleAdComplete = () => {
    if (adResult?.success) {
      onAdComplete(adResult.amount, adResult.verificationToken);
      onClose();
    }
  };

  // Handle cancel
  const handleCancel = () => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }
    onClose();
  };

  // Check if any platform is configured
  const enabledPlatforms = adWaterfallManager.getEnabledPlatforms();
  const isAdsConfigured = enabledPlatforms.length > 0;

  if (!isOpen) return null;

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      {/* Backdrop - blocks interaction with rest of app */}
      <div 
        className="absolute inset-0 bg-black/90 backdrop-blur-md transition-opacity"
        onClick={(e) => {
          e.stopPropagation();
          // Don't allow closing by clicking backdrop while ad is playing or during consent
          if (!isWatching && !showConsentModal) {
            handleCancel();
          }
        }}
      />
      
      {/* Modal - Larger container for ad */}
      <div 
        className="relative w-full max-w-2xl bg-surface-container rounded-2xl shadow-2xl overflow-hidden animate-fade-in-up"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Consent Modal Overlay */}
        {showConsentModal && (
          <div className="absolute inset-0 z-10 bg-surface-container/95 backdrop-blur-sm flex flex-col overflow-hidden">
            <div className="flex-1 overflow-y-auto overflow-x-hidden p-4 sm:p-6">
              <div className="max-w-md mx-auto text-center">
                {/* Icon */}
                <div className="w-20 h-20 mx-auto mb-6 rounded-full bg-warning/20 flex items-center justify-center">
                  <span className="material-symbols-outlined text-4xl text-warning">gavel</span>
                </div>
                
                <h3 className="text-xl font-bold text-text-primary mb-4">
                  Ad Viewing Consent
                </h3>
                
                <div className="text-left space-y-4 text-sm text-text-secondary bg-surface-container-high rounded-xl p-4 mb-6">
                  <p>
                    <strong className="text-text-primary">Third-Party Content:</strong> The advertisements shown are provided by third-party advertising platforms (Google AdSense, AppLixir, AdPlayer.Pro) and are not sponsored or endorsed by LeadFlowX.
                  </p>
                  
                  <p>
                    <strong className="text-text-primary">Content Disclaimer:</strong> We work with reputable ad networks that prohibit inappropriate content. However, we cannot guarantee all ads will be suitable for all viewers. If you encounter any inappropriate ad, please report it to support.
                  </p>
                  
                  <p>
                    <strong className="text-text-primary">No Liability:</strong> LeadFlowX is not responsible for the content, products, or services advertised. Your interaction with any ad is solely between you and the advertiser.
                  </p>
                  
                  <p>
                    <strong className="text-text-primary">Data Collection:</strong> Ad platforms may collect data to show relevant ads. By accepting, you agree to their respective privacy policies.
                  </p>
                </div>
                
                {/* Warning about prohibited content */}
                <div className="bg-error/10 border border-error/30 rounded-lg p-3 mb-6 text-left">
                  <div className="flex items-start gap-2">
                    <span className="material-symbols-outlined text-error text-lg flex-shrink-0">block</span>
                    <p className="text-xs text-error">
                      <strong>Prohibited Content:</strong> We actively block ads containing adult content, pornography, illegal products, or harmful material. If you see such content, please report it immediately.
                    </p>
                  </div>
                </div>
                
                {/* Action buttons */}
                <div className="flex gap-3">
                  <button
                    onClick={handleDeclineConsent}
                    className="flex-1 px-4 py-3 rounded-xl border border-border-subtle text-text-secondary hover:bg-surface-container-high transition-colors font-medium text-sm"
                  >
                    Decline
                  </button>
                  <button
                    onClick={handleAcceptConsent}
                    className="flex-1 px-4 py-3 rounded-xl bg-gradient-to-r from-primary to-primary/80 text-white hover:from-primary/90 hover:to-primary/70 transition-all shadow-lg shadow-primary/25 font-medium text-sm flex items-center justify-center gap-2"
                  >
                    <span className="material-symbols-outlined text-sm">check</span>
                    I Agree
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
        
        {/* Header */}
        <div className="px-6 py-4 border-b border-border-subtle flex items-center justify-between bg-gradient-to-r from-primary/10 to-primary/5">
          <div>
            <h3 className="text-lg font-bold text-text-primary">Watch Ad to Earn Credits</h3>
            <p className="text-xs text-text-secondary mt-1">
              Watch a short video to earn {rewardAmount} credits!
            </p>
          </div>
          {!isWatching && !showConsentModal && (
            <button 
              onClick={handleCancel}
              className="w-8 h-8 rounded-lg hover:bg-surface-container-high flex items-center justify-center text-text-secondary hover:text-text-primary transition-colors"
            >
              <span className="material-symbols-outlined text-xl">close</span>
            </button>
          )}
        </div>
        
        {/* Ad Content - Larger video container */}
        <div className="p-6">
          {/* Not configured warning */}
          {!isAdsConfigured && (
            <div className="p-4 rounded-lg bg-info/15 border border-info/30 text-info text-sm">
              <div className="flex items-center gap-2 mb-2">
                <span className="material-symbols-outlined text-base">info</span>
                Ads Unavailable
              </div>
              <p className="text-xs">
                Ads are temporarily unavailable. Please try again later or contact support.
              </p>
            </div>
          )}

          {/* Error message */}
          {adError && (
            <div className="p-4 rounded-lg bg-error/15 border border-error/30 text-error text-sm mb-4">
              <div className="flex items-center gap-2 mb-2">
                <span className="material-symbols-outlined text-base">error</span>
                {adError}
              </div>
              <button 
                onClick={handleWatchAd}
                className="text-xs underline hover:no-underline"
              >
                Try again
              </button>
            </div>
          )}

          {/* Ad display area - Larger container */}
          {isAdsConfigured && !adError && (
            <>
              <div 
                ref={adContainerRef}
                className="relative w-full aspect-video min-h-[400px] bg-gradient-to-br from-purple-900 to-indigo-900 rounded-xl overflow-hidden"
              >
                {/* Ad container - This is where the ad will render */}
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="text-center p-6 w-full">
                    {/* Initial state - Watch button */}
                    {!isWatching && !showFinishButton && (
                      <div className="flex flex-col items-center justify-center h-full">
                        <div className="w-24 h-24 mx-auto mb-6 rounded-full bg-white/10 flex items-center justify-center backdrop-blur-sm">
                          <span className="material-symbols-outlined text-5xl text-white">play_circle</span>
                        </div>
                        
                        {/* Platform info */}
                        <div className="mb-6">
                          <p className="text-white font-semibold text-lg">Rewarded Video Ad</p>
                          <p className="text-purple-200 text-sm">Best available platform</p>
                        </div>
                        
                        {/* Watch button */}
                        <button
                          onClick={handleWatchAd}
                          className="px-8 py-3 rounded-lg bg-white text-purple-900 font-semibold hover:bg-white/90 transition-colors text-lg"
                        >
                          <span className="flex items-center gap-2">
                            <span className="material-symbols-outlined text-xl">play_arrow</span>
                            Watch Ad Now
                          </span>
                        </button>
                      </div>
                    )}
                    
                    {/* Loading state */}
                    {isWatching && (
                      <div className="flex flex-col items-center justify-center h-full">
                        <span className="material-symbols-outlined text-5xl text-white animate-spin">progress_activity</span>
                        <p className="text-white mt-4 text-lg">Loading ad...</p>
                        <p className="text-purple-200 text-sm mt-2">Please wait, your ad will start shortly</p>
                      </div>
                    )}

                    {/* Success state */}
                    {showFinishButton && adResult?.success && (
                      <div className="flex flex-col items-center justify-center h-full">
                        <div className="w-24 h-24 mx-auto mb-6 rounded-full bg-success/20 flex items-center justify-center">
                          <span className="material-symbols-outlined text-5xl text-success">check_circle</span>
                        </div>
                        <p className="text-white text-xl font-semibold">Ad Completed!</p>
                        <p className="text-purple-200 text-sm mt-2">You earned {rewardAmount} credits</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
              
              {/* Platform waterfall info */}
              {!isWatching && !showFinishButton && (
                <div className="mt-4 text-center">
                  <p className="text-xs text-text-secondary mb-2">Platforms (tried in order):</p>
                  <div className="flex justify-center gap-2 flex-wrap">
                    {enabledPlatforms.map((platform, index) => (
                      <span 
                        key={platform}
                        className={`text-xs px-3 py-1.5 rounded-full ${
                          index === 0 
                            ? 'bg-primary/20 text-primary-light' 
                            : 'bg-surface-container-high text-text-secondary'
                        }`}
                      >
                        {index + 1}. {PLATFORM_INFO[platform].name}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
        
        {/* Footer */}
        <div className="px-6 py-4 border-t border-border-subtle flex items-center justify-between gap-3 bg-surface-container/50">
          <button
            onClick={handleCancel}
            disabled={isWatching}
            className={`flex-1 px-4 py-2.5 rounded-xl border border-border-subtle text-text-secondary hover:bg-surface-container-high transition-colors font-medium text-sm ${isWatching ? 'opacity-50 cursor-not-allowed' : ''}`}
          >
            Cancel
          </button>
          
          {showFinishButton ? (
            <button
              onClick={handleAdComplete}
              className="flex-1 px-4 py-2.5 rounded-xl bg-gradient-to-r from-primary to-primary/80 text-white hover:from-primary/90 hover:to-primary/70 transition-all shadow-lg shadow-primary/25 font-medium text-sm flex items-center justify-center gap-2"
            >
              <span className="material-symbols-outlined text-sm">check_circle</span>
              Claim {rewardAmount} Credits
            </button>
          ) : (
            <button
              onClick={handleCancel}
              disabled={isWatching}
              className={`flex-1 px-4 py-2.5 rounded-xl bg-surface-container-high text-text-secondary hover:bg-surface-container-highest transition-colors font-medium text-sm ${isWatching ? 'opacity-50 cursor-not-allowed' : ''}`}
            >
              Close
            </button>
          )}
        </div>
        
        {/* Security notice */}
        <div className="px-6 py-2 bg-surface-container/30 text-[10px] text-text-secondary text-center border-t border-border-subtle/50">
          <span className="material-symbols-outlined text-xs align-middle mr-1">lock</span>
          Ads are displayed securely within this modal. We never redirect you to external websites.
        </div>
      </div>
    </div>,
    document.body
  );
}

export function AdNotification({ 
  isOpen, 
  onClose, 
  creditsNeeded, 
  onWatchAd 
}: { 
  isOpen: boolean;
  onClose: () => void;
  creditsNeeded: number;
  onWatchAd: () => void;
}) {
  if (!isOpen) return null;

  return createPortal(
    <div className="fixed bottom-4 right-4 z-[999] w-full max-w-sm animate-fade-in-up">
      <div className="bg-surface-container border border-border-subtle rounded-2xl shadow-2xl overflow-hidden">
        <div className="p-4 bg-gradient-to-r from-warning/10 to-warning/5 border-b border-warning/20">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-warning/20 flex items-center justify-center flex-shrink-0">
              <span className="material-symbols-outlined text-warning text-xl">ad_units</span>
            </div>
            <div className="flex-1 min-w-0">
              <h4 className="text-sm font-bold text-text-primary">Low Credits!</h4>
              <p className="text-xs text-text-secondary mt-1">
                You need {creditsNeeded} credits to continue. Watch ads to earn credits!
              </p>
            </div>
            <button 
              onClick={onClose}
              className="w-6 h-6 rounded-lg hover:bg-surface-container-high flex items-center justify-center text-text-secondary hover:text-text-primary transition-colors"
            >
              <span className="material-symbols-outlined text-sm">close</span>
            </button>
          </div>
        </div>
        
        <div className="p-4 space-y-3">
          <div className="flex items-center justify-between text-xs text-text-secondary">
            <span>Credits needed:</span>
            <span className="font-bold text-text-primary">{creditsNeeded}</span>
          </div>
          <div className="flex items-center justify-between text-xs text-text-secondary">
            <span>Credits earned per ad:</span>
            <span className="font-bold text-primary">0.5</span>
          </div>
          <button
            onClick={() => {
              onWatchAd();
              onClose();
            }}
            className="w-full px-4 py-2.5 rounded-xl bg-gradient-to-r from-primary to-primary/80 text-white hover:from-primary/90 hover:to-primary/70 transition-all shadow-lg shadow-primary/25 font-medium text-sm flex items-center justify-center gap-2"
          >
            <span className="material-symbols-outlined text-sm">play_circle</span>
            Watch Ad & Earn Credits
          </button>
        </div>
        
        <div className="px-4 py-2 bg-surface-container/50 text-[10px] text-text-secondary text-center">
          * Credits are added after you finish watching the ad
        </div>
      </div>
    </div>,
    document.body
  );
}