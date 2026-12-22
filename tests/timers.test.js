const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const M = require('../public/js/multiview-model');

function timerScope() {
    const empty = new Proxy({length: 0}, {get: (target, key) => key === 'length' ? 0 : () => empty});
    const scope = vm.createContext({
        MultiviewModel: M, URLSearchParams, console,
        window: {location: {href: 'http://localhost/index.html', search: ''}},
        document: {}, Option: function() {}, $: () => empty,
        setInterval: () => 0, setTimeout: () => 0, clearTimeout: () => {}
    });
    vm.runInContext(fs.readFileSync(path.join(__dirname, '../public/js/viewer.js'), 'utf8'), scope);
    scope.vMixInputs = [
        {key: 'clip', number: 1, title: 'Clip', shortTitle: 'Clip', type: 'Video', video: true, duration: '60000', position: '55000', loop: true},
        {key: 'other', number: 2, title: 'Other', type: 'Video', video: true, duration: '90000', position: '10000', loop: false},
        {key: 'output', number: 3, title: 'Output', type: 'Output', loop: false},
        {key: 'mix', number: 4, title: 'Mix 2', type: 'Mix', loop: false},
        {key: 'virtual', number: 5, title: 'Virtual Clip', shortTitle: 'Clip', type: 'Virtual', loop: false}
    ];
    scope.vMixSettings.programNumber = 1;
    scope.lastResponse = {querySelector: selector => selector === 'mix[number="2"]' ? {getElementsByTagName: () => [{innerHTML: '1'}]} : null};
    return scope;
}

function renderedTimer(scope, inputKey = 'output') {
    const elements = {};
    const rendered = {display: '', classes: ''};
    const timer = {length: 1,
        removeClass() {rendered.classes = ''; return this;},
        addClass(value) {rendered.classes = value; return this;},
        css(name, value) {rendered[name] = value; return this;},
        find(selector) {
            const state = elements[selector] || (elements[selector] = {});
            return {prop(name, value) {state[name] = value; return this;},
                attr(name, value) {state[name] = value; return this;},
                text(value) {state.text = value; return this;}};
        }};
    const tile = {find: () => timer, toggleClass(name, value) {rendered[name] = value;}};
    scope.document.getElementById = () => tile;
    scope.$ = () => tile;
    scope.multiViewOverlays = [{layerKey: 'test-layer', inputKey}];
    return {rendered, elements};
}

test('the countdown carries the loop state of its media, including Virtual sources', () => {
    const scope = timerScope();
    for(const key of ['clip', 'virtual']) {
        const input = scope.vMixInputs.find(i => i.key === key);
        assert.equal(scope.getLayerTimerInfo(input).loop, true);
        assert.equal(scope.getLayerTimerInfo(input).timeLeft, 5000);
        scope.vMixInputs[0].loop = false;
        assert.equal(scope.getLayerTimerInfo(input).loop, false);
        scope.vMixInputs[0].loop = true;
    }
    assert.equal(scope.getLayerTimerInfo({type: 'Capture'}), undefined);
});

test('OUTPUT and Mix loop indicators follow their active media independently', () => {
    const scope = timerScope();
    const output = scope.vMixInputs[2], mix = scope.vMixInputs[3];
    assert.equal(scope.getLayerTimerInfo(output).loop, true);
    assert.equal(scope.getLayerTimerInfo(mix).loop, true);
    output.loop = true;
    scope.vMixSettings.programNumber = 2;
    assert.equal(scope.getLayerTimerInfo(output).loop, false);
    assert.equal(scope.getLayerTimerInfo(output).timeLeft, 80000);
    assert.equal(scope.getLayerTimerInfo(mix).loop, true);
});

