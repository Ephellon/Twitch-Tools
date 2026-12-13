/*** /settings.js
 *       _____      _   _   _                   _
 *      / ____|    | | | | (_)                 (_)
 *     | (___   ___| |_| |_ _ _ __   __ _ ___   _ ___
 *      \___ \ / _ \ __| __| | '_ \ / _` / __| | / __|
 *      ____) |  __/ |_| |_| | | | | (_| \__ \_| \__ \
 *     |_____/ \___|\__|\__|_|_| |_|\__, |___(_) |___/
 *                                   __/ |    _/ |
 *                                  |___/    |__/
 */

/** @file Defines the settings for the extension.
 * <style>[pill]{font-weight:bold;white-space:nowrap;border-radius:1rem;padding:.25rem .75rem}[good]{background:#e8f0fe;color:#174ea6}[bad]{background:#fce8e6;color:#9f0e0e;}</style>
 * @author Ephellon Grey (GitHub {@link https://github.com/ephellon @ephellon})
 * @module
 */

;

/**
 * Returns an extension URL for a resource
 *
 * @param  {string} [path = ""] The (absolute) path to the resource
 * @return {string<URL>}        The modified URL to the resource
 */
function getURL(path = '') {
    let url = parseURL(top.location);

    return url.origin + path.replace(/^(?!\/)/, '/');
}

// Jump to a group: its settings land just under its (sticky) title. Listens on the document, before the code
// that opens links in a new tab
document.addEventListener('click', event => {
    let link = event.target.closest?.('a[href^="#group-"]');

    if(!link)
        return;

    event.preventDefault();
    event.stopImmediatePropagation();
    document.querySelector(link.getAttribute('href'))?.nextElementSibling?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}, { capture: true });

// Handle updates here
(async function(version) {
    // Convert settings
    if(compareVersions(`${ version } = 5.32.5`)) {
        let opt = 'auto_chat__vip';
        let val = (await Storage.get(opt))?.[opt];

        Storage.set({ [opt]: val === true? 'vip': val === false? null: val });
    }

    // Convert "Lurking Message" to "Lurking Rules"
    if(compareVersions(`${ version } ≥ 5.32.10`)) {
        let opt = 'auto_chat__lurking_message';
        let nxt = 'lurking_rules';
        let val = (await Storage.get(nxt))?.[nxt] ?? (await Storage.get(opt))?.[opt];

        Storage.set({ [nxt]: val });
    }
})(Manifest.version);

const PRIVATE_OBJECT_CONFIGURATION = Object.freeze({
    writable: false,
    enumerable: false,
    configurable: false,
});

let // These are option names. Anything else will be removed
    usable_settings = [
        /* Automation */
        // Away Mode
        'away_mode',
            'away_mode__hide_chat',
            'away_mode__volume_control',
            'away_mode__volume',
            'away_mode_schedule',
        // Auto-claim Bonuses
        'auto_claim_bonuses',
        // Claim Drops
        'claim_drops',
            'claim_drops__interval',
        // Auto-Follow
        'auto_follow_none',
        'auto_follow_raids',
        'auto_follow_time',
            'auto_follow_time_minutes',
        'auto_follow_all',
        'live_reminders',
        'keep_live_reminders',
        // Keep Watching
        'stay_live',
            'stay_live__ignore_channel_reruns',
        // Streak Saver
        'streak_saver',
            // Up Next Preference
            'next_channel_preference',
        // First in Line
        'first_in_line_none',
        'first_in_line',
            'first_in_line_time_minutes',
        'first_in_line_plus',
            'first_in_line_plus_time_minutes',
        'first_in_line_all',
            'first_in_line_all_time_minutes',
        'first_in_line_now',
        'up_next__one_instance',
        'up_next__keep_status',
        'up_next__rushing',
        'up_next__add_mode',
        // Greedy Raiding
        'greedy_raiding',
            'greedy_raiding_leave_before',
        // Parse Commands
        'parse_commands',
            'parse_commands__create_links',
        // Prevent Raiding
        'prevent_raiding',
        // Prevent Hosting
        'prevent_hosting',
        // Prime Loot
        'claim_loot',
        // Prime Subscription
        'claim_prime',
            'claim_prime__max_claims',
        // Kill Extensions
        'kill_extensions',
        // Auto Accept Mature Content
        'auto_accept_mature',
        // Max Watchtime
        'always_redo',
        'max_watchtime',
        // Auto-Focus*
        'auto_focus',
            'auto_focus_detection_threshold',
            'auto_focus_poll_interval',
            'auto_focus_poll_image_type',
        // Time Zones
            'time_zones',
        // View Mode
        'view_mode',

        /* Chat & Messaging */
        // Highlight Mentions
        'highlight_mentions',
            // Extra
            'highlight_mentions_extra',
        // Show Pop-ups
        'highlight_mentions_popup',
        // Highlight phrases
        'highlight_phrases',
            // phrase Rules
            'phrase_rules',
        // Filter Messages
        'filter_messages',
            'filter_rules',
            'filter_messages__bullets_coin',
            'filter_messages__bullets_raid',
            'filter_messages__bullets_subs',
            'filter_messages__bullets_note',
            'filter_messages__bullets_paid',
        // BetterTTV Emotes
        'bttv_emotes',
            'auto_load_bttv_emotes',
            'bttv_emotes_maximum',
            'bttv_emotes_location',
            'bttv_emotes_channel',
            'bttv_emotes_extras',
        // TODO: Chat Commands
        // 'chat_commands',
        //     'commands',
        // Convert Emotes*
        'convert_emotes',
        // Link Maker (chat)
        'link_maker__chat',
        // Auto-Chat (VIP)
        'auto_chat__vip',
            'auto_chat__mentions',
            'auto_chat__lurking_message',   // ↓ Replaced: v5.32.10
            'lurking_rules',                // ↑
            'auto_chat__wait_time',
        // Native Twitch Replies
        'native_twitch_reply',
        // Notification Sounds
        'mention_audio',
        'phrase_audio',
        'whisper_audio',
        'whisper_audio_sound',
        // Prevent spam
        'prevent_spam',
            'prevent_spam_look_back',
            'prevent_spam_minimum_length',
            'prevent_spam_ignore_under',
        // Accessibility
            // Chat
            'simplify_chat',
                'simplify_chat_monotone_usernames',
                'simplify_chat_font',
                'simplify_page_font',
                // 'simplify_chat_reverse_emotes',
            // Display
            'simplify_look_auto_marquee',
            'simplify_look_normalize_text',
        // Recover chat
        'recover_chat',
        // Recover messages
        'recover_messages',
        // Soft Unban
        'soft_unban',
            'soft_unban_keep_bots',
            'soft_unban_prevent_clipping',
            'soft_unban_fade_old_messages',

        /* Currencies */
        // Convert Bits
        'convert_bits',
        // Channel Points Receipt
        'channelpoints_receipt_display',
        // Rewards Calculator
        'rewards_calculator',

        /* Customization */
        // Away Mode Button Placement
        'away_mode_placement',
        // Block Banners
        'block_banners',
        // Context Menu Override
        'context_menu_override',
        // Hide Blank Ads
        'hide_blank_ads',
        // Watch Time Text Placement
        'watch_time_placement',
        // Points Collected Text Placement
        'points_receipt_placement',
        // Point Watcher Text placement
        'point_watcher_placement',
        // Stream Preview
        'stream_preview',
            'stream_preview_scale',
            'stream_preview_sound',
            'stream_preview_position',
        // Accent Color
        'accent_color',

        /* Data-Collection Features */
        // Fine Details
        'fine_details',

        // Store integration
        'store_integration',
            'store_integration__steam',
            'store_integration__playstation',
            'store_integration__xbox',
            'store_integration__nintendo',
            'store_integration__epic',

        // DVR Settings
        'video_clips__file_type',
        'video_clips__quality',
        'video_clips__length',
        'video_clips__dvr',
        'video_clips__trophy',
            'video_clips__trophy_length',
        'record_foreign_rewards',

        /* Error Recovery */
        // Recover Video
        'recover_video',
        // Recover Stream
        'recover_stream',
        // RAM Alarms
        'ram_onhigh',
        'ram_onmedium',
        'ram_onlow',
        'ram_timescale',
        'ram_low',
        'ram_medium',
        'ram_high',
        // Recover Ads
        'recover_ads',
        // Recover Frames
        'recover_frames',
            'recover_frames__allow_embed',
        // Recover Page
        'recover_pages',
        // Keep Pop-out
        'keep_popout',

        /* Developer Options */
        // Log messages
        'display_in_console',
            'display_in_console__log',
            'display_in_console__warn',
            'display_in_console__error',
            'display_in_console__remark',
            'display_in_console__notice',
            'display_in_console__ignore',
        // Display stats
        'show_stats',
        // Enable emperimental features
        'experimental_mode',
        // Extra Keyboard Shortcuts
        'extra_keyboard_shortcuts',
        // Low Data Mode
        'low_data_mode',
        // User Defined Settings
        'user_language_preference',
        // Automatic Tab Reloads
        'auto_tab_reloads',
        // Debug Recording
        'debug_recording',
            'debug_recording__minutes',

        /* "Hidden" options */
        'sync-token',
        'clientID',
        'oauthToken',
    ];

/**
 * An over-arching date-picker schema.
 * @typedef {object} PickedDate
 *
 * @property {array<string~integer>} days   The days (0-indexed) for the schedule: <strong>0</strong> &rArr; <strong>Sunday</strong> ...  <strong>6</strong> &rArr; <strong>Saturday</strong>
 * @property {string<integer>} duration     The duration of the schedule (in hours) for the schedule
 * @property {string<boolean>} status       The state of the schedule: <strong>true</strong> &rArr; <code>ON</code>; <strong>false</strong> &rArr; <code>OFF</code>
 * @property {string<integer>} time         The hour for the schedule to begin (24-hour, 0-indexed): <strong>0</strong> to <strong>23</strong> (<em>inclusive</em>)
 */

/**
 * Creates a new Twitch-style date input for schedules.
 * @author GitHub {@link https://github.com/ephellon @ephellon}
 *
 * @simply new DatePicker(defaultDate:Date?, defaultStatus:boolean?, defaultTime:number?<hour{0...23}>, defaultDuration:number?<milliseconds>) → Promise<array[object]>
 */
class DatePicker {
    static values = [];
    static weekdays = 'Sun Mon Tue Wed Thu Fri Sat'.split(' ');
    static months = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');

    /** @constructor
     *
     * @param  {Date} [defaultDate]                     The date to highlight and use
     * @param  {boolean} [defaultStatus = false]        The default state for the scheduler: <strong>true</strong> &rArr; <code>ON</code>; <strong>false</strong> &rArr; <code>OFF</code>
     * @param  {number<integer>} [defaultTime = null]   The hour to use (24-hour, 0-indexed): <strong>0</strong> to <strong>23</strong> (<em>inclusive</em>)
     * @param  {number<integer>} [defaultDuration = 1]  The default duration (in hours): <strong>1</strong> to <strong>168</strong> (<em>inclusive</em>)
     * @return {PickedDate}                             A promised array containing the user's preferred schedule options
     */
    constructor(defaultDate, defaultStatus = false, defaultTime = null, defaultDuration = 1) {
        let date = +new Date(defaultDate ?? +new Date),
            h = 60 * 60 * 1000,
            d = 24 * h,
            f = furnish;

        let locale = SETTINGS?.user_language_preference ?? 'en';
        let preExisting = defined(defaultDate) && (defined(defaultTime) || defaultDuration > 1);

        let now = new Date(date.floorToNearest(h)),
            timezone = (now + '').replace(/[^]+\(([^]+?)\)[^]*/, '$1').replace(/(?<=^|\s)(.)[^\s]*/g, '$1').replace(/\s+/g, ''),
            timeOptions = new Array(24).fill(0).map((v, i, a) => +now + (i * h)).map(d => new Date(d).getHours()),
            [timeDefault] = [defaultTime, ...timeOptions].filter(defined),
            [AM, PM] = [11, 23].map(h => new Date(`1970-01-01T${ h }:00:00Z`).toLocaleTimeString(locale).toLocaleUpperCase().replace(/(?:.+?)(\D*)$/, '$1').trim()),
            startingHour = now.getHours(),
            meridiem = (startingHour < 12? AM: PM);

        let durationOptions = new Array(23).fill(0).map((v, i, a) => i + 1);

        durationOptions = [...durationOptions, ...new Array(7).fill(0).map((v, i, a) => 24 * (i + 1))];

        let dayOptions = new Array(7).fill(0).map((v, i, a) => i),
            dayDefault = now.getDay();

        let statusOptions = new Array(2).fill(0).map((v, i, a) => !!i);

        let to12H = (time, symbols = [AM, PM]) => [(time == 0? 12: time > 12? time - 12: time), symbols[+(time > 11)]].join(' ');

        let daySelect = f(`select.edit`, { type: 'days', value: dayDefault, multiple: true, selected: 1, onchange: ({ currentTarget }) => currentTarget.setAttribute('selected', currentTarget.selectedOptions.length) },
                ...dayOptions.map(value => f(`option${ (value == dayDefault? '[selected]': '') }`, { value, 'tr-id': 'day-of-week' }, DatePicker.weekdays[value]))
            ),

            statusSelect = f(`select.edit`, { type: 'status', value: defaultStatus, 'tr-id': 'toggle' },
                ...statusOptions.map(value => f(`option${ (value == defaultStatus? '[selected]': '') }`, { value }, 'off on'.split(' ')[+value]))
            ),

            timeSelect = f(`select.edit`, { type: 'time', value: timeDefault },
                ...timeOptions.map(value =>
                    f(`option${ (value == timeDefault? '[selected]': '') }`, { value },
                        (
                            AM.length && PM.length?
                                // Uses meridiem indicators
                                to12H(value, (value % 12? [AM, PM]: [' \u{1f31a}', ' \u{1f31e}'])):
                            // Uses 24H format only
                            value + (value % 12? '': [' \u{1f31a}', ' \u{1f31e}'][+(value > 11)])
                        )
                    )
                )
            ),

            durationSelect = f(`select.edit`, { type: 'duration', value: defaultDuration },
                ...durationOptions.map(value => {
                    let timeString = toTimeString(value * h),
                        timeType = timeString.replace(/[^a-z]|s$/ig, '').replace(/ie$/i, 'y');

                    return f(`option${ (value == defaultDuration? '[selected]': '') }`, { value, 'tr-id': timeType }, timeString);
                })
            );

        daySelect.value = dayDefault;

        let container =
            f(`.tt-modal-wrapper.context-root`).with(
                f(`.tt-modal-body`).with(
                    f(`.tt-modal-container`).with(
                        // Header
                        f('.tt-modal-header').with(
                            f('h3', { innerHTML: Glyphs.modify('calendar', { height: 30, width: 30 }).toString() }, ' Create a new schedule')
                        ),

                        // Body
                        f('.tt-modal-content.details.context-body').with(
                            f('div', { style: 'width:-webkit-fill-available; width:-moz-available' },
                                // Frequency
                                f('div', { 'pad-bottom': true },
                                    f('.title').with('Frequency'),
                                    f('.summary').with(
                                        daySelect,

                                        f('.subtitle', {
                                            innerHTML: `Use <code>${ GetMacro('Ctrl') }</code> and/or <code>${ GetMacro('Shift') }</code> to select multiple days.`
                                        })
                                    )
                                ),

                                // Status & Functionality
                                f('div', { 'pad-bottom': true },
                                    f('.title').with('Functionality'),
                                    f('.summary').with(
                                        statusSelect,
                                        'at',
                                        timeSelect,
                                        'for',
                                        durationSelect,

                                        f('.subtitle', {
                                            innerHTML: `Times will be saved in your current timezone <span>(${ timezone })</span>.`
                                        })
                                    )
                                ),

                                // Submit / Cancel
                                f('div', { 'pad-bottom': true },
                                    // Add more
                                    f('div', { style: 'width:fit-content' },
                                        f('.checkbox.left', { onmouseup: event => $('input', event.currentTarget).click() },
                                            f('input.add-more', { type: 'checkbox', name: 'add-more-times' }),
                                            f('label', { for: 'add-more-times' }, 'Add another schedule')
                                        )
                                    ),

                                    // Continue
                                    f('button', {
                                        'tr-id': 'ok',

                                        onmousedown: event => {
                                            let { currentTarget } = event;

                                            let values = $.all('select[type]', currentTarget.closest('.context-body')).map(select => [select.getAttribute('type'), (select.multiple? [...select.selectedOptions].map(option => option.value): select.value)]);

                                            let object = {};
                                            for(let [key, value] of values)
                                                object[key] = value;

                                            DatePicker.values.push(object);
                                        },

                                        onmouseup: event => {
                                            let { currentTarget } = event,
                                                addNew = $('.add-more', currentTarget.closest(':not(button)')).checked;

                                            if(addNew)
                                                new DatePicker();
                                            else
                                                $('#date-picker-value').value = JSON.stringify(DatePicker.values.filter(defined));

                                            wait(100).then(() => currentTarget.closest('.context-root')?.remove());
                                        },
                                    }, ['Continue', 'Save'][+preExisting]),

                                    // Cancel
                                    f(`button.${ ['edit', 'remove'][+preExisting] }`, {
                                        'tr-id': ['nk', 'rm'][+preExisting],

                                        onmousedown: event => DatePicker.values.push(null),

                                        onmouseup: event => {
                                            let { currentTarget } = event;

                                            $('#date-picker-value').value = JSON.stringify(DatePicker.values.filter(defined));

                                            wait(100).then(() => currentTarget.closest('.context-root')?.remove());
                                        },
                                    }, ['Cancel', 'Delete'][+preExisting]),

                                    // Hidden
                                    f('input#date-picker-value', { type: 'text', style: 'display:none!important' })
                                )
                            )
                        )
                    )
                )
            );

        // Translate(locale, container);

        document.body.append(container);

        return when.defined(() => JSON.parse($('#date-picker-value')?.value || 'null')).then(values => { DatePicker.values = []; return values });
    }
}

