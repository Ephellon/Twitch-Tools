/*** /plugins/up-next/always-redo.settings.js
 * Settings for "Always Redo" (Up Next & Channel Hopping).
 */

export default {
    title: "Always Redo",
    tr: 'always-redo',
    glyph: 'rerun',
    flags: ['small'],
    badges: {
        new: '6.1',
    },
    keywords: 'always redo,again,channel,queue,redo,repeat,up next',
    rows: [
        {
            toggle: 'always_redo',
        },
        {
            text: "A marked channel always gets <b>Redo</b> in <b>Up Next</b>: it goes back into the queue after each visit.",
        },
        {
            text: "Mark a channel with the <b>Always Redo</b> button in <b>Channel Tools</b>, on its About panel.",
        },
    ],
    settings: {
        always_redo: {
            type: 'checkbox',
            default: true,
        },
    },
};