test('loop and countdown updates stay correct as PGM changes or stops showing media', () => {
    const scope = timerScope();
    const {rendered, elements} = renderedTimer(scope);
    scope.updateLayerTimers();
    assert.equal(elements['.layerLoop'].hidden, false);
    assert.equal(elements['.layerTimerValue'].text, '00:00:05.00');
    scope.vMixSettings.programNumber = 2;
    scope.updateLayerTimers();
    assert.equal(elements['.layerLoop'].hidden, true);
    assert.equal(elements['.layerTimerValue'].text, '00:01:20.00');
    scope.vMixInputs[1].video = false;
    scope.updateLayerTimers();
    assert.equal(rendered.display, 'none');
    assert.equal(elements['.layerTimerValue'].text, '');
    assert.equal(elements['.layerLoop'].hidden, true);
    scope.vMixSettings.programNumber = 1;
    scope.updateLayerTimers();
    assert.equal(rendered.display, '');
    assert.equal(elements['.layerLoop'].hidden, false);
});

test('VideoList player info follows the resolved media for direct, Virtual, OUTPUT and Mix layers', () => {
    const scope = timerScope();
    Object.assign(scope.vMixInputs[0], {type: 'VideoList', title: 'Clip 01.mp4', duration: '180000', position: '45000'});
    for(const index of [0, 2, 3, 4]) {
        const info = scope.getLayerTimerInfo(scope.vMixInputs[index]);
        assert.equal(info.isVideoList, true);
        assert.equal(info.mediaTitle, 'Clip 01.mp4');
        assert.equal(info.elapsed, 45000);
        assert.equal(info.timeLeft, 135000);
        assert.equal(info.loop, true);
    }
    scope.vMixSettings.programNumber = 2;
    const info = scope.getLayerTimerInfo(scope.vMixInputs[2]);
    assert.equal(info.isVideoList, false);
    assert.equal(info.mediaTitle, '');
    assert.equal(info.className.includes('timerVideoList'), false);
});

test('list titles and elapsed time update as items change and disappear when PGM leaves the list', () => {
    const scope = timerScope();
    Object.assign(scope.vMixInputs[0], {type: 'VideoList', title: 'Clip 01.mp4', position: '12345'});
    const {rendered, elements} = renderedTimer(scope);
    scope.updateLayerTimers();
    assert.equal(rendered.hasListPlayer, true);
    assert.equal(elements['.layerMediaTitle'].text, 'Clip 01.mp4');
    assert.equal(elements['.layerElapsedValue'].text, '00:00:12.34');
    assert.equal(elements['.layerElapsed'].hidden, false);
    Object.assign(scope.vMixInputs[0], {title: 'Clip 02.mp4', position: '0', loop: false});
    scope.updateLayerTimers();
    assert.equal(elements['.layerMediaTitle'].title, 'Clip 02.mp4');
    assert.equal(elements['.layerElapsedValue'].text, '00:00:00.00');
    assert.equal(elements['.layerTimerValue'].text, '00:01:00.00');
    assert.equal(elements['.layerLoop'].hidden, true);
    scope.vMixSettings.programNumber = 2;
    scope.updateLayerTimers();
    assert.equal(rendered.hasListPlayer, false);
    assert.equal(elements['.layerMediaTitle'].text, '');
    assert.equal(elements['.layerMediaTitle'].hidden, true);
    assert.equal(elements['.layerElapsed'].hidden, true);
    assert.equal(elements['.layerElapsedValue'].text, '');
    assert.equal(elements['.layerTimerValue'].text, '00:01:20.00');
    scope.vMixInputs[1].video = false;
    scope.updateLayerTimers();
    assert.equal(rendered.display, 'none');
});

test('list player info respects the timer switch and escapes media titles', () => {
    const scope = timerScope();
    Object.assign(scope.vMixInputs[0], {type: 'VideoList', title: '<clip & "intro">'});
    const overlay = {layerKey: 'test-layer', inputKey: 'clip'};
    assert.equal(scope.generateLayerTimer(scope.vMixInputs[0], overlay), '');
    scope.mySettingMask = [{key: 'test-layer', value: {timer: true}}];
    const html = scope.generateLayerTimer(scope.vMixInputs[0], overlay);
    assert.match(html, /&lt;clip &amp; &quot;intro&quot;&gt;/);
    assert.doesNotMatch(html, /<clip/);
    assert.match(html, /00:00:55.00/);
    assert.match(html, /00:00:05.00/);
});

