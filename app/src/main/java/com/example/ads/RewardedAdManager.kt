package com.example.ads

import android.app.Activity
import android.content.Context
import android.util.Log
import com.google.android.gms.ads.AdError
import com.google.android.gms.ads.AdRequest
import com.google.android.gms.ads.FullScreenContentCallback
import com.google.android.gms.ads.LoadAdError
import com.google.android.gms.ads.MobileAds
import com.google.android.gms.ads.rewarded.RewardedAd
import com.google.android.gms.ads.rewarded.RewardedAdLoadCallback
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

sealed interface RewardedAdStatus {
    data object Idle : RewardedAdStatus
    data object Loading : RewardedAdStatus
    data object Ready : RewardedAdStatus
    data class Failed(val message: String) : RewardedAdStatus
}

class RewardedAdManager(private val appContext: Context) {

    private var rewardedAd: RewardedAd? = null
    private val _status = MutableStateFlow<RewardedAdStatus>(RewardedAdStatus.Idle)
    val status: StateFlow<RewardedAdStatus> = _status.asStateFlow()

    fun initializeAndPreload() {
        MobileAds.initialize(appContext) {
            loadRewardedAd()
        }
    }

    fun loadRewardedAd() {
        if (rewardedAd != null) {
            _status.value = RewardedAdStatus.Ready
            return
        }
        if (_status.value is RewardedAdStatus.Loading) return
        _status.value = RewardedAdStatus.Loading

        val request = AdRequest.Builder().build()
        RewardedAd.load(
            appContext,
            REWARDED_AD_UNIT_ID,
            request,
            object : RewardedAdLoadCallback() {
                override fun onAdLoaded(ad: RewardedAd) {
                    rewardedAd = ad
                    _status.value = RewardedAdStatus.Ready
                    Log.d(TAG, "OvidSi rewarded ad loaded and ready.")
                }

                override fun onAdFailedToLoad(loadAdError: LoadAdError) {
                    rewardedAd = null
                    _status.value = RewardedAdStatus.Failed(
                        loadAdError.message.ifBlank { "Unable to load rewarded ad right now." }
                    )
                    Log.w(TAG, "Rewarded ad failed to load: ${loadAdError.message}")
                }
            }
        )
    }

    fun showRewardedAd(
        activity: Activity,
        onRewardEarned: () -> Unit,
        onDismissedWithoutReward: () -> Unit,
        onAdUnavailable: (String) -> Unit
    ) {
        val ad = rewardedAd
        if (ad == null) {
            loadRewardedAd()
            onAdUnavailable("Loading a rewarded ad now. Please tap again in a moment.")
            return
        }

        var earnedReward = false
        ad.fullScreenContentCallback = object : FullScreenContentCallback() {
            override fun onAdDismissedFullScreenContent() {
                rewardedAd = null
                _status.value = RewardedAdStatus.Idle
                loadRewardedAd()
                if (earnedReward) {
                    onRewardEarned()
                } else {
                    onDismissedWithoutReward()
                }
            }

            override fun onAdFailedToShowFullScreenContent(adError: AdError) {
                rewardedAd = null
                _status.value = RewardedAdStatus.Failed(adError.message)
                loadRewardedAd()
                onAdUnavailable(adError.message.ifBlank { "Rewarded ad could not be displayed." })
            }
        }

        ad.show(activity) {
            earnedReward = true
        }
    }

    companion object {
        private const val TAG = "OvidSiRewardedAds"
        // Google AdMob official test rewarded ad unit ID. Replace with your live unit ID before Play release.
        const val REWARDED_AD_UNIT_ID = "ca-app-pub-3940256099942544/5224354917"
    }
}
