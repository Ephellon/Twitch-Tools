/*** /plugins/up-next/streak-saver.js
 * Streak Saver: lists the Watch Streaks you can still save (you missed a stream; Twitch gives you 24 hours) and saves
 * one with a click. A live channel goes to the front of Up Next (watching it live saves the streak); an offline one loads
 * Twitch's own save page, `/save-streak/<channel>`, in a small popup on this page. That page plays one of the channel's
 * clips from the last day, so a channel with no recent clip can't be saved this way (VODs don't count).
 *
 * Twitch shows "Your N-stream streak with <channel> is saved!" when it works, and "No Content Eligible" when there's no
 * clip, when the streak was already saved, or when one of its checks fails; the streak list itself decides.
 */

import { plugin } from '../../lib/plugins.js';

/**
 * Twitch's GQL queries for Watch Streaks, as plain queries (persisted-query hashes change whenever Twitch updates its
 * site). They need the viewer's sign-in, not Twitch's integrity token.
 */
export const STREAK_QUERIES = {
    // The streaks that can still be saved, with their deadline (the missed stream's end + 24 h)
    suspended: `query { suspendedWatchStreaks { expiresAt channel { name displayName } } }`,
    // Every streak's count, and whether the channel is live
    // (`profileImageURL` needs a width in a plain query: without it, the whole query fails)
    streaks: `query { batchGetWatchStreaks(filter: ALL) { value channel { stream { id } owner { login profileImageURL(width: 70) } } } }`,
    // A channel's clips from the last day: what the save page plays
    clips: `query($login: String!) { user(login: $login) { clips(first: 1, criteria: { period: LAST_DAY }) { edges { node { slug } } } } }`,
};

const POLL_EVERY = 15 * 60_000      // How often the list is read in the background (for the button's count)
    , SAVE_TIMEOUT = 90_000         // How long the save page gets to answer
    , LOG_FOR = 86_400_000          // How long results are kept
    // Twitch's content warnings (as Auto-Join finds them), but not the "Intended for certain audiences" label
    // (`content-classification-warning-disclosure-overlay`): it blocks nothing and hides itself
    , GATE = ':is([data-a-target*="mature"i], [data-a-target*="class"i]):is([data-a-target*="overlay"i], [data-a-target*="accept"i]):not([data-a-target*="disclosure"i])';

// One save at a time: each save page replaces the last, so saves started together all failed but the last (#80)
let SAVING = Promise.resolve();

/**
 * Runs a GQL query as the signed-in viewer.
 * @param {string} query
 * @param {object} [variables]
 * @returns {Promise<object>} The query's `data`
 */
async function gql(query, variables = {}) {
    const token = document.cookie.match(/(?:^|;\s*)auth-token=([^;]+)/)?.[1];

    if(!token)
        throw new Error("Not signed in");

    const json = await fetchURL('https://gql.twitch.tv/gql', {
        method: 'POST',
        headers: { 'Client-Id': Search.anonID, Authorization: `OAuth ${ token }` },
        body: JSON.stringify({ query, variables }),
    }).then(response => response.json());

    if(json?.errors?.length)
        throw new Error(json.errors.map(error => error?.message ?? error).join('; '));

    return json?.data ?? {};
}

/** Where Twitch keeps whether chat (and the side column) was closed; every new page opens that way (#93). */
const LAYOUT_KEY = 'TwitchCache:Layout';

/**
 * Remembers Twitch's chat layout now, for putting it back later: a Twitch page in the save frame can close its chat and
 * save that, and the next page opened then had chat collapsed (#93). Put back only when the frame changed it.
 * @returns {function} Puts the layout back (does nothing when it wasn't changed, or storage can't be read)
 */
function keepLayout() {
    let before;

    try {
        before = localStorage.getItem(LAYOUT_KEY);
    } catch {
        return () => {};
    }

    return () => {
        try {
            const now = localStorage.getItem(LAYOUT_KEY);

            if(nullish(before) || now == before)
                return;

            const was = JSON.parse(before)?.resource ?? {}
                , is = JSON.parse(now ?? '{}')?.resource ?? {};

            if(was.isRightColumnClosedByUserAction === is.isRightColumnClosedByUserAction && was.isSocialColumnClosedByUserAction === is.isSocialColumnClosedByUserAction)
                return;

            localStorage.setItem(LAYOUT_KEY, before);
            $log("[Streak Saver] Put the chat layout back after the save frame closed:", was);
        } catch(error) {
            $warn("[Streak Saver] Couldn't put the chat layout back:", error);
        }
    };
}

