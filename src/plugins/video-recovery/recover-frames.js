/*** /plugins/video-recovery/recover-frames.js
 * Recover Frames.
 * Moved from tools.js (Initialize) in Phase 4 and converted to the structured form (docs/PLUGINS.md).
 */

import { plugin } from '../../lib/plugins.js';

// The feature's state; init() resets it whenever the page (re)initializes
let SECONDS_VIDEO_PAUSED_UNSAFELY, STALLED_SINCE, LAST_RECOVERY_ATTEMPT, VIDEO_CREATION_TIME, TOTAL_VIDEO_FRAMES, PAGE_HAS_FOCUS, VIDEO_OVERRIDE, FRAME_HASH_ALLOWED, PREVIOUS_FRAME_HASH;

// A slow machine or network still plays a few frames: only a video with no new frames is stalled, each attempt gets a minute, and the page reloads after a minute (#101, #97)
const RECOVERY_INTERVAL = 60_000, RELOAD_AFTER = 60_000;

/**
 * Forgets any stall in progress. The last attempt is kept, so a video that keeps freezing still gets one attempt a minute.
 */
const resetStall = () => {
    SECONDS_VIDEO_PAUSED_UNSAFELY = 0;
    STALLED_SINCE = void null;
};

plugin({
    id: 'recover_frames',
    timer: 1000,

    /**
     * Initializes the state and constants for the video frame recovery system.
     */
    init() {
        resetStall();
        LAST_RECOVERY_ATTEMPT = void null;
        VIDEO_CREATION_TIME = void null;
        TOTAL_VIDEO_FRAMES = void null;
        PAGE_HAS_FOCUS = document.visibilityState.equals('visible');
        VIDEO_OVERRIDE = false;
        FRAME_HASH_ALLOWED = (navigator.deviceMemory ?? 0) > 1;
        PREVIOUS_FRAME_HASH = void null;
    },

    /**
     * Runs every tick: Monitors the video for stalling frames or playback lag and attempts to recover by replacing the video with an embedded player if enabled.
     * @param {Object} context - Contains the StopWatch utility
     */
    handler: ({ StopWatch }) => {
        new StopWatch('recover_frames');

        const video = $('video') ?? $('video', $('#tt-embedded-video')?.contentDocument);

        if(nullish(video))
            return StopWatch.stop('recover_frames');

        let { paused } = video
            , isTrusted = $.defined('button[data-a-player-state="paused"i]')
            , isAdvert = $.defined('[data-a-target*="ad-countdown"i]')
            , { creationTime, totalVideoFrames } = video.getVideoPlaybackQuality()
            , cframe = () => ($.defined('#tt-embedded-video') ? performance.now() : FRAME_HASH_ALLOWED ? UUID.from($('video').captureFrame()).value : null);

        // Time that's passed since creation. Should constantly increase
        VIDEO_CREATION_TIME ??= creationTime;

        // The total number of frames created. Should constantly increase
        TOTAL_VIDEO_FRAMES ??= totalVideoFrames;

        // The frame's hash. Used to detect black screens
        PREVIOUS_FRAME_HASH ??= cframe();

        // if the page isn't in focus, ignore this setting
        // if the video is paused by the user (trusted) move on
        if((paused && isTrusted) || PAGE_HAS_FOCUS === false)
            return StopWatch.stop('recover_frames');

        // An offline channel's preview video isn't a stream to recover (it stalls, and the page reloaded every ~40 s)
        if(!STREAMER.live && !/\/videos?\//i.test(location.pathname))
            return StopWatch.stop('recover_frames');

        // The video is stalling: no new frames since the last check (a slow video that still makes frames is playing)
        if(true
            && (false
                || (creationTime !== VIDEO_CREATION_TIME)
                || (PREVIOUS_FRAME_HASH === cframe())
            )
            && (totalVideoFrames === TOTAL_VIDEO_FRAMES)
        ) {
            const now = Date.now();

            STALLED_SINCE ??= now;

            // Seconds on the clock, not checks: a busy page runs fewer checks
            const before = SECONDS_VIDEO_PAUSED_UNSAFELY
                , seconds = SECONDS_VIDEO_PAUSED_UNSAFELY = Math.floor((now - STALLED_SINCE) / 1000);

            // Once per 5s mark, even when a slow check skips past it
            if(Math.floor(seconds / 5) > Math.floor(before / 5))
                $warn(`The video has been stalling for ${ seconds }s`, { VIDEO_CREATION_TIME, TOTAL_VIDEO_FRAMES, SECONDS_VIDEO_PAUSED_UNSAFELY }, "Frames fallen behind:", totalVideoFrames - TOTAL_VIDEO_FRAMES);

            // The first attempt after 5s, then at most one a minute (#31, #101)
            if(seconds > 5 && (nullish(LAST_RECOVERY_ATTEMPT) || now - LAST_RECOVERY_ATTEMPT >= RECOVERY_INTERVAL)) {
                LAST_RECOVERY_ATTEMPT = now;

                __RecoverFrames_Embed__:
                if(parseBool(Settings.recover_frames__allow_embed)) {
                    $warn(`Attempting to override the video`);
                    $('#tt-embedded-video')?.remove();

                    const container = $('video')?.closest('[class*="container"i]');

                    if(nullish(container))
                        break __RecoverFrames_Embed__;

                    let { name } = STREAMER
                        , controls = true
                        , iframe;

                    container.insertAdjacentElement('afterbegin', iframe =
                        furnish(`iframe#tt-embedded-video`, {
                            allow: 'autoplay',
                            src: parseURL(`https://player.twitch.tv/`).addSearch({
                                channel: name,
                                parent: 'twitch.tv',
                                [video.muted ? 'muted' : 'volume']: video[video.muted ? 'muted' : 'volume'],

                                controls,
                            }).href,

                            style: `border: 1px solid var(--color-warn); position:absolute; top:0; z-index:99999;`,

                            height: '100%',
                            width: '100%',

                            onload(event) {
                                when.defined(() => {
                                    const iDocument = $('#tt-embedded-video')?.contentDocument;

                                    if(nullish(iDocument))
                                        return /* No iframe document */;

                                    const iVideo = $('video', iDocument), video = $('video');

                                    if(nullish(iVideo))
                                        return /* No iframe video */;

                                    if((iVideo.currentTime || 0) <= 0)
                                        return /* iframe video not loading */;

                                    // Continue recordings from the embedded video, in the same files
                                    for(const recording of Recording.of(video).values())
                                        if(recording.active)
                                            try {
                                                recording.retarget(iVideo);
                                            } catch(error) {
                                                // Not proxied: save what there is
                                                recording.stop().save().catch($warn);
                                            }

                                    return VIDEO_OVERRIDE = true;
                                }, 2_5_0);
                            },
                        })
                    );

                    $('video').muted = true;
                    $('video', container).modStyle(`display:none`);
                    $('[data-a-player-state]')?.setTooltip(`${ name }'${ /s$/.test(name) ? '' : 's' } stream ran into an error`);
                } else {
                    $warn(`Attempting to pause/play the video`);

                    if($('button[data-a-player-state]')?.dataset?.aPlayerState?.equals('playing')) {
                        $('button[data-a-player-state]').click();

                        wait(1000).then(() => $('button[data-a-player-state]')?.click());
                    }
                } // :__RecoverFrames_Embed__
            }

            // Try constantly overwriting to see if the video plays
            // VIDEO_CREATION_TIME = creationTime; // Keep this from becoming true to force a re-run
            TOTAL_VIDEO_FRAMES = totalVideoFrames;
            PREVIOUS_FRAME_HASH = cframe();

            video.stalling = true;
        }
        // The video is playing
        else {
            // Start over
            VIDEO_CREATION_TIME = creationTime;
            TOTAL_VIDEO_FRAMES = totalVideoFrames;
            PREVIOUS_FRAME_HASH = cframe();

            video.stalling = false;

            // Reset the timer whenever the video is recovered
            return resetStall();
        }

        if(Date.now() - STALLED_SINCE > RELOAD_AFTER)
            ReloadPage(true, `Recover Frames: no new frames for ${ ((Date.now() - STALLED_SINCE) / 1000) | 0 }s`);

        StopWatch.stop('recover_frames');
    },

    /**
     * Initializes the frame recovery feature by setting up a page visibility listener and registering the recovery job.
     */
    setup() {
        // A stall doesn't carry across a trip to the background: the clock would count the time away (#97)
        $.on('visibilitychange', event => {
            PAGE_HAS_FOCUS = document.visibilityState.equals('visible');
            resetStall();
        });

        RegisterJob('recover_frames');

        $warn("[Recover-Frames] is monitoring the stream...");
    },
});
