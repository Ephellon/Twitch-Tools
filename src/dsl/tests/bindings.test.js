/*** /dsl/tests/bindings.test.js - `name <- value` and `a <-> b`
 *
 * `<-` (or `<=`) binds a value written out in full, before anything else in its block runs —
 * before the script starts, at the top level. `<->` (or `<=>`) swaps two names' values, each
 * name keeping the slot it is bound in.
 */

;

(() => {
    const { run, createRuntime, parse, check, highlight } = globalThis.TTV_DSL;
    const { createFakeClock, createSeededRandom } = globalThis.TTV_DSL.runtime;

    /** Runs a script, optionally fires one event and moves the clock, and returns what was sent. */
    const fire = async(source, { event = null, advance = 0 } = {}) => {
        const failures = []
            , clock = createFakeClock(0)
            , runtime = createRuntime({
                clock,
                wallClock: () => 0,
                random: createSeededRandom(1),
                logger: { log() {}, warn() {}, error: (entry) => failures.push(String(entry)) },
            });

        await run(source, runtime, {});

        if(event)
            await runtime.dispatch(event);

        if(advance)
            await clock.advance(advance);

        return { texts: runtime.sink.map(entry => entry.text), failures };
    };

    const lines = (...rows) => rows.join('\n') + '\n';

    /** The parse error `source` raises, or `null`. */
    const parseError = (source) => {
        try {
            parse(source);
        } catch(error) {
            return error;
        }

        return null;
    };

    /** Asserts `source` is refused with a message matching `pattern`, at `line`:`column`. */
    const refuses = (source, pattern, line, column) => {
        const error = parseError(source);

        assert.ok(error, `expected an error for ${ JSON.stringify(source) }`);
        assert.equal(error.name, 'DSLParseError', error.message);
        assert.ok(pattern.test(error.message), error.message);

        if(null != line) {
            assert.equal(error.loc.line, line);
            assert.equal(error.loc.column, column);
        }
    };

    describe('bindings / `<-` binds a fixed value', () => {
        it('binds every kind of value written out in full', async() => {
            const { texts } = await fire(lines(
                'text_v <- "plain"',
                'tpl_v <- `a template`',
                'num_v <- 42',
                'neg_v <- -2.5',
                'time_v <- 1:30',
                'yes_v <- true',
                'list_v <- (`rock`, `paper`, 3, -1)',
                'range_v <- (1 ... 3, 9)',
                'POST `${ text_v } ${ tpl_v } ${ num_v } ${ neg_v } ${ time_v ~ "m:ss" } ${ yes_v } ${ list_v % "," } ${ range_v % "," }`',
            ));

            assert.deepEqual(texts, ['plain a template 42 -2.5 1:30 true rock,paper,3,-1 1,2,3,9']);
        });

        it('takes `<=` as the same thing', async() => {
            const { texts } = await fire(lines('greeting <= `yo`', 'POST greeting'));

            assert.deepEqual(texts, ['yo']);
        });

        it('accepts an ordinal and a presence word', () => {
            assert.equal(parseError(lines('pick_v <- 2nd', 'flag_v <- SOMETHING', 'any_v <- *')), null);
        });

        it('is set before the script starts', async() => {
            const { texts } = await fire(lines(
                'POST `first: ${ greeting }`',
                'await 1:00',
                '    POST `timer: ${ greeting }`',
                'greeting <- `hello`',
            ), { advance: 60000 });

            assert.deepEqual(texts, ['first: hello', 'timer: hello']);
        });

        it('inside a block, is set before the rest of that block runs', async() => {
            const { texts } = await fire(lines(
                'await (.message is SOMETHING)',
                '    POST `${ who }`',
                '    who <- `friend`',
            ), { event: { message: 'hi', sender: 'zip' } });

            assert.deepEqual(texts, ['friend']);
        });

        it('binds where `->` would: siblings share it by default', async() => {
            const { texts } = await fire(lines(
                'await 1:00',
                '    shift_note <- `checked in`',
                'await 1:10',
                '    POST `[${ shift_note }]`',
            ), { advance: 70000 });

            assert.deepEqual(texts, ['[checked in]']);
        });

        it('binds where `->` would: `+scope:local` keeps it in its block', async() => {
            const { texts } = await fire(lines(
                'using +scope:local',
                '    await 1:00',
                '        sib_note <- `a`',
                '    await 1:10',
                '        POST `[${ sib_note }]`',
            ), { advance: 70000 });

            assert.deepEqual(texts, ['[]']);
        });

        it('may still be rebound later with `->`', async() => {
            const { texts } = await fire(lines('mood <- `calm`', 'POST mood', '`loud` -> mood', 'POST mood'));

            assert.deepEqual(texts, ['calm', 'loud']);
        });

        it('allows the same name once per block', () => {
            assert.equal(parseError(lines('note_v <- 1', 'await 1:00', '    note_v <- 2')), null);
            refuses(lines('note_v <- 1', 'note_v <- 2'), /already set with `<-` in this block. A name can be set/, 2, 1);
        });
    });

    describe('bindings / `<-` refuses a value worked out at run time', () => {
        const cases = [
            ['a template with `${ }`', 'x <- `hi ${ .sender }`', /a template with `\$\{ \}`/i, 6],
            ['`calc`', 'x <- calc(1 + 2)', /`calc\( … \)`/i, 6],
            ['a name', 'x <- other_v', /a name/i, 6],
            ['a property', 'x <- .sender', /a property/i, 6],
            ['a channel property', 'x <- #live', /a property/i, 6],
            ['a setting', 'plugin p\n    setting delay: number 5\nx <- setting.delay', /a setting/i, 6],
            ['a host call', 'x <- &Math.max(1, 2)', /a host call/i, 6],
            ['`any from`', 'x <- any from (1, 2)', /`any from`/i, 6],
            ['the current subject', 'x <- _', /the current subject/i, 6],
            ['a computed list item', 'x <- (`a`, .sender)', /a property/i, 12],
            ['a computed range end', 'x <- (1 ... other_v)', /a name/i, 13],
            ['a comparison', 'x <- 1 is 1', /an expression/i, 6],
        ];

        for(const [label, source, pattern, column] of cases)
            it(`refuses ${ label }, pointing at it`, () => {
                const line = source.split('\n').length;

                refuses(source + '\n', pattern, line, column);
                refuses(source + '\n', /Use `->` instead/);
            });

        it('refuses a host constant', () => {
            refuses('x <- USERNAME\n', /a name/i, 1, 6);
        });
    });

    describe('bindings / names and placement', () => {
        it('refuses an ALL-CAPS name and a subject word', () => {
            refuses('LOUD <- 1\n', /needs a lower-case letter/, 1, 1);
            refuses('_ <- 1\n', /always means the current subject/, 1, 1);
            refuses('a_v <-> GREETING\n', /needs a lower-case letter/, 1, 9);
        });

        it('says where `<-` belongs when it turns up mid-expression', () => {
            refuses(lines('await (x <- 5:00)', '    POST `a`'), /must be on a line of its own, after one name/);
            refuses('POST x <- 5\n', /must be on a line of its own, after one name/);
            refuses('POST a_v <-> b_v\n', /`<->` must be on a line of its own/);
        });

        it('leaves `<|` alone', async() => {
            const { texts } = await fire('POST 1st <| (`a`, `b`)\n');

            assert.deepEqual(texts, ['a']);
        });
    });

    describe('bindings / `<->` swaps two names', () => {
        it('trades the values, and `<=>` is the same thing', async() => {
            const { texts } = await fire(lines(
                '"a" -> left_v',
                '"b" -> right_v',
                'left_v <-> right_v',
                'POST `${ left_v } ${ right_v }`',
                'left_v <=> right_v',
                'POST `${ left_v } ${ right_v }`',
            ));

            assert.deepEqual(texts, ['b a', 'a b']);
        });

        it('leaves each name in the slot it was bound in', async() => {
            // `outer_v` lives in the `using` block, `inner_v` only inside the first `await`:
            // after the swap the sibling `await` sees outer_v's new value, and no inner_v.
            const { texts } = await fire(lines(
                'using +scope:local',
                '    "outer" -> outer_v',
                '    await 1:00',
                '        "inner" -> inner_v',
                '        outer_v <-> inner_v',
                '        POST `here: ${ outer_v } ${ inner_v }`',
                '    await 1:10',
                '        POST `sibling: ${ outer_v } [${ inner_v }]`',
            ), { advance: 70000 });

            assert.deepEqual(texts, ['here: inner outer', 'sibling: inner []']);
        });

        it('swaps with a name never set, which leaves the other empty', async() => {
            const { texts } = await fire(lines('"a" -> only_v', 'only_v <-> never_v', 'POST `[${ only_v }] [${ never_v }]`'));

            assert.deepEqual(texts, ['[] [a]']);
        });

        it('refuses a swap with itself, and with something not a name', () => {
            refuses('a_v <-> a_v\n', /swapped with itself. Swap two different names/, 1, 9);
            refuses('a_v <-> "b"\n', /Expected a variable name after `<->`/);
        });
    });

    describe('bindings / tools', () => {
        it('colours both as operators', () => {
            const spans = highlight('a_v <- 1\na_v <-> b_v\na_v <= 2\nb_v <=> a_v\n');

            for(const lexeme of ['<-', '<->', '<=', '<=>'])
                assert.ok(spans.some(span => 'operator' === span.type && lexeme === span.text), lexeme);
        });

        it('reports a computed `<-` value in the editor, at the value', () => {
            const found = check('greeting <- `hi ${ .sender }`\n');

            assert.equal(found.length, 1);
            assert.equal(found[0].loc.line, 1);
            assert.equal(found[0].loc.column, 13);
        });
    });
})();