/**
 * An over-arching command-maker schema.
 * @typedef {object} Command
 *
 * @property {string<integer>} authority        The authority level that user's need to use the command
 * @property {string<array>} command            The command and aliases (comma-separated)
 * @property {string<integer~seconds>} cooldown The cooldown time (in seconds)
 * @property {string} reply                     The reply to send when the command is invoked
 * @property {string} type                      The type of command: <strong>reply</strong>, <strong>announcement</strong>, <strong>recurring</strong>
 */

/** @FIXME
 * Creates a new Twitch-style command input.
 * @author GitHub {@link https://github.com/ephellon @ephellon}
 *
 * @simply new CommandMaker(defaultName:string, defaultStatus:boolean?, defaultLevel:number?<Command-Authority>, defaultCooldown:number?<seconds>, defaultType:string?) → Promise<array[object]>
 */
class CommandMaker {
    static values = [];
    /**
     * An over-arching authority-level schema. Used by StreamElements and NightBot.
     * @typedef {enum} AuthorityLevels
     *
     * @property {number} everyone      <strong>100</strong>  &rarr; <em>Anyone</em>, <em>Everyone</em>
     * @property {number} follower      <strong>250</strong>  &rarr; <em>Follower</em>, <em>Regular</em>
     * @property {number} subscriber    <strong>300</strong>  &rarr; <em>Subscriber</em>
     * @property {number} vip           <strong>400</strong>  &rarr; <em>VIP</em>
     * @property {number} moderator     <strong>500</strong>  &rarr; <em>Moderator</em>
     * @property {number} admin         <strong>1000</strong> &rarr; <em>Administrator</em>, <em>Super Moderator</em>
     * @property {number} owner         <strong>1500</strong> &rarr; <em>Broadcaster</em>, <em>Owner</em>
     */
    static levels = [['Everyone',100],['Follower',250],['Subscriber',300],['VIP',400],['Moderator',500],['Administrator',1000],['Owner',1500]].map(([who, authority]) => [new String(who), authority]).map(([who, authority]) =>
        CommandMaker[who.toLowerCase()] = Object.defineProperties(who, {
            find: {
                value(value) {
                    let levels = {
                        owner: 1500,
                        broadcaster: 1500,
                        administrator: 1000,
                        moderator: 500,
                        vip: 400,
                        subscriber: 300,
                        regular: 250,
                        follower: 250,
                        everyone: 100,
                        anyone: 100,
                    };

                    for(let level in levels)
                        if(level.startsWith(value?.toLowerCase?.()))
                            return levels[level];

                    return value;
                }
            },
            level: { value: authority },
            not: { value(level) { return this.level < this.find(level) } },
            is: { value(level) { return this.level >= this.find(level) } },
        })
    );

    static badges = {
        everyone: 'https://static-cdn.jtvnw.net/user-default-pictures-uv/215b7342-def9-11e9-9a66-784f43822e80-profile_image-70x70.png',
        follower: 'https://static-cdn.jtvnw.net/badges/v1/d12a2e27-16f6-41d0-ab77-b780518f00a3/3',
        subscriber: 'https://static-cdn.jtvnw.net/badges/v1/5d9f2208-5dd8-11e7-8513-2ff4adfae661/3',
        vip: 'https://static-cdn.jtvnw.net/badges/v1/b817aba4-fad8-49e2-b88a-7cc744dfa6ec/3',
        moderator: 'https://static-cdn.jtvnw.net/badges/v1/3267646d-33f0-4b17-b3df-f923a41db1d0/3',
        admin: 'https://static-cdn.jtvnw.net/badges/v1/d97c37bd-a6f5-4c38-8f57-4e4bef88af34/3',
        owner: 'https://static-cdn.jtvnw.net/badges/v1/5527c58c-fb7d-422d-b71b-f309dcb85cc1/3',
    };

    /** @constructor
     *
     * @param  {string} [defaultName]                                                       The default command name
     * @param  {boolean} [defaultStatus = true]                                             The default command-enabled status
     * @param  {number<integer~AuthorityLevels>} [defaultLevel = CommandMaker.everyone]     The default authority-level for command usage
     * @param  {number<integer~seconds>} [defaultCooldown = { user: 10, global: 3 }]        The cooldown time (in seconds)
     * @param  {string} [defaultType = "reply"]                                             The command type: <strong>reply</strong>, <strong>announcement</strong>, <strong>recurring</strong>
     * @return {Promise<array~Command>}                                                     A promised array containing commands
     */
    constructor(defaultName, defaultStatus = true, defaultLevel = CommandMaker.everyone, defaultCooldown = { user: 10, global: 3 }, defaultType = 'reply') {
        let f = furnish;
        let locale = SETTINGS?.user_language_preference ?? 'en';
        let preExisting = defaultName?.length > 0;

        let who = f('select.edit#authority', {
            value: defaultLevel,
            style: `background-image:url("${ CommandMaker.badges.everyone }")`,

            onchange({ target }) {
                let [selected] = target.selectedOptions,
                    who = selected.getAttribute('name');

                target.modStyle(`background-image:url("${ CommandMaker.badges[who] }")`);
            },
        }).with(
            ...CommandMaker.levels.map(who =>
                f(`option[value=${ who.level }][name=${ who.toLowerCase() }]`).with(
                    who.replace(/[^aeiou]$/i, '$&s')
                        .replace(/^(admin|staff)s$/i, 'Twitch Staff & $&')
                        .replace(/^(owner)s$/i, 'Only you ($1)')
                )
            )
        ),
            type = f('select.edit#type', {
                value: defaultType,

                onchange({ target }) {
                    let [selected] = target.selectedOptions,
                        type = selected.value;
                },
            }).with(
                f('option[value=reply]').with('Individual reply'), // An individual response
                f('option[value=announcement]').with('General reply (announcement)'), // A general response
                f('option[value=recurring]').with('A recurring announcement'), // A recurring-notice
            ),
            each = f('span[fix-unit=sec]').with(f(`input#cooldown.edit`, { type: 'number', min: 0, max: 2_592_000, value: 10 }));

        let conversionTable = [3600, 28800, 86400, 6048001, 2592000].map(s => `${ toTimeString(s * 1000) } = ${ comify(s) }`).join(' • ');

        let container =
            f(`.tt-modal-wrapper.context-root`).with(
                f(`.tt-modal-body`).with(
                    f(`.tt-modal-container`).with(
                        // Header
                        f('.tt-modal-header').with(
                            f('h3', { innerHTML: Glyphs.modify('chat', { height: 30, width: 30 }).toString() }, ' Create a new command')
                        ),

                        // Body
                        f('.tt-modal-content.details.context-body').with(
                            f('div', { style: 'width:-webkit-fill-available; width:-moz-available' },
                                // Frequency
                                f('div', { 'pad-bottom': true },
                                    f('.title').with('Metadata'),
                                    f('.summary').with(
                                        f.h4('Name'),
                                        f('span[pre-unit=!]').with(f(`input#command`, { placeholder: 'Command name(s)', pattern: '.{1,100}' })),
                                        f('.subtitle', {
                                            style: 'margin-bottom: .5rem',
                                            innerHTML: `This is what users type into chat to activate the command. Use a comma (<code>,</code>) to separate names.`
                                        }),

                                        f.h4('Type'),
                                        type,
                                        f('.subtitle', {
                                            style: 'margin-bottom: .5rem',
                                            innerHTML: `This determines how the command is handled.`
                                        }),

                                        f.h4('Response'),
                                        f(`input#reply`, { placeholder: 'Reply...', type: 'text' }),
                                        f('.subtitle', {
                                            style: 'margin-bottom: .5rem',
                                            innerHTML: `This is what will be replied to chat.`
                                        })
                                    )
                                ),

                                // Functionality
                                f('div', { 'pad-bottom': true },
                                    f('.title').with('User(s)'),
                                    f('.summary').with(
                                        f.div(who, 'can use the command.')
                                    )
                                ),

                                f('div', { 'pad-bottom': true },
                                    f('.title').with('Cooldown'),
                                    f('.summary').with(
                                        f.div('The ', f.ins('per person'), ' cooldown is ', each),
                                        f.hr(),
                                        f('.subtitle').with(conversionTable)
                                    )
                                ),

                                // Submit / Cancel
                                f('div', { 'pad-bottom': true },
                                    // Notice...
                                    f('.subtitle', {
                                        innerHTML: `Commands will only be available while you are <b alert-text top-tooltip='Have chat open'>online</b>.`
                                    }),

                                    // Add more
                                    f('div', { style: 'width:fit-content' },
                                        f('.checkbox.left', { onmouseup: event => $('input', event.currentTarget).click() },
                                            f('input.add-more', { type: 'checkbox', name: 'add-more-commands' }),
                                            f('label', { for: 'add-more-commands' }, 'Add another command')
                                        )
                                    ),

                                    // Continue
                                    f('button', {
                                        'tr-id': 'ok',

                                        onmousedown: event => {
                                            let { currentTarget } = event;

                                            let values = $.all('[id]', currentTarget.closest('.context-body')).map(element => [element.getAttribute('id'), (element.multiple? [...element.selectedOptions].map(option => option.value): element.value)]);

                                            let object = {};
                                            for(let [key, value] of values)
                                                object[key] = value;

                                            CommandMaker.values.push(object);
                                        },

                                        onmouseup: event => {
                                            let { currentTarget } = event,
                                                addNew = $('.add-more', currentTarget.closest(':not(button)')).checked;

                                            // TODO - handle multiple names (,) delimeted
                                            if(addNew)
                                                new CommandMaker();
                                            else
                                                $('.command-maker-value').value = JSON.stringify(CommandMaker.values.filter(defined));

                                            wait(100).then(() => currentTarget.closest('.context-root')?.remove());
                                        },
                                    }, ['Continue', 'Save'][+preExisting]),

                                    // Cancel
                                    f(`button.${ ['edit', 'remove'][+preExisting] }`, {
                                        'tr-id': ['nk', 'rm'][+preExisting],

                                        onmousedown: event => CommandMaker.values.push(null),

                                        onmouseup: event => {
                                            let { currentTarget } = event;

                                            $('.command-maker-value').value = JSON.stringify(CommandMaker.values.filter(defined));

                                            wait(100).then(() => currentTarget.closest('.context-root')?.remove());
                                        },
                                    }, ['Cancel', 'Delete'][+preExisting]),

                                    // Hidden
                                    f('input.command-maker-value', { type: 'text', style: 'display:none!important' })
                                )
                            )
                        )
                    )
                )
            );

        // Translate(locale, container);

        document.body.append(container);

        return when.defined(() => JSON.parse($('.command-maker-value')?.value || 'null')).then(values => { CommandMaker.values = []; return values });
    }
}

