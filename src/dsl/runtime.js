/*** /dsl/runtime.js - The injectable host a compiled TTV DSL script runs against
 *   _____   _    _  _   _  _______  _____  __  __  ______              _   _____
 *  |  __ \ | |  | || \ | ||__   __||_   _||  \/  ||  ____|            | | / ____|
 *  | |__) || |  | ||  \| |   | |     | |  | \  / || |__               | || (___
 *  |  _  / | |  | || . ` |   | |     | |  | |\/| ||  __|          _   | | \___ \
 *  | | \ \ | |__| || |\  |   | |    _| |_ | |  | || |____    _   | |__| | ____) |
 *  |_|  \_\ \____/ |_| \_|   |_|   |_____||_|  |_||______|  (_)   \____/ |_____/
 */

/** @file Everything a compiled script can reach is injected here — realms, verbs, the
 * clock, the random source, the logger and the resource budget. Nothing is imported from
 * the page.
 *
 * That indirection exists for one concrete reason: `await 15:00` and `any from ( ... )`
 * are otherwise untestable. With a fake clock and a seeded generator, a script that waits
 * five minutes and picks a random reply becomes a deterministic assertion that runs in
 * milliseconds under Node, with no browser and no Twitch connection.
 *
 * `TWITCH` ships as a working in-memory stub. `DISCORD` is deliberately **not** registered
 * — the extension has no Discord integration today, and a script naming it should fail
 * loudly rather than silently do nothing.
 * @author Ephellon Grey (GitHub {@link https://github.com/ephellon @ephellon})
 * @module
 */

;

/**
 * The DSL's shared namespace.
 * @type {object}
 */
globalThis.TTV_DSL ??= {};

if(typeof require === 'function' && typeof module === 'object')
    require('./errors.js');

