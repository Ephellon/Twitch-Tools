/*** /dsl/tests/ask.test.js - `POST?`: ask the viewer before sending
 *
 * The host's `confirm` hook is faked with a question the test answers by hand, so every
 * test can check what happens *while* the viewer has not answered yet: the handler has
 * already returned, other handlers still run, and nothing has been sent.
 */

;

(() => {
    const { run, createRuntime, check, highlight } = globalThis.TTV_DSL;
    const { createFakeClock, createTwitchRealm } = globalThis.TTV_DSL.runtime;

    /** A `confirm` hook whose questions stay open until the test answers them.
     * @return {Object} `{ confirm, questions }`; each question is `{ text, details, answer(value) }`
     */
    const viewer = () => {
        const questions = [];

        const confirm = (text, details) => new Promise(answer => questions.push({ text, details, answer }));

        return { confirm, questions };
    };

    /** Builds a runtime with the given `confirm` hook and a logger that keeps what it gets.
     * @param {Object} [options]
     * @return {Object} `{ runtime, logs }`
     */
    const harness = ({ confirm = null, limits } = {}) => {
        const logs = { log: [], warn: [], error: [] }
            , runtime = createRuntime({
                clock: createFakeClock(0),
                realms: { TWITCH: createTwitchRealm({ current: 'ginger_enby', channels: { ginger_enby: { live: true } } }) },
                logger: { log: entry => logs.log.push(entry), warn: entry => logs.warn.push(entry), error: entry => logs.error.push(entry) },
                confirm,
                limits,
            });

        return { runtime, logs };
    };

    /** @return {Array<String>} the text of everything sent */
    const sent = (runtime) => runtime.sink.map(entry => entry.text);

    /** @return {Array<String>} the messages of a script's diagnostics */
    const problems = (source) => check(source).map(diagnostic => diagnostic.message);

    describe('POST? / the language', () => {
        it('accepts `POST?` at the start of a line', () => {
            assert.deepEqual(problems('await (.message is *)\n    POST? `hi`\n'), []);
        });

        it('refuses a space between the verb and the "?"', () => {
            const [message] = problems('POST ? "hi"\n');

            assert.match(message, /This "\?" is out of place\. A "\?" goes only right after `POST`, with no space/);
        });

        it('refuses `REPLY?` and host verbs, naming the fix', () => {
            assert.match(problems('REPLY? "hi"\n')[0], /`REPLY\?` can't ask first\. Only `POST\?` can\. Write `REPLY`, without the "\?"/);
            assert.match(problems('WHISPER? "hi"\n')[0], /`WHISPER\?` can't ask first/);
        });

        it('refuses `POST?` inside a value', () => {
            assert.match(problems('POST (POST? 1)\n')[0], /`POST\?` must be on a line of its own\. It can't be part of a value/);
        });

        it('refuses a "?" anywhere else', () => {
            assert.match(problems('5 -> wait?\n')[0], /This "\?" is out of place/);
            assert.match(problems('POST USERNAME?\n')[0], /This "\?" is out of place/);
            assert.match(problems('POST `${ 1? }`\n')[0], /This "\?" is out of place/);
        });

        it('leaves a "?" in text, a template or a comment alone', () => {
            assert.deepEqual(problems('5:00 -> wait_time\nPOST `${ wait_time ~ "hh?:mm:ss" }`\n'), []);
            assert.deepEqual(problems('// ready?\nPOST `ready?`\n'), []);
            assert.deepEqual(problems('POST "why?"\nPOST \'how?\'\n/* who? */\nPOST `really? ${ USERNAME }`\n'), []);
        });

        it('marks the node, and only an asking verb', () => {
            const program = globalThis.TTV_DSL.parse('POST? "a"\nPOST "b"\n');

            assert.equal(program.body[0].ask, true);
            assert.equal('ask' in program.body[1], false);
        });

        it('colours `POST?` as one verb', () => {
            const [first] = highlight('POST? "hi"');

            assert.deepEqual([first.type, first.text], ['verb', 'POST?']);
        });
    });

    describe('POST? / asking the viewer', () => {
        it('sends once the viewer says yes', async() => {
            const { confirm, questions } = viewer()
                , { runtime } = harness({ confirm });

            await run('await (.message is *)\n    POST? `hi ${ .sender }`\n', runtime);
            await runtime.dispatch({ message: "hello", sender: 'jjay_89' });

            assert.equal(questions.length, 1);
            assert.equal(questions[0].text, 'hi jjay_89');
            assert.deepEqual(sent(runtime), [], 'nothing is sent before the answer');

            questions[0].answer(true);
            await runtime.answered();

            assert.deepEqual(sent(runtime), ['hi jjay_89']);
            assert.equal(runtime.sink[0].verb, 'POST');
        });

        it('sends nothing on "no" or on no answer', async() => {
            const { confirm, questions } = viewer()
                , { runtime, logs } = harness({ confirm });

            await run('await (.message is *)\n    POST? `hi`\n', runtime);
            await runtime.dispatch({ message: "one" });
            await runtime.dispatch({ message: "two" });

            questions[0].answer(false);
            questions[1].answer(null);
            await runtime.answered();

            assert.deepEqual(sent(runtime), []);
            assert.deepEqual(logs.log, ["POST? not sent: the viewer didn't click Send", "POST? not sent: the viewer didn't click Send"]);
        });

        it('does not hold up the lines after it, or other handlers', async() => {
            const { confirm, questions } = viewer()
                , { runtime } = harness({ confirm });

            await run('await (.message is *)\n    POST? `asked`\n    POST `after`\n\nawait (.message is *)\n    POST `other`\n', runtime);
            await runtime.dispatch({ message: "hi" });

            assert.deepEqual(sent(runtime), ['after', 'other']);
            assert.equal(runtime.openQuestions, 1);

            questions[0].answer(true);
            await runtime.answered();

            assert.deepEqual(sent(runtime), ['after', 'other', 'asked']);
        });

        it('spends no steps while it waits', async() => {
            const { confirm, questions } = viewer()
                , { runtime, logs } = harness({ confirm, limits: { steps: 10 } });

            await run('await (.message is *)\n    POST? `hi`\n', runtime);
            await runtime.dispatch({ message: "hi" });

            const steps = runtime.steps;

            questions[0].answer(true);
            await runtime.answered();

            assert.equal(runtime.steps, steps);
            assert.deepEqual(logs.error, []);
            assert.deepEqual(sent(runtime), ['hi']);
        });

        it('passes the channel to the host', async() => {
            const { confirm, questions } = viewer()
                , { runtime } = harness({ confirm });

            await run('using /ginger_enby\n    POST? `hi`\n', runtime);

            assert.deepEqual([questions[0].details.verb, questions[0].details.channel], ['POST', 'ginger_enby']);
            assert.equal(questions[0].details.signal.aborted, false);
        });

        it('closes the question and sends nothing if the script stops first', async() => {
            const { confirm, questions } = viewer()
                , { runtime, logs } = harness({ confirm });

            const context = await run('await (.message is *)\n    POST? `hi`\n', runtime);

            await runtime.dispatch({ message: "hi" });
            context.stop();

            assert.equal(questions[0].details.signal.aborted, true, 'the host is told to close the question');

            questions[0].answer(true);
            await runtime.answered();

            assert.deepEqual(sent(runtime), []);
            assert.deepEqual(logs.log, ['POST? not sent: the script stopped']);
        });

        it('does not ask about an empty message', async() => {
            const { confirm, questions } = viewer()
                , { runtime, logs } = harness({ confirm });

            await run('await (.message is *)\n    POST? ``\n', runtime);
            await runtime.dispatch({ message: "hi" });

            assert.equal(questions.length, 0);
            assert.deepEqual(logs.warn, ['POST? skipped: the message is empty']);
        });

        it('keeps at most three questions open', async() => {
            const { confirm, questions } = viewer()
                , { runtime, logs } = harness({ confirm });

            await run('await (.message is *)\n    POST? `hi`\n', runtime);

            for(let index = 0; index < 5; ++index)
                await runtime.dispatch({ message: "hi" });

            assert.equal(questions.length, 3);
            assert.equal(logs.warn.length, 2);

            questions.forEach(question => question.answer(true));
            await runtime.answered();

            assert.deepEqual(sent(runtime), ['hi', 'hi', 'hi']);
        });

        it('fails when its line runs if the host cannot ask', async() => {
            const { runtime, logs } = harness();

            await run('await (.message is *)\n    POST? `hi`\n    POST `after`\n', runtime);
            await runtime.dispatch({ message: "hi" });

            assert.equal(logs.error.length, 1);
            assert.match(String(logs.error[0]), /`POST\?` asks the viewer first, but this host can't ask\. Write `POST` to send without asking/);
            assert.deepEqual(sent(runtime), []);
        });

        it('reports a host whose question fails, and sends nothing', async() => {
            const { runtime, logs } = harness({ confirm: () => Promise.reject(new Error("dialog broke")) });

            await run('POST? `hi`\n', runtime);
            await runtime.answered();

            assert.equal(logs.error.length, 1);
            assert.match(String(logs.error[0]), /dialog broke/);
            assert.deepEqual(sent(runtime), []);
        });
    });
})();

if(typeof module === 'object' && module?.exports)
    module.exports = globalThis.TTV_DSL;