test('empty lists and invalid timing data do not show player info', () => {
    const scope = timerScope();
    const input = {...scope.vMixInputs[0], type: 'VideoList'};
    for(const duration of ['0', 'NaN', 'Infinity']) {
        input.duration = duration;
        assert.equal(scope.getLayerTimerInfo(input), undefined);
    }
    Object.assign(input, {duration: '60000', position: '-10'});
    assert.equal(scope.getLayerTimerInfo(input).elapsed, 0);
    input.position = '70000';
    assert.equal(scope.getLayerTimerInfo(input).timeLeft, 0);
});

test('a list whose media name mentions OUTPUT or Mix still uses its own timing, even when empty', () => {
    const scope = timerScope();
    Object.assign(scope.vMixInputs[1], {type: 'VideoList', title: 'OUTPUT Mix 2.mp4'});
    const info = scope.getLayerTimerInfo(scope.vMixInputs[1]);
    assert.equal(info.elapsed, 10000);
    assert.equal(info.timeLeft, 80000);
    assert.equal(info.mediaTitle, 'OUTPUT Mix 2.mp4');
    assert.equal(info.className.includes('timerOutputMix'), false);
    scope.vMixInputs[1].duration = '0';
    assert.equal(scope.getLayerTimerInfo(scope.vMixInputs[1]), undefined);
});

function mediaNode(attributes, totals) {
    const list = totals && {getAttribute: name => totals[name] ?? null};
    return {getAttribute: name => attributes[name] ?? null,
        getElementsByTagName: name => name === 'list' && list ? [list] : []};
}

test('standalone media time is relative to the marked range and stops at both ends', () => {
    for(const type of ['Video', 'Audio']) {
        for(const [position, elapsed, left] of [[0, 0, 30000], [10000, 0, 30000], [23750, 13750, 16250], [40000, 30000, 0], [60000, 30000, 0]]) {
            const node = mediaNode({type, duration: '60000', position: String(position), markIn: '10000', markOut: '40000', loop: 'True'});
            const timing = M.mediaTiming({type, ...M.readMediaTiming(node)});
            assert.deepEqual(timing, {elapsed, timeLeft: left, duration: 30000, usesListTiming: false, loop: true});
        }
    }
});

test('a single mark, removed marks and invalid values do not leave stale or negative countdowns', () => {
    const input = {type: 'Video'};
    for(const [marks, duration, elapsed, left] of [
        [{markin: '10000'}, 50000, 5000, 45000],
        [{markOut: '30000'}, 30000, 15000, 15000],
        [{MarkIn: '5000', MarkOut: '25000'}, 20000, 10000, 10000],
        [{markIn: '10000', markOut: '9000'}, 50000, 5000, 45000],
        [{markIn: 'NaN', markOut: '0'}, 60000, 15000, 45000],
        [{markIn: '-1', markOut: '90000'}, 60000, 15000, 45000],
        [{}, 60000, 15000, 45000]
    ]) {
        Object.assign(input, M.readMediaTiming(mediaNode({...marks, type: 'Video', duration: '60000', position: '15000'})));
        assert.deepEqual(M.mediaTiming(input), {elapsed, timeLeft: left, duration, usesListTiming: false, loop: false});
    }
});

