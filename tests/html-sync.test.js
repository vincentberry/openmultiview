const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const M = require('../public/js/multiview-model');
const source = fs.readFileSync(require.resolve('../public/js/config.js'), 'utf8');
const start = source.indexOf('    async function updateHTMLURLs()');
const end = source.indexOf('    function syncExtras()', start);
function setup() {
    const calls = [], notices = [], timers = [];
    const scope = vm.createContext({
        state: {host: '127.0.0.1', port: '8088', screens: [{tiles: [], managed: {browser: 'html-1'}}]},
        building: false, applying: false, htmlURLBusy: false, bridge: false, htmlURLs: new Map(),
        setTimeout: callback => timers.push(callback), clearTimeout() {}, htmlURLTimer: 0, notice: message => notices.push(message),
        browserURL: async index => 'http://localhost/index.html#configuration-' + index,
        command: async (name, args) => calls.push({name, ...args})
    });
    vm.runInContext(source.slice(start, end), scope);
    return {scope, calls, notices, timers};
}

test('HTML configuration changes navigate and reload each input, and unchanged settings do not reload again', async () => {
    const {scope, calls} = setup();
    await scope.updateHTMLURLs();
    assert.deepEqual(calls.map(c => c.name), ['BrowserNavigate', 'BrowserReload']);
    assert.ok(calls.every(c => c.Input === 'html-1'));
    await scope.updateHTMLURLs();
    assert.equal(calls.length, 2);
    scope.state.screens[0].tiles.push({key: 'layer-1', value: {name: false}});
    await scope.updateHTMLURLs();
    assert.equal(calls.length, 4);
    scope.state.screens.push({managed: {browser: 'html-2'}});
    await scope.updateHTMLURLs();
    assert.equal(calls.at(-1).Input, 'html-2');
    assert.equal(calls.length, 6);
});

test('HTML refresh waits during construction and allows retry after a navigation failure', async () => {
    const {scope, calls, notices, timers} = setup();
    scope.building = true;
    await scope.updateHTMLURLs();
    assert.equal(calls.length, 0);
    assert.equal(timers.length, 1);
    scope.building = false;
    const command = scope.command;
    scope.command = async () => { throw new Error('vMix indisponible'); };
    await timers[0]();
    assert.equal(scope.htmlURLBusy, false);
    assert.equal(scope.htmlURLs.size, 0);
    assert.match(notices[0], /vMix indisponible/);
    scope.command = command;
    await scope.updateHTMLURLs();
    assert.equal(calls.length, 2);
});

test('automatic navigation is self-contained even when the companion is connected, stops or restarts', async () => {
    const {scope, calls, notices} = setup();
    Object.assign(scope, {M, window: {}, location: {href: 'http://127.0.0.1:8090/config.html'}, bridge: true});
    Object.assign(scope.state, {version: 1, pc: 'test', updated: 1, displayMode: 'portable', screens: [M.screen(['root'])]});
    scope.state.screens[0].managed = {browser: 'html-1', root: 'root', sources: ['cam'], active: {root: [1,10]}, parts: []};
    const urlStart = source.indexOf('    function browserURL(index)');
    const urlEnd = source.indexOf('    function links()', urlStart);
    assert.ok(urlStart >= 0 && urlEnd > urlStart);
    vm.runInContext(source.slice(urlStart, urlEnd), scope);
    assert.equal(await scope.updateHTMLURLs(), true);
    assert.equal(calls[0].name, 'BrowserNavigate');
    assert.deepEqual(notices, []);
    assert.equal(calls.length, 2);
    const first = calls[0].Value;
    assert.match(first, /^https:\/\/vincentberry\.github\.io\/openmultiview\/viewer\.html\?Screen=1#ConfigZ=/);
    assert.deepEqual(M.unpack(JSON.parse(M.urlParameters(first).get('Config'))), scope.state);
    scope.bridge = false;
    await scope.updateHTMLURLs();
    assert.equal(calls.length, 2);
    scope.state.displayMode = 'local';
    await scope.updateHTMLURLs();
    assert.ok(calls[2].Value.startsWith('http://127.0.0.1:8090/index.html?Screen=1#ConfigZ='));
    scope.bridge = true;
    await scope.updateHTMLURLs();
    assert.equal(calls.length, 4);
});

test('one failed input does not prevent other screens from receiving their URLs', async () => {
    const {scope, calls, notices, timers} = setup();
    scope.state.screens.push({managed: {browser: 'html-2'}});
    const command = scope.command;
    scope.command = (name, args) => {
        if(args.Input === 'html-1') throw new Error('absent');
        return command(name, args);
    };
    assert.equal(await scope.updateHTMLURLs(), false);
    assert.equal(calls.length, 2);
    assert.ok(calls.every(call => call.Input === 'html-2'));
    assert.match(notices[0], /Écran 1/);
    scope.command = command;
    assert.equal(timers.length, 1);
    assert.equal(await timers[0](), true);
    assert.deepEqual(calls.map(c => c.Input), ['html-2', 'html-2', 'html-1', 'html-1']);
});
