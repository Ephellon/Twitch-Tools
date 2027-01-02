/*** /lib/page.js
 * Page state: user activity, language, reloads.
 * Moved verbatim from tools.js in Phase 3; see src/lib/index.js for how it reaches the page.
 */

// Get the current user activity
    // GetActivity() → Promise<string | null>
/**
 * Retrieves the user's current activity status from the page.
 * @returns {Promise<string>} The activity text
 */
async function GetActivity() {
    return when.defined(() => {
        const open = $.defined('[data-a-target="user-display-name"i], [class*="dropdown-menu-header"i]');

        if(open) {
            ACTIVITY = window.ACTIVITY = $('[data-a-target="presence-text"i]')?.textContent
        } else {
            UserMenuToggleButton?.click();
            ACTIVITY = window.ACTIVITY = $('[data-a-target="presence-text"i]')?.textContent;
            UserMenuToggleButton?.click();
        }

        return ACTIVITY;
    });
}

// Get the current page's language
    // GetLanguage() → Promise<string | null>
/**
 * Retrieves the current user interface language from the page settings.
 * @returns {Promise<string>} The language code
 */
async function GetLanguage() {
    return when.defined(() => {
        const open = $.defined('[data-a-target="user-display-name"i], [class*="dropdown-menu-header"i]');

        if(open) {
            LITERATURE = window.LITERATURE = $('[data-language] svg')?.closest('button')?.dataset?.language
        } else {
            UserMenuToggleButton?.click();
            $('[data-a-target^="language"i]')?.click();
            LITERATURE = window.LITERATURE = $('[data-language] svg')?.closest('button')?.dataset?.language;
            UserMenuToggleButton?.click();
        }

        return LITERATURE;
    });
}

// Reloads the webpage
    // ReloadPage(onlineOnly:boolean?) → undefined
/**
 * Reloads the current page, with options to skip if offline or defer if the tab is hidden. Automatic reloads (the
 * recovery features) stop once they loop: after 3 of them on the same page within 5 minutes, it logs why and stays
 * put (#108).
 * @param {boolean} [onlineOnly=true] - Only reload if the browser is online
 * @param {string} [reason='unknown'] - Why, for the log (and the Debug Recording)
 * @param {boolean} [manual=false] - The viewer asked for it (the menu, a setting): never held back
 * @returns {Promise<void>}
 */
async function ReloadPage(onlineOnly = true, reason = 'unknown', manual = false) {
    // Navigaotr is offline, do not reload
    if(true
        && onlineOnly
        && (false
            || navigator.connection?.type?.equals('none')
            || navigator.onLine === false
        )
    )
        return;

    // A hidden tab may never finish loading, so wait until it's visible (#40)
    if(document.visibilityState == 'hidden') {
        if(!ReloadPage.deferred) {
            ReloadPage.deferred = true;

            document.addEventListener('visibilitychange', () => {
                ReloadPage.deferred = false;
                ReloadPage(onlineOnly, reason, manual);
            }, { once: true });
        }

        return;
    }

    // A recovery that fires again on every load (a slow network, a player that won't start) reloaded the page over and
    // over; a hidden tab skips those checks, so only the background stopped it (#108)
    if(!manual) {
        const key = 'tt-self-reloads'
            , now = +new Date
            , path = location.pathname.toLowerCase();

        let recent;

        try {
            recent = (JSON.parse(sessionStorage.getItem(key) ?? '[]') ?? [])
                .filter(entry => entry?.path == path && now - entry.at < ReloadPage.WINDOW);
        } catch {
            recent = [];
        }

        if(recent.length >= ReloadPage.LIMIT) {
            if(!ReloadPage.held)
                $warn(`[Reload] Not reloading: this page already reloaded itself ${ recent.length } times in ${ toTimeString(ReloadPage.WINDOW) } (${ recent.map(entry => entry.reason).join(' · ') }). This time: ${ reason }`);

            ReloadPage.held = true;
            return;
        }

        try {
            sessionStorage.setItem(key, JSON.stringify([...recent, { at: now, path, reason }]));
        } catch {
            /* Storage is full or blocked: reload as before */
        }
    }

    $warn(`[Reload] Reloading the page: ${ reason }`);

    await top.beforeleaving?.(new CustomEvent('locationchange', { from: location.pathname, to: location.pathname, persisted: document.readyState.unlike('unloading') }));

    location.reload();
}

// The loop guard: at most 3 automatic reloads of one page in 5 minutes (#108)
ReloadPage.LIMIT = 3;
ReloadPage.WINDOW = 5 * 60_000;

export { GetActivity, GetLanguage, ReloadPage };