test('direct, virtual, program and mix countdowns refresh with clip marks and leave lists unchanged', () => {
    const scope = timerScope();
    Object.assign(scope.vMixInputs[0], {markIn: '10000', markOut: '57000'});
    for(const i of [0, 2, 3, 4]) assert.equal(scope.getLayerTimerInfo(scope.vMixInputs[i]).timeLeft, 2000);
    const {elements} = renderedTimer(scope);
    scope.updateLayerTimers();
    assert.equal(elements['.layerTimerValue'].text, '00:00:02.00');
    scope.vMixInputs[0].markOut = '56000';
    scope.updateLayerTimers();
    assert.equal(elements['.layerTimerValue'].text, '00:00:01.00');
    scope.vMixInputs[0].type = 'VideoList';
    assert.equal(scope.getLayerTimerInfo(scope.vMixInputs[0]).timeLeft, 5000);
    scope.vMixInputs[0].list = {totalPosition: '15000', totalRemaining: '75000', totalDuration: '90000'};
    assert.equal(scope.getLayerTimerInfo(scope.vMixInputs[2]).timeLeft, 75000);
});

test('vMix 30 list totals supply elapsed, duration and the authoritative remaining time', () => {
    const node = mediaNode({type: 'VideoList', duration: '60000', position: '55000', loop: 'True'},
        {totalPosition: '3566063', totalRemaining: '2512', totalDuration: '3568575'});
    const info = M.mediaTiming({type: 'VideoList', ...M.readMediaTiming(node)});
    assert.equal(info.elapsed, 3566063);
    assert.equal(info.duration, 3568575);
    assert.equal(info.timeLeft, 2512);
    assert.equal(info.usesListTiming, true);
    assert.equal(info.loop, true);
    // Do not infer or expose an Auto Next state that is absent from the XML.
    assert.equal('autoNext' in info, false);
    const remaining = M.mediaTiming({type: 'VideoList', duration: '60000', position: '55000',
        list: {totalPosition: '12000', totalRemaining: '4000', totalDuration: '18000'}});
    assert.equal(remaining.timeLeft, 4000);
});

test('older lists and missing or invalid vMix 30 totals fall back to the current clip', () => {
    const input = {type: 'VideoList', video: true, duration: '60000', position: '55000'};
    assert.equal(M.mediaTiming(input).timeLeft, 5000);
    for(const field of ['totalPosition', 'totalRemaining', 'totalDuration']) {
        for(const value of [undefined, null, '', ' ', 'NaN', 'Infinity', '-1', '10bad']) {
            const list = {totalPosition: '120000', totalRemaining: '80000', totalDuration: '200000', [field]: value};
            const info = M.mediaTiming({...input, list});
            assert.equal(info.usesListTiming, false, field + ': ' + value);
            assert.equal(info.elapsed, 55000);
            assert.equal(info.timeLeft, 5000);
        }
    }
    const ordinary = M.mediaTiming({...input, type: 'Video', list: {totalPosition: 0, totalRemaining: 100000, totalDuration: 100000}});
    assert.equal(ordinary.usesListTiming, false);
    assert.equal(ordinary.timeLeft, 5000);
});

test('list totals accept zero remaining time and work without individual clip timing', () => {
    const input = {type: 'VideoList', list: {totalPosition: '200000', totalRemaining: '0', totalDuration: '200000'}};
    assert.equal(M.mediaTiming(input).timeLeft, 0);
    assert.equal(M.mediaTiming(input).elapsed, 200000);
    assert.equal(M.mediaTiming({...input, list: {...input.list, totalPosition: '0', totalRemaining: '200000'}}).elapsed, 0);
    assert.equal(M.mediaTiming({...input, list: {...input.list, totalDuration: '0'}}), undefined);
});

test('full list timing follows direct, Virtual, OUTPUT and Mix tiles and resets on the next XML poll', () => {
    const scope = timerScope();
    const totals = {totalPosition: '3106228', totalRemaining: '18484618', totalDuration: '21590846'};
    Object.assign(scope.vMixInputs[0], {type: 'VideoList', list: totals});
    for(const index of [0, 2, 3, 4]) {
        const info = scope.getLayerTimerInfo(scope.vMixInputs[index]);
        assert.equal(info.elapsed, 3106228);
        assert.equal(info.timeLeft, 18484618);
        assert.equal(info.className.includes('timerDanger'), false);
    }
    const {elements} = renderedTimer(scope);
    scope.updateLayerTimers();
    assert.equal(elements['.layerElapsedValue'].text, '00:51:46.22');
    assert.equal(elements['.layerTimerValue'].text, '05:08:04.61');
    Object.assign(scope.vMixInputs[0], M.readMediaTiming(mediaNode({type: 'VideoList', duration: '60000', position: '55000', loop: 'False'})));
    scope.updateLayerTimers();
    assert.equal(elements['.layerTimerValue'].text, '00:00:05.00');
    assert.equal(elements['.layerLoop'].hidden, true);
});