let Glyphs = {
    // Twitch
    ...top.Glyphs,

    // Accessibility
    accessible: '<svg fill="var(--white)" width="100%" height="100%" version="1.1" viewBox="0 0 1224 792" x="0px" y="0px" enable-background="new 0 0 1224 792" xml:space="preserve"><g><path d="M833.556,367.574c-7.753-7.955-18.586-12.155-29.656-11.549l-133.981,7.458l73.733-83.975   c10.504-11.962,13.505-27.908,9.444-42.157c-2.143-9.764-8.056-18.648-17.14-24.324c-0.279-0.199-176.247-102.423-176.247-102.423   c-14.369-8.347-32.475-6.508-44.875,4.552l-85.958,76.676c-15.837,14.126-17.224,38.416-3.097,54.254   c14.128,15.836,38.419,17.227,54.255,3.096l65.168-58.131l53.874,31.285l-95.096,108.305   c-39.433,6.431-74.913,24.602-102.765,50.801l49.66,49.66c22.449-20.412,52.256-32.871,84.918-32.871   c69.667,0,126.346,56.68,126.346,126.348c0,32.662-12.459,62.467-32.869,84.916l49.657,49.66   c33.08-35.166,53.382-82.484,53.382-134.576c0-31.035-7.205-60.384-20.016-86.482l51.861-2.889l-12.616,154.75   c-1.725,21.152,14.027,39.695,35.18,41.422c1.059,0.086,2.116,0.127,3.163,0.127c19.806,0,36.621-15.219,38.257-35.306   l16.193-198.685C845.235,386.445,841.305,375.527,833.556,367.574z"/><path d="M762.384,202.965c35.523,0,64.317-28.797,64.317-64.322c0-35.523-28.794-64.323-64.317-64.323   c-35.527,0-64.323,28.8-64.323,64.323C698.061,174.168,726.856,202.965,762.384,202.965z"/><path d="M535.794,650.926c-69.668,0-126.348-56.68-126.348-126.348c0-26.256,8.056-50.66,21.817-70.887l-50.196-50.195   c-26.155,33.377-41.791,75.393-41.791,121.082c0,108.535,87.983,196.517,196.518,196.517c45.691,0,87.703-15.636,121.079-41.792   l-50.195-50.193C586.452,642.867,562.048,650.926,535.794,650.926z"/></g></svg>',

    // Creative Commons
    cc: '<svg fill="var(--grey)" width="100%" height="100%" version="1.1" viewBox="0 0 20 20" x="0px" y="0px"><path d="M10.089 19.0119C15.0659 19.0119 19.1004 14.9773 19.1004 10.0005C19.1004 5.02361 15.0659 0.989075 10.089 0.989075C5.11217 0.989075 1.07764 5.02361 1.07764 10.0005C1.07764 14.9773 5.11217 19.0119 10.089 19.0119Z" fill="white"></path><path d="M9.98172 0C12.779 0 15.1606 0.976578 17.1246 2.9288C18.0647 3.86912 18.7794 4.94383 19.2675 6.15197C19.7553 7.36043 20 8.64295 20 10.0002C20 11.3692 19.7584 12.6521 19.2769 13.848C18.7947 15.0443 18.0831 16.1012 17.1431 17.0178C16.1671 17.9818 15.0599 18.7203 13.8215 19.2322C12.5836 19.7441 11.3036 20 9.98234 20C8.66107 20 7.39605 19.7475 6.1876 19.2409C4.97945 18.7353 3.896 18.0031 2.93755 17.045C1.97909 16.0868 1.25002 15.0062 0.750012 13.8037C0.250004 12.6011 0 11.3336 0 10.0002C0 8.67857 0.252816 7.40793 0.758762 6.1876C1.26471 4.96727 2.00003 3.87506 2.96411 2.91067C4.86883 0.97064 7.20793 0 9.98172 0ZM10.018 1.80378C7.73231 1.80378 5.80947 2.6016 4.24975 4.19663C3.4638 4.99445 2.85973 5.89009 2.43723 6.88417C2.01409 7.87825 1.80315 8.91701 1.80315 10.0005C1.80315 11.072 2.01409 12.1049 2.43723 13.0983C2.86004 14.093 3.4638 14.9799 4.24975 15.7596C5.03539 16.5396 5.92197 17.1343 6.91073 17.5456C7.89856 17.9562 8.93451 18.1615 10.018 18.1615C11.0892 18.1615 12.1274 17.9537 13.1346 17.5368C14.1405 17.1196 15.0474 16.519 15.8574 15.7334C17.4168 14.2096 18.1962 12.2989 18.1962 10.0008C18.1962 8.89358 17.9937 7.84606 17.589 6.85792C17.185 5.86978 16.5953 4.98914 15.8221 4.21475C14.214 2.60754 12.2799 1.80378 10.018 1.80378ZM9.89265 8.33982L8.55295 9.03639C8.40982 8.7392 8.2345 8.53045 8.02638 8.41138C7.81793 8.29263 7.62449 8.23294 7.44574 8.23294C6.55323 8.23294 6.10635 8.82201 6.10635 10.0008C6.10635 10.5364 6.21947 10.9645 6.44541 11.2861C6.67167 11.6077 7.00511 11.7686 7.44574 11.7686C8.02919 11.7686 8.43982 11.4827 8.67826 10.9114L9.91016 11.5364C9.64828 12.0249 9.28515 12.4086 8.82076 12.6883C8.35701 12.9683 7.84481 13.108 7.28511 13.108C6.39229 13.108 5.67165 12.8346 5.12414 12.2864C4.57663 11.7389 4.30288 10.977 4.30288 10.0011C4.30288 9.04858 4.57976 8.29294 5.13321 7.73325C5.68665 7.17386 6.38604 6.89386 7.23168 6.89386C8.47013 6.89323 9.35671 7.37543 9.89265 8.33982ZM15.6606 8.33982L14.339 9.03639C14.1962 8.7392 14.0202 8.53045 13.8121 8.41138C13.6033 8.29263 13.4036 8.23294 13.214 8.23294C12.3211 8.23294 11.8742 8.82201 11.8742 10.0008C11.8742 10.5364 11.9877 10.9645 12.2136 11.2861C12.4396 11.6077 12.7727 11.7686 13.214 11.7686C13.7968 11.7686 14.2077 11.4827 14.4455 10.9114L15.6956 11.5364C15.4221 12.0249 15.0527 12.4086 14.589 12.6883C14.1246 12.9683 13.6187 13.108 13.0711 13.108C12.1661 13.108 11.4433 12.8346 10.902 12.2864C10.3595 11.7389 10.0889 10.977 10.0889 10.0011C10.0889 9.04858 10.3655 8.29294 10.9195 7.73325C11.4727 7.17386 12.1721 6.89386 13.0174 6.89386C14.2555 6.89323 15.1371 7.37543 15.6606 8.33982Z"></path></svg>',

    // GitHub
    github: '<svg fill="currentColor" width="32" height="32" version="1.1" viewBox="0 0 16 16" x="0px" y="0px"><path fill-rule="evenodd" d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z"></path></svg>',

    // Google Chrome
    chrome: '<svg width="100%" height="100%" version="1.1" viewbox="0 0 190 190" x="0px" y="0px"><circle fill="#FFF" cx="85.314" cy="85.713" r="83.805"/><path fill-opacity=".1" d="M138.644 100.95c0-29.454-23.877-53.331-53.33-53.331-29.454 0-53.331 23.877-53.331 53.331H47.22c0-21.039 17.055-38.094 38.093-38.094s38.093 17.055 38.093 38.094"/><circle fill-opacity=".1" cx="89.123" cy="96.379" r="28.951"/><linearGradient id="a" gradientUnits="userSpaceOnUse" x1="-149.309" y1="-72.211" x2="-149.309" y2="-71.45" gradientTransform="matrix(82 0 0 82 12328.615 5975.868)"><stop offset="0" stop-color="#81b4e0"/><stop offset="1" stop-color="#0c5a94"/></linearGradient><circle fill="url(#a)" cx="85.314" cy="85.712" r="31.236"/><linearGradient id="b" gradientUnits="userSpaceOnUse" x1="-114.66" y1="591.553" x2="-114.66" y2="660.884" gradientTransform="translate(202.64 -591.17)"><stop offset="0" stop-color="#f06b59"/><stop offset="1" stop-color="#df2227"/></linearGradient><path fill="url(#b)" d="M161.5 47.619C140.525 5.419 89.312-11.788 47.111 9.186a85.315 85.315 0 0 0-32.65 28.529l34.284 59.426c-6.313-20.068 4.837-41.456 24.905-47.77a38.128 38.128 0 0 1 10.902-1.752"/><linearGradient id="c" gradientUnits="userSpaceOnUse" x1="-181.879" y1="737.534" x2="-146.834" y2="679.634" gradientTransform="translate(202.64 -591.17)"><stop offset="0" stop-color="#388b41"/><stop offset="1" stop-color="#4cb749"/></linearGradient><path fill="url(#c)" d="M14.461 37.716c-26.24 39.145-15.78 92.148 23.363 118.39a85.33 85.33 0 0 0 40.633 14.175l35.809-60.948c-13.39 16.229-37.397 18.529-53.625 5.141a38.096 38.096 0 0 1-11.896-17.33"/><linearGradient id="d" gradientUnits="userSpaceOnUse" x1="-64.479" y1="743.693" x2="-101.81" y2="653.794" gradientTransform="translate(202.64 -591.17)"><stop offset="0" stop-color="#e4b022"/><stop offset=".3" stop-color="#fcd209"/></linearGradient><path fill="url(#d)" d="M78.457 170.28c46.991 3.552 87.965-31.662 91.519-78.653a85.312 85.312 0 0 0-8.477-44.007H84.552c21.036.097 38.014 17.23 37.917 38.269a38.099 38.099 0 0 1-8.205 23.443"/><linearGradient id="e" gradientUnits="userSpaceOnUse" x1="-170.276" y1="686.026" x2="-170.276" y2="625.078" gradientTransform="translate(202.64 -591.17)"><stop offset="0" stop-opacity=".15"/><stop offset=".3" stop-opacity=".06"/><stop offset="1" stop-opacity=".03"/></linearGradient><path fill="url(#e)" d="M14.461 37.716l34.284 59.426a38.093 38.093 0 0 1 1.523-25.904L15.984 35.43"/><linearGradient id="f" gradientUnits="userSpaceOnUse" x1="-86.149" y1="705.707" x2="-128.05" y2="748.37" gradientTransform="translate(202.64 -591.17)"><stop offset="0" stop-opacity=".15"/><stop offset=".3" stop-opacity=".06"/><stop offset="1" stop-opacity=".03"/></linearGradient><path fill="url(#f)" d="M78.457 170.28l35.809-60.948a38.105 38.105 0 0 1-22.095 12.951L76.933 170.28"/><linearGradient id="chrome-logo-gradient" gradientUnits="userSpaceOnUse" x1="-86.757" y1="717.981" x2="-80.662" y2="657.797" gradientTransform="translate(202.64 -591.17)"><stop offset="0" stop-opacity=".15"/><stop offset=".3" stop-opacity=".06"/><stop offset="1" stop-opacity=".03"/></linearGradient><path fill="url(#chrome-logo-gradient)" d="M161.5 47.619H84.552a38.094 38.094 0 0 1 29.712 14.476l48.759-12.189"/></svg>',
};

let SETTINGS,
    TRANSLATED = false,
    INITIAL_LOAD = true;
let SUPPORTED_LANGUAGES = ["bg","cs","da","de","el","es","fi","fr","hu","it","ja","ko","nl","no","pl","ro","ru","sk","sv","th","tr","vi"];

function RedoRuleElements(rules, ruleType, delimeter, scopes) {
    if(nullish(rules))
        return;

    delimeter ??= ',';
    scopes ??= 'all';

    rules = rules.split(delimeter).sort();

    if(scopes.equals('all'))
        scopes = 'channel user badge emote text regexp';
    scopes = scopes.split(' ');

    for(let rule of rules) {
        if(!rule?.length)
            continue;

        let E = document.createElement('button'),
            R = document.createElement('button');

        let ruleID = UUID.from(rule).value;

        let itemType;

        if(scopes.contains('channel') && /^\/[\w+\-]+/.test(rule)) {
            itemType = 'channel';
        } else if(scopes.contains('user') && /^@[\w+\-]+/.test(rule)) {
            itemType = 'user';
        } else if(scopes.contains('badge') && /^<[^>]+>/.test(rule)) {
            itemType = 'badge';
        } else if(scopes.contains('emote') && /^:[\w\-]+:$/.test(rule)) {
            itemType = 'emote';
        } else if(scopes.contains('text') && /^[\w]+$/.test(rule)) {
            itemType = 'text';
        } else if(scopes.contains('regexp')) {
            itemType ??= 'regexp';
        }

        itemType ??= 'text';

        if($.defined(`#${ ruleType }_rules [${ ruleType }-type="${ itemType }"i] [${ ruleType }-id="${ ruleID }"i]`))
            continue;

        // "Edit" button
        E.innerHTML = `<code fill>${ encodeHTML(rule) }</code>`;
        E.classList.add('edit');
        E.setAttribute(`${ ruleType }-id`, ruleID);

        E.onclick = event => {
            let { currentTarget } = event,
                { textContent } = currentTarget,
                input = $(`#${ ruleType }_rules-input`);

            input.value = [...input.value.split(delimeter), textContent].filter(v => v?.trim()?.length).join(delimeter);

            currentTarget.remove();
        };
        E.setAttribute('up-tooltip', `Edit rule`);
        E.setAttribute('tr-skip', true);
        E.append(R);

        // "Remove" button
        R.id = ruleID;
        R.innerHTML = Glyphs.modify('trash', { fill: 'white', height: '20px', width: '20px' });
        R.classList.add('remove');

        R.onclick = event => {
            let { currentTarget } = event,
                { id } = currentTarget;

            $(`[${ ruleType }-id="${ id }"]`)?.remove();

            event.stopPropagation();
        };
        R.setAttribute('up-tooltip', `Remove rule`);

        $(`#${ ruleType }_rules [${ ruleType }-type="${ itemType }"i]`).setAttribute('not-empty', true);
        $(`#${ ruleType }_rules [${ ruleType }-type="${ itemType }"i]`)?.append(E);
        $(`#${ ruleType }_rules-input`).value = "";
    }
}

function RedoTimeElements(schedules, scheduleType) {
    if(!schedules?.length)
        return;

    schedules = JSON.parse(schedules);

    for(let schedule of schedules) {
        let { days, time, duration, status } = schedule;

        // Add buttons per day
        if(defined(days))
            for(let day of days)
                CreateTimeElement(({ day, time, duration, status }), scheduleType);
        else
            CreateTimeElement(schedule, scheduleType);
    }
}

function CreateTimeElement(self, scheduleType) {
    let { day, time, duration, status } = self,
        scheduleID = UUID.from(self).value;

    if($.defined(`#${ scheduleType }_schedule [day="${ day }"][time="${ time }"]`))
        return;

    let E = document.createElement('button'),
        R = document.createElement('button');

    // "Edit" button
    E.innerHTML = `<code fill>${ encodeHTML(`${ ['\u{1f534}','\u{1f7e2}'][+parseBool(status)] } ${ time }:00 + ${ toTimeString(duration * 3_600_000, '?hours_h') }`) }</code>`;
    E.classList.add('edit');
    E.setAttribute(`${ scheduleType }-id`, scheduleID);

    for(let key in self)
        E.setAttribute(key, self[key]);

    E.onclick = event => {
        let { currentTarget } = event;

        let day = parseInt(currentTarget.getAttribute('day')),
            time = parseInt(currentTarget.getAttribute('time')),
            duration = parseInt(currentTarget.getAttribute('duration')),
            status = parseBool(currentTarget.getAttribute('status'));

        let date = new Date,
            dayOffset = (date.getDate() - (date.getDay() - day));

        dayOffset = (dayOffset > 0)?
            dayOffset:
        dayOffset + 7;

        let offset = new Date([DatePicker.months[date.getMonth()], dayOffset, date.getFullYear(), time].join(' '));

        new DatePicker(offset, status, time, duration).then(schedules => RedoTimeElements(JSON.stringify(schedules), scheduleType));

        currentTarget.remove();
    };
    E.setAttribute('up-tooltip', `Edit schedule`);
    E.setAttribute('tr-skip', true);
    E.append(R);

    // "Remove" button
    R.id = scheduleID;
    R.innerHTML = Glyphs.modify('trash', { fill: 'white', height: '20px', width: '20px' });
    R.classList.add('remove');

    R.onclick = event => {
        let { currentTarget } = event,
            { id } = currentTarget;

        $(`[${ scheduleType }-id="${ id }"]`)?.remove();

        event.stopPropagation();
    };
    R.setAttribute('up-tooltip', `Remove schedule`);

    // Add to parent container
    $(`#${ scheduleType }_schedule [day-of-week="${ day }"i]`)?.setAttribute('not-empty', true);
    $(`#${ scheduleType }_schedule [day-of-week="${ day }"i]`)?.append(E);
}

