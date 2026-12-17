/*** /plugins/up-next/max-watchtime.js
 * Max Watchtime: a per-channel status, like DVR and Live Reminders. When a marked channel goes live, a tab with Up Next off
 * goes to it right away (no queue, no countdown) and stays until the stream ends (Stay Live moves it on then).
 * - One Twitch tab checks the marked channels every minute (a lock picks it; another tab takes over when it closes)
 * - The background picks the tab (`MaxWatchtime` in background.js): a random channel tab with Up Next off that isn't
 *   already on a marked live channel. None → nothing (it tries again on the next check). Several marked channels live:
 *   first come, first served
 * - The button is one of the Channel Tools on the channel's About panel (lib/channel-tools.js)
 */

import { plugin } from '../../lib/plugins.js';
import { makeTool, placeTools, setTool } from '../../lib/channel-tools.js';

/**
 * The marked channels: `{ login: display name }`.
 * @simply load() → Promise~object
 */
function load() {
    return new Promise(resolve => {
        Cache.load('MaxWatchtime', ({ MaxWatchtime }) => {
            try {
                MaxWatchtime = JSON.parse(MaxWatchtime || '{}');
            } catch {
                // Already an object
            }

            resolve((MaxWatchtime && typeof MaxWatchtime == 'object') ? MaxWatchtime : {});
        });
    });
}

/**
 * The line under "Max Watchtime": what's true now.
 * @simply watchLine(name:string, on:boolean) → string
 */
function watchLine(name, on) {
    return (on ? `Another tab goes to ${ name } when it goes live` : `No tab goes to ${ name } when it goes live`);
}

// The handler's ticks (the Up Next queue is checked every few)
let ticks = 0;

/**
 * In the tab that runs Up Next: a marked channel that Max Watchtime has already sent another tab to is taken out of the
 * queue, so two tabs don't end up on it. Once per placement (`MaxWatchtimeStolen`: channel → the tab it was given), so a
 * channel added back by hand stays.
 * @simply stealFromUpNext() → Promise~undefined
 */
async function stealFromUpNext() {
    if(!UP_NEXT_ALLOW_THIS_TAB || !ALL_FIRST_IN_LINE_JOBS?.length)
        return;

    const marked = await load();

    if(!Object.keys(marked).length)
        return;

    const { MaxWatchtimeState = {}, UP_NEXT_OWNER = null } = await Settings.get(['MaxWatchtimeState', 'UP_NEXT_OWNER'])
        , MaxWatchtimeStolen = (await Cache.load('MaxWatchtimeStolen'))?.MaxWatchtimeStolen ?? {}
        , placed = MaxWatchtimeState?.placed ?? {};

    let changed = false;

    for(const job of [...ALL_FIRST_IN_LINE_JOBS]) {
        const name = parseURL(job).pathname?.slice(1)?.split('/')?.[0]?.toLowerCase()
            , place = placed[name];

        // Marked, given a tab that isn't this one, and not already taken for that tab
        if(!(name in marked) || nullish(place?.tab) || place.tab == UP_NEXT_OWNER || MaxWatchtimeStolen[name] == place.tab)
            continue;

        const index = ALL_FIRST_IN_LINE_JOBS.indexOf(job);

        ALL_FIRST_IN_LINE_JOBS.splice(index, 1);
        MaxWatchtimeStolen[name] = place.tab;
        changed = true;

        $(`[id^="tt-balloon-job"i][href$="/${ name }"i]`)?.remove();
        $notice(`[Max Watchtime] Took ${ marked[name] ?? name } out of Up Next: tab #${ place.tab } is on it`);

        // The first job's countdown pointed at it: start the next one's
        if(!index && defined(ALL_FIRST_IN_LINE_JOBS[0]))
            REDO_FIRST_IN_LINE_QUEUE(ALL_FIRST_IN_LINE_JOBS[0], { redo: (parseURL(ALL_FIRST_IN_LINE_JOBS[0]).searchParameters?.redo ?? '') });
    }

    // A channel that's no longer placed is forgotten, so its next stream can be taken again
    for(const name in MaxWatchtimeStolen)
        if(nullish(placed[name]))
            delete MaxWatchtimeStolen[name], changed = true;

    if(changed)
        Cache.save({ ALL_FIRST_IN_LINE_JOBS, MaxWatchtimeStolen });
}

