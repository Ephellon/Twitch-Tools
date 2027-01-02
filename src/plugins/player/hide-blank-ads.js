/*** /plugins/player/hide-blank-ads.js
 * Hide Blank Ads.
 * Moved from player.js (Player__Initialize) in Phase 4 and converted to the structured form (docs/PLUGINS.md).
 */

import { plugin } from '../../lib/plugins.js';

// The feature's state; init() resets it whenever the page (re)initializes
let BLANK_AD_PRESENCE;

plugin({
    id: 'player.hide_blank_ads',
    job: 'hide_blank_ads',
    timer: 500,

    /**
     * Initializes the blank ad detection state.
     */
    init() {
        BLANK_AD_PRESENCE = false;
    },

    /**
     * Runs every tick: Detects blank advertisements by comparing the current video frame against a known blank-ad banner.
     */
    handler: () => {
        // Twitch's own ad countdown is showing: count it as a blank ad, and remember it so the "ad over" message still goes out
        if($.defined('[data-a-target*="ad-countdown"i]')) {
            if(BLANK_AD_PRESENCE)
                return;
            BLANK_AD_PRESENCE = true;

            // player.js runs inside the player.twitch.tv frame; tools.js listens on `top` (#105)
            return top.postMessage({ action: 'report-blank-ad', from: 'player.js', purple: true }, '*');
        }

        const video = $('video');

        if(nullish(video))
            return;

        const capture = video.captureFrame()
            , banner = Runtime.getURL('twitch-banner.png');

        resemble(capture)
            .compareTo(banner)
            .ignoreColors()
            .scaleToSameSize()
            .onComplete(async data => {
                let { analysisTime, misMatchPercentage } = data;

                analysisTime = parseInt(analysisTime);
                misMatchPercentage = parseFloat(misMatchPercentage);

                const matchPercentage = 100 - misMatchPercentage
                    , isBlankAd = matchPercentage > 80;

                if(BLANK_AD_PRESENCE == isBlankAd)
                    return;
                BLANK_AD_PRESENCE = isBlankAd;

                // $warn(`The Purple banner of death!`, { isBlankAd, matchPercentage, analysisTime });

                top.postMessage({ action: 'report-blank-ad', from: 'player.js', purple: isBlankAd }, '*');
            });
    },
});