/**
 * The channels Twitch noted a streak at risk for, in this browser (`watch-streaks.<channel>.watch_streak_suspended_chat_callout_seen`):
 * newest first, by the last stream it was noted on. The notes only grow and have no dates, so this is a fallback for when
 * the streak list can't be read, not the list itself.
 * @param {number} [limit=10] - How many to return
 * @returns {Array<{ name: string, stream: number }>}
 */
export function notedStreaks(limit = 10) {
    const newest = new Map;

    try {
        for(let index = 0; index < localStorage.length; ++index) {
            const key = localStorage.key(index)
                , [, name] = /^watch-streaks\.([^.]+)\.watch_streak_suspended_chat_callout_seen$/i.exec(key ?? '') ?? [];

            if(!name)
                continue;

            let streams = [];

            try {
                streams = JSON.parse(localStorage.getItem(key) ?? '[]');
            } catch {
                // Unreadable: skip it
            }

            const stream = Math.max(0, ...[].concat(streams).map(Number).filter(Number.isFinite))
                , login = name.toLowerCase();

            if(stream > (newest.get(login) ?? -1))
                newest.set(login, stream);
        }
    } catch {
        // Storage is blocked
    }

    return [...newest].map(([name, stream]) => ({ name, stream })).sort((a, b) => b.stream - a.stream).slice(0, limit);
}

/**
 * Saves Watch Streaks: finds a VOD or clip for each channel in the streak list and plays it in a hidden frame, one save at a time.
 * @type {object}
 */
