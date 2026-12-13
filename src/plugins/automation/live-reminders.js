/*** /plugins/automation/live-reminders.js
 * Live Reminders.
 * Moved from tools.js (Initialize) in Phase 4 and converted to the structured form (docs/PLUGINS.md).
 */

import { plugin } from '../../lib/plugins.js';
import { makeTool, placeTools, setTool } from '../../lib/channel-tools.js';

/**
 * The line under "Live Reminder": what's true now.
 * @param {string} name - The channel (text or markup)
 * @param {boolean} on - Whether a reminder is set
 * @returns {string}
 */
function reminderLine(name, on) {
    // Without "Keep Reminders", a reminder is used up by the next stream
    return (on ? `You get a notification when ${ name } goes live${ parseBool(Settings.keep_live_reminders) ? '' : ' next' }` : `You get no notification when ${ name } goes live`);
}

plugin({
    id: 'live_reminders',
    timer: -2_500,

    /**
     * Adds the "Remind me" action button to the channel's about section.
     * @param {Object} params - The plugin context
     * @param {Object} params.StopWatch - Utility to track and stop the handler execution
     */
    handler: ({ StopWatch }) => {
        new StopWatch('live_reminders');

        // Add the button to all channels
        const actionPanel = $('.about-section__actions');

        if(nullish(actionPanel))
            return StopWatch.stop('live_reminders');

        if($.defined('[tt-action="live-reminders"i]', actionPanel)) {
            placeTools(actionPanel);

            return StopWatch.stop('live_reminders');
        }

        Cache.load('LiveReminders', async({ LiveReminders }) => {
            try {
                LiveReminders = JSON.parse(LiveReminders || '{}');
            } catch(error) {
                // Probably an object already...
                LiveReminders ??= {};
            }

            const reminderName = STREAMER.name
                , realName = (Object.keys(LiveReminders).find(name => name.equals(reminderName)))
                , hasReminder = sated(realName);

            const action = makeTool({
                action: 'live-reminders',
                owner: realName,
                enabled: hasReminder,
                title: "Live Reminder",
                subtitle: reminderLine(reminderName, hasReminder),
                icon: 'notify',
                attributes: { remind: hasReminder },

                onclick: ({ currentTarget }) => {
                    Cache.load('LiveReminders', async({ LiveReminders }) => {
                        try {
                            LiveReminders = JSON.parse(LiveReminders || '{}');
                        } catch(error) {
                            // Probably an object already...
                            LiveReminders ??= {};
                        }

                        const reminderName = STREAMER.name
                            , realName = (Object.keys(LiveReminders).find(name => name.equals(reminderName)))
                            , notReminded = empty(realName);

                        // Add the reminder...
                        if(notReminded)
                            // Without a start time, `new Date(undefined)` is saved as `null`: use now instead
                            LiveReminders[reminderName] = (STREAMER.live ? new Date(STREAMER?.data?.actualStartTime ?? Date.now()) : STREAMER?.data?.lastSeen ?? new Date);
                        // Remove the reminder...
                        else
                            delete LiveReminders[reminderName];

                        setTool(currentTarget, { enabled: notReminded, subtitle: reminderLine(reminderName, notReminded) });
                        currentTarget.closest('[tt-action]').setAttribute('remind', notReminded);

                        const message = `${ reminderLine(`<a href="/${ reminderName }">${ reminderName }</a>`, notReminded) }.`;

                        // @FIXME: Live Reminder alerts will not display if another alert is present...
                        Cache.save({ LiveReminders }, () => Settings.set({ 'LIVE_REMINDERS': Object.keys(LiveReminders) }).then(() => confirm.timed(message, 7000)).catch($warn));
                    });
                },
            });

            actionPanel.append(action);
            placeTools(actionPanel);

            // @performance
            PrepareForGarbageCollection(LiveReminders);
        });

        StopWatch.stop('live_reminders');
    },

    /**
     * Undoes the live reminders feature by removing the action buttons and clearing the check interval.
     */
    unhandler: () => {
        $.all('[tt-action="live-reminders"i]').map(action => action.remove());
        [LIVE_REMINDERS__LISTING_INTERVAL].map(clearInterval);
    },

    /**
     * Determines if the live reminders feature is enabled in the settings.
     * @returns {boolean} True if the feature should be active
     */
    enabled() {
        return true
            // Not on Twitch's own pages, VODs included (#90)
            && !RESERVED_TWITCH_PATHNAMES.test(location.pathname)
            && (false
                || nullish(Settings.live_reminders)
                || parseBool(Settings.live_reminders)
            );
    },

    /**
     * Initializes the live reminders system and sets up the background checker.
     */
    setup() {
        $remark("Adding Live Reminders...");

        // See if there are any notifications to push...
        const REMINDERS_INDEX = -1, REMINDERS_LENGTH = 0, PARSED_REMINDERS = new Map;

        // Lists Live Reminders periodically...
        /**
         * Periodically checks cached reminders to notify the user when a tracked streamer goes live.
         */
        const LIVE_REMINDERS__CHECKER = () => {
            Cache.load('LiveReminders', async({ LiveReminders }) => {
                try {
                    LiveReminders = JSON.parse(LiveReminders || '{}');
                } catch(error) {
                    // Probably an object already...
                    LiveReminders ??= {};
                }

                checking: // Only check for the stream when it's live; if the dates don't match, it just went live again
                for(const reminderName in LiveReminders) {
                    const realName = (Object.keys(LiveReminders).find(name => name.equals(reminderName)));

                    culling: if(PARSED_REMINDERS.has(realName)) {
                        const repeats = PARSED_REMINDERS.get(realName) + 1;

                        PARSED_REMINDERS.set(realName, repeats);

                        // Let reminders refresh every 15mins
                        if(repeats % 3)
                            continue checking;
                    }

                    let channel = await new Search(reminderName).then(Search.convertResults)
                        , ok = parseBool(channel?.ok);

                    // Search did not complete...
                    let num = 3;

                    while(!ok && num-- > 0) {

                        Search.void(reminderName);

                        // @research
                        channel = await new Search(reminderName).then(Search.convertResults);
                        ok = parseBool(channel?.ok);

                        // $warn(`Re-search, ${ num } ${ 'retry'.pluralSuffix(num) } left [Reminders]: "${ reminderName }" → OK = ${ ok }`);
                    }

                    if(!num && !ok) {
                        channel = ALL_CHANNELS.find(channel => channel.name.equals(reminderName));

                        if(nullish(channel?.name))
                            continue checking;
                    }

                    if(!channel.live) {
                        // Ignore this reminder (channel not live)
                        continue checking
                    }

                    const { name, live, icon, href, data = { actualStartTime: null, lastSeen: null } } = channel;
                    const lastOnline = new Date((+new Date(LiveReminders[realName])).floorToNearest(1000)).toJSON()
                        , justOnline = new Date((+new Date(data.actualStartTime)).floorToNearest(1000)).toJSON();

                    // The channel just went live!
                    if(lastOnline != justOnline) {
                        PARSED_REMINDERS.set(realName, 0);

                        if(parseBool(Settings.keep_live_reminders)) {
                            LiveReminders[realName] = justOnline
                        } else {
                            $(`[tt-action="live-reminders"i][for="${ realName }"i][remind="true"i] button`)
                                ?.dispatchEvent?.(new MouseEvent('mouseup', { bubbles: false }));

                            delete LiveReminders[realName];
                        }

                        Cache.save({ LiveReminders }, async() => {
                            // @TODO: Currently, only one option looks for Live Reminder notifications...
                            Handle_phantom_notification: {
                                const notification = { href, innerText: `${ name } is live [Live Reminders]` }
                                    , [page, note] = [STREAMER.href, href].map(url => parseURL(url).pathname);

                                // If already on the stream, break
                                if(page?.equals(note))
                                    break Handle_phantom_notification;

                                // All of the Live Reminder handlers...
                                Handlers.first_in_line(notification);

                                const last = new Date(lastOnline);
                                const just = new Date(justOnline);
                                const instance = (last - just < 60_000) ? 'just now' : toTimeString((last - just).abs().floorToNearest(60_000), '?minutes minutes ago');

                                // Show a notification
                                Display_phantom_notification: {
                                    $warn(`Live Reminders: ${ name } went live ${ instance }`, new Date);
                                    alert.timed(`<a href='/${ name }'>${ name }</a> went live ${ instance }!`, 7000);
                                }

                                // Update the cached-streamer
                                Update_cached_streamer: {
                                    GetNextStreamer.cachedStreamer = null;
                                    (GetNextStreamer.cachedReminders ??= []).push({
                                        name, live, href,

                                        from: 'LIVE_REMINDERS__CHECKER',
                                    });

                                    GetNextStreamer();
                                }
                            }

                            // The reminder has been parsed...
                        });
                    } else {
                        // The reminder (date) hasn't been changed...
                    }

                } // :checking

                // Send the length to the settings page
                Settings.set({ 'LIVE_REMINDERS': Object.keys(LiveReminders) });

                // @performance
                PrepareForGarbageCollection(LiveReminders);
            });
        };

        // Add the panel & button
        let actionPanel = $('.about-section__actions');

        if(nullish(actionPanel)) {
            actionPanel = furnish('.about-section__actions', { style: `padding-left: 2rem; margin-bottom: 3rem; width: 24rem;` });

            $('.about-section')?.append?.(actionPanel);
        } else {
            for(const child of actionPanel.children)
                child.setAttribute('action-origin', 'native');
        }

        setTimeout(LIVE_REMINDERS__CHECKER, 5_000);
        setInterval(LIVE_REMINDERS__CHECKER, 300_000);
    },
});
