/*** /plugins/up-next/always-redo.js
 * Always Redo: a per-channel status, like DVR and Max Watchtime. A marked channel always gets Redo in Up Next: every
 * queued entry for it carries `redo=<channel>`, so it goes back into the queue after each visit.
 * - The button is one of the Channel Tools on the channel's About panel (lib/channel-tools.js)
 * - The tab that runs Up Next keeps the queue in step (an entry added any way gets `redo`; turning it off takes it away)
 * - A stream that ended (`obit`) isn't re-queued, as with any redo; when the channel goes live again it comes back with `redo`
 */

import { plugin } from '../../lib/plugins.js';
import { makeTool, placeTools, setTool } from '../../lib/channel-tools.js';

// How often the queue is checked against the marked channels (in handler ticks)
const QUEUE_EVERY = 5;

// The handler's ticks
let ticks = 0;

// The page whose visit already started its redo (once per channel page)
let visited = null;

/** The marked channels as last read: `{ login: display name }`. */
let marked = {};

/**
 * The marked channels: `{ login: display name }`.
 * @simply load() → Promise~object
 */
function load() {
    return new Promise(resolve => {
        Cache.load('AlwaysRedo', ({ AlwaysRedo }) => {
            try {
                AlwaysRedo = JSON.parse(AlwaysRedo || '{}');
            } catch {
                // Already an object
            }

            resolve(marked = ((AlwaysRedo && typeof AlwaysRedo == 'object') ? AlwaysRedo : {}));
        });
    });
}

/**
 * The line under "Always Redo": what's true now.
 * @simply redoLine(name:string, on:boolean) → string
 */
function redoLine(name, on) {
    return (on ? `${ name } goes back into Up Next after each visit` : `Up Next plays ${ name } once`);
}

/**
 * A job's address with `login` added to (or taken from) its `redo` list; `null` when nothing changes.
 * @simply withRedo(href:string, login:string, on:boolean) → string?
 */
function withRedo(href, login, on) {
    const url = parseURL(href)
        , list = decodeURIComponent(url.searchParameters?.redo ?? '').split(',').filter(name => name.length)
        , has = list.some(name => name.equals(login));

    if(has == on)
        return null;

    const redo = (on ? [...list, login] : list.filter(name => name.unlike(login))).join(',');

    return (redo.length ? url.addSearch({ redo }) : url.delSearch(['redo'])).href;
}

/**
 * Brings the queue in step with the marked channels (only in the tab that runs Up Next). `login`/`on` force one channel's
 * state (just toggled), whatever was read before.
 * @simply syncQueue(login:string?, on:boolean?) → undefined
 */
function syncQueue(login = null, on = null) {
    if(!UP_NEXT_ALLOW_THIS_TAB || !ALL_FIRST_IN_LINE_JOBS?.length)
        return;

    let changed = false;

    ALL_FIRST_IN_LINE_JOBS.forEach((job, index) => {
        const name = parseURL(job).pathname?.slice(1)?.split('/')?.[0]?.toLowerCase();

        if(!name?.length)
            return;

        const want = (defined(login) && name.equals(login) ? on : (name in marked) ? true : null);

        // Only marked channels (or the one just turned off) are touched: a Redo set by hand stays
        if(nullish(want))
            return;

        const href = withRedo(job, name, want);

        if(nullish(href))
            return;

        ALL_FIRST_IN_LINE_JOBS.splice(index, 1, href);
        changed = true;

        // The first job's countdown carries its address: restart it with the new one (as the Redo button does)
        if(!index)
            REDO_FIRST_IN_LINE_QUEUE(href, { redo: (parseURL(href).searchParameters?.redo ?? '') });
    });

    if(changed)
        Cache.save({ ALL_FIRST_IN_LINE_JOBS });
}

/**
 * Turning it on while the channel is live (on its own page): the page's address gets `redo`, and, where this tab runs Up
 * Next, the channel joins the queue as a redo. Turning it off takes this channel out of the page's `redo`.
 * @simply markPage(login:string, name:string, on:boolean) → undefined
 */
function markPage(login, name, on) {
    if(!location.pathname.slice(1).split('/')[0]?.equals(login))
        return;

    const current = parseURL(location).delSearch(['tool']).href
        , href = withRedo(current, login, on);

    if(defined(href))
        top.history.replaceState(top.history.state, '', href);

    if(!on || !STREAMER?.live || !UP_NEXT_ALLOW_THIS_TAB || typeof Handlers?.first_in_line != 'function')
        return;

    // Queued like a redo arriving on its own page (the one way First in Line takes the channel already open); its own text,
    // so the page's own Entry Redo (already handled) doesn't hide it
    if(!HasJob(ALL_FIRST_IN_LINE_JOBS, location.href))
        Handlers.first_in_line({ href: (href ?? current), innerText: `${ name } is live [Entry Redo] [Always Redo]` });
}

plugin({
    id: 'always_redo',
    timer: 1000,

    /**
     * On by default: it does nothing until a channel is marked.
     * @param {object} settings The settings
     * @returns {boolean}
     */
    enabled: settings => nullish(settings.always_redo) || parseBool(settings.always_redo),

    /**
     * Places the button with the other Channel Tools, and keeps the queue in step.
     * @param {object} context The plugin context
     * @param {StopWatch} context.StopWatch The StopWatch class
     * @returns {Promise<void>}
     */
    async handler({ StopWatch }) {
        new StopWatch('always_redo');

        if(!(ticks++ % QUEUE_EVERY))
            await load().then(() => syncQueue());

        const actionPanel = $('.about-section__actions')
            , login = location.pathname.split('/')[1]?.toLowerCase()
            , name = STREAMER?.name ?? login;

        // Visiting a marked channel starts its redo, however the page was opened (a page opened without `redo` in its
        // address, or from a queued entry that didn't have it yet, never started the loop): once per page, once it's live
        if(/^\w+$/.test(login ?? '') && !RESERVED_TWITCH_PATHNAMES.test(location.pathname) && visited != location.pathname && (login in marked) && STREAMER?.live) {
            visited = location.pathname;
            markPage(login, name, true);
        }

        if(nullish(actionPanel) || !/^\w+$/.test(login ?? '') || RESERVED_TWITCH_PATHNAMES.test(location.pathname))
            return StopWatch.stop('always_redo');

        if($.defined('[tt-action="always-redo"i]', actionPanel)) {
            placeTools(actionPanel);

            return StopWatch.stop('always_redo');
        }

        const enabled = defined((await load())[login]);

        // Another run placed it while this one waited
        if($.defined('[tt-action="always-redo"i]', actionPanel))
            return StopWatch.stop('always_redo');

        const action = makeTool({
            action: 'always-redo',
            owner: login,
            enabled,
            title: "Always Redo",
            subtitle: redoLine(name, enabled),
            icon: 'rerun',

            onclick: async({ currentTarget }) => {
                const AlwaysRedo = await load()
                    , on = nullish(AlwaysRedo[login]);

                if(on)
                    AlwaysRedo[login] = name;
                else
                    delete AlwaysRedo[login];

                marked = AlwaysRedo;
                setTool(currentTarget, { enabled: on, subtitle: redoLine(name, on) });
                markPage(login, name, on);
                syncQueue(login, on);

                Cache.save({ AlwaysRedo }, () => alert.timed(`${ redoLine(name, on) }.`, 7000));
            },
        });

        actionPanel.append(action);
        placeTools(actionPanel);

        StopWatch.stop('always_redo');
    },

    /**
     * Removes the buttons.
     */
    unhandler() {
        $.all('[tt-action="always-redo"i]').map(action => action.remove());
    },
});