/**
 * Starts the checker: one Twitch tab at a time (a lock held until the tab closes; the next tab in line takes it).
 * @simply startChecker() → undefined
 */
function startChecker() {
    if(top != window || defined(top.MAX_WATCHTIME_CHECKER) || nullish(navigator.locks))
        return;

    top.MAX_WATCHTIME_CHECKER = navigator.locks.request('tt-max-watchtime', async() => {
        while(true) {
            try {
                if(nullish(Settings.max_watchtime) || parseBool(Settings.max_watchtime)) {
                    const channels = await load()
                        , live = [];

                    for(const login in channels)
                        if(await FetchLiveStatus(login))
                            live.push({ name: login, href: `${ location.origin }/${ login }` });

                    if(Object.keys(channels).length)
                        Runtime.sendMessage({ action: 'MAX_WATCHTIME', live }, placed => {
                            void Runtime.lastError;

                            for(const { name, tab } of placed?.moved ?? [])
                                $remark(`Max Watchtime: ${ name } is live; sent tab #${ tab } to it`);
                        });
                }
            } catch {
                // The extension was reloaded (this page is about to be replaced), or a check failed: try again next time
            }

            await wait(60_000);
        }
    }).catch($ignore);
}

plugin({
    id: 'max_watchtime',
    timer: 1000,

    /**
     * On by default: it does nothing until a channel is marked.
     * @param {object} settings The settings
     * @returns {boolean}
     */
    enabled: settings => nullish(settings.max_watchtime) || parseBool(settings.max_watchtime),

    /**
     * Places the button under DVR on the channel's About panel (and keeps it there).
     * @param {object} context The plugin context
     * @param {StopWatch} context.StopWatch The StopWatch class
     * @returns {Promise<void>}
     */
    async handler({ StopWatch }) {
        new StopWatch('max_watchtime');

        if(!(ticks++ % 5))
            await stealFromUpNext().catch($warn);

        const actionPanel = $('.about-section__actions')
            , login = location.pathname.split('/')[1]?.toLowerCase()
            , name = STREAMER?.name ?? login;

        if(nullish(actionPanel) || !/^\w+$/.test(login ?? '') || RESERVED_TWITCH_PATHNAMES.test(location.pathname))
            return StopWatch.stop('max_watchtime');

        // Already there: keep the Channel Tools in order (the others can come after it)
        if($.defined('[tt-action="max-watchtime"i]', actionPanel)) {
            placeTools(actionPanel);

            return StopWatch.stop('max_watchtime');
        }

        const enabled = defined((await load())[login]);

        // Another run placed it while this one waited
        if($.defined('[tt-action="max-watchtime"i]', actionPanel))
            return StopWatch.stop('max_watchtime');

        const action = makeTool({
            action: 'max-watchtime',
            owner: login,
            enabled,
            title: "Max Watchtime",
            subtitle: watchLine(name, enabled),
            note: "Needs Up Next › One Instance",
            icon: 'fire',

            onclick: async({ currentTarget }) => {
                const MaxWatchtime = await load()
                    , on = nullish(MaxWatchtime[login]);

                if(on)
                    MaxWatchtime[login] = name;
                else
                    delete MaxWatchtime[login];

                setTool(currentTarget, { enabled: on, subtitle: watchLine(name, on) });

                Cache.save({ MaxWatchtime }, () => Settings.set({ MAX_WATCHTIME: Object.keys(MaxWatchtime) })
                    .then(() => alert.timed(on ? `${ watchLine(name, true) }. Needs Up Next › One Instance (or Up Next off).` : `${ watchLine(name, false) }.`, 7000))
                    .catch($warn)
                );
            },
        });

        actionPanel.append(action);
        placeTools(actionPanel);

        StopWatch.stop('max_watchtime');
    },

    /**
     * Removes the buttons.
     */
    unhandler() {
        $.all('[tt-action="max-watchtime"i]').map(action => action.remove());
    },

    /**
     * Starts the checker.
     */
    setup() {
        $remark('Adding Max Watchtime...');

        startChecker();
    },
});