async function SaveSettings() {
    let { extractValue } = SaveSettings;

    let elements = $.all(usable_settings.map(name => '#' + name + ':not(:invalid)').join(', ')),
        using = elements.map(element => element.id);

    // Edit settings before exporting them (if needed)
    for(let id of using)
        switch(id) {
            case 'filter_rules': {
                let rules = [],
                    input = extractValue($('#filter_rules-input'));

                if(parseBool(input))
                    rules = input.split(',');

                for(let rule of $.all('#filter_rules code'))
                    rules.push(rule.textContent);
                rules = rules.isolate().filter(rule => rule.length);

                SETTINGS.filter_rules = rules.sort().join(',');

                RedoRuleElements(SETTINGS.filter_rules, 'filter');
            } break;

            case 'phrase_rules': {
                let rules = [],
                    input = extractValue($('#phrase_rules-input'));

                if(parseBool(input))
                    rules = input.split(',');

                for(let rule of $.all('#phrase_rules code'))
                    rules.push(rule.textContent);
                rules = rules.isolate().filter(rule => rule.length);

                SETTINGS.phrase_rules = rules.sort().join(',');

                RedoRuleElements(SETTINGS.phrase_rules, 'phrase');
            } break;

            case 'lurking_rules': {
                let rules = [],
                    input = extractValue($('#lurking_rules-input'));

                if(parseBool(input))
                    rules = input.split(';');

                for(let rule of $.all('#lurking_rules code'))
                    rules.push(rule.textContent);
                rules = rules.isolate().filter(rule => rule.length);

                SETTINGS.lurking_rules = rules.sort().join(';');

                RedoRuleElements(SETTINGS.lurking_rules, 'lurking', ';', 'channel badge text');
            } break;

            case 'away_mode_schedule': {
                let times = [];
                for(let button of $.all('#away_mode_schedule button[duration]')) {
                    let day = parseInt(button.getAttribute('day')),
                        time = parseInt(button.getAttribute('time')),
                        duration = parseInt(button.getAttribute('duration')),
                        status = parseBool(button.getAttribute('status'));

                    times.push({ day, time, duration, status });
                }

                let validTimes = [];
                for(let object of times) {
                    let { day, time, duration } = object;

                    if(false
                        || (day < 0 || day > 6)
                        || (time < 0 || time > 23)
                        || (duration < 1)
                    )
                        continue;

                    validTimes.push(object);
                }

                SETTINGS.away_mode_schedule = JSON.stringify(validTimes.isolate());

                RedoTimeElements(SETTINGS.away_mode_schedule, 'away_mode');
            } break;

            case 'away_mode__volume': {
                let volume = extractValue($('#away_mode__volume'));

                SETTINGS.away_mode__volume = parseFloat(volume) / 100;
            } break;

            case 'user_language_preference': {
                let preferred = extractValue($('#user_language_preference'));

                SETTINGS.user_language_preference = preferred.toLowerCase();
            } break;

            default:{
                SETTINGS[id] = extractValue($(`#${ id }`));
            } break;
        }

    return await Storage.set(SETTINGS);
}

Object.defineProperties(SaveSettings, {
    extractValue: {
        value: element => {
            return element[{
                'date': 'value',
                'text': 'value',
                'time': 'value',
                'radio': 'checked',
                'number': 'value',
                'checkbox': 'checked',
                'select-one': 'value',
            }[element.type]];
        },

        ...PRIVATE_OBJECT_CONFIGURATION
    },
});

async function LoadSettings(OVER_RIDE_SETTINGS = null) {
    const assignValue = LoadSettings.assignValue;

    let elements = $.all(usable_settings.map(name => '#' + name).join(', ')),
        using = elements.map(element => element.id);

    return await Storage.get(null, settings => {
        SETTINGS = OVER_RIDE_SETTINGS ?? settings;

        loading:
        for(let id of using) {
            let element = $(`#${ id }`);

            switch(id) {
                case 'filter_rules': {
                    let rules = SETTINGS[id];

                    RedoRuleElements(rules, 'filter');
                } break;

                case 'phrase_rules': {
                    let rules = SETTINGS[id];

                    RedoRuleElements(rules, 'phrase');
                } break;

                case 'lurking_rules': {
                    let rules = SETTINGS[id];

                    RedoRuleElements(rules, 'lurking', ';', 'channel badge text');
                } break;

                case 'away_mode_schedule': {
                    let times = SETTINGS[id];

                    RedoTimeElements(times, 'away_mode');
                } break;

                case 'away_mode__volume': {
                    let volume = SETTINGS[id];

                    assignValue(element, volume * 100);
                } break;

                case 'user_language_preference': {
                    let preferred = (null
                        ?? SETTINGS[id]
                        ?? (top.navigator?.userLanguage ?? top.navigator?.language ?? 'en').toLowerCase().split('-').reverse().pop()
                    );

                    assignValue(element, preferred);

                    if(TRANSLATED) continue loading;

                    // Translate(document.documentElement.lang = preferred.toLowerCase());
                } break;

                case 'simplify_chat_font': {
                    $(`#${ id }`).setAttribute('style', `font-family:${ SETTINGS[id] } !important`);

                    assignValue(element, SETTINGS[id]);
                } break;

                default: {
                    let selected = $('[selected]', element);

                    if(defined(selected))
                        selected.removeAttribute('selected');

                    assignValue(element, SETTINGS[id]);
                } break;
            }
        }
    });
}

Object.defineProperties(LoadSettings, {
    assignValue: {
        value: (element, value) => {
            if(nullish(value))
                return;

            return element[{
                'date': 'value',
                'text': 'value',
                'time': 'value',
                'radio': 'checked',
                'number': 'value',
                'checkbox': 'checked',
                'select-one': 'value',
            }[element.type]] = value || '';
        },

        ...PRIVATE_OBJECT_CONFIGURATION
    },
});

function depadName(string) {
    return string.replace(/(^|_)([a-z])/g, ($0, $1, $2, $$, $_) => ['',' '][+!!$1] + $2.toUpperCase()).replace(/_+/g, ' -');
}

/* Auto-making tooltips */
setInterval(() => {
    $.all('input[type="number"i]:is([min], [max]):not([tooled])')
        .map(input => {
            let parent = input.closest(':not(input)'),
                min = input.getAttribute('min') || input.getAttribute('value') || '0',
                max = input.getAttribute('max') || '&infin;';

            return ({ parent, min, max });
        })
        .map(({ parent, min, max }) => parent.setAttribute('top-tooltip', `${ min } &mdash; ${ max }`));
}, 250);

/* All of the "clickables" */

$.all('#whisper_audio_sound').map(element => element.onchange = async event => wait(100).then(() => $('#whisper_audio_sound-test')?.click()));

$.all('#whisper_audio_sound-test').map(button => button.onclick = async event => {
    let [selected] = $('#whisper_audio_sound').selectedOptions;
    let pathname = (/\b(568)$/.test(selected.value)? '/message-tones/': '/notification-sounds/') + selected.value;

    $('#sound-href').href = parseURL($('#sound-href').href).origin + pathname;

    let test_sound = furnish('audio#tt-test-sound', {
        style: 'display:none',

        innerHTML: ['mp3', 'ogg']
            .map(type => {
                let types = { mp3: 'mpeg' },
                    src = `${ location.origin }/aud/${ selected.value }.${ type }`;
                type = `audio/${ types[type] ?? type }`;

                return furnish('source', { src, type }).outerHTML;
            }).join('')
    });

    test_sound.play();
    test_sound.onended = event => test_sound.remove();
});

$.all('#user_language_preference').map(select => {
    let languages = SUPPORTED_LANGUAGES;

    listing:
    for(let language of languages) {
        let ISO = top.ISO_639_1[language];

        if(nullish(ISO))
            continue listing;

        let { name, code, dialect } = ISO,
            [latin, native, regional] = unescape(name).split('/', 3);

        select.append(furnish('option', { value: code, innerHTML: `${ native } (${ regional }) &mdash; ${ latin }`.replace(/\s*\(\s*(?:undefined|null)?\s*\)/i, '') }));
    }

    Storage.get({ user_language_preference }, ({ user_language_preference }) => {
        let lang = user_language_preference?.toLowerCase?.();

        $('option[selected]', select)?.removeAttribute?.('selected');
        $(`option[value="${ (select.value = lang) }"i]`, select)?.setAttribute('selected', true);
    });
});

$.all('#user_language_preference').map(select => select.onchange = async event => {
    let { currentTarget } = event,
        preferred = currentTarget.value;

    // Translate(document.documentElement.lang = preferred.toLowerCase());

    await Storage.set({ ...SETTINGS, user_language_preference: preferred });
});

$.all('#save, .save').map(element => element.onclick = async event => {
    let { currentTarget } = event;

    currentTarget.classList.add('spin');

    when.defined(() => {
        let invalid = $(usable_settings.map(name => '#' + name + ':invalid').join(', '));

        if(nullish(invalid))
            return true;

        let { top, left } = getOffset(invalid),
            valid = invalid.checkValidity();

        invalid.scrollTo({ top, left });

        return [,true][+valid];
    })
        .then(SaveSettings)
        .catch(error => {
            currentTarget.setAttribute('style', 'background-color:var(--red)');

            $warn(error);
        })
        .finally(() => {
            wait(1500).then(() => {
                currentTarget.removeAttribute('style');
                currentTarget.classList.remove('spin');
            });
        });
});

$.all('#help, .help').map(element => element.onclick = async event => {
    $('#accessibility').scrollIntoView();
});

function PostSyncStatus(message = '\u00A0', type = 'alert') {
    clearTimeout(clearSyncStatus.clearID);

    const syncStatus = $('#sync-status');
    syncStatus.setAttribute('style', $('#sync-status').getAttribute('style').replace(/;;[^]*$/, ';; opacity: 1'));
    syncStatus.textContent = '';
    syncStatus.append(
        furnish('span', { [`${ type }-text`]: '', textContent: message })
    );

    clearSyncStatus.clearID = setTimeout(clearSyncStatus, message?.split?.(/\s+/)?.length * 1_500);
}

Object.defineProperties(PostSyncStatus, {
    alert: { value: message => PostSyncStatus(message, 'alert'), ...PRIVATE_OBJECT_CONFIGURATION },
    error: { value: message => PostSyncStatus(message, 'error'), ...PRIVATE_OBJECT_CONFIGURATION },
    success: { value: message => PostSyncStatus(message, 'success'), ...PRIVATE_OBJECT_CONFIGURATION },
    warning: { value: message => PostSyncStatus(message, 'warning'), ...PRIVATE_OBJECT_CONFIGURATION },
});

function clearSyncStatus() {
    $('#sync-status').setAttribute('style', $('#sync-status').getAttribute('style').replace(/;;[^]*$/, ';; opacity: 0'));
}

clearSyncStatus.clearID = -1;

wait(1000).then(clearSyncStatus);

function Sym(string = '') {
    return string.replace(/([a-z\-]+)?_+([a-z\-]+)/gi, ($0, $1 = '', $2, $$, $_) => ($1[0]??'')+$2[0].toUpperCase());
}

$('#sync-settings--upload').onmouseup = async event => {
    const extractValue = SaveSettings.extractValue;
    let syncToken = $('#sync-token'),
        { currentTarget } = event;

    await SaveSettings()
        .then(async() => {
            PostSyncStatus('Uploading...');
            currentTarget.classList.add('spin');

            let CloudExport = { ...SETTINGS };

            for(let key in CloudExport)
                if(usable_settings.missing(key))
                    delete CloudExport[key];

            CloudExport.syncDate = new Date().toJSON();

            // Export to Sync servers
            chrome.storage.sync.set(CloudExport);

            let id = parseURL(getURL('')).host;

            if(compareVersions(`${ Manifest.version } < 5.32`)) {
                await fetchURL(`https://tinyurl.com/app/api/create`, {
                    // mode: 'cors',

                    method: 'POST',
                    body: JSON.stringify({
                        domain: 'tinyurl.com',
                        url: parseURL(`json://${ id }.settings.js/`)
                            .addSearch({ json: encodeURIComponent(JSON.stringify(CloudExport)) })
                            .href,

                        alias: '',
                        busy: true,
                        errors: { errors: {} },
                        successful: false,
                        tags: [],
                    }),
                })
                    .then(response => response.text())
                    .then(token => {
                        let { pathname } = parseURL(token);

                        if(!pathname.length)
                            throw `Unable to upload`;

                        return `Uploaded. Your Upload ID is ${ (syncToken.value = pathname.slice(1)).toUpperCase() }`;
                    })
                    .then(PostSyncStatus.success)
                    .then(SaveSettings)
                    .catch(PostSyncStatus.warning)
                    .finally(() => currentTarget.classList.remove('spin'));
            } else {
                let settings = new Map;
                for(let index = 0, value, place; index < usable_settings.length; ++index) {
                    let ID = usable_settings[index], element = $(`#${ ID }`);

                    if(nullish(element))
                        continue;

                    switch(ID) {
                        case 'filter_rules': {
                            let rules = [],
                                input = extractValue($('#filter_rules-input'));

                            if(parseBool(input))
                                rules = input.split(',');

                            for(let rule of $.all('#filter_rules code'))
                                rules.push(rule.textContent);
                            rules = rules.isolate().filter(rule => rule.length);

                            value = rules.sort().join(',');
                        } break;

                        case 'phrase_rules': {
                            let rules = [],
                                input = extractValue($('#phrase_rules-input'));

                            if(parseBool(input))
                                rules = input.split(',');

                            for(let rule of $.all('#phrase_rules code'))
                                rules.push(rule.textContent);
                            rules = rules.isolate().filter(rule => rule.length);

                            value = rules.sort().join(',');
                        } break;

                        case 'lurking_rules': {
                            let rules = [],
                                input = extractValue($('#lurking_rules-input'));

                            if(parseBool(input))
                                rules = input.split(';');

                            for(let rule of $.all('#lurking_rules code'))
                                rules.push(rule.textContent);
                            rules = rules.isolate().filter(rule => rule.length);

                            value = rules.sort().join(';');
                        } break;

                        case 'away_mode_schedule': {
                            let times = [];
                            for(let button of $.all('#away_mode_schedule button[duration]')) {
                                let day = parseInt(button.getAttribute('day')),
                                    time = parseInt(button.getAttribute('time')),
                                    duration = parseInt(button.getAttribute('duration')),
                                    status = parseBool(button.getAttribute('status'));

                                times.push({ day, time, duration, status });
                            }

                            let validTimes = [];
                            for(let object of times) {
                                let { day, time, duration } = object;

                                if(false
                                    || (day < 0 || day > 6)
                                    || (time < 0 || time > 23)
                                    || (duration < 1)
                                )
                                    continue;

                                validTimes.push(object);
                            }

                            value = JSON.stringify(validTimes.isolate());
                        } break;

                        case 'away_mode__volume': {
                            let volume = extractValue($('#away_mode__volume'));

                            value = parseFloat(volume) / 100;
                        } break;

                        case 'user_language_preference': {
                            let preferred = extractValue($('#user_language_preference'));

                            value = preferred.toLowerCase();
                        } break;

                        default: {
                            if(nullish(element)) {
                                settings.set(ID, 'X');
                                continue;
                            }

                            value = SaveSettings.extractValue(element);
                            place = element.options?.selectedIndex;
                        } break;
                    }

                    let [...id] = ID;
                    ID = Sym(ID);

                    while(settings.has(ID))
                        ID += id.shift();

                    if(defined(place))
                        settings.set(ID, `!${ place }`);
                    else
                        settings.set(ID,
                            (nullish(value))?
                                '_':
                            (value === false)?
                                'F':
                            (value === true)?
                                'T':
                            (+value == value)?
                                value:
                            (value.length)?
                                `**${ value }**`:
                            'X'
                        );
                }

                let json = encodeURIComponent([...settings].map(([key, value]) => `${ key }(${ value }`).join(')') + ')');

                let url = parseURL(`https://is.gd/create.php`)
                    .addSearch({
                        format: 'json',
                        url: encodeURIComponent(
                            parseURL(`https://${ id }.settings.js/v2`)
                                .addSearch({ json })
                                .href
                        )
                    });

                await fetchURL(url.href)
                    .then(response => response.json())
                    .then(({ shorturl, errorcode, errormessage }) => {
                        if(parseInt(errorcode) > 0)
                            throw `Unable to upload. ${ errormessage }`;

                        return `Uploaded. Your Upload ID is ${ (syncToken.value = parseURL(shorturl).pathname.slice(1)) }`;
                    })
                    .then(PostSyncStatus.success)
                    .then(SaveSettings)
                    .catch(PostSyncStatus.warning)
                    .finally(() => currentTarget.classList.remove('spin'));
            }
        })
        .catch(PostSyncStatus.warning);
};

