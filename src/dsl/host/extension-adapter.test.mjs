/*** /dsl/host/extension-adapter.test.mjs
 * Runs the host conformance suite against the extension's adapter (src/lib/dsl-host.js).
 */

import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createAdapter, askMarkup, ASK_TIMEOUT } from '../../lib/dsl-host.js';

const require = createRequire(import.meta.url);
const { runConformance } = require('./host-conformance.test.js');

let { passed, failed } = await runConformance(createAdapter);

// `POST?`: the extension's own dialog, which the shared suite can't know about
const checks = {
    'POST? asks with plugin name, Send/Skip, 60 s, closes on stop, pauses on hover'() {
        const asked = []
            , adapter = createAdapter({ Chat: {}, STREAMER: {}, USERNAME: 'me', plugin: { name: 'Raid Bot' }, confirm: (...args) => (asked.push(args), Promise.resolve(true)) });

        const closer = new AbortController();

        return adapter.options.confirm('hi', { signal: closer.signal }).then(answer => {
            assert.equal(answer, true);
            assert.equal(asked.length, 1);
            assert.match(asked[0][0], /title="Raid Bot &mdash; TTV Tools" okay="Send" deny="Skip"/);
            assert.match(asked[0][0], /<h2>Wants to\.\.\.<\/h2>/);
            assert.match(asked[0][0], /<blockquote>hi<\/blockquote>/);
            assert.deepEqual(asked[0].slice(1), [ASK_TIMEOUT, closer.signal, true]);
        });
    },

    'POST? uses the global full-page confirm.page, not the silent confirm.timed'() {
        const saved = globalThis.confirm
            , used = [];

        globalThis.confirm = Object.assign(() => true, {
            page: (...args) => (used.push(['page', args.length]), Promise.resolve(true)),
            timed: () => (used.push(['timed']), Promise.resolve(true)),
        });

        try {
            return createAdapter({ Chat: {}, STREAMER: {}, USERNAME: 'me' }).options.confirm('hi')
                .then(answer => {
                    assert.equal(answer, true);
                    assert.deepEqual(used, [['page', 4]]);
                });
        } finally {
            globalThis.confirm = saved;
        }
    },

    'POST? counts only a yes: no and a timed-out dialog (null) are a Skip'() {
        const answers = [false, null, void 0]
            , adapter = createAdapter({ Chat: {}, STREAMER: {}, USERNAME: 'me', confirm: () => Promise.resolve(answers.shift()) });

        return Promise.all([adapter.options.confirm('a'), adapter.options.confirm('b'), adapter.options.confirm('c')])
            .then(results => assert.deepEqual(results, [false, false, false]));
    },

    'POST? asks a new question each time, so confirm never reuses an earlier answer'() {
        assert.notEqual(askMarkup('Bot', 'hi', 1), askMarkup('Bot', 'hi', 2));
    },

    'POST? dialog shows chat text and the plugin name as text, never as HTML'() {
        const markup = askMarkup('<b>Bot</b>', '<img src=x onerror=alert(1)>', 1);

        assert.doesNotMatch(markup, /<img|<b>/);
        // The title is read with getAttribute (one decode), then rendered as HTML: still text after both
        assert.match(markup, /title="&#38;#60;b&#38;#62;Bot/);
    },

    'POST? has no hook when there is no dialog to show'() {
        assert.equal('confirm' in createAdapter({ Chat: {}, STREAMER: {}, USERNAME: 'me' }).options, false);
    },
};

for(const [name, check] of Object.entries(checks))
    try {
        await check();
        ++passed;
        console.log(`  + ${ name }`);
    } catch(error) {
        ++failed;
        console.log(`  x ${ name }\n      ${ error.message }`);
    }

console.log(`\n  extension adapter: ${ passed } passed, ${ failed } failed`);
process.exitCode = failed ? 1 : 0;