(() => {
    const { DSLError, DSLRuntimeError, DSLLimitError, DSLPermissionError } = globalThis.TTV_DSL.errors;

    const MS_PER_SECOND = 1000;
    const MS_PER_MINUTE = 60 * MS_PER_SECOND;
    const MS_PER_HOUR = 60 * MS_PER_MINUTE;

    /** Default budget, applied **per turn** rather than per script.
     *
     * A turn is one uninterrupted burst of work: a timer tick, or the handling of one
     * event. Budgeting per turn is the only measure that makes sense here — an
     * event-driven script is meant to live for days, so a whole-script budget would kill
     * every healthy script while still letting a tight loop inside one handler run for the
     * full allowance. */
    const DEFAULT_LIMITS = Object.freeze({ steps: 100000, wallMs: 30000 });

    /** How many `POST?` questions one script may have waiting for the viewer at once. */
    const MAX_OPEN_QUESTIONS = 3;

    /** `mm:ss`, `hh:mm:ss`, or a suffixed shorthand like `90s` / `5m` / `2h`. */
    const DURATION_CLOCK = /^(\d{1,2}):([0-5]\d)(?::([0-5]\d))?$/;
    const DURATION_SUFFIX = /^(\d+(?:\.\d+)?)\s*(ms|s|m|h|d)$/i;

    const SUFFIX_SCALE = Object.freeze({
        ms: 1,
        s: MS_PER_SECOND,
        m: MS_PER_MINUTE,
        h: MS_PER_HOUR,
        d: 24 * MS_PER_HOUR,
    });

    /** Converts a duration to milliseconds.
     *
     * Implemented locally so `dsl/` stays loadable under plain Node, but defers to the
     * extension's own `parseTime` when the page has one — that keeps a script's idea of
     * "5m" identical to the rest of the extension's.
     * @param {String|Number} value
     * @return {Number} milliseconds
     * @throws {DSLRuntimeError}
     */
    const parseDuration = (value) => {
        if(typeof value === 'number' && Number.isFinite(value))
            return value;

        const text = String(value).trim()
            , clock = DURATION_CLOCK.exec(text);

        if(clock) {
            const [, first, second, third] = clock;

            return (void null === third
                ? (Number(first) * MS_PER_MINUTE) + (Number(second) * MS_PER_SECOND)
                : (Number(first) * MS_PER_HOUR) + (Number(second) * MS_PER_MINUTE) + (Number(third) * MS_PER_SECOND));
        }

        const suffix = DURATION_SUFFIX.exec(text);

        if(suffix)
            return Number(suffix[1]) * SUFFIX_SCALE[suffix[2].toLowerCase()];

        if(typeof globalThis.parseTime === 'function') {
            const delegated = globalThis.parseTime(text);

            if(Number.isFinite(delegated))
                return delegated;
        }

        throw new DSLRuntimeError(`Cannot read ${ JSON.stringify(text) } as a duration`);
    };

    /** The regex fragment each `%` class letter stands for.
     *
     * `%w` is JavaScript's `\w`, which admits `_` as well as letters and digits. That is
     * deliberate and is **not** to be "corrected" to `[A-Za-z0-9]`: `%` only ever operates
     * on strings, so the underscore costs nothing, and `\w` is what every other language
     * carrying this notation means by it — matching that expectation beats internal
     * tidiness. `%a` and `%w` therefore differ by both digits and `_`.
     * @type {Object<String, String>}
     */
    const PERCENT_CLASS_SOURCE = Object.freeze({
        '0': '\\0',
        a: '[A-Za-z]',
        A: '[^A-Za-z]',
        b: '\\b',
        B: '\\B',
        d: '\\d',
        D: '\\D',
        f: '\\f',
        n: '\\n',
        r: '\\r',
        s: '\\s',
        S: '\\S',
        t: '\\t',
        v: '\\v',
        w: '\\w',
        W: '\\W',
    });

    /** Classes that match a *position* rather than a character, and so cannot be quantified. */
    const PERCENT_ZERO_WIDTH = Object.freeze(new Set(['b', 'B']));

    /** What a bare `%` matches: any whitespace run that contains at least one newline.
     *
     * Not `%n%s`. Concatenation would make that `\n+\s+` — a newline *followed by* more
     * whitespace — so a lone `\n` or a `\r\n` would slip through. And not every whitespace
     * run either: the spaces *within* a line are content, and collapsing them would turn
     * `help → this` into `help·→·this`. A bare `%` flattens line breaks and the padding
     * around them, and nothing else. */
    const PERCENT_DEFAULT = '\\s*\\n\\s*';

    /** Every permission a script may grant, unless the host extends the list.
     *
     * The list is **fixed** so a typo fails: without it, `+read:htlm.*` would be accepted and
     * silently grant nothing. `action:resource.part`; a grant may end in `.*` to cover
     * exactly one more level of whatever is listed here.
     * @type {Array<String>}
     */
    const DEFAULT_PERMISSIONS = Object.freeze([
        'read:datetime',
        'read:html.text',
        'read:html.attributes',
        'read:html.structure',
        'write:html.text',
        'write:html.attributes',
        'parse:html.text',
        'parse:html.attributes',
        'parse:html.structure',
        'eval:calc',
        'eval:js',
        'eval:budget_1M',
        'eval:budget_10M',
        'eval:budget_100M',
    ]);

    /** What each budget grant raises the per-turn step limit to. */
    const BUDGET_GRANTS = Object.freeze({
        'eval:budget_1M': 1e6,
        'eval:budget_10M': 1e7,
        'eval:budget_100M': 1e8,
    });

    /** The grant a wildcard would need to cover `name`: `read:html.attributes` →
     * `read:html.*`. Null when `name` has no `.` below its resource, so nothing can cover it
     * but itself.
     * @param {String} name
     * @return {?String}
     */
    const wildcardFor = (name) => {
        const colon = name.indexOf(':')
            , dot = name.lastIndexOf('.');

        return (dot > colon && colon > -1 ? `${ name.slice(0, dot) }.*` : null);
    };

    /** The permission the built-in JavaScript surface requires. */
    const BUILTIN_JS_PERMISSION = 'eval:js';

    /** The most elements `&Array.from` will build. Without a cap, `Array.from(JSON.parse(
     * '{"length":1e9}'))` would exhaust memory in one call. */
    const MAX_ARRAY_FROM = 10000;

    /** The static members of a built-in global that are never reachable. A **blocklist**,
     * not an allowlist: names on these globals are only ever added, never changed, so
     * whatever a browser adds later (`Math.f16round`, `JSON.rawJSON`) becomes available
     * without an edit here. What must never be reachable is the short list below — the
     * prototype and the function object's own plumbing. Symbol-keyed members are out of
     * reach regardless, because a path segment cannot name one.
     * @type {Set<String>}
     */
    const BLOCKED_STATICS = Object.freeze(new Set(['prototype', 'constructor', 'length', 'name', 'caller', 'arguments']));

    /**
     * Stops an array-building call whose input is too big: more than `MAX_ARRAY_FROM` items (or characters).
     * @param {string} label - The call's name, for the error (`&label`)
     * @param {*} value - Its input: a string, a list, or anything with a `length` or `size`
     * @throws {DSLRuntimeError} When the input is too big
     */
    const checkArraySize = (label, value) => {
        const size = (null == value ? 0 : (typeof value === 'string' ? value.length : Number(value.length ?? value.size ?? 0)));

        if(!(size <= MAX_ARRAY_FROM))
            throw new DSLRuntimeError(`\`&${ label }\` builds at most ${ MAX_ARRAY_FROM } items`);
    };

    /** Members that need a guard around them, by `Global.name`. */
    const GUARDED_STATICS = Object.freeze({
        // Without a cap, `Array.from(JSON.parse('{"length":1e9}'))` exhausts memory in one call.
        'Array.from': (value) => (checkArraySize('Array.from', value), Array.from(value)),
        'Array.fromAsync': (value) => (checkArraySize('Array.fromAsync', value), Array.fromAsync(value)),
    });

    /** Copies a global's static members, minus {@link BLOCKED_STATICS}: constants by value,
     * methods as wrappers called on their owner.
     * @param {String} label - the global's name, for {@link GUARDED_STATICS}
     * @param {object} owner
     * @return {Object}
     */
    const expose = (label, owner) => {
        // No prototype: `toString`, `valueOf`, `__lookupGetter__` and the rest of
        // `Object.prototype` must not be reachable through a built-in table.
        const table = Object.create(null);

        for(const name of Object.getOwnPropertyNames(owner)) {
            if(BLOCKED_STATICS.has(name))
                continue;

            const value = owner[name]
                , guarded = GUARDED_STATICS[`${ label }.${ name }`];

            table[name] = (guarded ?? (typeof value === 'function' ? (...args) => value.apply(owner, args) : value));
        }

        return Object.freeze(table);
    };

    /** What `eval:js` grants: the static members of five globals, minus the blocklist.
     * A method is only ever *called*; a constant is only ever *read*.
     * @type {Object<String, Object>}
     */
    const JS_BUILTINS = Object.freeze({
        Math: expose('Math', Math),
        Number: expose('Number', Number),
        Date: expose('Date', Date),
        JSON: expose('JSON', JSON),
        Array: expose('Array', Array),
    });

    /** @param {object} object @param {String} key @return {Boolean} an own property only */
    const owns = (object, key) => Object.prototype.hasOwnProperty.call(object, key);

    /** Property names a host path may never traverse. Not a substitute for the host simply
     * not registering dangerous objects — but walking into `constructor` is the one mistake
     * that turns a property lookup back into the code evaluation this language promises not
     * to do, so it is refused outright. */
    const FORBIDDEN_SEGMENTS = Object.freeze(new Set(['__proto__', 'prototype', 'constructor']));

    /**
     * `<text> %… <replacement>` — trim, then replace matching runs.
     *
     * Three rules, all recorded in SPEC §7.10:
     *
     * 1. **The trim is unconditional**, not gated on `%c`. `%c` is accepted and ignored so
     *    that scripts spelling it out still work.
     * 2. **The whole matched run is replaced.** The classes concatenate — `%d%s` is
     *    `\d+\s+` — and the replacement stands in for everything that matched, not just the
     *    trailing class.
     * 3. **The replacement is inserted verbatim**, with no implicit padding. Spacing is
     *    opt-in and belongs in the replacement itself: `% '·'` yields `a·b` and `% ' · '`
     *    yields `a · b`. An operator that quietly added spaces would be impossible to turn
     *    off.
     * @param {string|string[]} value - already rendered by the caller
     * @param {string[]} letters - the class run; empty means {@link PERCENT_DEFAULT}
     * @param {string} replacement - The replacement text
     * @param {object} loc - Source location
     * @returns {string}
     */
    const percent = (value, letters, replacement, loc) => {
        // A list has nothing to replace *within*; joining is the only sensible reading, and
        // it is what makes `.links % ', '` a formatting operator as well as a cleaning one.
        if(Array.isArray(value))
            return value.join(replacement);

        // `%c` is a flag, not a class. It is stripped here rather than rejected so that the
        // spelling stays legal even though the trim it asks for is already unconditional.
        const run = (letters ?? []).filter(letter => 'c' !== letter);

        let source = (run.length ? '' : PERCENT_DEFAULT);

        for(const letter of run) {
            const piece = PERCENT_CLASS_SOURCE[letter];

            if(void null === piece)
                throw new DSLRuntimeError(`Unknown \`%\` sequence "%${ letter }"`, loc);

            source += (PERCENT_ZERO_WIDTH.has(letter) ? piece : `${ piece }+`);
        }

        return String(value).trim().replace(new RegExp(source, 'g'), replacement);
    };

    /** One piece of a `~` pattern: a `'quoted'` literal, or a unit with an optional `?`. */
    const FORMAT_PIECE = /'([^']*)'|(hh|h|mm|m|ss|s)(\?)?/g;

    /** Milliseconds per `~` unit letter. */
    const FORMAT_SCALE = Object.freeze({ h: MS_PER_HOUR, m: MS_PER_MINUTE, s: MS_PER_SECOND });

    /** `<duration> ~ <pattern>` — e.g. `300000 ~ "hh?:mm:ss"` → `"05:00"`.
     *
     * - `hh` / `mm` / `ss` pad to two digits; `h` / `m` / `s` do not.
     * - The **largest** unit present absorbs the overflow: `"mm:ss"` on 90 minutes is
     *   `"90:00"`, not `"30:00"`.
     * - A unit followed by `?` is dropped when it is zero **and** every unit before it was
     *   dropped too — together with the literal text straight after it. So `"hh?:mm:ss"`
     *   reads `"05:00"` for five minutes and `"01:05:00"` for an hour more.
     * - Everything else in the pattern is literal, and `'quoted'` text always is — so a
     *   pattern can say `m' min'` without the `m` in "min" being read as minutes. Seconds
     *   round down.
     * - A value that is not a number (and so not a duration) renders as empty, like any
     *   other missing value in an interpolation.
     * @param {Number} value - milliseconds
     * @param {String} pattern
     * @return {String}
     */
    const format = (value, pattern) => {
        if(!Number.isFinite(value))
            return '';

        let sign = (value < 0 ? '-' : '')
            , remaining = Math.floor(Math.abs(value) / MS_PER_SECOND) * MS_PER_SECOND
            , pieces = []
            , last = 0;

        // Split the pattern into literal text and unit tokens, in order.
        for(const match of pattern.matchAll(FORMAT_PIECE)) {
            if(match.index > last)
                pieces.push({ text: pattern.slice(last, match.index) });

            if(void null !== match[1])
                pieces.push({ text: match[1] });
            else
                pieces.push({ unit: match[2], optional: !!match[3] });

            last = match.index + match[0].length;
        }

        if(last < pattern.length)
            pieces.push({ text: pattern.slice(last) });

        let output = ''
            , leading = true
            , skipText = false;

        for(const piece of pieces) {
            if(void null !== piece.text) {
                if(!skipText)
                    output += piece.text;

                skipText = false;

                continue;
            }

            const scale = FORMAT_SCALE[piece.unit[0]]
                , amount = Math.floor(remaining / scale);

            remaining -= amount * scale;

            if(piece.optional && leading && 0 === amount) {
                skipText = true;

                continue;
            }

            leading = false;
            output += (2 === piece.unit.length ? String(amount).padStart(2, '0') : String(amount));
        }

        return sign + output;
    };

    /** A deterministic generator (mulberry32). Seeded, so a test that asserts which reply
     * `any from` picked stays stable across runs.
     * @param {Number} [seed = 1]
     * @return {function(): Number} values in `[0, 1)`
     */
    const createSeededRandom = (seed = 1) => {
        let state = (seed >>> 0) || 1;

        return () => {
            state = (state + 0x6D2B79F5) >>> 0;

            let value = state;

            value = Math.imul(value ^ (value >>> 15), value | 1);
            value ^= value + Math.imul(value ^ (value >>> 7), value | 61);

            return (((value ^ (value >>> 14)) >>> 0) / 4294967296);
        };
    };

    /** The real clock. */
    const createSystemClock = () => ({
        now: () => Date.now(),
        setTimeout: (body, delay) => setTimeout(body, delay),
        clearTimeout: (handle) => clearTimeout(handle),
    });

    /** Yields to the microtask queue a few times, so chained `await`s settle. */
    const flush = async() => {
        for(let turn = 0; turn < 8; ++turn)
            await new Promise(resolve => queueMicrotask(resolve));
    };

    /** A clock whose time only moves when a test says so.
     * @param {Number} [start = 0]
     * @return {Object} a clock with an extra `advance(ms)` and `pending` count
     */
    const createFakeClock = (start = 0) => {
        let time = start
            , sequence = 0
            , timers = new Map();

        return {
            now: () => time,

            setTimeout(body, delay) {
                const handle = ++sequence;

                timers.set(handle, { at: time + Math.max(0, delay | 0), body });

                return handle;
            },

            clearTimeout(handle) {
                timers.delete(handle);
            },

            get pending() {
                return timers.size;
            },

            /** Runs every timer that falls due within `span`, in order.
             * @param {Number} span - milliseconds to advance
             */
            async advance(span) {
                const target = time + span;

                while(true) {
                    const due = [...timers.entries()]
                        .filter(([, timer]) => timer.at <= target)
                        .sort((left, right) => left[1].at - right[1].at);

                    if(!due.length)
                        break;

                    const [handle, timer] = due[0];

                    timers.delete(handle);
                    time = timer.at;
                    timer.body();

                    await flush();
                }

                time = target;

                await flush();
            },
        };
    };

    /** An in-memory Twitch stand-in.
     *
     * Channels are plain records; everything a script can read off `#` or `/name` is just a
     * property. Enough to drive the language, and nothing more.
     * @param {object} [options]
     * @param {Object<String, Object>} [options.channels]
     * @param {String} [options.current] - the channel `#` refers to
     * @return {Object}
     */
    const createTwitchRealm = ({ channels = {}, current = null } = {}) => {
        const records = new Map(Object.entries(channels).map(([name, record]) => [name.toLowerCase(), Object.assign({ name, live: false }, record)]));

        return {
            name: 'TWITCH',

            /** @param {String} name @return {?Object} */
            channel(name) {
                return (records.get(String(name).toLowerCase()) ?? null);
            },

            /** The channel `#` resolves to when nothing narrower is in scope. */
            get current() {
                return (null == current ? null : this.channel(current));
            },

            set current(name) {
                current = name;
            },

            /** @param {String} name @param {object} record @return {Object} */
            define(name, record) {
                const entry = Object.assign({ name, live: false }, record);

                records.set(name.toLowerCase(), entry);

                return entry;
            },

            /** A realm-qualified path, e.g. `TWITCH/shroud`. */
            subject(path) {
                return this.channel(path);
            },

            /** `[badge]` — does the subject carry this badge? */
            badge(name, subject) {
                const badges = (subject?.badges ?? []);

                return (badges.includes(name) ? name : null);
            },

            /** `@user` */
            user(name, subject) {
                const users = (subject?.users ?? {});

                return (users[name] ?? { name });
            },

            /** Where `goto` lands. Recorded rather than performed. */
            visited: [],

            goto(target) {
                this.visited.push(target);

                if(null != target && typeof target === 'object' && 'name' in target)
                    current = target.name;
            },
        };
    };

    /** The default verb set: `POST` and `REPLY`, both writing to an in-memory sink.
     * @param {Array<Object>} sink
     * @return {Object<String, Function>}
     */
    const createDefaultVerbs = (sink) => ({
        /** Sends a message to the channel in scope. */
        POST(context, value) {
            return deliver(sink, 'POST', context, value, null);
        },

        /** Replies to whoever produced the event in scope. */
        REPLY(context, value) {
            return deliver(sink, 'REPLY', context, value, (context.subject?.sender ?? null));
        },
    });

    /**
     * Shared body of `POST` / `REPLY`.
     *
     * A blank message is dropped rather than sent — the mockup's `REPLY \`\`` is a real
     * pattern, and Twitch would reject it anyway.
     * @param {object} sink - The delivery sink
     * @param {string} verb - The delivery verb ('POST' or 'REPLY')
     * @param {object} context - The execution context
     * @param {*} value - The message value
     * @param {string|null} to - Target recipient
     * @returns {boolean} Whether anything was sent
     */
    const deliver = (sink, verb, context, value, to) => {
        const text = (null == value ? '' : String(value));

        if(/^\s*$/.test(text)) {
            context.runtime.logger.warn(`${ verb } skipped: the message was empty`);

            return false;
        }

        sink.push({ verb, text, to, channel: (context.channel?.name ?? null), at: context.runtime.now() });

        return true;
    };

    /** Builds the object a compiled script executes against.
     * @param {object} [options]
     * @param {Object<String, Object>} [options.realms] - extra realms, merged over `TWITCH`
     * @param {Object<String, Function>} [options.verbs] - extra verbs, merged over the defaults
     * @param {Object<String, *>} [options.constants] - values bare identifiers resolve to
     * @param {object} [options.clock] - `{ now, setTimeout, clearTimeout }`
     * @param {Function} [options.random] - returns `[0, 1)`
     * @param {object} [options.logger] - `{ log, warn, error }`
     * @param {{ steps: Number, wallMs: Number }} [options.limits]
     * @param {object} [options.jsBindings] - the object `&Path.fn()` walks. **Empty by
     *   default**, deliberately: a script naming `&datetime.now` should fail as loudly as one
     *   naming `DISCORD` until the host has decided to expose it.
     * @param {Object<String, String>} [options.jsPermissions] - dotted path -> required
     *   permission, e.g. `{ 'datetime.now': 'read:datetime' }`. **Every** function the host
     *   binds must be listed, and every value must be on the permission list; either mistake
     *   is refused here, before a script can run.
     * @param {Array<String>} [options.permissions] - extra permissions for the list, added
     *   to {@link DEFAULT_PERMISSIONS}
     * @param {Function} [options.confirm] - `(text, { verb, channel, signal }) → Promise<Boolean>`:
     *   shows the viewer a message a `POST?` wants to send, and resolves `true` only if they
     *   chose to send it. `signal` (an `AbortSignal`) aborts when the script stops: close the
     *   question then. Without it, `POST?` fails when its line runs.
     * @return {Object}
     */
    const createRuntime = ({
        realms = {},
        verbs = {},
        constants = {},
        clock = createSystemClock(),
        wallClock = () => Date.now(),
        random = Math.random,
        logger = console,
        limits = {},
        jsBindings = {},
        jsPermissions = {},
        permissions: extraPermissions = [],
        settings = {},
        confirm = null,
    } = {}) => {
        const catalog = Object.freeze(new Set([...DEFAULT_PERMISSIONS, ...extraPermissions]));

        // Host mistakes are refused at start-up rather than at the first call: a path
        // mapped to a permission nobody can grant, a binding that shadows a built-in, and a
        // bound function with no permission at all.
        for(const [path, needed] of Object.entries(jsPermissions)) {
            if(!catalog.has(needed))
                throw new DSLRuntimeError(`\`&${ path }\` is mapped to \`${ needed }\`, which is not on the permission list`);

            if(owns(JS_BUILTINS, path.split('.')[0]))
                throw new DSLRuntimeError(`\`&${ path }\` is a built-in; it always needs \`eval:js\` and cannot be remapped`);
        }

        for(const name of Object.keys(jsBindings))
            if(owns(JS_BUILTINS, name))
                throw new DSLRuntimeError(`A host binding may not be called \`${ name }\`; \`&${ name }.*\` is the built-in`);

        const unmapped = []
            /**
             * Recursively collects all host calls and their paths.
             * @param {*} value - The object to scan
             * @param {string} path - Current path
             * @param {number} depth - Current recursion depth
             */
            , collect = (value, path, depth) => {
                if(typeof value === 'function') {
                    if(!owns(jsPermissions, path))
                        unmapped.push(path);

                    return;
                }

                if(null != value && typeof value === 'object' && depth < 4)
                    for(const key of Object.keys(value))
                        collect(value[key], (path ? `${ path }.${ key }` : key), depth + 1);
            };

        collect(jsBindings, '', 0);

        if(unmapped.length)
            throw new DSLRuntimeError(`Every host call needs a permission; map these in \`jsPermissions\`: ${ unmapped.map(path => `&${ path }`).join(', ') }`);

        let sink = []
            , budget = Object.assign({}, DEFAULT_LIMITS, limits)
            , listeners = new Set()
            , steps = 0
            , startedAt = wallClock();

        const registry = Object.assign({ TWITCH: createTwitchRealm() }, realms);

        // The `POST?` questions still waiting for the viewer
        const asking = new Set();

        const runtime = {
            sink,
            limits: budget,
            logger,
            constants,

            /** The script's plugin settings, by short name (`delay`, not `raid__delay`), as
             * the host stored them. A name the host leaves out reads as its declared default. */
            settings: Object.freeze(Object.assign({}, settings)),
            verbs: Object.assign(createDefaultVerbs(sink), verbs),

            /** @return {Number} */
            now: () => clock.now(),

            /** @return {Number} the number of steps taken so far */
            get steps() {
                return steps;
            },

            /** Charges one unit of budget against the current turn.
             *
             * Called at every statement and every loop iteration, which is what makes a
             * runaway script terminate instead of hanging the page.
             *
             * Elapsed time comes from `wallClock`, never from `clock`: `clock` is the
             * script's own sense of time and a test moves it in five-minute jumps, which
             * has nothing to do with how long the handler actually ran.
             * @param {object} [loc]
             * @throws {DSLLimitError}
             */
            step(loc) {
                if(++steps > budget.steps)
                    throw new DSLLimitError(`Script exceeded its budget of ${ budget.steps } steps in a single turn`, loc);

                if((wallClock() - startedAt) > budget.wallMs)
                    throw new DSLLimitError(`A single turn ran longer than ${ budget.wallMs }ms`, loc);
            },

            /** Opens a new turn, restoring the full budget. Called by the compiler at each
             * timer tick and before each event handler. */
            beginTurn() {
                steps = 0;
                startedAt = wallClock();
            },

            /** @deprecated use `beginTurn` */
            resetBudget() {
                runtime.beginTurn();
            },

            /** @param {String} name @return {Object} @throws {DSLRuntimeError} */
            realm(name, loc) {
                const found = registry[name];

                if(!found)
                    throw new DSLRuntimeError(`Unknown realm ${ JSON.stringify(name) }. Registered realms: ${ Object.keys(registry).join(', ') || 'none' }`, loc);

                return found;
            },

            /** @return {Object} the default realm */
            get defaultRealm() {
                return registry.TWITCH;
            },

            /** @param {String} name @return {Boolean} */
            hasRealm: (name) => (name in registry),

            /** Waits, unless the script is already stopping.
             * @param {Number} milliseconds
             * @param {object} signal - `{ aborted }`
             * @return {Promise<Boolean>} false when the wait was cut short
             */
            sleep(milliseconds, signal) {
                return new Promise(resolve => {
                    if(signal?.aborted)
                        return resolve(false);

                    const handle = clock.setTimeout(() => {
                        signal?.forget(cancel);
                        resolve(!signal?.aborted);
                    }, milliseconds);

                    /** Ends the wait early when the script is stopped: clears the timer and resolves `false`. */
                    const cancel = () => {
                        clock.clearTimeout(handle);
                        resolve(false);
                    };

                    signal?.onAbort(cancel);
                });
            },

            /**
             * Picks a random item from the list.
             * @param {Array} items - The list to pick from
             * @param {object} loc - Source location
             * @returns {*} One item, chosen with the injected source
             */
            pick(items, loc) {
                if(!Array.isArray(items) || !items.length)
                    throw new DSLRuntimeError('`any from` was given nothing to choose from', loc);

                return items[Math.floor(random() * items.length) % items.length];
            },

            /** @return {Number} */
            random: () => random(),

            /** Expands a range into an array.
             * @param {Number} from
             * @param {Number} to
             * @param {Boolean} inclusive
             * @return {Array<Number>}
             */
            range(from, to, inclusive, loc) {
                const start = Number(from)
                    , end = Number(to);

                if(!Number.isFinite(start) || !Number.isFinite(end))
                    throw new DSLRuntimeError('A range needs two numbers', loc);

                const step = (end < start ? -1 : 1)
                    , last = (inclusive ? end : end - step)
                    , values = [];

                for(let value = start; (step > 0 ? value <= last : value >= last); value += step) {
                    this.step(loc);
                    values.push(value);
                }

                return values;
            },

            /** Registers an event handler. Returns its remover.
             * @param {Function} handler
             * @return {Function}
             */
            subscribe(handler) {
                listeners.add(handler);

                return () => listeners.delete(handler);
            },

            /** Delivers an event to every live `await`.
             * @param {object} event
             * @return {Promise<void>}
             */
            async dispatch(event) {
                for(const handler of [...listeners])
                    await handler(event);
            },

            /** @return {Number} */
            get listenerCount() {
                return listeners.size;
            },

            /** Calls a verb.
             * @param {String} name
             * @param {object} context
             * @param {*} value
             * @param {object} [loc]
             * @return {Promise<*>}
             */
            async invokeVerb(name, context, value, loc) {
                const verb = runtime.verbs[name];

                if(typeof verb !== 'function')
                    throw new DSLRuntimeError(`Unknown verb ${ JSON.stringify(name) }. Registered verbs: ${ Object.keys(runtime.verbs).join(', ') }`, loc);

                return verb(context, value, loc);
            },

            /** `POST?`: asks the viewer first, and sends only if they say yes.
             *
             * Returns at once. The question is left open in the background, so a waiting
             * `POST?` spends no steps and holds up no other handler; the lines after it run
             * straight away. A "no", no answer, or a script stopped meanwhile sends nothing;
             * stopping the script also aborts the `signal` the host got, so it can close the question.
             * @param {String} name - the verb, always `POST` today
             * @param {object} context
             * @param {*} value
             * @param {object} [loc]
             * @return {Boolean} whether a question was asked
             * @throws {DSLRuntimeError} when the host cannot ask
             */
            ask(name, context, value, loc) {
                if(typeof confirm !== 'function')
                    throw new DSLRuntimeError(`\`${ name }?\` asks the viewer first, but this host can't ask. Write \`${ name }\` to send without asking`, loc);

                if(typeof runtime.verbs[name] !== 'function')
                    throw new DSLRuntimeError(`Unknown verb ${ JSON.stringify(name) }. Registered verbs: ${ Object.keys(runtime.verbs).join(', ') }`, loc);

                const text = (null == value ? '' : String(value));

                // Nothing to show, so nothing to ask: the same rule as a plain `POST`.
                if(/^\s*$/.test(text)) {
                    logger.warn(`${ name }? skipped: the message is empty`);

                    return false;
                }

                // A busy handler must not stack up questions faster than one viewer can answer.
                if(asking.size >= MAX_OPEN_QUESTIONS) {
                    logger.warn(`${ name }? skipped: ${ MAX_OPEN_QUESTIONS } questions are already waiting for an answer`);

                    return false;
                }

                // Stopping the script closes the question: the host gets a standard `AbortSignal`
                const closer = new AbortController()
                    /** Aborts the host's question when the script stops. */
                    , close = () => closer.abort();

                context.signal?.onAbort(close);

                const question = Promise.resolve()
                    .then(() => confirm(text, { verb: name, channel: (context.channel?.name ?? null), signal: closer.signal }))
                    .then(answer => {
                        if(context.signal?.aborted) {
                            logger.log(`${ name }? not sent: the script stopped`);

                            return false;
                        }

                        if(true !== answer) {
                            logger.log(`${ name }? not sent: the viewer didn't click Send`);

                            return false;
                        }

                        return runtime.verbs[name](context, value, loc);
                    })
                    .catch(error => {
                        const failure = (error instanceof DSLError ? error : new DSLRuntimeError(`${ name }? failed: ${ error?.message ?? error }`, loc));

                        logger.error(failure.codeFrame ? failure.codeFrame() : failure);
                    })
                    .finally(() => {
                        context.signal?.forget(close);
                        asking.delete(question);
                    });

                asking.add(question);

                return true;
            },

            /** Resolves once every open `POST?` question has been answered.
             * @return {Promise<void>}
             */
            async answered() {
                while(asking.size)
                    await Promise.allSettled([...asking]);
            },

            /** @return {Number} how many `POST?` questions are waiting for the viewer */
            get openQuestions() {
                return asking.size;
            },

            /** Navigates. Delegates to the realm that owns the target. */
            goto(target, context, loc) {
                const realm = (context.realm ?? runtime.defaultRealm);

                if(typeof realm?.goto !== 'function')
                    throw new DSLRuntimeError('The realm in scope cannot handle `goto`', loc);

                return realm.goto(target);
            },

            parseDuration,
            percent,
            format,

            /** Asserts that the block in scope was granted `name`.
             *
             * The test is an exact `Set.has` and there is no prefix logic anywhere in this
             * file — that absence is the feature. `+eval` must not grant `eval:calc`,
             * because a grant that silently widens is a grant nobody can audit; and
             * `+eval:calc` must not grant `eval`, because the narrow spelling is the one a
             * cautious author reached for on purpose.
             * @param {String} name
             * @param {object} context
             * @param {object} [loc]
             * @throws {DSLPermissionError}
             */
            requirePermission(name, context, loc) {
                const granted = context?.permissions
                    , wildcard = wildcardFor(name);

                // Exact, or one explicit `.*` one level up — and nothing else. `+eval` does not
                // grant `eval:calc`, and `+read:html.*` does not reach `read:html.a.b`.
                if(granted?.has(name) || (null !== wildcard && granted?.has(wildcard)))
                    return true;

                const held = [...(context?.permissions ?? [])].sort();

                throw new DSLPermissionError(`This block was not granted \`+${ name }\`. Add it to the enclosing \`using\` header. Granted here: ${ held.map(entry => `+${ entry }`).join(' ') || 'nothing' }`, loc);
            },

            /** The permission list this runtime accepts. */
            permissions: catalog,

            /** Checks that a `using` header's grant is on the list. Called by the compiler,
             * so a typo stops the script before anything runs.
             * @param {String} grant - without the `+`
             * @param {object} [loc]
             * @throws {DSLPermissionError}
             */
            checkGrant(grant, loc) {
                if(grant.endsWith('.*')) {
                    const prefix = grant.slice(0, -1);

                    for(const entry of catalog)
                        if(entry.startsWith(prefix) && !entry.slice(prefix.length).includes('.'))
                            return true;

                    throw new DSLPermissionError(`\`+${ grant }\` matches nothing on the permission list. Known: ${ [...catalog].map(entry => `+${ entry }`).join(' ') }`, loc);
                }

                if(catalog.has(grant))
                    return true;

                throw new DSLPermissionError(`Unknown permission \`+${ grant }\`. Known: ${ [...catalog].map(entry => `+${ entry }`).join(' ') }`, loc);
            },

            /** Calls a host binding named by a dotted path.
             *
             * Resolution is a walk over a plain object the host supplied, followed by a
             * call. At no point does a string become code: there is no `eval` and no
             * `new Function` in this language's implementation, and `&` is the construct
             * that would most obviously have wanted one.
             * @param {Array<String>} path
             * @param {Array<*>} args
             * @param {object} context
             * @param {object} [loc]
             * @return {*}
             */
            invokeJS(path, args, context, loc) {
                const key = path.join('.')
                    , builtin = owns(JS_BUILTINS, path[0])
                    , reading = (null == args);

                if(builtin) {
                    if(2 !== path.length || !owns(JS_BUILTINS[path[0]], path[1]))
                        throw new DSLRuntimeError(`\`&${ key }\` is not part of the built-in set. Available: ${ Object.keys(JS_BUILTINS[path[0]]).map(name => `&${ path[0] }.${ name }`).join(', ') }`, loc);

                    runtime.requirePermission(BUILTIN_JS_PERMISSION, context, loc);
                } else {
                    if(!owns(jsPermissions, key))
                        throw new DSLRuntimeError(`No host binding for \`&${ key }\`. Registered: ${ Object.keys(jsPermissions).map(name => `&${ name }`).join(', ') || 'none' }`, loc);

                    runtime.requirePermission(jsPermissions[key], context, loc);
                }

                let holder = null
                    , target = (builtin ? JS_BUILTINS : jsBindings);

                for(const segment of path) {
                    if(FORBIDDEN_SEGMENTS.has(segment))
                        throw new DSLRuntimeError(`\`&${ key }\` walks through ${ JSON.stringify(segment) }, which is never allowed`, loc);

                    const container = (null != target && (typeof target === 'object' || typeof target === 'function'));

                    if(!container || !owns(target, segment))
                        throw new DSLRuntimeError(`No host binding for \`&${ key }\`. Registered: ${ Object.keys(jsPermissions).map(name => `&${ name }`).join(', ') || 'none' }`, loc);

                    holder = target;
                    target = target[segment];
                }

                // A method is only ever called and a constant only ever read, so no function
                // value — and no live object — ever lands in a script.
                if(reading) {
                    if(typeof target === 'function')
                        throw new DSLRuntimeError(`\`&${ key }\` is a method; call it: \`&${ key }( ... )\``, loc);

                    if(null != target && typeof target === 'object')
                        throw new DSLRuntimeError(`\`&${ key }\` is not a constant`, loc);

                    return target;
                }

                if(typeof target !== 'function')
                    throw new DSLRuntimeError(`\`&${ key }\` is a constant, not a method; read it without parentheses: \`&${ key }\``, loc);

                return target.apply(holder, args);
            },

            /** Creates a root execution context. */
            createContext({ subject = null, channel = null, realm = null, permissions = [] } = {}) {
                return createContext(runtime, { subject, channel, realm: (realm ?? registry.TWITCH), permissions });
            },
        };

        return runtime;
    };

    /** A cancellation token. Kept deliberately small — `AbortController` exists, but the
     * scripts here need `onAbort`/`forget` more than they need DOM events. */
    const createSignal = () => {
        let handlers = new Set()
            , aborted = false;

        return {
            get aborted() {
                return aborted;
            },

            onAbort(handler) {
                if(aborted)
                    handler();
                else
                    handlers.add(handler);
            },

            forget(handler) {
                handlers.delete(handler);
            },

            abort() {
                if(aborted)
                    return;

                aborted = true;

                for(const handler of [...handlers])
                    handler();

                handlers.clear();
            },
        };
    };

    /** Builds an execution context.
     *
     * `subjects` is indexed by lexical depth: the compiler resolves each `.prop` to a fixed
     * slot at compile time, so a nested `where` reading `.href` cannot accidentally see the
     * enclosing `await`'s subject.
     *
     * `envs` is the same idea for variables, and its sharing rule is what makes the two
     * binding arrows differ. `child` builds the next array with `concat`, which copies the
     * *array* but leaves every ancestor `Map` shared **by reference**. So a write into
     * `envs[depth]` lands in a Map only this subtree holds, while a write into
     * `envs[parentDepth]` lands in one every sibling subtree is already holding — which is
     * precisely "visible to my later siblings too", achieved without a single scope-chain
     * walk at runtime.
     * @param {object} runtime
     * @param {object} seed
     * @return {Object}
     */
    const createContext = (runtime, { subject, channel, realm, permissions = [] }) => {
        const signal = createSignal();

        /**
         * Creates a context object.
         * @param {Array} subjects - Subjects array
         * @param {Array} envs - Environment array
         * @param {object} currentChannel - Current channel
         * @param {object} currentRealm - Current realm
         * @param {object} granted - Granted permissions
         * @param {object} hold - Hold object
         * @param {string} route - Current route
         * @param {number} [callDepth=0] - Current call depth
         * @returns {object} The context object
         */
        const make = (subjects, envs, currentChannel, currentRealm, granted, hold, route, callDepth = 0) => ({
            runtime,
            signal,
            subjects,
            envs,
            permissions: granted,
            channel: currentChannel,
            realm: currentRealm,

            /** The installation of the nearest enclosing `await`, or null at the top level.
             * A nested `await` asks it whether it has already been installed, and whether
             * the enclosing `with (...)` scopes still admit an event. */
            hold,

            /** Which loop iteration this context sits in, below `hold`: `/0/2` is the
             * third item of a `with` inside the first subject of a `using`. Lets a nested
             * `await` install once per iteration rather than once in total. */
            route,

            /** How many function calls deep this context is. */
            callDepth,

            /** The innermost bound subject. */
            get subject() {
                return subjects[subjects.length - 1];
            },

            /** Opens a nested lexical scope.
             * @param {*} value - the new subject
             * @param {object} [options]
             * @return {Object}
             */
            child(value, { channel: nextChannel, realm: nextRealm, permissions: nextPermissions, hold: nextHold, route: nextRoute } = {}) {
                const resolved = (nextChannel !== void null
                    ? nextChannel
                    : (isChannelLike(value) ? value : (value?.channel ?? currentChannel)));

                return make(subjects.concat([value]), envs.concat([new Map()]), resolved, (nextRealm ?? currentRealm), (nextPermissions ?? granted),
                    (nextHold !== void null ? nextHold : hold), (nextRoute ?? route), callDepth);
            },

            /** A fresh frame for a function call: same subject, channel and signal, but none
             * of the caller's variables, and exactly the grants the function declared.
             * @param {Set<String>} permissions
             * @return {Object}
             */
            frame(permissions) {
                return make([subjects[subjects.length - 1]], [new Map()], currentChannel, currentRealm, permissions, null, '', callDepth + 1);
            },

            onAbort: (handler) => signal.onAbort(handler),

            /** Cancels every pending wait and subscription under this context. */
            stop: () => signal.abort(),
        });

        return make([subject], [new Map()], channel, realm, Object.freeze(new Set(permissions)), null, '');
    };

    /** @param {*} value @return {Boolean} true when the value looks like a channel record */
    const isChannelLike = (value) => (null != value && typeof value === 'object' && typeof value.name === 'string' && 'live' in value);

    globalThis.TTV_DSL.runtime = {
        createRuntime,
        createContext,
        createSignal,
        createTwitchRealm,
        createDefaultVerbs,
        createSystemClock,
        createFakeClock,
        createSeededRandom,
        parseDuration,
        percent,
        format,
        isChannelLike,
        flush,
        DEFAULT_LIMITS,
        PERCENT_CLASS_SOURCE,
        PERCENT_ZERO_WIDTH,
        PERCENT_DEFAULT,
        BUILTIN_JS_PERMISSION,
        BUDGET_GRANTS,
        JS_BUILTINS,
        MAX_ARRAY_FROM,
        BLOCKED_STATICS,
        DEFAULT_PERMISSIONS,
    };

    globalThis.TTV_DSL.createRuntime = createRuntime;
})();

if(typeof module === 'object' && module?.exports)
    module.exports = globalThis.TTV_DSL;