$('#sync-settings--download').onmouseup = async event => {
    const assignValue = LoadSettings.assignValue;
    let syncToken = $('#sync-token').value,
        { currentTarget } = event;

    if((syncToken?.replace(/\W+/g, '')?.length | 0) < 6)
        return PostSyncStatus.warning('Please use a valid Upload ID');

    PostSyncStatus('Downloading...');
    currentTarget.classList.add('spin');

    try {
        if(compareVersions(`${ Manifest.version } < 5.32`))
            throw 'ID-v2 not supported';

        await fetchURL(`https://is.gd/forward.php?format=json&shorturl=${ syncToken }`)
            .then(response => response.json())
            .catch(PostSyncStatus.warning)
            .then(({ url, errorcode, errormessage }) => {
                if(!url?.length) {
                    if(errorcode == 1)
                        throw '';
                    if(errorcode > 1)
                        throw `Invalid Upload ID "${ syncToken }"`;
                }

                let data = new Map;
                try {
                    let raw = decodeURIComponent(parseURL(url).searchParameters.json);
                    let mode = 'get-key', key = '', val = '', thread = '';

                    parsing: for(let char of raw)
                        switch(mode) {
                            case 'get-key': {
                                if(char == '(') {
                                    mode = 'get-val';

                                    thread = '';
                                    continue parsing;
                                }

                                key += char;
                            } break;

                            case 'get-val': {
                                if(char == '*') thread += char;

                                if(thread == '**') {
                                    mode = 'get-str';

                                    thread = '';
                                    continue parsing;
                                } else if(thread.length > 2) {
                                    thread = thread.substr(1, 2);
                                }

                                if(char == ')') {
                                    mode = 'get-key';

                                    let [...k] = key;
                                    while(data.has(key))
                                        key += k.shift();

                                    data.set(key, val);

                                    key = '';
                                    val = '';
                                    thread = '';
                                    continue parsing;
                                }

                                val += char;
                            } break;

                            case 'get-str': {
                                if(thread == '*' && ['*', ')'].missing(char)) thread = '';
                                if(char == '*') thread += char;
                                if(char == ')') thread += char;

                                if(thread == '**)') {
                                    mode = 'get-key';

                                    let [...k] = key;
                                    while(data.has(key))
                                        key += k.shift();

                                    data.set(key, val.slice(1, -2));

                                    key = '';
                                    val = '';
                                    thread = '';
                                    continue parsing;
                                } else if(thread.length > 3) {
                                    thread = thread.substr(1, 3);
                                }

                                val += char;
                            } break;
                        };

                    // $log('Raw data:', { url, raw, data });

                    let parsed = {};

                    loading: for(let index = 0; index < usable_settings.length; ++index) {
                        let id = usable_settings[index],
                            ID = Sym(id),
                            element = $(`#${ id }:not([data-rest-id])`);

                        if(nullish(element) || !data.has(ID))
                            continue;
                        element.dataset.restId = ID;

                        let value = data.get(ID);

                        parsed[ID] = value;

                        switch(id) {
                            case 'filter_rules': {
                                RedoRuleElements(value, 'filter');
                            } break;

                            case 'phrase_rules': {
                                RedoRuleElements(value, 'phrase');
                            } break;

                            case 'lurking_rules': {
                                RedoRuleElements(value, 'lurking', ';', 'channel badge text');
                            } break;

                            case 'away_mode_schedule': {
                                RedoTimeElements(value, 'away_mode');
                            } break;

                            case 'away_mode__volume': {
                                assignValue(element, value * 100);
                            } break;

                            case 'user_language_preference': {
                                value ||= (top.navigator?.userLanguage ?? top.navigator?.language ?? 'en').toLowerCase().split('-').reverse().pop();

                                assignValue(element, value);

                                if(TRANSLATED) continue loading;

                                // Translate(document.documentElement.lang = value.toLowerCase());
                            } break;

                            case 'simplify_chat_font': {
                                $(`#${ id }`).setAttribute('style', `font-family:${ value } !important`);

                                assignValue(element, value);
                            } break;

                            default: {
                                if(/^!(\d+)/.test(value) && element.options?.length) {
                                    let selected = value.replace('!', '');

                                    assignValue(element, element.options[selected].value);
                                } else if('TF_X'.contains(value) && value?.length) {
                                    let library = { T: true, F: false, _: null, X: '' };

                                    assignValue(element, library[value]);
                                } else {
                                    assignValue(element, value);
                                }
                            } break;
                        }
                    }

                    $.all('[data-rest-id]').map(e => { delete e.dataset.restId });

                    // $log('Parsed data:', parsed);
                } catch(error) {
                    throw error;
                }

                return data;
            })
            .then(async settings => {
                await LoadSettings({ ...settings, 'sync-token': syncToken })
                    .then(() => {
                        let messages = ['Downloaded. Ready to save'],
                            uploadAge = +new Date() - +new Date(settings.syncDate);

                        if(uploadAge > 30 * 24 * 60 * 60 * 1000) {
                            messages.push(`This upload is ${ toTimeString(uploadAge, '~days days') } old`);

                            $log('These settings were uploaded at', new Date(settings.syncDate), settings);
                        }

                        PostSyncStatus.success(messages.join('. '));
                    })
                    .catch(PostSyncStatus.warning);
            })
            .catch(error => {
                if(error.length < 1)
                    throw 'Non-existent';
                PostSyncStatus.warning(error);
            });
    } catch(error) {
        await fetchURL(`https://preview.tinyurl.com/${ syncToken }`/*, { mode: 'cors' } */)
            .then(response => response.text())
            .catch(PostSyncStatus.warning)
            .then(html => {
                let parser = new DOMParser;
                let doc = parser.parseFromString(html, 'text/html');

                return doc?.documentElement?.getElementByText('json://');
            })
            .then(element => {
                let url = element?.textContent,
                    data;

                if(!url?.length)
                    throw `Invalid Upload ID "${ syncToken.toUpperCase() }"`;

                try {
                    data = JSON.parse(unescape(atob(decodeURIComponent(parseURL(url).searchParameters.json))));
                } catch(error) {
                    throw error;
                }

                return data;
            })
            .then(async settings => {
                await LoadSettings({ ...settings, 'sync-token': syncToken })
                    .then(() => {
                        let messages = ['Downloaded. Ready to save'],
                            uploadAge = +new Date() - +new Date(settings.syncDate);

                        if(uploadAge > 30 * 24 * 60 * 60 * 1000) {
                            messages.push(`This upload is ${ toTimeString(uploadAge, '~days days') } old`);

                            $log('These settings were uploaded at', new Date(settings.syncDate), settings);
                        }

                        PostSyncStatus.success(messages.join('. '));
                    })
                    .catch(PostSyncStatus.warning);
            })
            .catch(PostSyncStatus.warning);
    } finally {
        currentTarget.classList.remove('spin');
    }
};

$('#sync-settings--share').onmousedown = async event => {
    let syncToken = $('#sync-token').value,
        { currentTarget } = event;

    if(!syncToken?.length)
        return PostSyncStatus.warning('Nothing to copy');

    await navigator.clipboard.writeText(syncToken)
        .then(() => PostSyncStatus.success('Copied to clipboard'))
        .catch(PostSyncStatus.warning);
};

$('#sync-settings--upload-json-input').onchange = async event => {
    const assignValue = LoadSettings.assignValue;
    const { currentTarget } = event;
    const { files } = currentTarget;

    PostSyncStatus('Reading file...');
    currentTarget.nextElementSibling.classList.add('spin');

    if(files.length != 1)
        return PostSyncStatus(`A single JSON file must be selected!`);

    const [file] = files;

    file.text().then(async json => {
        const data = JSON.parse(json);

        reading: for(let index = 0; index < usable_settings.length; ++index) {
            let ID = usable_settings[index],
                element = $(`#${ ID }:not([data-rest-id])`);

            if(nullish(element))
                continue;
            element.dataset.restId = ID;

            let value = data[ID];

            switch(ID) {
                case 'filter_rules': {
                    RedoRuleElements(value, 'filter');
                } break;

                case 'phrase_rules': {
                    RedoRuleElements(value, 'phrase');
                } break;

                case 'lurking_rules': {
                    RedoRuleElements(value, 'lurking', ';', 'channel badge text');
                } break;

                case 'away_mode_schedule': {
                    RedoTimeElements(value, 'away_mode');
                } break;

                case 'away_mode__volume': {
                    assignValue(element, value * 100);
                } break;

                case 'user_language_preference': {
                    value ||= (top.navigator?.userLanguage ?? top.navigator?.language ?? 'en').toLowerCase().split('-').reverse().pop();

                    assignValue(element, value);

                    if(TRANSLATED) continue reading;

                    // Translate(document.documentElement.lang = value.toLowerCase());
                } break;

                case 'simplify_chat_font': {
                    $(`#${ ID }`).setAttribute('style', `font-family:${ value } !important`);

                    assignValue(element, value);
                } break;

                default: {
                    if(/^!(\d+)/.test(value) && element.options?.length) {
                        let selected = value.replace('!', '');

                        assignValue(element, element.options[selected].value);
                    } else if('TF_X'.contains(value) && value?.length) {
                        let library = { T: true, F: false, _: null, X: '' };

                        assignValue(element, library[value]);
                    } else {
                        assignValue(element, value);
                    }
                } break;
            }
        }

        $.all('[data-rest-id]').map(e => { delete e.dataset.restId });

        // Live Reminders join the ones already kept; each Twitch tab merges them in on its next load (see `Cache.load`)
        if(data.LiveReminders__backup && typeof data.LiveReminders__backup == 'object') {
            let { LiveReminders__backup = {} } = await Storage.get('LiveReminders__backup') ?? {};
            let merged = { ...LiveReminders__backup, ...data.LiveReminders__backup };

            await Storage.set({ LiveReminders__backup: merged, LIVE_REMINDERS: Object.keys(merged) });
        }

        // SaveSettings() skips fields whose value fails the field's own checks (range, step, pattern)
        let skipped = Object.keys(data).filter(id => $(`#${ id }:invalid`)).map(depadName);

        await SaveSettings();

        PostSyncStatus(`Restored and saved "${ file.name }".${ skipped.length? ` Not saved (invalid values): ${ skipped.join(', ') }.`: '' }`);
    }).catch(e => {
        $warn(e);
        PostSyncStatus(`Failed to restore "${ file.name }": ${ e?.message ?? e }`);
    }).finally(() => {
        currentTarget.nextElementSibling.classList.remove('spin');
    });
};

$('#sync-settings--download-json').onmouseup = async event => {
    const extractValue = SaveSettings.extractValue;
    const { currentTarget } = event;

    PostSyncStatus('Capturing settings...');
    currentTarget.classList.add('spin');

    let settings = {};
    for(let index = 0, value, place; index < usable_settings.length; ++index) {
        let ID = usable_settings[index], element = $(`#${ ID }`);

        if(nullish(element))
            continue;

        switch(ID) {
            case 'filter_rules': {
                let rules = [],
                    input = extractValue($('#filter_rules-input'));

                if(parseBool(input))
                    rules = input.split(',');

                for(let rule of $.all('#filter_rules code'))
                    rules.push(rule.textContent);
                rules = rules.isolate().filter(rule => rule.length);

                value = rules.sort().join(',');
            } break;

            case 'phrase_rules': {
                let rules = [],
                    input = extractValue($('#phrase_rules-input'));

                if(parseBool(input))
                    rules = input.split(',');

                for(let rule of $.all('#phrase_rules code'))
                    rules.push(rule.textContent);
                rules = rules.isolate().filter(rule => rule.length);

                value = rules.sort().join(',');
            } break;

            case 'lurking_rules': {
                let rules = [],
                    input = extractValue($('#lurking_rules-input'));

                if(parseBool(input))
                    rules = input.split(';');

                for(let rule of $.all('#lurking_rules code'))
                    rules.push(rule.textContent);
                rules = rules.isolate().filter(rule => rule.length);

                value = rules.sort().join(';');
            } break;

            case 'away_mode_schedule': {
                let times = [];
                for(let button of $.all('#away_mode_schedule button[duration]')) {
                    let day = parseInt(button.getAttribute('day')),
                        time = parseInt(button.getAttribute('time')),
                        duration = parseInt(button.getAttribute('duration')),
                        status = parseBool(button.getAttribute('status'));

                    times.push({ day, time, duration, status });
                }

                let validTimes = [];
                for(let object of times) {
                    let { day, time, duration } = object;

                    if(false
                        || (day < 0 || day > 6)
                        || (time < 0 || time > 23)
                        || (duration < 1)
                    )
                        continue;

                    validTimes.push(object);
                }

                value = JSON.stringify(validTimes.isolate());
            } break;

            case 'away_mode__volume': {
                let volume = extractValue($('#away_mode__volume'));

                value = parseFloat(volume) / 100;
            } break;

            case 'user_language_preference': {
                let preferred = extractValue($('#user_language_preference'));

                value = preferred.toLowerCase();
            } break;

            default: {
                if(nullish(element)) {
                    settings.set(ID, 'X');
                    continue;
                }

                value = SaveSettings.extractValue(element);
                place = element.options?.selectedIndex;
            } break;
        }

        settings[ID] = value;
    }

    // Live Reminders aren't a form field: their copy in the extension's storage goes along (see `Cache.save`)
    let { LiveReminders__backup } = await Storage.get('LiveReminders__backup') ?? {};

    if(LiveReminders__backup && typeof LiveReminders__backup == 'object')
        settings.LiveReminders__backup = LiveReminders__backup;

    try {
        PostSyncStatus('Making file...');

        // URI-encoded, not `btoa`: that throws on any character outside Latin-1 (e.g. a rule in another script)
        const j = JSON.stringify(settings);
        const a = furnish('a', {
            download: `TTV Settings.json`,
            href: `data:application/json;charset=utf-8,${ encodeURIComponent(j) }`,
        }, `Download Settings`);

        document.head.appendChild(a);
        a.click();
    } catch(e) {
        $warn(e);
        PostSyncStatus.error(`Failed to create JSON file. See the console for more information.`);
    } finally {
        currentTarget.classList.remove('spin');
    }
};