export const StreakSaver = {
    /**
     * The streaks you can still save, soonest deadline first.
     * @returns {Promise<Array<{ name: string, display: string, expiresAt: number, value: number, live: boolean, icon: string, clips: (boolean|null) }>>}
     */
    async list() {
        const { suspendedWatchStreaks = [] } = await gql(STREAK_QUERIES.suspended);

        // The counts, live status and icons are extras: the list works without them
        const known = new Map;

        try {
            const { batchGetWatchStreaks = [] } = await gql(STREAK_QUERIES.streaks);

            for(const { value, channel } of batchGetWatchStreaks ?? [])
                if(defined(channel?.owner?.login))
                    known.set(channel.owner.login.toLowerCase(), { value: parseInt(value) | 0, live: defined(channel.stream), icon: channel.owner.profileImageURL });
        } catch(error) {
            $warn("[Streak Saver] Streak counts unavailable:", error);
        }

        const streaks = (suspendedWatchStreaks ?? [])
            .filter(streak => defined(streak?.channel?.name) && !(+new Date(streak.expiresAt) < +new Date))
            .map(streak => {
                const name = streak.channel.name.toLowerCase()
                    , { value = 0, live = false, icon = Runtime.getURL('profile.png') } = known.get(name) ?? {};

                return { name, display: streak.channel.displayName || streak.channel.name, expiresAt: +new Date(streak.expiresAt), value, live, icon, clips: null };
            })
            .sort((a, b) => a.expiresAt - b.expiresAt);

        // Can the save page save it? Only with a clip from the last day
        await Promise.all(streaks.map(async streak => {
            try {
                streak.clips = ((await gql(STREAK_QUERIES.clips, { login: streak.name }))?.user?.clips?.edges?.length > 0);
            } catch {
                // Unknown: offer the save page anyway
                streak.clips = null;
            }
        }));

        return streaks;
    },

    /**
     * Saves a streak: a live channel goes to the front of Up Next; otherwise Twitch's save page runs in a popup.
     * @param {{ name: string, display: string, live: boolean }} streak
     * @param {{ onstart?: function }} [options] - `onstart` runs when a queued save's page starts loading
     * @returns {Promise<string>} What happened: `queued`, `saved`, `not-saved` or `unknown`
     */
    async save({ name, display, live }, { onstart } = {}) {
        if(live && UP_NEXT_ALLOW_THIS_TAB) {
            Handlers.first_in_line?.({ href: `https://www.twitch.tv/${ name }`, innerText: `${ display } is live [Streak Saver]` }, 'start');
            await StreakSaver.log({ name, action: 'queued', note: 'live: watched to save streak' });

            return 'queued';
        }

        if(live) {
            // No Up Next here: watch it in a new tab
            open(`https://www.twitch.tv/${ name }`, '_blank');
            await StreakSaver.log({ name, action: 'queued', note: 'live: opened in a new tab' });

            return 'queued';
        }

        const result = SAVING.then(() => (onstart?.(), StreakSaver.popup({ name, display })));

        SAVING = result.catch(error => $warn("[Streak Saver] Save failed:", error));

        return result;
    },

    /**
     * Loads `/save-streak/<channel>` in a hidden frame on this page (same origin, so this page can read it; TTV Tools
     * doesn't run inside frames), mutes it, waits for Twitch's answer, then checks the streak list. The frame only shows
     * when the viewer is needed: a content warning to confirm (with Auto-Join off).
     * @param {{ name: string, display: string }} streak
     * @returns {Promise<string>} `saved`, `not-saved` or `unknown`
     */
    async popup({ name, display }) {
        const f = furnish
            /**
             * `name` → `name's` (`James` → `James'`).
             * @param {string} string - The name
             * @returns {string}
             */
            , s = string => string.replace(/$/, "'").replace(/(?<!s)'$/, "'s");

        $('#tt-streak-saver-popup')?.remove();

        // Hidden, not removed: the clip has to keep playing (an invisible frame still plays and counts). Hidden, it's as big as
        // the window: a small Twitch page collapses its chat and remembers that, so the next page opened with chat collapsed (#93)
        const frame = f(`iframe[src="https://www.twitch.tv/save-streak/${ name }"][allow="autoplay"]`, { style: 'width:100%; flex:1; border:0' })
            , status = f('h3', { style: 'text-align:center; padding:0.5rem 1rem' }).with(`Saving ${ s(display) } streak...`)
            , popup = f('#tt-streak-saver-popup', {
                style: 'position:fixed; left:0; top:0; width:100vw; height:100vh; opacity:0; pointer-events:none; display:flex; flex-direction:column',
            },
                f('.tt-flex.tt-align-items-center', { style: 'justify-content:space-between' },
                    status,
                    f('button', { title: "Close", style: 'background:none; color:inherit; padding:0 1rem', onclick: () => popup.remove() }).with('✕')
                ),
                frame
            );

        /**
         * Shows the frame in the middle of the screen, sized and layered like Stream Preview.
         * @param {string} message - What to show above it
         */
        const reveal = message => {
            const scale = parseFloat(Settings.stream_preview_scale) || 1;

            status.textContent = message;
            popup.setAttribute('style', [
                'position:fixed; top:50%; left:50%; transform:translate(-50%, -50%); display:flex; flex-direction:column',
                `width:calc(26.75rem * ${ scale } + 16rem); height:calc(15rem * ${ scale } + 13rem); z-index:${ '9'.repeat(1 + parseInt(Settings.stream_preview_position ?? 3)) }`,
                'background:var(--color-background-base); border:3px solid var(--user-accent-color, #9147ff); border-radius:var(--ttv-radius-xs); box-shadow:0 0 2rem #0008',
            ].join('; '));

            // Not over Up Next: below its panel when they'd meet
            const panel = $('[up-next--body]')?.closest('[id^="tt-balloon-container"i]')?.getBoundingClientRect()
                , box = popup.getBoundingClientRect();

            if(panel?.height && box.left < panel.right && box.right > panel.left && box.top < panel.bottom && box.bottom > panel.top)
                popup.style.top = `${ Math.min(panel.bottom + 8 + box.height / 2, innerHeight - box.height / 2) }px`;
        };

        // Whatever the frame does to chat's layout is undone once it closes (#93)
        const restoreLayout = keepLayout();

        when.defined(() => (popup.isConnected ? null : true), 500).then(restoreLayout);

        $.body.append(popup);

        // Read the frame's page until Twitch answers (or the time runs out)
        let deadline = +new Date + SAVE_TIMEOUT
            , gated = false
            , shown = false
            , pressed = +new Date;

        const answer = await when.defined(() => {
            if(+new Date > deadline || !popup.isConnected)
                return when.null;

            // Twitch also says so on every open Twitch page, this one included: that counts even when the frame can't be read
            if($.all('.tw-snackbar-message').some(message => /\bstreak\b.*\bsaved\b/i.test(message.textContent) && [display, name].some(who => String(who ?? '').length && message.textContent.toLowerCase().includes(String(who).toLowerCase()))))
                return 'saved';

            let page;

            try {
                page = frame.contentDocument;
            } catch {
                // The frame left twitch.tv: it can't be read
                return when.null;
            }

            if(nullish(page))
                return null;

            // Muted through the video, so the clip still plays
            for(const video of page.querySelectorAll('video'))
                video.muted = true;

            // In a frame, Twitch's player can stop on its play button before the clip starts: press it (muted above). Not
            // while another video (an ad) plays: the clip waits for it
            const videos = [...page.querySelectorAll('video')]
                , stalled = videos.find(video => video.paused && video.currentTime < 1 && video.readyState > 0);

            if(defined(stalled) && !videos.some(video => !video.paused) && +new Date - pressed > 3_000) {
                pressed = +new Date;

                // The player's own button keeps its state right; `play()` covers hidden controls (it does nothing once playing)
                $('[data-a-target="player-play-pause-button"i][aria-label^="Play"i]', page)?.click();
                stalled.play().catch(error => $warn("[Streak Saver] The clip didn't start:", error));
            }

            if([...page.querySelectorAll('.tw-snackbar-message')].some(message => /\bstreak\b.*\bsaved\b/i.test(message.textContent)))
                return 'saved';
            if([...page.querySelectorAll('.tw-modal h2')].some(header => /no content eligible/i.test(header.textContent)))
                return 'none';

            // A content warning stops the clip until it's confirmed: Auto-Join confirms it, as it does on the channel's
            // page; otherwise it's the viewer's to confirm, so the frame shows and waits longer
            const gate = $.defined(GATE, page);

            if(gate && parseBool(Settings.auto_accept_mature)) {
                $(`${ GATE } button, button${ GATE }`, page)?.click();

                return null;
            }

            if(gate && !gated) {
                gated = shown = true;
                deadline = +new Date + 2 * SAVE_TIMEOUT;
                reveal(`Content Warning for ${ display }: confirm below to save streak.`);
            } else if(!gate && gated) {
                gated = false;
                status.textContent = `Saving ${ s(display) } streak...`;
            }

            return null;
        }, 500).then(answer => answer, () => null);

        // Twitch goes on to play the channel's video (and an ad) after answering: keep the frame muted until the popup closes
        const muting = setInterval(() => {
            if(!popup.isConnected)
                return clearInterval(muting);

            try {
                for(const video of frame.contentDocument?.querySelectorAll('video') ?? [])
                    video.muted = true;
            } catch {
                clearInterval(muting);
            }
        }, 250);

        // Twitch's answer isn't the last word: the list is
        let stillListed = null;

        try {
            stillListed = (await gql(STREAK_QUERIES.suspended))?.suspendedWatchStreaks?.some(streak => streak?.channel?.name?.equals(name)) ?? null;
        } catch(error) {
            $warn("[Streak Saver] Unable to check the result:", error);
        }

        const result = (stillListed === false || (stillListed === null && answer == 'saved'))
            ? 'saved'
            : (answer == 'none')
                ? 'not-saved'
                : 'unknown';

        await StreakSaver.log({ name, action: result, note: ({ saved: 'Saved', none: 'No Content Eligible' })[answer] ?? (gated ? 'Content Warning' : 'Twitch Integrity Fail') });

        status.textContent = ({
            saved: `${ s(display) } streak is saved!`,
            'not-saved': `Watch ${ s(display) } stream live to save`,
            unknown: (gated ? `Content warning for ${ display }. Try again to save.` : `Twitch Integrity Fail for ${ display }. Try again later.`),
        })[result];

        // Hidden, it goes at once (the list shows the result); shown, the result stays a moment
        wait(!shown ? 0 : result == 'saved' ? 4_000 : 10_000).then(() => popup.remove());

        return result;
    },

    /**
     * Keeps a result for a day (shown under the list).
     * @param {{ name: string, action: string, note?: string }} entry
     */
    async log(entry) {
        const time = +new Date
            , StreakSaverLog = (await Cache.load('StreakSaverLog'))?.StreakSaverLog ?? [];

        return Cache.save({ StreakSaverLog: [...StreakSaverLog.filter(entry => time - entry.time < LOG_FOR), { time, ...entry }].slice(-50) });
    },
};

let LAST_POLL;

/**
 * Builds the list in the Up Next panel, or closes it.
 * @param {MouseEvent} event
 */
async function toggleList(event) {
    const button = event.currentTarget
        , parent = button.closest('[id^="tt-balloon-container"i]')
        , head = $('[up-next--header]')
        , f = furnish;

    if($.defined('#tt-streak-listing')) {
        $('#tt-streak-listing').remove();
        head.innerHTML = "Up Next";

        return;
    }

    // One list at a time: Live Reminders' list takes the same place. It closes (and resets the title) after a moment, so
    // wait for it before setting the title
    if($.defined('#tt-reminder-listing')) {
        $('#live-reminders-catalog')?.click();

        await when.defined(() => ($.nullish('#tt-reminder-listing') || null), 50);
    }

    head.innerHTML = "Save Your Streaks";

    const body = f('#tt-streak-listing', { style: 'padding:0.5rem 1rem; background:var(--color-background-base)' }).with(f('p.tt-c-text-alt-2').with('Reading your streaks...'));

    parent.insertBefore(body, $('[up-next--body] > :nth-child(2)'));

    let streaks;

    try {
        streaks = await StreakSaver.list();
    } catch(error) {
        // Twitch's own notes in this browser name the channels whose streaks were at risk: offer them, clearly as a guess
        const noted = notedStreaks();

        body.replaceChildren(
            f('p.tt-c-text-alt-2').with(`Couldn't read your streaks (${ error.message ?? error }). Twitch may have changed something; try again later.`),
            ...(noted.length ? [
                f('p.tt-c-text-alt-2', { style: 'margin-top:0.75rem' }).with('Twitch noted a streak at risk on these channels. Newest first; some may be over.'),
                ...noted.map(({ name }) => f('p').with(f(`a[href="/${ name }"]`).with(name))),
            ] : [])
        );

        return;
    }

    const StreakSaverLog = (await Cache.load('StreakSaverLog'))?.StreakSaverLog ?? [];

    const rows = streaks.map(streak => {
        const { name, display, value, live, expiresAt, icon, clips } = streak
            , left = Math.max(0, expiresAt - +new Date)
            , hours = Math.floor(left / 3_600_000)
            , minutes = Math.floor(left % 3_600_000 / 60_000)
            , canSave = (live || clips !== false);

        return f(`.tt-streak.tt-flex.tt-align-items-center[name="${ name }"]`, { style: 'gap:0.75rem; padding:0.5rem 0; border-bottom:1px solid var(--color-border-base)' },
            f('img.tt-image', { src: icon, style: 'width:3rem; height:3rem; border-radius:50%; flex:none' }),
            f('div', { style: 'flex:1; min-width:0' },
                f(`a[href="/${ name }"]`).with(f.strong(display)),
                f('p.tt-c-text-alt-2').with([
                    (value ? `${ value }-stream streak` : 'Streak'),
                    (live ? 'live now' : null),
                    `resets in ${ hours ? `${ hours }h ` : '' }${ minutes }m`,
                    (canSave ? null : 'Watch live to save streak'),
                ].filter(defined).join(' · '))
            ),
            f('button.tt-streak-save', {
                ...(canSave ? {} : { disabled: '' }), // Any `disabled` attribute disables it, even `disabled="false"`
                style: `flex:none; padding:0.25rem 1rem; border-radius:var(--ttv-radius-xs); background:var(--user-accent-color, var(--color-background-button-primary-default)); color:var(--color-text-button-primary); opacity:${ canSave ? 1 : 0.5 }`,
                title: (live ? "Watch the live stream to save the streak" : canSave ? "Watch a recent video to save this streak" : "Only a recent video can save this streak"),
                onclick: async({ currentTarget }) => {
                    currentTarget.disabled = true;
                    currentTarget.textContent = (live ? "Queued" : "Waiting...");

                    const result = await StreakSaver.save(streak, { onstart: () => currentTarget.textContent = "Saving..." });

                    currentTarget.textContent = ({ queued: 'Queued', saved: 'Saved', 'not-saved': 'Not saved', unknown: 'Try again' })[result] ?? "Done";
                    currentTarget.disabled = (result != 'unknown');

                    // Show the result under "Recent" now, not the next time the list opens
                    const StreakSaverLog = (await Cache.load('StreakSaverLog'))?.StreakSaverLog ?? [];

                    body.querySelector('.tt-streak-recent')?.replaceChildren(...recentOf(StreakSaverLog));
                },
            }).with(live ? 'Watch' : 'Save')
        );
    });

    body.replaceChildren(
        ...(rows.length ? rows : [f('p.tt-c-text-alt-2').with('No streaks to save right now.')]),
        f('.tt-streak-recent').with(...recentOf(StreakSaverLog))
    );
}

/**
 * The list's "Recent" section: the last five results from the past day, newest first.
 * @param {Array<{ time: number, name: string, action: string, note: string }>} StreakSaverLog
 * @returns {Element[]} Nothing when there's no result to show
 */
function recentOf(StreakSaverLog) {
    const f = furnish
        // Only with "Display Statistics" on
        , recent = (parseBool(Settings.show_stats)
            ? StreakSaverLog
                .filter(entry => +new Date - entry.time < LOG_FOR && ['saved', 'not-saved', 'unknown', 'queued'].includes(entry.action))
                .slice(-5)
                .reverse()
                .map(({ time, name, action, note }) => {
                    const label = ({ saved: 'Saved', 'not-saved': 'Not saved', unknown: 'Unknown', queued: 'Watching live' })[action];

                    // The note only when it adds something: not "Saved (Saved)"
                    return f('p.tt-c-text-alt-2', { style: 'font-size:smaller' }).with(
                        `${ new Date(time).toLocaleTimeString(top.LANGUAGE, { timeStyle: 'short' }) } · ${ name } · ${ label }${ (!note || note.equals(label)) ? '' : ` (${ note })` }`
                    );
                })
            : []);

    // Up Next colors its headings for its accent background (`--user-contrast-color`); this list has the page's background
    return (recent.length ? [f('h5', { style: 'margin-top:0.75rem; --color:var(--color-text-base) !important; color:var(--color-text-base)' }).with('Recent Saves'), ...recent] : []);
}

plugin({
    id: 'streak_saver',
    timer: 5_000,

    /**
     * Adds the list button to Up Next, and reads the list every 15 minutes for the button's count (nothing is saved
     * without a click).
     */
    handler: async({ StopWatch }) => {
        new StopWatch('streak_saver');

        if(defined(FIRST_IN_LINE_BALLOON) && $.nullish('#streak-saver-catalog')) {
            const button = FIRST_IN_LINE_BALLOON.addButton({
                attributes: { id: 'streak-saver-catalog', contrast: THEME__PREFERRED_CONTRAST },
                icon: 'fire',
                left: true,
                onclick: toggleList,
            });

            if(defined(button))
                button.tooltip ??= new Tooltip(button, 'Save Your Streaks');
        }

        // Right of the help button (it can be added after this one)
        const help = $('#up-next-help'), catalog = $('#streak-saver-catalog');

        if(defined(help) && defined(catalog) && help.nextElementSibling !== catalog)
            help.after(catalog);

        if(UP_NEXT_ALLOW_THIS_TAB && !(+new Date - (LAST_POLL ?? 0) < POLL_EVERY)) {
            LAST_POLL = +new Date;

            StreakSaver.list()
                .then(streaks => {
                    const button = $('#streak-saver-catalog');

                    button?.setAttribute('count', streaks.length);
                    if(defined(button?.tooltip))
                        button.tooltip.innerHTML = (streaks.length ? `Save Your Streaks (${ streaks.length })` : "Save Your Streaks");
                })
                .catch(error => $warn("[Streak Saver]", error));
        }

        StopWatch.stop('streak_saver');
    },

    unhandler() {
        $('#streak-saver-catalog')?.remove();
        $('#tt-streak-listing')?.remove();
        $('#tt-streak-saver-popup')?.remove();
    },
});