test('the standalone programme countdown uses full list totals and clears a missing source', () => {
    const scope = timerScope(), countdown = {};
    Object.assign(scope.vMixInputs[0], {type: 'VideoList', list: {totalPosition: '3566063', totalRemaining: '2512', totalDuration: '3568575'}});
    const element = {html(value) {countdown.text = value; return this;}, parent() {return this;},
        addClass() {return this;}, removeClass() {return this;}};
    scope.$ = () => element;
    scope.vMixInputs.reverse();
    scope.updateCountdown();
    assert.equal(countdown.text, '00:00:02.51');
    scope.vMixSettings.programNumber = 999;
    scope.updateCountdown();
    assert.equal(countdown.text, '00:00:00');
});

function playerScope() {
    const elements = {};
    const scope = vm.createContext({MultiviewModel: M, console, setInterval: () => 0,
        window: {location: {href: 'http://localhost/player.html'}},
        document: {getElementById: id => elements[id] || (elements[id] = {style: {}}), querySelectorAll: () => []}});
    vm.runInContext(fs.readFileSync(path.join(__dirname, '../public/js/player.js'), 'utf8'), scope);
    scope.updateVU = () => {};
    return {scope, elements};
}

test('player.html shows elapsed and remaining time within the marked range of a video', () => {
    const {scope, elements} = playerScope();
    const clip = mediaNode({type: 'Video', duration: '60000', position: '23750', markIn: '10000', markOut: '40000'});
    scope.vMixRefresh({getElementsByTagName: () => [{innerHTML: '1'}], querySelector: () => clip});
    assert.equal(elements.countdown_player.textContent, '00:00:16.25');
    assert.equal(elements.time_player.textContent, '00:00:13.75');
});

test('player.html uses the same list totals through the main programme, a Mix and a Virtual input', () => {
    const {scope, elements} = playerScope();
    const list = mediaNode({type: 'VideoList', shortTitle: 'List', title: 'Clip', duration: '60000', position: '55000', loop: 'True'},
        {totalPosition: '3566063', totalRemaining: '2512', totalDuration: '3568575'});
    const virtual = mediaNode({type: 'Virtual', shortTitle: 'List', title: 'Virtual list'});
    let selected = list;
    const data = {getElementsByTagName: () => [{innerHTML: '1'}], querySelectorAll: () => [virtual, list],
        querySelector: selector => selector === 'mix[number="2"]' ? {getElementsByTagName: () => [{innerHTML: '1'}]} : selected};
    for(const mix of [1, 2]) {
        scope.vMixSettings.mix = mix;
        for(const input of [list, virtual]) {
            selected = input;
            scope.vMixRefresh(data);
            assert.equal(elements.countdown_player.textContent, '00:00:02.51');
            assert.equal(elements.time_player.textContent, '00:59:26.06');
            assert.equal(elements.loop_player.style.display, 'block');
        }
    }
    selected = mediaNode({type: 'VideoList', duration: '60000', position: '10000', loop: 'False'});
    scope.vMixRefresh(data);
    assert.equal(elements.countdown_player.textContent, '00:00:50.00');
    assert.equal(elements.time_player.textContent, '00:00:10.00');
    assert.equal(elements.loop_player.style.display, 'none');
    selected = mediaNode({type: 'Capture'});
    scope.vMixRefresh(data);
    assert.equal(elements.countdown_player.textContent, '00:00:00.00');
    assert.equal(elements.time_player.textContent, '00:00:00.00');
});
