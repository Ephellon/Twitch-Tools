/*** /lib/channel-tools.js
 * Channel Tools: the buttons TTV Tools adds to a channel's About panel (Live Reminder, DVR, Always Redo, Max Watchtime).
 * One place for how they look and where they sit:
 * - Always in this order, under a "Channel Tools" heading
 * - The title is the feature's name; the line under it says what's true now (present tense)
 * - The glyph shows the status: the channel's own color when on, dark gray when off
 */

/** The buttons' order on the About panel (their `tt-action` names). */
export const TOOL_ORDER = Object.freeze(['live-reminders', 'auto-dvr', 'always-redo', 'max-watchtime']);

/**
 * `name` → `name's` (`James` → `James'`).
 * @param {string} name - A channel's name
 * @returns {string}
 */
export function possessive(name) {
    return String(name ?? '').replace(/$/, "'").replace(/(?<!s)'$/, "'s");
}

/**
 * A glyph's color: the channel's own color when on, dark gray when off. Set as a style (not the `fill` attribute, which
 * can't read `var()`), and again on every toggle.
 * @param {boolean} enabled - On or off
 * @returns {string} A CSS color
 */
export function toolColor(enabled) {
    return (enabled ? (STREAMER?.tint || 'var(--channel-color)') : '#444');
}

/**
 * A button's glyph, colored by its status.
 * @param {string} icon - The glyph's name
 * @param {boolean} enabled - On or off
 * @returns {string} SVG markup
 */
export function toolGlyph(icon, enabled) {
    return Glyphs.modify(icon, { height: '20px', width: '20px', style: `fill:${ toolColor(enabled) }` });
}

/**
 * Builds a Channel Tools button.
 * @param {object} options
 * @param {string} options.action - Its `tt-action` name (one of {@link TOOL_ORDER})
 * @param {string} options.owner - The channel it's for (`for`)
 * @param {boolean} options.enabled - On or off
 * @param {string} options.title - The feature's name
 * @param {string} options.subtitle - What's true now
 * @param {string} [options.note] - A short extra line (a requirement)
 * @param {string} options.icon - The glyph's name
 * @param {function} options.onclick - Runs on a primary click: `onclick(event)`
 * @param {object} [options.attributes] - More attributes for the button's container
 * @returns {Element}
 */
export function makeTool({ action, owner, enabled, title, subtitle, note, icon, onclick, attributes = {} }) {
    const f = furnish;

    return f('div', { 'tt-action': action, 'for': owner, enabled: !!enabled, 'action-origin': 'foreign', style: `animation:1s fade-in 1;`, ...attributes },
        f('button', {
            'aria-pressed': !!enabled,
            title: (enabled ? "Click to turn off" : "Click to turn on"),

            onmouseup(event) {
                if(event.button)
                    return /* Not the primary button */;

                onclick(event);
            },
        }, f.div(
            f('.tt-action-icon').html(toolGlyph(icon, enabled)),
            f.div(
                f('p.tw-title.tt-action-title').with(title),
                f('p.tt-action-subtitle').with(subtitle),
                ...(note ? [f('p.tt-action-note').with(note)] : [])
            )
        ))
    );
}

/**
 * Shows a button's new status: its glyph's color, its tooltip, and the line under its title.
 * @param {Element} element - The button, or anything inside it
 * @param {object} options
 * @param {boolean} options.enabled - On or off
 * @param {string} options.subtitle - What's true now
 */
export function setTool(element, { enabled, subtitle }) {
    const tool = element?.closest('[tt-action]')
        , button = $('button', tool);

    if(nullish(tool))
        return;

    tool.setAttribute('enabled', !!enabled);
    $('.tt-action-icon svg', tool)?.style?.setProperty('fill', toolColor(enabled));
    button?.setAttribute('aria-pressed', !!enabled);
    button?.setAttribute('title', (enabled ? "Click to turn off" : "Click to turn on"));

    const line = $('.tt-action-subtitle', tool);

    if(defined(line))
        line.textContent = subtitle;
}

/**
 * Keeps the About panel's Channel Tools together, in {@link TOOL_ORDER}, under their heading. Moves nothing that's already
 * in place, so it's safe to call on every tick.
 * @param {Element} panel - The About panel's actions (`.about-section__actions`)
 */
export function placeTools(panel) {
    if(nullish(panel))
        return;

    const tools = TOOL_ORDER.map(action => $(`[tt-action="${ action }"i]`, panel)).filter(defined);

    if(!tools.length)
        return;

    let heading = $('[tt-tools-heading]', panel);

    if(nullish(heading)) {
        heading = furnish('div', { 'tt-tools-heading': '', style: `animation:1s fade-in 1;` }).with('Channel Tools');

        // Where the first tool is now (Twitch's own actions stay where they are)
        $('[tt-action]', panel).before(heading);
    }

    let previous = heading;

    for(const tool of tools) {
        if(previous.nextElementSibling != tool)
            previous.after(tool);

        previous = tool;
    }
}