/* Adding new schedules */
$('#add-time').onmouseup = event => new DatePicker().then(schedules => RedoTimeElements(JSON.stringify(schedules), 'away_mode'));

$('#simplify_chat_font').onchange = event => event.target.setAttribute('style', `font-family:${ event.target.value } !important`);

// $('#version').setAttribute('version', Manifest.version);

/* Eveyting else... */
// Glyphs
$.all('[glyph]').map(element => {
    let glyph = element.getAttribute('glyph');

    glyph = Glyphs[glyph];

    element.innerHTML = glyph;

    glyph = $('svg', element);

    if(glyph)
        glyph.setAttribute('style', 'height: inherit; width: inherit; vertical-align: text-bottom');
});

// Getting the version information
let FETCHED_DATA = { wasFetched: false };

(async function(installedFromWebstore) {
    let properties = {
        context: {
            id: UUID.from(Manifest.version, true)
                .toStamp()
                .split(/(.{4})/)
                .filter(s => !!s.length)
                .join('-')
                .toUpperCase(),
        },
        origin: {
            github: !installedFromWebstore,
            chrome: installedFromWebstore,
        },
        version: {
            installed: Manifest.version,
            github: 'Learn more',
            chrome: 'Learn more',
        },
        Glyphs,
    };

    await Storage.get(['buildVersion', 'chromeVersion', 'githubVersion', 'versionRetrivalDate'], async({ buildVersion, chromeVersion, githubVersion, versionRetrivalDate }) => {
        buildVersion ??= properties.version.installed;
        versionRetrivalDate ||= 0;

        // Only refresh if the data is older than 1h
        // The data has expired →
        __FetchingUpdates__:
        if((FETCHED_DATA.wasFetched === false) && (versionRetrivalDate + 3_600_000) < +new Date) {
            let githubURL = 'https://api.github.com/repos/ephellon/twitch-tools/releases/latest';

            await fetchURL(githubURL)
                .then(response => {
                    if(FETCHED_DATA.wasFetched)
                        throw 'Data was already fetched';

                    return response.json();
                })
                .then(metadata => {
                    $log({ ['GitHub']: metadata });

                    return properties.version.github = metadata.tag_name;
                })
                .then(version => Storage.set({ githubVersion: version }))
                .catch(async error => {
                    await Storage.get(['githubVersion'], ({ githubVersion }) => {
                        if(defined(githubVersion))
                            properties.version.github = githubVersion;
                    });
                })
                .finally(() => {
                    let githubUpdateAvailable = compareVersions(`${ properties.version.installed } < ${ properties.version.github }`);

                    FETCHED_DATA = { ...FETCHED_DATA, ...properties };
                    Storage.set({ githubUpdateAvailable });

                    // Only applies to versions installed from the Chrome Web Store
                    __ChromeOnly__:
                    if(installedFromWebstore)
                        Storage.set({ chromeUpdateAvailable: githubUpdateAvailable });
                });

            // GitHub-only logic - get Chrome version information

            if(FETCHED_DATA.wasFetched === false) {
                FETCHED_DATA.wasFetched = true;
                versionRetrivalDate = +new Date;

                Storage.set({ versionRetrivalDate });
            }
        }
        // The data hasn't expired yet
        else {
            properties.version.github = githubVersion ?? properties.version.github;
            properties.version.chrome = chromeVersion ?? properties.version.chrome;
        }

        // Set the build number, if applicable
        DisplayBuild: {
            let [version, build] = buildVersion.split('#');

            build |= 0;

            if(build > 0) {
                properties.version.installed += (compareVersions(`${ properties.version.installed } > ${ properties.version.github }`)? ` build ${ build }`: '');
                properties.context.id = UUID.from(properties.version.installed, true)
                    .toStamp()
                    .split(/(.{4})/)
                    .filter(s => !!s.length)
                    .join('-')
                    .toUpperCase();
            }
        }

        // Modify all [set] elements
        $.all('[set]').map(async(element) => {
            properties.this = Object.fromEntries([...element.attributes, { name: 'innerHTML', value: element.innerHTML }, { name: 'innerText', value: element.innerText }, { name: 'textContent', value: element.textContent }].map(({ name, value }) => [name, value]));

            // Continue with the data...
            let expressions = element.getAttribute('set').split(/(?<!&#?\w+);/);
            let directProperties = ['innerHTML', 'innerText', 'textContent'];

            for(let expression of expressions) {
                // Literal (x=y) - Sets attribute to right-hand
                if(/^([\w\-]+)=/.test(expression)) {
                    let [attribute, property] = expression.split('=', 2),
                        value;

                    property = property.split('.');

                    // Traverse the property path...
                    for(value = properties; property.length;) {
                        let [key] = property.splice(0, 1);

                        value = value[key];
                    }

                    if(directProperties.contains(attribute))
                        element[attribute] = value;
                    else
                        element.setAttribute(attribute, value);
                }
                // Metaphorical (x:y) - Sets attribute to parsed right-hand
                else if(/^([\w\-]+):/.test(expression)) {
                    let [attribute, property] = expression.split(':', 2),
                        value = property.replace(/(\w+\.\w+(?:[\.\w])?)/g, ($0, $1, $$, $_) => {
                            let prop = $1.split('.'),
                                val;

                            // Traverse the property path...
                            for(val = properties; prop.length;) {
                                let [key] = prop.splice(0, 1);

                                val = val[key];
                            }

                            return val;
                        });

                        if(directProperties.contains(attribute))
                            element[attribute] = value;
                        else
                            element.setAttribute(attribute, value);
                }
                // Symbolic (x→y) - Sets attribute to parsed, unescaped right-hand
                else if(/^([\w\-]+)(?:->|→)/.test(expression)) {
                    let [attribute, property] = expression.split(/(?:->|→)/, 2),
                        // \object.property::type@base?pad
                        // \object.property::type@parse-base:stringify-base?pad
                        value = property.replace(/\\(\w+\.\w+(?:[\.\w]+)?)(?:::(\w+)(?:@(\w+))?(?::(\w+))?(?:\?(\d+)))?/g, ($0, $1, $2, $3, $4, $5, $$, $_) => {
                            let prop = $1.split('.'),
                                val;

                            // Traverse the property path...
                            for(val = properties; prop.length;) {
                                let [key] = prop.splice(0, 1);

                                val = val[key];
                            }

                            // Coerce to type...
                            switch($2 = $2?.toLowerCase()) {
                                case 'short':
                                case 'ushort':
                                case 'int':
                                case 'uint':
                                case 'long':
                                case 'ulong':
                                case 'float':
                                case 'ufloat':
                                case 'double':
                                case 'udouble':
                                case 'number':
                                case 'bigint':
                                {
                                    let u = $2.startsWith('u'),
                                        r = parseInt($3 || 10),
                                        R = parseInt($4 || r),
                                        t = parseInt($5 || 1);
                                    val = parseFloat(val.replace(/[^a-z\d\.]+/ig, '').split('.').map(n => parseInt(n, r)).join('.'));

                                    // 16b
                                    if($2.endsWith('short'))
                                        val = val.clamp(-(2**(15* +!u)), 2**(15+ +!u)).ceil();

                                    // 32b
                                    if($2.endsWith('int'))
                                        if($2.startsWith('big'))
                                            val = BigInt(val.ceil());
                                        else
                                            val = val.clamp(-(2**(31* +!u)), 2**(31+ +!u)).ceil();
                                    if($2.endsWith('float'))
                                        val = val.clamp(-(2**(31* +!u)), 2**(31+ +!u));

                                    // 64b
                                    if($2.endsWith('long'))
                                        val = val.clamp(-(2**(63* +!u)), 2**(63+ +!u)).ceil();
                                    if($2.endsWith('double'))
                                        val = val.clamp(-(2**(63* +!u)), 2**(63+ +!u));

                                    val = val.toString(R).padStart(t, '0');
                                } break;
                            }

                            return val;
                        });

                        if(directProperties.contains(attribute))
                            element[attribute] = value;
                        else
                            element.setAttribute(attribute, value);
                }
            }
        });
    });
})(location.host.equals("fcfodihfdbiiogppbnhabkigcdhkhdjd"));

// All anchors with the [continue-search] attribute
$.all('a[continue-search]').map(a => {
    let parameters = [];

    for(let target of [top.location, a]) {
        let { searchParameters } = parseURL(target.href);

        for(let parameter in searchParameters)
            parameters.push(`${ parameter }=${ searchParameters[parameter] }`);
    }

    if(parameters.length < 1)
        return;

    a.href = a.href.replace(/\?[^$]*$/, '?' + parameters.join('&'));
});

// All anchors without a target
$.all('a:not([target])').map(a => a.target = '_blank');

// All "new" features for this version
Cache.load(['ignoreNew'], ({ ignoreNew }) => {
    let { version } = Manifest;
    let brandNewFragments = [];

    $.all('[new]').map(element => {
        let conception = element.getAttribute('new');
        let title = $('.title', element)?.textContent?.trim();

        if(compareVersions(`${ ignoreNew } ≥ ${ conception }`))
            element.removeAttribute('new');
        else if(defined(title))
            brandNewFragments.push(
                furnish(`a[href="#${ (element.id = `new-feature__${ brandNewFragments.length + 1 }`) }"]`)
                    .text(title)
                    .html()
            );
    });

    let { length } = brandNewFragments;
    if(length > 0)
        alert.silent(`<div visible controller title="There ${ length > 1? 'are': 'is' } ${ length } new ${ 'feature'.pluralSuffix(length) }!">${ brandNewFragments.join('<br>') }</div>`)
            .then(ok => Cache.save({ ignoreNew: version }));
});

// Any keys that need "translating"
$.all('[id^="key:"i]').map(element => element.textContent = GetMacro(element.textContent));

// Get the supported video types here...
$.all('#video_clips__file_type option').filter(o => !MediaRecorder.isTypeSupported(`video/${ o.value }`)).map(o => o.remove());

// Handle any fixable units
setInterval(() => {
    $.all('[fix-unit]').map(element => {
        let type = element.attr.fixUnit;
        let onchange;

        switch(type[0].toLowerCase()) {
            case 'd':
            case 'h':
            case 'm':
            case 's': {
                onchange = function(event) {
                    let self = event.currentTarget;
                    let [days, hours, minutes, seconds] = toTimeString(parseTime(self.value, type), '~days|~hour|~minute|~second').split('|').map(parseFloat);

                    if(days > 0) {
                        self.closest('[fix-unit]').attr.fixedValue = `${ days }d`;
                    } else if(hours > 0) {
                        self.closest('[fix-unit]').attr.fixedValue = `${ hours }hr`;
                    } else if(minutes > 0) {
                        self.closest('[fix-unit]').attr.fixedValue = `${ minutes }min`;
                    } else if(seconds > 0) {
                        self.closest('[fix-unit]').attr.fixedValue = `${ seconds }sec`;
                    }
                };
            } break;

            default: {
                onchange = function(event) {
                    let self = event.currentTarget;
                    let value = self.value;

                    if(!isNaN(parseInt(value)))
                        value = parseInt(value).suffix('', 1);
                    else if(!isNaN(parseValue(value)))
                        value = parseValue(value).suffix('', 1);

                    self.closest('[fix-unit]').attr.fixedValue = value;
                };
            } break;
        }

        $.all('input', element).map(input => {
            input.addEventListener('keyup', onchange);
            input.addEventListener('change', onchange);
            wait(1000, input).then(input => onchange({ currentTarget: input }));
        });
    });
}, 100);

// Search for a setting...
$.body.onkeydown = event => {
    if(!event.altKey && event.ctrlKey && !event.metaKey && event.key.equals('f')) {
        event.preventDefault();

        let y = $.body.scrollTop;

        $('#search').focus();

        $.body.scrollTo({ top: y, behavior: 'instant' });
    }
};

$.all('#search').map(input => {
    input.onfocus = event => {
        event.preventDefault();

        $('#search-container').dataset.focus = true;
        $('#search-results').dataset.empty = !parseBool(event.currentTarget.value.length);
    };

    input.onblur = event => {
        wait(100).then(() => {
            $('#search-results').dataset.empty = !parseBool($('#search').value.length);
        });
    };

    input.onkeydown = async event => {
        let { currentTarget, key, altKey, ctrlKey, metaKey, shiftKey } = event;

        if(altKey || ctrlKey || metaKey)
            return;

        let ignoredKeys = 'alt control meta opt+ shift +lock tab f+ arrow+ +menu ins+ page+ home end media+ audio+'.split(' ').map(AsteriskFn);

        if(ignoredKeys.find(regexp => regexp.test(key)))
            return;

        event.preventDefault();

        switch(key.toLowerCase()) {
            case 'escape': {
                currentTarget.blur();

                return $('#search-container').dataset.focus = false;
            } break;

            case 'backspace': {
                let { value, selectionStart, selectionEnd } = currentTarget;

                selectionStart += (selectionStart != selectionEnd);

                currentTarget.value = value.substring(0, --selectionStart) + value.substring(selectionEnd, value.length);

                currentTarget.selectionStart = currentTarget.selectionEnd = selectionStart;
            } break;

            case 'delete': {
                let { value, selectionStart, selectionEnd } = currentTarget;

                selectionEnd += (selectionStart != selectionEnd);

                currentTarget.value = value.substring(0, selectionStart) + value.substring(++selectionEnd, value.length);

                currentTarget.selectionStart = currentTarget.selectionEnd = selectionStart;
            } break;

            case 'enter': {
                $('#search-results [data-result="true"i]').dispatchEvent(new MouseEvent('mouseup'));
            } break;

            default: {
                let { value, selectionStart, selectionEnd } = currentTarget;

                currentTarget.value = value.substring(0, selectionStart) + key + value.substring(selectionEnd, value.length);

                currentTarget.selectionStart = currentTarget.selectionEnd = ++selectionStart;
            }
        }

        let query = currentTarget.value || '',
            last = currentTarget.dataset.last = query || '',
            output = $('#search-results');

        output.innerHTML = '';

        if(output.dataset.empty = query.length < 3)
            return;

        let exact = $.body.getAllElementsByText(query).slice(0, 10).map(result => result.closest('section, [opt]')?.querySelector('.title'));
        let partial = $.body.getAllElementsByText(RegExp(
            query.replace(/(\W)/g, '\\$1').replace(/[a-z]/g, ($0, $$, $_) => ({
                'q': '[12qwas]',
                'w': '[123qweasd]',
                'e': '[234wersdf]',
                'r': '[345ertdfg]',
                't': '[456rtyfgh]',
                'y': '[567tyughj]',
                'u': '[678yuihjk]',
                'i': '[789uiojkl]',
                'o': '[890iopkl;]',
                'p': '[90\\-op\\[kl;]',
                'a': '[qwaszx]',
                's': '[qweasdzxc]',
                'd': '[wersdfxcv]',
                'f': '[ertdfgcvb]',
                'g': '[rtyfghvbn]',
                'h': '[tyughjbnm]',
                'j': '[yuihjknm,]',
                'k': '[uiojklm,\\.]',
                'l': '[iopkl;,\\./]',
                'z': '[aszx]',
                'x': '[asdzxc]',
                'c': '[sdfxcv ]',
                'v': '[dfgcvb ]',
                'b': '[fghvbn ]',
                'n': '[ghjbnm ]',
                'm': '[hjknm, ]',
            })[$0.toLowerCase().normalize('NFKD')])
        , 'i')).slice(0, 10).map(result => result.closest('section, [opt]')?.querySelector('.title'));
        let synonymous = $.all('article')
            .map(element => [...element.childNodes].filter(node => node.nodeName.equals('#comment')))
            .flat()
            .filter(comment => comment.textContent.toLowerCase().contains(query.toLowerCase()))
            .filter(defined)
            .map(comment => comment.nextElementSibling);
        let attributions = (
            /^[\w-]{3,}$/.test(query)?
                $.all(`[${ query }]`).map(e => ($('[tr-id]', e) ?? e)?.closest('[tr-id]')).filter(defined):
            []
        );

        let results = [...exact, ...partial, ...synonymous, ...attributions]
            .filter(defined)
            .filter(element => !element.hasAttribute('save'))
            .isolate();

        for(let result of results)
            output.innerHTML += result.outerHTML;

        for(let child of output.children) {
            'beta dead new soon'.split(' ').map(attr => child.removeAttribute(attr));

            $.all('[id]', child).map(e => (e.dataset.id = e.id) && e.removeAttribute('id'));
            $.all('details summary ~ *', child).map(e => e.remove());

            child.dataset.id = child.id;
            child.removeAttribute('id');

            if(child.dataset.result = (child.classList.contains('title')))
                child.onmouseup = ({ currentTarget }) => {
                    $(`article :is([id="${ currentTarget.dataset.id }"i], [tr-id="${ currentTarget.getAttribute('tr-id') }"i])`)
                        .scrollIntoView();

                    $('#search-container').dataset.focus = false;
                };
            else
                for(let fauxSetting of $.all(`[data-id]`, child)) {
                    LoadSettings.assignValue(fauxSetting, SETTINGS[fauxSetting.dataset.id]);

                    fauxSetting.disabled = true;
                    fauxSetting.setAttribute('visible', true);

                    let section = $(`#search-results :is([data-id="${ fauxSetting.dataset.id }"i], [tr-id="${ fauxSetting.getAttribute('tr-id') }"i])`).closest('section');

                    section.dataset.id = fauxSetting.dataset.id;

                    section.onmouseup = ({ currentTarget }) => {
                        $(`article [id="${ currentTarget.dataset.id }"i]`)
                            .closest('section')
                            .scrollIntoView();

                        $('#search-container').dataset.focus = false;
                    };
                }
        }

        $('#search-results').dataset.empty = !parseBool((currentTarget.dataset.last = query).length);
    };
});

// Set the browser storage usage...
when.defined(() => SETTINGS)
    .then(() => {
        Storage.getBytesInUse(async BYTES_IN_USE => {
            let ESTIMATE = await navigator?.storage?.estimate?.();
            let MAX_BYTES = (Storage.QUOTA_BYTES || ESTIMATE?.quota),
                PERC_IN_USE = (100 * ((BYTES_IN_USE || ESTIMATE?.usage) / MAX_BYTES)).toFixed(1);

            $.all('[id*="data-usage"i][id*="browser-storage"i][type="number"i]').map(input => {
                let [amount, unit] = BYTES_IN_USE.suffix('B', false).split(/(\d+)(\D+)/).filter(s => s.length);

                input.value = amount;
                input.closest('[unit]')?.setAttribute('unit', unit);
            });
            $.all('[id*="data-usage"i][id*="browser-storage"i][id*="itemized"i]').map(table => {
                let settBytes = 0,
                    miscBytes = 0,
                    liveBytes = 0,
                    dvrBytes = 0,
                    total = 0, size;

                for(let key in SETTINGS) {
                    size = JSON.stringify({ [key]: SETTINGS[key] }).length;
                    total += size;

                    if(usable_settings.contains(key))
                        settBytes += size;
                    else if(key.equals('LIVE_REMINDERS'))
                        liveBytes += size;
                    else if(key.equals('DVR_CHANNELS'))
                        dvrBytes += size;
                    else
                        miscBytes += size;
                }

                let f = furnish,
                    dD = /\.0+([kMG]?B)/;
                let tbody = f.tbody(
                    f.tr(
                        f.td(`Settings`),
                        f.td(settBytes.suffix('B', 2).replace(dD, '$1')),
                        f.td((100 * (settBytes / total)).toFixed(1) + '%')
                    ),
                    f.tr(
                        f.td(`Reminders`),
                        f.td(liveBytes.suffix('B', 2).replace(dD, '$1')),
                        f.td((100 * (liveBytes / total)).toFixed(1) + '%')
                    ),
                    f.tr(
                        f.td(`DVR`),
                        f.td(dvrBytes.suffix('B', 2).replace(dD, '$1')),
                        f.td((100 * (dvrBytes / total)).toFixed(1) + '%')
                    ),
                    f.tr(
                        f.td(`Miscellaneous`),
                        f.td(miscBytes.suffix('B', 2).replace(dD, '$1')),
                        f.td((100 * (miscBytes / total)).toFixed(1) + '%')
                    ),
                    f.tr(
                        f.td(`Total`),
                        f.td(total.suffix('B', 2)),
                        f.td(`${ PERC_IN_USE }%`)
                    )
                );

                table.append(tbody);

                let current = [settBytes, liveBytes, dvrBytes, miscBytes].map(B => PERC_IN_USE * (B / total)),
                    add = (a, b) => (a + b),
                    colors = 'baby-blue live-red baby-gold purple igor-pink'
                        .split(' ')
                        .slice(0, current.length)
                        .map((color, index) => {
                            let td = $(`tr:nth-child(${ ++index }) td`, tbody);

                            td.modStyle(`text-decoration:2px underline var(--${ color })`);
                            td.insertAdjacentElement('afterbegin', f(`span[style="color:var(--${ color })"]`).with('@'));

                            return `var(--${ color }) 0 ${ current.slice(0, index).reduce(add, 0).toFixed(3) }%`;
                        })
                        .join(', ');

                $.all('[id*="data-usage"i][id*="browser-storage"i][id*="range"i]').map(element => {
                    element.modStyle(`
                        background: linear-gradient(90deg, ${ colors }, #fff4 0);
                        border: 0;
                        border-top-left-radius: 3px;
                        border-bottom-left-radius: 3px;
                        border-top-right-radius: 3px;
                        border-bottom-right-radius: 3px;
                    `);

                    element.addEventListener('mouseup', event => {
                        let { currentTarget } = event;

                        currentTarget.dataset.zoomed = currentTarget.dataset.zoomed.equals('false');

                        let current = [settBytes, liveBytes, dvrBytes, miscBytes].map(B => (parseBool(currentTarget.dataset.zoomed)? 100: PERC_IN_USE) * (B / total));
                        let colors = 'baby-blue live-red baby-gold purple igor-pink'
                            .split(' ')
                            .slice(0, current.length)
                            .map((color, index) => `var(--${ color }) 0 ${ current.slice(0, ++index).reduce(add, 0).toFixed(3) }%`)
                            .join(', ');

                        currentTarget.modStyle(`
                            background: linear-gradient(90deg, ${ colors }, #fff4 0);
                            border: 0;
                            border-top-left-radius: 3px;
                            border-bottom-left-radius: 3px;
                            border-top-right-radius: 3px;
                            border-bottom-right-radius: 3px;
                        `);
                    });
                });
            });
        });
    });

// The RAM Alarms log: what the alarms did in the last day, so a page that kept reloading can still be explained (#67)
when.defined(() => SETTINGS)
    .then(() => Storage.get(['ramAlarmLog'], ({ ramAlarmLog = [] }) => {
        let body = $('#ram-alarms--log tbody'),
            since = +new Date - 86_400_000,
            entries = ramAlarmLog.filter(({ time }) => time > since).reverse();

        if(nullish(body) || !entries.length)
            return;

        let verbs = {
            notify: 'Notice shown',
            respawn: 'Respawn offered',
            respawned: 'Respawned',
            hold: 'Respawn skipped (page too new)',
            unresponsive: 'Respawned (not responding)',
        };

        let cell = text => Object.assign(document.createElement('td'), { textContent: text });

        body.replaceChildren(...entries.map(({ time, action, url = '', ramUsed, tier, note }) => {
            let row = document.createElement('tr');

            row.append(
                cell(new Date(time).toLocaleTimeString()),
                cell(verbs[action] ?? action),
                cell(url.replace(/^https?:\/\/(www\.)?twitch\.tv/i, '') || '/'),
                cell([ramUsed && `${ Math.round(ramUsed / 1024 ** 2) }MB`, tier, note].filter(Boolean).join(' · ')),
            );

            return row;
        }));
    }));

// Deprecated: v5.32.14.3
async function Translate(language = 'en', container = document) {
    await fetch(`/_locales/${ language }/settings.json`)
        .catch(error => {
            $warn(`Translations to "${ language.toUpperCase() }" are not available`);

            return { json() { return null } };
        })
        .then(text => text.json?.())
        .then(json => {
            if(json?.LANG_PACK_READY !== true) {
                let ISO = ISO_639_1[language];
                let errMsg = json?.['[[ERROR]]'];

                if(nullish(ISO) || nullish(errMsg))
                    return;

                let [latin] = ISO.name.split('/');
                let link = ($0, $1 = 'GitHub', $$, $_) => `<strong><a target="_blank" href="https://github.com/Ephellon/Twitch-Tools/issues/new?assignees=Ephellon&labels=enhancement%2C+help-wanted%2C+wiki&template=lang_help.md&title=Translations%3A+${ encodeURIComponent(latin) }">${ $1 }</a></strong>`;

                alert.silent(`
                    <div style=color:yellow!important>
                        <!-- English -->
                        <div style=text-align:center;margin:1rem>This document may contain translation errors. If you would like to help correct this document, please visit ${ link() }</div>
                        <hr>
                        <!-- ${ latin } -->
                        <div style=text-align:center;margin:1rem>${
                            errMsg.replace(/(\S*GitHub\S*)/i, link)
                        }</div>
                    </div>
                `, document.body.classList.contains('popup'));
            }

            let lastTrID,
                placement = {};

            let { ELEMENT_NODE, TEXT_NODE } = document,
                PREV_NODE, SEND_BACK = 0;

            for(let element of $.all('[tr-id]', container)) {
                let translation_id = (element.getAttribute('tr-id') || lastTrID),
                    translations = (null
                        ?? json['?']?.[translation_id]
                        ?? json[translation_id]
                        ?? []
                    );

                element.setAttribute('tr-id', translation_id);

                if(!translations?.length)
                    continue;

                let nodes = [...element.childNodes]
                    .filter(node => [ELEMENT_NODE, TEXT_NODE].contains(node.nodeType))
                    .filter(node => /^[^\s\.\!\?]/i.test((node.textContent ?? "").trim()))
                    .map(node => {
                        let { attributes, nodeType } = node;

                        if([TEXT_NODE].contains(nodeType))
                            return node;

                        if(nullish(attributes) || ('tr-id' in attributes) || ('tr-skip' in attributes))
                            return;

                        return node;
                    })
                    .filter(defined);

                for(let node of nodes) {
                    let translation = translations[placement[translation_id] |= 0];
                    let padding = {
                        start: node.textContent.replace(/^([\s\.!:?,]*)[^]*?$/, '$1'),
                        stop: node.textContent.replace(/^[^]*?((?:&#?[\w\-]+?;)?[\s\.!:?,]*)$/, '$1'),
                    };

                    let number;
                    let pad = (string = '') =>
                        padding.start
                        + string
                            .replace(/%d\b/g, number = node.textContent.replace(/[^]*?(\d+)[^]*/, '$1'))
                            .replace(/%([^>]*)>([^\s]*)/g, parseInt(number) > 1? '$2': '$1')
                        + padding.stop;

                    let slim = (string = '') => string
                        .replace(/\([\s]+/g, '(')
                        .replace(/[\s,:;]+\)/g, ')')
                        .replace(/\s+(-\w)/g, '$1');

                    if(/^%%$/.test(translation ?? ''))
                        continue;

                    if(SEND_BACK > 0) {
                        PREV_NODE.innerHTML = PREV_NODE.textContent.replace(node.textContent, '').replace(/%</, slim(pad(node.outerHTML)));
                        node.remove();
                        --SEND_BACK;

                        continue;
                    }

                    if(defined(translation))
                        node.textContent = pad(translation);

                    if(translation?.length < 1)
                        node.textContent = node.textContent.trim();

                    node.textContent = slim(node.textContent);

                    placement[translation_id] = (placement[translation_id] + 1 < translations.length)?
                        placement[translation_id] + 1:
                    0;

                    if(SEND_BACK += +(/%</.test(translation ?? '')))
                        PREV_NODE = node.parentElement;
                }

                lastTrID = translation_id;
            }
        });
}

document.body.onload = async() => {
    let url = parseURL(location.href),
        search = url.searchParameters || {};

    /* The extension was just installed (most likely the first run) */
    await(async() => {
        return 'en';
        // TODO: enable language settings... //

        if(nullish(search.installed))
            return;

        let onmousedown = event => event.currentTarget.classList.add('chosen'),
            onmouseup = event => event.currentTarget.closest('.language-select')?.remove();

        let detectedLanguage = '';

        Storage.get({ user_language_preference }, ({ user_language_preference = '' }) => {
            // if(/^[A-Z]+$/.test(user_language_preference))
                detectedLanguage = user_language_preference;
        });

        return when.defined(() => {
            let languageOptions = $('.language-select');

            if(nullish(languageOptions))
                document.body.append(
                    furnish('.language-select').with(
                        furnish('button.language-option', { value: 'en', onmousedown, onmouseup }, `English (North American)`),
                        ...SUPPORTED_LANGUAGES.map(language => {
                            let ISO = top.ISO_639_1[language];

                            if(nullish(ISO))
                                return;

                            let { name, code, dialect } = ISO,
                                [latin, native, regional] = unescape(name).split('/', 3);

                            return furnish('button.language-option', { value: code, onmousedown, onmouseup }, `${ native } (${ regional || latin })`);
                        }).filter(defined)
                    )
                );

            $(`.language-option[value="${ detectedLanguage }"i]`)
                ?.setAttribute?.('style', 'background-color:var(--baby-blue); text-decoration:underline');

            return $('.language-option.chosen')?.value;
        });
    })()

    /* Things needed before loading the page... */
        .then(async language => {
            if(defined(language))
                await Storage.set({ user_language_preference: language.toLowerCase() });

            await Storage.get(['user_language_preference'], ({ user_language_preference = 'en' }) => {
                let lang = document.documentElement.lang = user_language_preference.toLowerCase();

                // if(lang.unlike('en'))
                //     Translate(lang);
            });

            TRANSLATED = true;
        })

    /* Continue loading/parsing the page */
        .then(async() => {
            /* Continue loading the page after translations have been made/skipped */

            // Add classes to the body
            for(let attribute in search)
                $('body').classList.add(attribute);

            // Stop or continue loading settings
            if((search['show-defaults'] + '').unlike('true'))
                await LoadSettings();

            // Overwrite settings defined in the search
            for(let key in search)
                if(usable_settings.contains(key) && $.defined(`#${ key }`))
                    LoadSettings.assignValue($(`#${ key }`), search[key]);

            // Adjust summaries
            $.all('.summary').map(element => {
                let article = element.parentElement,
                    summary = element,
                    uuid = 'uuid-' + Math.random().toString(36).replace('.','');

                if(summary.children.length <= 2)
                    return;

                let margin = ['.5rem'],
                    getHeight = element => {
                        let style = getComputedStyle(element),
                            attributes = ['height'],
                            height = 0;

                        for(let attribute of attributes)
                            height += parseInt(style[attribute]);

                        return height;
                    };

                // summary *
                let not = [];

                // Dynamically adjust the elements' heights
                summary.id = uuid;
                $.all('details, summary, input, img, div, h1, h2, h3, h4, h5, h6, ol, ul, p'.split(',').map(e=>`#${ uuid } > ${ e }${ not.map(n=>`:not(${ n })`).join('') }`).join(','), summary)
                    .map(element => {
                        let height = getHeight(element);

                        if(height)
                            margin.push(height + 'px');
                        else
                            element.setAttribute('style', 'display:none!important');
                    });

                summary.setAttribute('style', `${ summary.getAttribute('style')?.replace(/([^;])(?!;)$/, '$1; ') ?? '' }--padding-bottom:calc(${ margin.join(' + ') })`);
            });

            // Update links (hrefs), tooltips, and other items
            wait(1000).then(() => {
                // Adjust all audio URLs
                $.all('#whisper_audio_sound').map(element => {
                    let [selected] = element.selectedOptions;
                    let pathname = (/\b(568)$/.test(selected.value)? '/message-tones/': '/notification-sounds/') + selected.value;

                    $('#sound-href').href = parseURL($('#sound-href').href).origin + pathname;
                });

                // All developer features
                $.all('#est-data-usage').map(input => {
                    let estimate = async({ currentTarget }) =>
                        await Storage.get('LIVE_REMINDERS', ({ LIVE_REMINDERS }) => {
                            let output = currentTarget.closest('summary, .summary').querySelector('#est-data-usage'),
                                multiplier = currentTarget.closest('[class]').querySelector(':is([when-off], [when-on])'),
                                off = multiplier.getAttribute('when-off'),
                                on = multiplier.getAttribute('when-on');

                            let [value, unit] = ((LIVE_REMINDERS?.length | 0) * (60 / parseFloat(multiplier.checked? on: off)) * 2**20).suffix('B/h', false).split(/(\D+)/).filter(s => s.length);

                            output.value = value;
                            output.parentElement.setAttribute('unit', unit);
                        });

                    ($(input.getAttribute('controller')).onchange = estimate)({ currentTarget: input });
                });

                setInterval(() => {
                    $.all([...['up', 'down', 'left', 'right', 'top', 'bottom'].map(dir => `[${ dir }-tooltip]`), '[tooltip]'].map(s => s + ':not([tooled])').join(',')).map(element => {
                        let tooltip = [...element.attributes].map(attribute => attribute.name).find(attribute => /^(?:(up|top|down|bottom|left|right)-)?tooltip$/i.test(attribute)),
                            direction = tooltip.replace(/-?tooltip$/, '');

                        direction = ({ top: 'up', bottom: 'down', })[direction] ?? direction;

                        new Tooltip(element, element.getAttribute(tooltip), { direction });

                        element.setAttribute('tooled', true);
                    });
                }, 250);

                // All experimental features - auto-enable "Experimental Features" if a feature is turned on
                $.all('[id=":settings--experimental"i] section > .summary .toggle input').map(input => {
                    let prerequisites = (input.getAttribute('requires') ?? '').split(',').filter(string => string.length);

                    prerequisites.push('#experimental_mode');

                    input.setAttribute('requires', prerequisites.join(','));
                });

                // All "required" parents
                // Adds `top....` to the <head>
                // function keysDeep(object) {
                //     let keys = [];
                //     for(let key in object)
                //         if(object.hasOwnProperty(key)) {
                //             let value = object[key];
                //
                //             if(object === value)
                //                 continue;
                //
                //             if(defined(value) && isObj(value))
                //                 keys.push(...keysDeep(value));
                //             keys.push(key);
                //         }
                //
                //     return keys;
                // }
                //
                // document.head.append(
                //     furnish(`meta.top.${ keysDeep(top).isolate().join('.') }`)
                // );

                $.all('[requires]').map(dependent => {
                    let providers = $.all(dependent.getAttribute('requires'));

                    Observing:
                    for(let provider of providers) {
                        /**
                         * Apply the false status to `dependent` when the `provider` is set to false
                         * @simply when(provider.checked === false) → dependent.checked = false
                         * Also apply the changes to `provider` in the opposing manner when `dependent` is set to true
                         * @simply when(dependent.checked === true) → provider.checked = true
                         */
                        let dependents = (provider.getAttribute('dependents') ?? '').split(',');

                        provider.setAttribute('dependents', [...dependents, `#${ dependent.id }`].filter(string => string.length).join(','));

                        provider.addEventListener('change', event => {
                            let { currentTarget } = event,
                                { checked } = currentTarget,
                                dependents = currentTarget.getAttribute('dependents');

                            if(!checked)
                                $.all(dependents).filter(dependent => dependent.checked).map(dependent => dependent.click());
                        });
                    }

                    // Add "requires" event listeners
                    dependent.addEventListener('change', event => {
                        let { currentTarget } = event,
                            { checked } = currentTarget,
                            providers = currentTarget.getAttribute('requires');

                        if(checked)
                            $.all(providers).filter(provider => !provider.checked).map(provider => provider.click());
                    });

                    let tooltipContainer = dependent.closest(':not(input)');

                    tooltipContainer.setAttribute('right-tooltip', new Tooltip(tooltipContainer, `Requires ${ providers.map(provider => depadName(provider.id)).join(', ') }`, { direction: 'right' }).textContent);
                });

                // All unit targets
                $.all('[unit] input').map(input => {
                    input.onfocus = ({ currentTarget }) => currentTarget.closest('[unit]').setAttribute('focus', true);
                    input.onblur = ({ currentTarget }) => currentTarget.closest('[unit]').setAttribute('focus', false);

                    if(input.disabled)
                        input.closest('[unit]').setAttribute('valid', true);
                    else
                        input.oninput = ({ currentTarget }) => currentTarget.closest('[unit]').setAttribute('valid', currentTarget.checkValidity());
                });
            });
        })

    /* Things needed after loading the page... */
        .then(() => {
            INITIAL_LOAD = false;
        });
};

// Debug Recording: this browser's signing key, and a check for received recordings that reads them without opening them
// (see "Signing" in lib/debug-recorder.js)
{
    const runtime = (globalThis.browser ?? globalThis.chrome)?.runtime;
    let ownKey = null;

    try {
        runtime?.sendMessage?.({ action: 'DEBUG_RECORDING_KEY' }, async answer => {
            void runtime.lastError;

            if(!answer?.key)
                return;

            ownKey = await keyId(answer.key);

            const shown = document.getElementById('debug-recording--key');

            if(shown)
                shown.textContent = ownKey;
        });
    } catch(error) {
        // No background
    }

    document.getElementById('debug-recording--check-input')?.addEventListener('change', async event => {
        const input = event.currentTarget
            , [file] = input.files ?? []
            , shown = document.getElementById('debug-recording--check-result');

        if(!file || !shown)
            return;

        shown.textContent = `Checking "${ file.name }"...`;

        const result = await checkRecording(await file.text())
            , { version = '?', browser = '?', channel = '' } = result.meta ?? {}
            , about = `TTV Tools ${ version }, ${ browser }${ channel ? `, ${ channel }` : '' }`
            , whose = (result.key && result.key == ownKey) ? ' (this browser)' : '';

        shown.textContent = (false
            || (result.page && result.valid && `✔ "${ file.name }" is a real TTV Tools recording (${ about }), signed with key ${ result.key }${ whose }. Its log hasn't been changed. It's safe to open.`)
            || (result.page && result.signed && `✖ "${ file.name }" runs only TTV Tools' own code (safe to open), but ${ result.reason }.`)
            || (result.page && `⚠ "${ file.name }" runs only TTV Tools' own code (${ about }), so it's safe to open, but it's ${ result.reason }: its log can't be confirmed.`)
            || `✖ "${ file.name }": ${ result.reason }. Don't open it.`
        );

        input.value = '';
    });
}

// <recording-checker> Generated from v6's src/lib/debug-recorder.js ("Signing"): checks a received Debug Recording
/** The page TTV Tools builds now (normalized; see `recordingPage`), as SHA-256 hex */
const CURRENT_RECORDING_PAGE = '035dd507e7a287975c9a43217c7fd31a2b30f434b7dc603ca88c099046098a16';

/**
 * The recording's title (on the page and its tab).
 * @simply recordingTitle(meta:object) → string<HTML>
 *
 * @param  {object} meta About the recording
 * @return {string}
 */
function recordingTitle(meta = {}) {
    return `TTV Tools debug recording${ meta.channel ? ` — ${ meta.channel }` : '' }`.replace(/[<>&"]/g, c => `&#${ c.charCodeAt(0) };`);
}

/** The format of what's signed */
const SIGNATURE_VERSION = 1;

/**
 * Recording pages TTV Tools built before (normalized; see `recordingPage`), as SHA-256 hex. The current page is always
 * known; when `buildRecording`'s page changes, add the old page's hash here so older files still check out.
 */
const KNOWN_PAGES = [
    // Before signing (v5 5.35.5.51 – 5.35.6.14; v6 6.1 test builds)
    '392751c21bf2c68d3f947369a997e8e5185c6594cd562f279bc09d7ea5ccb8ca',
    '4456a60163520bb39e4c49b6dede067c011795ac9aeadb7fda22ca0072f2e0ac',
    '74879b200b360435cc0c6ce3eee1873600358568ac4a6b87abc182f3237cf0cc',
];

const DATA_OPEN = '<script type="application/json" id=data>'
    , SIGNATURE_OPEN = '<script type="application/json" id=signature>'
    , SCRIPT_CLOSE = '</script>';


/**
 * A text's SHA-256, as hex.
 * @simply sha256(text:string) → Promise~string
 */
async function sha256(text = '') {
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));

    return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('');
}

/**
 * Splits a recording into its log, its signature, and its page: everything else, with the log, the signature and the
 * title blanked, and each line trimmed (v5 indents the page). `null` when it isn't laid out like a recording.
 * @simply recordingPage(html:string) → object?
 *
 * @param  {string} html The file's text
 * @return {{ data: string, signature: string, page: string, meta: object }?}
 */
function recordingPage(html = '') {
    const cut = (text, open) => {
        const start = text.indexOf(open);

        if(start < 0)
            return null;

        const end = text.indexOf(SCRIPT_CLOSE, start + open.length);

        if(end < 0)
            return null;

        return { inner: text.slice(start + open.length, end), rest: text.slice(0, start + open.length) + text.slice(end) };
    };

    const data = cut(String(html), DATA_OPEN);

    if(!data)
        return null;

    const signature = cut(data.rest, SIGNATURE_OPEN);

    // Raw `<` in either part could change how a browser reads the page around it; TTV never writes one there
    if(/</.test(data.inner) || /</.test(signature?.inner ?? ''))
        return null;

    let meta;

    try {
        ({ meta } = JSON.parse(data.inner));
    } catch {
        return null;
    }

    const title = recordingTitle(meta ?? {})
        , page = (signature?.rest ?? data.rest)
            .replace(`<title>${ title }</title>`, '<title></title>')
            .replace(`<h1>${ title }</h1>`, '<h1></h1>')
            .split('\n')
            .map(line => line.trim())
            .filter(line => line.length)
            .join('\n');

    return { data: data.inner, signature: signature?.inner ?? '', page, meta: meta ?? {} };
}

/**
 * What a recording's signature signs: the format, its page's hash and its log's hash.
 * @simply signedText(parts:object) → Promise~string
 */
async function signedText({ data, page }) {
    return `ttv-recording/${ SIGNATURE_VERSION }\n${ await sha256(page) }\n${ await sha256(data) }`;
}

/**
 * A short, readable ID for a public key (the same key always gets the same ID).
 * @simply keyId(key:object<JWK>) → Promise~string
 */
async function keyId(key = {}) {
    const hash = (await sha256(`${ key.x }.${ key.y }`)).slice(0, 8).toUpperCase();

    return `${ hash.slice(0, 4) }-${ hash.slice(4) }`;
}

/**
 * Checks a recording without opening it.
 * @simply checkRecording(html:string) → Promise~object
 *
 * @param  {string} html The file's text
 * @return {Promise<{ page: boolean, signed: boolean, valid: boolean, key: string?, meta: object?, reason: string? }>}
 * `page`: the page is one TTV Tools builds (safe to open). `signed`: it carries a signature. `valid`: the signature
 * matches its log and page. `key`: the signing key's ID.
 */
async function checkRecording(html = '') {
    const parts = recordingPage(html)
        , result = { page: false, signed: false, valid: false, key: null, meta: parts?.meta ?? null, reason: null };

    if(!parts)
        return { ...result, reason: 'not a TTV Tools recording' };

    const known = new Set([...KNOWN_PAGES, CURRENT_RECORDING_PAGE]);

    result.page = known.has(await sha256(parts.page));

    if(!result.page)
        return { ...result, reason: 'its page was changed, or made by a newer TTV Tools' };

    if(!parts.signature.trim())
        return { ...result, reason: 'not signed (saved before signing was added, or signing failed)' };

    try {
        const { v, alg, key, sig } = JSON.parse(parts.signature);

        result.signed = true;

        if(v != SIGNATURE_VERSION || alg != 'ES256' || !key?.x || !key?.y || typeof sig != 'string')
            return { ...result, reason: 'unknown signature format' };

        result.key = await keyId(key);

        const publicKey = await crypto.subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', x: key.x, y: key.y, ext: true }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify'])
            , bytes = Uint8Array.from(atob(sig), char => char.charCodeAt(0));

        result.valid = await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, publicKey, bytes, new TextEncoder().encode(await signedText(parts)));

        if(!result.valid)
            result.reason = 'the log was changed after it was saved';
    } catch(error) {
        result.reason = `the signature can't be read (${ error?.message ?? error })`;
    }

    return result;
}
// </recording-checker>
