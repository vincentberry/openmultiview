/* Local PC control room, with an optional bridge across browser profiles. */
(function() {
    'use strict';
    const M = MultiviewModel;
    const B = MultiviewBuilder;
    const control = document.body.classList.contains('config-page');
    const offlineDesktop = document.body.dataset?.desktop === 'true';
    const query = sourceParameters;
    let screenIndex = Math.min(M.MAX_SCREENS - 1, Math.max(0, Math.floor(Number(query.get('Screen')) || 1) - 1));
    let applying = false;
    let receiving = false;
    let building = false;
    let readingInputs = 0;
    let htmlRepairQueued = false;
    const htmlRepairAttempts = new Set();
    let state;
    let channel;
    let bridge = false;
    let bridgeInitialized = false;
    let displayBridgeLoaded = false;
    let initialBridgeRevision = 0;
    let bridgeBusy = false;
    let bridgeWriteTimer;
    let htmlURLTimer;
    let htmlURLBusy = false;
    const htmlURLs = new Map();
    let nextBridgeProbe = 0;
    const bridgeBases = M.syncBases(location.href);
    let bridgeBase = bridgeBases[0];
    const bridgeURL = () => new URL('control-api?PC=' + encodeURIComponent(state.pc), bridgeBase).href;
    const presenceURL = () => new URL('presence-api?PC=' + encodeURIComponent(state.pc), bridgeBase).href;
    const session = typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : Date.now() + '-' + Math.random().toString(36).slice(2);
    const pageReports = new Map();
    const key = pc => 'multiview.pc.' + pc;
    const read = name => { try { return JSON.parse(localStorage.getItem(name)); } catch (_) { return null; } };
    const notice = message => { $('#studioNotice').text(message); };
    const snapshotScreen = () => {
        // A newly added screen may not exist in this browser's older PC cache.
        const previous = state && state.screens[screenIndex] || {};
        return {
            inputs: M.clone(vMixSettings.multiViewInputs),
            extras: extras.map(extra => Object.fromEntries(saveSettings.map(name => [name, extra[name]]).filter(pair => pair[1] !== undefined))),
            tiles: mySettingMask.map(entry => {
                const value = normalizeTileSettings(entry);
                // Missing legacy VU values inherit the source's default after XML arrives.
                if(vMixSettings.hideOutputAudioByDefault && !(entry.value && typeof entry.value === 'object' && Object.hasOwn(entry.value, 'vu')) &&
                    !(typeof entry.value === 'string' && entry.value.includes('multiViewBoxMask'))) delete value.vu;
                return {key: entry.key, value};
            }),
            layout: previous.layout || [],
            ...(vMixSettings.theme && vMixSettings.theme !== 'classic' || previous.theme ? {theme: vMixSettings.theme} : {}),
            ...(vMixSettings.tallyMixes.length ? {tallyMixes: M.clone(vMixSettings.tallyMixes)} : {}),
            ...(previous.safeArea || query.has('SafeArea') || vMixSettings.safeArea.enabled ? {safeArea: M.clone(vMixSettings.safeArea)} : {}),
            ...(vMixSettings.hideOutputAudioByDefault ? {hideOutputAudioByDefault: true} : {}),
            ...(previous.spacing !== undefined ? {spacing: previous.spacing} : {}),
            ...(previous.managed ? {managed: previous.managed} : {}),
            ...(previous.layerSources && previous.layerSources.length ? {layerSources: previous.layerSources} : {}),
            ...(previous.videoInputs && previous.videoInputs.length ? {videoInputs: previous.videoInputs} : {})
        };
    };
    let fromURL;
    try { if(query.get('Config')) fromURL = M.unpack(JSON.parse(query.get('Config'))); }
    catch (_) { /* Legacy parameters remain available. */ }
    // Keep only this screen for recovery, including when a full backup URL
    // was pasted into vMix instead of the automatically generated link.
    let recoverySnapshot;
    if(!control && fromURL?.screens[screenIndex]?.managed?.browser) {
        const href = M.browserRecallURL(location.href, fromURL, screenIndex);
        const compressed = new URLSearchParams(new URL(href).hash.slice(1)).get('ConfigZ');
        if(compressed.length <= 7000) recoverySnapshot = compressed;
    }
    const hasLegacy = ['Input', 'Inputs', 'Input2', 'Settings', 'MaskSettings'].some(name => query.has(name));
    vMixSettings.theme = M.themes.some(t => t.id === query.get('Theme')) ? query.get('Theme') : hasLegacy ? 'classic' : 'openmultiview';
    for(const [parameter, field] of [['TallyMixes', 'tallyMixes'], ['SafeArea', 'safeArea']]) {
        try {
            if(!query.has(parameter)) continue;
            const screen = {...M.screen(), [field]: JSON.parse(query.get(parameter))};
            M.validate({version: 1, pc: 'url', host: '127.0.0.1', port: '8088', screens: [screen]});
            vMixSettings[field] = field === 'safeArea' ? M.safeAreaFor(screen) : screen[field];
        } catch(error) { console.warn('Paramètre ' + parameter + ' invalide', error); }
    }
    const legacyOnly = hasLegacy && !fromURL && !query.get('PC');
    const legacyStandalone = legacyOnly && !control;
    vMixSettings.hideOutputAudioByDefault = legacyOnly;
    const lastPC = control && !hasLegacy && read('multiview.lastPC');
    const pc = fromURL?.pc || query.get('PC') || (legacyOnly ? M.legacyPC(query) : typeof lastPC === 'string' && lastPC || 'regie');
    let stored;
    try { const raw = read(key(pc)); if(raw) stored = M.validate(raw); } catch (_) {}
    const initialScreen = snapshotScreen();
    state = fromURL || stored || {version: 1, pc, host: vMixSettings.IP, port: vMixSettings.port, updated: 0, screens: [initialScreen]};
    if (control && fromURL && stored && stored.pc === fromURL.pc && stored.updated > fromURL.updated) state = stored;
    // Explicit old URLs still recall their original settings.
    if (!fromURL && hasLegacy && (legacyOnly || !stored || screenIndex >= stored.screens.length)) {
        state = {version: 1, pc, host: vMixSettings.IP, port: vMixSettings.port, updated: 0,
            screens: Array.from({length: screenIndex + 1}, (_, i) => i === screenIndex ? initialScreen : M.screen())};
    }
    if(control && screenIndex >= state.screens.length) screenIndex = 0;

    function url(index, config = false, forBrowser = false) {
        return M.recallURL(location.href, state, index, {configPage: config, forBrowser, inputs: vMixInputs, language: window.OpenMultiviewI18n?.language()});
    }
    function browserURL(index) {
        return M.browserRecallURL(location.href, state, index, window.OpenMultiviewI18n?.language());
    }
    function links() {
        const expanded = new Set($('#screenLinks details[open]').map(function() { return this.dataset.screen; }).get());
        const box = $('#screenLinks').empty();
        if(control) state.screens.forEach((s, i) => {
            const backup = url(i, false, true);
            const row = $('<div class="recall-row">');
            const heading = $('<div class="recall-heading">').append($('<strong>').text('Écran ' + (i + 1))).appendTo(row);
            const actions = $('<div class="recall-actions">').appendTo(heading);
            $('<a class="button-link" target="_blank" rel="noopener">').attr('href', url(i)).text('Ouvrir écran ' + (i + 1)).appendTo(actions);
            const details = $('<details>').attr('data-screen', i).prop('open', expanded.has(String(i))).append($('<summary>').text('Voir l’URL complète')).appendTo(row);
            $('<textarea readonly rows="3">').attr('aria-label', 'URL de rappel écran ' + (i + 1)).val(backup).appendTo(details);
            $('<button type="button">Copier l’URL</button>').on('click', async () => {
                try { await navigator.clipboard.writeText(backup); notice('URL copiée.'); }
                catch (_) { details.prop('open', true); row.find('textarea')[0].select(); document.execCommand('copy'); }
            }).appendTo(actions);
            row.appendTo(box);
        });
        // A fresh CEF profile may request screen 2 before the bridge has sent
        // that screen. Keep a valid configuration link during this first poll.
        const currentIndex = Math.min(screenIndex, state.screens.length - 1);
        $('#saveURL').val(url(currentIndex));
        $('#openCurrentScreen').attr('href', url(currentIndex));
        $('#configureLink').attr('href', url(currentIndex, true));
        if(control) history.replaceState(null, '', url(currentIndex, true));
    }
    window.addEventListener('openmultiview-language', links);
    function publish(navigate = true) {
        if(receiving || building || !control) return;
        const next = snapshotScreen();
        const changed = JSON.stringify(next) !== JSON.stringify(state.screens[screenIndex]);
        state.screens[screenIndex] = next;
        if(changed || !state.updated) {
            state.updated = M.nextUpdate(state.updated);
            persist(navigate);
        }
        links();
    }
    function persist(navigate = true) {
        if(navigate) state.displayMode ||= M.displayMode(location.href, state);
        try {
            localStorage.setItem(key(state.pc), JSON.stringify(state));
            if(control && !legacyOnly) localStorage.setItem('multiview.lastPC', JSON.stringify(state.pc));
        }
        catch (_) { notice('Stockage local indisponible : conservez les URL de rappel.'); }
        if(channel) channel.postMessage(state);
        if(control && navigate) {
            clearTimeout(htmlURLTimer);
            htmlURLTimer = setTimeout(updateHTMLURLs, 1000);
        }
        if(bridge && control) {
            clearTimeout(bridgeWriteTimer);
            bridgeWriteTimer = setTimeout(async () => {
                try {
                    const response = await fetchWithTimeout(bridgeURL(), {method: 'PUT', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(state)});
                    if(!response.ok) throw new Error('Sauvegarde refusée');
                    receive(await response.json());
                } catch (_) { notice('Serveur local indisponible. Les URL conservent les réglages ; relancez node server.js.'); }
            }, 150);
        }
    }
    async function updateHTMLURLs() {
        if(building || applying || htmlURLBusy) {
            htmlURLTimer = setTimeout(updateHTMLURLs, 1000);
            return false;
        }
        htmlURLBusy = true;
        try {
            const failures = [];
            for(let index = 0; index < state.screens.length; index++) {
                const screen = state.screens[index];
                if(!screen.managed?.browser || screen.managed.htmlPending) continue;
                const signature = JSON.stringify([state.pc, state.host, state.port, state.displayMode, index, screen, state.textStyle, state.roleBadges]);
                if(htmlURLs.get(screen.managed.browser) === signature) continue;
                const browser = screen.managed.browser;
                try {
                    await command('BrowserNavigate', {Input: browser, Value: await browserURL(index)});
                    await command('BrowserReload', {Input: browser});
                    htmlURLs.set(browser, signature);
                } catch(error) { failures.push('Écran ' + (index + 1) + ' · ' + error.message); }
            }
            if(failures.length) throw new Error(failures.join(' '));
            return true;
        } catch(error) {
            notice('Mise à jour de la source HTML impossible : ' + error.message);
            clearTimeout(htmlURLTimer);
            htmlURLTimer = setTimeout(updateHTMLURLs, 30000);
            return false;
        }
        finally { htmlURLBusy = false; }
    }
    function syncExtras() {
        extras.forEach(e => {
            $('#' + e.name + 'Enable').prop('checked', e.enabled);
            $('#' + e.name + 'Color').val(e.color || '#ffffff');
            $('#' + e.name + 'FontSize').val(e.fontSize);
            ['Zoom', 'PanX', 'PanY'].forEach(prop => {
                const value = e[prop === 'Zoom' ? 'zoomX' : prop === 'PanX' ? 'panX' : 'panY'] / 100;
                $('#' + e.name + prop + 'Number, #' + e.name + prop + 'Slider').val(value);
            });
        });
    }
    function loadScreen() {
        receiving = true;
        if(screenIndex >= state.screens.length) {
            multiViewOverlays = [];
            vMixSettings.multiViewInputs = [];
            extras.forEach(e => e.enabled = false);
            refresh();
            $('.warning').text('Écran ' + (screenIndex + 1) + ' désactivé depuis la configuration').css('display', 'flex');
            receiving = false;
            return;
        }
        const s = state.screens[screenIndex];
        vMixSettings.theme = M.themeFor(s);
        vMixSettings.tallyMixes = M.clone(s.tallyMixes || []);
        vMixSettings.safeArea = M.safeAreaFor(s);
        vMixSettings.textStyle = state.textStyle;
        vMixSettings.roleBadges = state.roleBadges;
        vMixSettings.IP = state.host;
        vMixSettings.port = state.port;
        vMixSettings.multiViewInputs = M.clone(s.inputs);
        vMixSettings.multiViewInput = s.inputs[0];
        vMixSettings.managedLayers = M.activeLayersFor(s, vMixInputs);
        vMixSettings.layerLayout = M.clone(M.layoutFor(s, vMixInputs));
        vMixSettings.generatedInputs = s.managed ? [s.managed.root, ...s.managed.parts].filter(Boolean) : [];
        vMixSettings.layerSources = M.clone(s.layerSources || []);
        vMixSettings.hideOutputAudioByDefault = s.hideOutputAudioByDefault === true;
        mySettingMask = M.clone(s.tiles);
        s.extras.forEach((e, i) => { if(extras[i]) saveSettings.forEach(k => { if(e[k] !== undefined) extras[i][k] = e[k]; }); });
        syncExtras();
        multiViewOverlays = [];
        if(lastResponse) {
            vMixRefresh(lastResponse);
            // An empty collection compares equal after the reset above, so the
            // renderer does not refresh by itself when the last layer is off.
            if(!multiViewOverlays.length) refresh();
        }
        else refresh();
        receiving = false;
        $('#pcName').val(state.pc);
        $('#vmixHost').val(state.host);
        $('#vmixPort').val(state.port);
        $('#screenCount').val(state.screens.length);
        $('#displayMode').val(M.displayMode(location.href, state));
        $('#activeScreen').empty();
        state.screens.forEach((s, i) => $('#activeScreen').append(new Option('Écran ' + (i + 1), i, false, i === screenIndex)));
        links();
        if(control) { renderThemeControls(); renderScreenControls(); renderConnections(); }
    }
    function receive(value, authoritative = false) {
        if(legacyStandalone) return;
        try {
            const incoming = M.validate(value);
            if(control && building) return;
            if(incoming.pc !== state.pc || !authoritative && incoming.updated <= state.updated) return;
            if(!control && fromURL) {
                // Another PC can have a newer clock and an unrelated preset named
                // "regie". Its first response is a baseline, never a live edit.
                if(authoritative) {
                    initialBridgeRevision = incoming.updated || 0;
                    return;
                }
                const expected = fromURL.screens[screenIndex];
                const next = incoming.screens[screenIndex];
                if(!expected || !next || incoming.updated <= initialBridgeRevision) return;
                if(expected.managed ? next.managed?.browser !== expected.managed.browser || next.managed?.root !== expected.managed.root :
                    JSON.stringify(next.inputs) !== JSON.stringify(expected.inputs)) return;
            }
            if(authoritative && JSON.stringify(incoming) === JSON.stringify(state)) return;
            state = incoming;
            try { localStorage.setItem(key(state.pc), JSON.stringify(state)); } catch (_) {}
            if(control && screenIndex >= state.screens.length) screenIndex = 0;
            loadScreen();
        } catch (_) { notice('Configuration reçue invalide.'); }
    }
    function connect() {
        if(channel) channel.close();
        if(legacyStandalone) return;
        if(typeof BroadcastChannel !== 'undefined') {
            channel = new BroadcastChannel(key(state.pc));
            channel.onmessage = event => event.data && event.data.type === 'multiview-presence' ? receiveReport(event.data) : receive(event.data);
        }
    }
    function receiveReport(report) {
        if(!control || report.pc !== state.pc || !report.session) return;
        if(report.closed) pageReports.delete(report.session);
        else pageReports.set(report.session, {...report, seenAt: Date.now()});
        renderConnections();
    }
    function renderConnections() {
        if(!control) return;
        const now = Date.now();
        const box = $('#displayConnections').empty();
        state.screens.forEach((s, i) => {
            const clients = [...pageReports.values()].filter(r => r.screen === i + 1 && r.enabled && now - r.seenAt < 12000);
            const ready = clients.filter(r => r.vmixConnected && r.hasLayers && r.configUpdated >= state.updated);
            const status = !clients.length ? 'waiting' : ready.length ? 'connected' : 'warning';
            const text = !clients.length ? 'Page non connectée' : ready.length ? 'Page connectée · vMix OK' : clients.some(r => !r.vmixConnected) ? 'Page connectée · vMix indisponible' : clients.some(r => !r.hasLayers) ? 'Page connectée · aucune vignette' : 'Page connectée · synchronisation en cours';
            $('<div class="display-connection">').attr('data-status', status).append($('<strong>').text('Écran ' + (i + 1)), $('<span>').text(text)).appendTo(box);
        });
    }
    function heartbeat(closed = false) {
        if(control || legacyStandalone) return;
        const report = {type: 'multiview-presence', pc: state.pc, session, screen: screenIndex + 1, configUpdated: state.updated || 0,
            vmixConnected: Date.now() - vMixSettings.lastApiSuccess < 3500, hasLayers: multiViewOverlays.length > 0, enabled: screenIndex < state.screens.length, time: Date.now(), closed};
        const snapshot = !closed && recoverySnapshot ? {...report, configZ: recoverySnapshot} : report;
        if(channel) channel.postMessage(snapshot);
        const storageKey = key(state.pc) + '.presence.' + session;
        try { if(closed) localStorage.removeItem(storageKey); else localStorage.setItem(storageKey, JSON.stringify(report)); } catch (_) {}
        if(bridge) {
            if(closed && navigator.sendBeacon) navigator.sendBeacon(presenceURL(), new Blob([JSON.stringify(report)], {type: 'application/json'}));
            else fetchWithTimeout(presenceURL(), {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(M.isLoopbackURL(bridgeBase) ? snapshot : report)}).catch(() => {});
        }
    }
    async function pollPresence() {
        if(!control) { heartbeat(); return; }
        if(bridge) {
            try {
                const response = await fetchWithTimeout(presenceURL(), {cache: 'no-store'}, 2500);
                if(response.ok) {
                    const reports = await response.json();
                    reports.forEach(r => pageReports.set(r.session, {...r, pc: state.pc}));
                }
            } catch (_) {}
        }
        renderConnections();
    }
    setInterval(pollPresence, 2000);
    window.addEventListener('pagehide', () => heartbeat(true));
    async function pollBridge() {
        if(bridgeBusy || legacyStandalone) return;
        bridgeBusy = true;
        const requestedPC = state.pc;
        try {
            let found;
            for(const base of bridge ? [bridgeBase] : bridgeBases) {
                try {
                    const response = await fetchWithTimeout(new URL('control-api?PC=' + encodeURIComponent(requestedPC), base).href, {cache: 'no-store'}, 1500);
                    if(!response.ok) continue;
                    const remote = await response.json();
                    if(remote !== null) M.validate(remote);
                    found = {base, remote};
                    break;
                } catch (_) { /* Try the local bridge after a static server. */ }
            }
            if(state.pc !== requestedPC) return;
            if(!found) {
                if(control) {
                    const permission = typeof localNetwork === 'undefined' || !localNetwork ? 'unknown' : localNetwork.state(bridgeURL());
                    const blocked = permission === 'denied' || permission === 'prompt';
                    $('.local-badge').text(blocked ? 'Compagnon : autorisation locale nécessaire' : bridge ? 'Synchronisation interrompue' : 'Compagnon non détecté').removeClass('is-connected').addClass('is-warning');
                    $('#syncHelp').text(blocked ? 'Le navigateur bloque l’accès à votre ordinateur. Vérifiez les paramètres du site ou utilisez la configuration locale du compagnon.' : 'Ouvrez OpenMultiview-Offline.exe sur le PC vMix pour utiliser l’application hors ligne et synchroniser les navigateurs vMix. L’application utilise le port local 8090 ; vMix utilise son propre port API, généralement 8088.');
                }
                bridge = false;
                return;
            }
            const remote = found.remote;
            const firstConnection = !bridgeInitialized;
            bridgeInitialized = true;
            bridgeBase = found.base;
            bridge = true;
            if(remote && firstConnection && control && legacyOnly) {
                // Explicit import restores the old URL without replacing another PC.
                state.updated = M.nextUpdate(Math.max(state.updated, remote.updated));
            } else if(remote && firstConnection && control && !fromURL && !stored) {
                state = M.validate(remote);
                if(control && screenIndex >= state.screens.length) screenIndex = 0;
                loadScreen();
            } else if(remote) {
                receive(remote, !control && !displayBridgeLoaded);
            }
            if(!control) displayBridgeLoaded = true;
            if(control && (!remote || remote.updated < state.updated) && !firstConnection) persist(false);
            if(control) {
                $('.local-badge').text(offlineDesktop ? 'Application hors ligne · synchronisation active' : 'Synchronisation locale active').removeClass('is-warning').addClass('is-connected');
                $('#syncHelp').text(offlineDesktop ? 'La configuration fonctionne hors ligne. Dans « Sauvegarde & URL », choisissez le mode portable pour ouvrir le preset sur un autre PC sans l’application.' : 'Chrome et les navigateurs vMix se synchronisent via ' + bridgeBase + '. Les réglages sont conservés sur ce PC.');
                // Opening a different PC's configuration must not rewrite a
                // preset already on air. Only user edits trigger navigation.
                if(firstConnection) { htmlRepairAttempts.clear(); persist(false); }
            }
            if(firstConnection) pollPresence();
        } catch (_) { /* Static hosting keeps same-profile synchronization. */ }
        finally { bridgeBusy = false; }
    }
    pollBridge();
    setInterval(() => { if(bridge || Date.now() >= nextBridgeProbe) { nextBridgeProbe = Date.now() + 5000; pollBridge(); } }, 1000);
    window.addEventListener('storage', event => {
        if(event.key && event.key.startsWith(key(state.pc) + '.presence.')) {
            if(event.newValue) { try { receiveReport(JSON.parse(event.newValue)); } catch (_) {} }
            else { pageReports.delete(event.key.slice((key(state.pc) + '.presence.').length)); renderConnections(); }
            return;
        }
        if(event.key === key(state.pc) && event.newValue) {
            try { receive(JSON.parse(event.newValue)); } catch (_) {}
        }
    });

    const oldRefresh = refresh;
    refresh = function() { oldRefresh(); if(control) { publish(!readingInputs); renderLayerFields(); drawPreview(); renderScreenControls(); if(building) $('.config-page input, .config-page select, .config-page button').prop('disabled', true); } else links(); };
    const oldPanel = renderSelectedInputPanel;
    renderSelectedInputPanel = function() {
        const wanted = vMixSettings.selectedInputKey;
        oldPanel();
        if(control) {
            if(editableLayers().some(l => l.layerKey === wanted)) vMixSettings.selectedInputKey = wanted;
            renderLayerPicker(); renderLayerFields();
        }
    };
    const oldMenu = openLayerContextMenu;
    openLayerContextMenu = function(event, element) { if(control) return oldMenu(event, element); return false; };

    if(!control) {
        $('.hideContainer').html('<a id="configureLink" class="settingsHandle" target="_blank" rel="noopener">Configuration ↗</a>');
        if(!fromURL && !hasLegacy && query.has('PC') && query.has('Screen')) {
            // Old short links carry no IDs. On a PC with no saved layout, the
            // named browser and its layer 10 parent still identify the videos.
            const readVmix = vMixRefresh;
            const title = 'MV · ' + pc + ' · Écran ' + (screenIndex + 1) + ' · Habillage';
            vMixRefresh = function(data) {
                readVmix(data);
                const current = state.screens[screenIndex];
                if(current?.managed || !current && state.screens.some(s => s.managed) ||
                    current?.inputs.some(ref => ref !== 0 && M.resolveSource(vMixInputs, ref))) return;
                const browsers = vMixInputs.filter(i => i.title === title && M.isBrowser(i));
                if(browsers.length !== 1) return;
                const parents = vMixInputs.filter(i => i.layers?.some((l, n) => M.layerNumber(l.index, n) === M.HTML_LAYER && l.inputKey === browsers[0].key));
                if(parents.length !== 1) return;
                while(state.screens.length <= screenIndex) state.screens.push(M.screen());
                state.screens[screenIndex] = {...initialScreen, inputs: [parents[0].key]};
                loadScreen();
            };
        }
        // The embedded browser has its own permissions. The local link is
        // opt-in because the companion may not be running on the new PC.
        window.addEventListener('openmultiview-connection', () => {
            if(vmixConnection.state === 'permission' && !$('#allowViewerAccess').length) {
                $('<button id="allowViewerAccess" type="button">Connecter à vMix</button>').on('click', () => {
                    if(localNetwork) localNetwork.request();
                    pollVmix(true);
                    pollBridge();
                }).appendTo('.warning');
            }
            if(location.protocol === 'https:' && ['permission', 'denied', 'unreachable'].includes(vmixConnection.state) &&
                M.isLoopbackURL('http://' + vMixSettings.IP + ':' + vMixSettings.port) && !$('#localViewer').length) {
                const local = new URL('http://127.0.0.1:8090/index.html');
                local.search = location.search;
                local.hash = location.hash;
                $('<a id="localViewer">Ouvrir cet écran en local après avoir lancé OpenMultiview Offline</a>').attr('href', local.href).appendTo('.warning');
            }
        });
        window.addEventListener('openmultiview-network', () => { vmixConnection.nextAttempt = 0; nextBridgeProbe = 0; });
        connect();
        loadScreen();
        heartbeat();
        return;
    }

    $('.settingsHandle, .settingsURL').remove();
    const extraSettings = $('.settings').detach();
    const sources = extraSettings.find('.sources').detach();
    sources.find('.sourceSettings').remove();
    const panel = sources.find('#selectedInputPanel').detach().addClass('studio-card');
    $('.hideContainer').append(`
        <header class="studio-header"><div class="studio-heading"><a class="app-brand" href="home.html"><span class="app-brand-mark"><img src="assets/openmultiview-icon.png" alt="" width="48" height="48"></span>OpenMultiview</a><h1>Votre régie, à votre mesure.</h1></div><div class="studio-header-tools"><a href="guide.html" class="guide-link">Guide de démarrage ↗</a><div class="connection-badges"><span class="local-badge">Compagnon non détecté</span><button type="button" id="connectionBadge" class="vmix-badge" aria-controls="view-connection">Connexion vMix à vérifier</button></div></div></header>
        <div class="screen-toolbar"><label class="field"><span>Écran</span><select id="activeScreen" aria-label="Écran à configurer"></select></label><span id="screenContext" class="screen-context"></span><a id="openCurrentScreen" class="button-link" target="_blank" rel="noopener" aria-label="Ouvrir cet écran"><span class="desktop-label">Ouvrir cet écran</span><span class="compact-label">Ouvrir</span> ↗</a></div>
        <nav class="studio-nav" role="tablist" aria-label="Configuration du multiview">
        <button type="button" role="tab" id="tab-layouts" data-view="layouts" aria-controls="view-layouts">Disposition</button>
        <button type="button" role="tab" id="tab-layers" data-view="layers" aria-controls="view-layers">Sources & layers</button>
        <button type="button" role="tab" id="tab-options" data-view="options" aria-controls="view-options">Horloge & infos</button>
        <button type="button" role="tab" id="tab-connection" data-view="connection" aria-controls="view-connection">Connexion</button>
        <button type="button" role="tab" id="tab-recall" data-view="recall" aria-controls="view-recall">Sauvegarde & URL</button></nav>
        <p id="studioNotice" role="status" aria-live="polite"></p>
        <div class="workspace"><main>
        <section class="studio-view" id="view-layouts" role="tabpanel" aria-labelledby="tab-layouts"><section class="studio-card theme-card" aria-labelledby="themeHeading"><div class="section-intro"><span class="section-kicker">01 / HABILLAGE</span><h2 id="themeHeading">Le style de cet écran</h2><p>Un thème par écran, conservé dans vos modèles et vos URL.</p></div><div id="themeChoices" class="theme-choices" role="group" aria-label="Thème du multiview"></div><p class="theme-help">Appliqué immédiatement aux pages connectées. Vos réglages de texte, d’audio et vos couleurs personnalisées sont conservés.</p>
        <label class="role-badge-control"><input type="checkbox" id="allRoleBadges"><span><strong>Afficher PROGRAM/PREVIEW en haut</strong><small>Applique ce choix à tous les écrans de ce PC. Chaque layer peut ensuite être réglé séparément.</small></span></label>
        <fieldset class="shared-text-settings"><legend>Texte de toutes les vignettes</legend><p>Réglages communs à tous les écrans de ce PC, quel que soit le style.</p><div class="style-grid">
        <label class="style-field">Position du texte<select id="sharedTitlePosition"><option value="overlay-bottom">Sur l’image, en bas</option><option value="overlay-top">Sur l’image, en haut</option><option value="below">Sous la vignette</option><option value="above">Au-dessus</option></select></label>
        <label class="style-field">Fond du texte<select id="sharedTitleBackground"><option value="true">Avec fond</option><option value="false">Transparent</option></select></label>
        <label class="style-field">Taille du texte<input id="sharedTitleFontSize" type="number" min="8" max="100" step="1"></label></div>
        <small>Avec un fond transparent, le tally colore le texte.</small><div class="shared-text-actions"><button id="applySharedText" class="primary-button" type="button">Appliquer à tous les écrans</button><small>Remplace ces trois réglages sur toutes les vignettes. Vous pouvez ensuite ajuster chaque layer.</small></div></fieldset></section><div class="studio-card"><div class="section-intro"><span class="section-kicker">02 / DISPOSITION</span><h2>Modèles de disposition</h2><p>Vignettes 16:9. Choisissez un modèle pour créer les entrées nécessaires dans vMix.</p></div>
        <div class="spacing-controls"><label for="presetSpacing">Espacement entre les vignettes</label><div class="spacing-inputs"><input id="presetSpacingSlider" type="range" min="0" max="20" step="1" aria-label="Espacement des vignettes" aria-describedby="spacingHelp"><div class="spacing-number"><input id="presetSpacing" type="number" min="0" max="20" step="1" aria-label="Espacement en pourcentage" aria-describedby="spacingHelp"><span>%</span></div><button id="applySpacing" type="button">Appliquer l’espacement</button></div><small id="spacingHelp">0 % réduit les marges au minimum. Ajoutez de l’espace pour du texte ou des vumètres placés à l’extérieur.</small></div>
        <div class="layout-filters" role="group" aria-label="Filtrer les dispositions"><button type="button" data-layout-filter="all" aria-pressed="true">Tous</button><button type="button" data-layout-filter="production" aria-pressed="false">Avec PGM / PVW</button><button type="button" data-layout-filter="grid" aria-pressed="false">Grilles</button><button type="button" data-layout-filter="dual" aria-pressed="false">2 écrans</button></div><div id="layoutGallery" class="layout-gallery"></div></div>
        </section>
        <section class="studio-view" id="view-layers" role="tabpanel" aria-labelledby="tab-layers" hidden><div class="section-intro"><h2>Sources & habillage des layers</h2><p>Choisissez une vignette pour changer sa source, son texte, son tally ou son vumètre.</p></div>
        <section class="studio-card html-source-card" id="htmlLayerCard" aria-labelledby="htmlSourceTitle"><div class="html-source-heading"><span class="layer-number">10</span><div><h3 id="htmlSourceTitle">Source HTML du multiview</h3><p id="htmlSourceParent"></p></div><span id="htmlSourceStatus" class="html-source-status"></span></div><div class="html-source-binding"><strong id="htmlSourceInput"></strong><code id="htmlSourceID"></code><p>Habillage en plein écran, au-dessus des vignettes. Ce layer reste réservé à la page web de cet écran.</p></div><div class="html-source-actions"><button id="repairHTML" type="button" class="primary-button" hidden>Créer la source HTML</button><button id="refreshHTMLPage" type="button" hidden>Actualiser dans vMix</button><a id="openHTMLSource" target="_blank" rel="noopener">Ouvrir la page HTML</a></div></section>
        <div class="layer-workspace"><section class="studio-card layers-card"><h2>Vignettes de cet écran</h2><div id="layerList" class="layer-list"></div><details id="inactiveLayers" class="inactive-layers" hidden><summary id="inactiveLayersSummary">Layers désactivés</summary><div id="inactiveLayerList" class="layer-list"></div></details></section><div id="layerEditor"></div></div></section>
        <section class="studio-view" id="view-options" role="tabpanel" aria-labelledby="tab-options" hidden><div class="section-intro"><h2>Horloge & informations</h2><p>Réglez les informations supplémentaires pour cet écran.</p></div><div id="extraSettingsSlot"></div></section>
        <section class="studio-view" id="view-connection" role="tabpanel" aria-labelledby="tab-connection" hidden><section class="studio-card connection"><div class="section-intro"><h2>Connexion & écrans</h2><p>Ces réglages sont associés au PC de la régie.</p></div><section class="connection-check" aria-label="État de la connexion"><strong id="vmixConnectionStatus" role="status" aria-live="polite">Connexion vMix à vérifier</strong><p id="vmixConnectionHelp"></p><p id="vmixCommandStatus"></p><div class="connection-actions"><button type="button" id="connectVmix" class="primary-button">Connecter à vMix</button><a id="vmixApiLink" target="_blank" rel="noopener noreferrer">Tester l’API dans un onglet ↗</a><a id="localConfigurationLink" href="http://127.0.0.1:8090/config.html" target="_blank" rel="noopener noreferrer">Ouvrir la configuration locale ↗</a></div><div id="browserAccessHelp" class="browser-access-help"><strong>Autoriser l’accès à vMix sur ce PC</strong><p>Le site en ligne doit communiquer avec une application de votre ordinateur. Dans les paramètres du site de Chrome ou Edge, cette autorisation peut s’appeler « Réseau local », « Applications sur cet appareil » ou « Réseau de bouclage ». Si aucune option n’apparaît, lancez le compagnon Windows et utilisez sa configuration locale.</p><a href="guide.html#connexion-locale" target="_blank" rel="noopener">Voir les étapes de connexion ↗</a></div></section><div class="field-grid">
        <label class="field">Identifiant de ce PC<input id="pcName" maxlength="80"><small>Un nom pour retrouver cette configuration.</small></label><label class="field">Adresse vMix<input id="vmixHost" placeholder="127.0.0.1"><small>127.0.0.1 si vMix fonctionne sur ce PC.</small></label>
        <label class="field">Port API<input id="vmixPort" type="number" min="1" max="65535"></label><label class="field">Nombre d’écrans<input id="screenCount" type="number" min="1" max="${M.MAX_SCREENS}" step="1"><small>Ouvrez une page web par écran.</small></label></div><button id="saveConnection" type="button" class="primary-button">Enregistrer la connexion</button>
        <details class="help-details"><summary>Démarrage et synchronisation</summary><p id="syncHelp">Lancez le compagnon OpenMultiview sur le PC vMix pour synchroniser les pages web. Sans compagnon, conservez les URL de rappel et utilisez le même profil navigateur.</p></details></section></section>
        <section class="studio-view" id="view-recall" role="tabpanel" aria-labelledby="tab-recall" hidden>
        <section class="studio-card"><div class="section-intro"><h2>Changer de PC vMix</h2><p>Chaque source HTML contient les réglages de son écran. Mettez à jour les URL sur le PC d’origine, puis enregistrez le preset dans vMix.</p></div>
        <div class="display-mode"><label class="field">Chargement des écrans<select id="displayMode" aria-describedby="displayModeHelp"><option value="portable">Portable · site en ligne</option><option value="local">Local · hors ligne</option></select></label><button id="applyDisplayMode" type="button" class="primary-button">Mettre à jour les URL vMix</button></div>
        <p id="displayModeHelp">Le mode portable nécessite Internet au chargement et fonctionne même si OpenMultiview est fermé ou absent. Le mode local nécessite l’application sur le PC vMix.</p>
        <div class="recover-screens"><button type="button" id="recoverScreens">Récupérer depuis vMix</button><small>Sur le nouveau PC, importez les réglages des écrans du preset ouvert. Les entrées vidéo restent en place.</small></div></section>
        <section class="studio-card"><div class="section-intro"><h2>Modèles personnalisés</h2><p id="presetHelp">Mémorisez la disposition, les sources et l’habillage de tous vos écrans. Les modèles sont enregistrés dans ce navigateur, pour ce PC.</p></div><div class="preset-actions"><label class="field">Nom du modèle<input id="presetName" placeholder="Ex. Régie conférence" aria-label="Nom du modèle"></label><button id="savePreset" type="button" class="primary-button">Mémoriser les écrans</button></div><div class="preset-actions preset-recall"><label class="field">Modèles enregistrés<select id="savedPresets" aria-label="Modèles enregistrés"></select></label><button id="recallPreset" type="button">Rappeler</button><button id="deletePreset" type="button" class="danger-button">Supprimer</button></div></section>
        <section class="studio-card"><div class="section-intro"><h2>Positions personnalisées</h2><p>Après un ajustement dans vMix, mémorisez les positions de l’écran sélectionné.</p></div><div class="position-actions"><button id="captureLayout" type="button">Mémoriser les positions vMix actuelles</button><button id="applyLayout" type="button">Appliquer les positions mémorisées dans vMix</button></div></section>
        <section class="studio-card"><div class="section-intro"><h2>URL de rappel</h2><p>Copiez chaque URL dans sa source HTML vMix, placée au layer 10 de l’entrée principale de cet écran. Enregistrez aussi le preset vMix pour conserver les vidéos et leurs IDs.</p></div><div id="screenLinks"></div></section></section>
        </main><aside class="workspace-aside"><section class="studio-card preview-card"><div><h2 id="previewHeading">Plan des layers</h2><p>Cliquez une vignette pour la configurer.</p></div><div id="layoutPreview"></div></section><section class="studio-card"><h2>Pages multiview</h2><p id="htmlLayerInfo" class="source-help"></p><div id="displayConnections" class="display-connections"></div></section></aside></div>
    `);
    extraSettings.appendTo('#extraSettingsSlot');
    panel.appendTo('#layerEditor');
    if(offlineDesktop) {
        $('.app-brand').attr('href', 'config.html');
        $('#localConfigurationLink').prop('hidden', true);
        $('#presetHelp').text('Mémorisez la disposition, les sources et l’habillage de tous vos écrans. Les modèles sont enregistrés dans cette application, sur ce PC.');
    }
    let connectionSignature;
    function renderConnectionStatus() {
        const api = 'http://' + state.host + ':' + state.port + '/api';
        const status = typeof vmixConnection === 'undefined' ? {state: 'checking', message: ''} : vmixConnection;
        const permission = typeof localNetwork === 'undefined' || !localNetwork ? 'unknown' : localNetwork.state(api);
        const current = permission === 'denied' ? 'denied' : permission === 'prompt' && status.state !== 'connected' ? 'permission' : status.state;
        const labels = {connected: 'vMix connecté', denied: 'Accès à ce PC refusé par le navigateur', permission: 'Autorisation d’accès à ce PC nécessaire', unreachable: 'Lecture de l’API vMix indisponible', checking: 'Connexion vMix à vérifier'};
        const signature = JSON.stringify([api, current, status.message, status.lastCommand, status.commandUnconfirmed]);
        if(signature === connectionSignature) return;
        connectionSignature = signature;
        const label = labels[current] || labels.checking;
        $('#vmixConnectionStatus, #connectionBadge').text(label).attr('data-status', current);
        $('#vmixConnectionHelp').text(current === 'connected' ? 'La page communique avec l’API vMix. Vous pouvez appliquer un preset.' : current === 'permission' ? 'Cliquez sur « Connecter à vMix », puis acceptez la demande de votre navigateur pour communiquer avec vMix sur ce PC.' : current === 'denied' ? 'Le navigateur bloque l’accès à votre ordinateur. Vérifiez les paramètres du site ou utilisez la configuration locale du compagnon.' : status.message || 'Vérifiez que vMix est ouvert et que son Web Controller est activé.');
        $('#browserAccessHelp').prop('hidden', M.isLoopbackURL(location.href) || current === 'connected');
        $('#vmixApiLink').attr('href', api);
        $('#localConfigurationLink').attr('href', new URL('config.html?PC=' + encodeURIComponent(state.pc), bridgeBase).href);
        $('#connectVmix').text(current === 'connected' ? 'Tester la connexion' : 'Connecter à vMix');
        $('#vmixCommandStatus').text(status.commandUnconfirmed ? 'La réponse à la dernière commande n’a pas pu être lue. Elle a pu être exécutée dans vMix.' : status.lastCommand ? 'Dernière commande acceptée par vMix : ' + status.lastCommand : '');
    }
    window.addEventListener('openmultiview-connection', renderConnectionStatus);
    window.addEventListener('openmultiview-network', () => { renderConnectionStatus(); if(typeof vmixConnection !== 'undefined') vmixConnection.nextAttempt = 0; });
    window.addEventListener('openmultiview-language', () => { connectionSignature = undefined; renderConnectionStatus(); });
    $('#connectionBadge').on('click', () => showView('connection'));
    $('#connectVmix').on('click', async () => {
        if(!saveConnection()) return;
        if(typeof localNetwork !== 'undefined' && localNetwork) localNetwork.request();
        $('#connectVmix').prop('disabled', true);
        try { await pollVmix(true); await pollBridge(); }
        finally { $('#connectVmix').prop('disabled', false); renderConnectionStatus(); }
    });
    renderConnectionStatus();
    [['pcName', 'Identifiant de ce PC'], ['vmixHost', 'Adresse vMix'], ['screenCount', 'Nombre d’écrans']].forEach(([id, label]) => {
        $('#' + id).attr({'aria-label': label, 'aria-describedby': id + 'Help'}).parent().find('small').attr('id', id + 'Help');
    });
    extraSettings.find('.settingsHeader').each(function() {
        const labels = {Sources: 'Sources & layers', Clock: 'Horloge', Status: 'État vMix', 'Count-down': 'Décompte'};
        $(this).text(labels[$(this).text()] || $(this).text());
    });
    panel.find('#tileLayerSelect').attr({hidden: true, 'aria-hidden': 'true', tabindex: -1});
    panel.find('.tileSettingsTitle').append('<h2 id="layerEditorTitle">Layer à configurer</h2>');
    panel.find('.tileSettingsTitle').after('<div id="layerDetails" class="layer-details"></div>');
    const flags = $('<fieldset class="tile-fieldset"><legend>Affichage</legend><div class="tile-flags"></div></fieldset>');
    panel.children('label').appendTo(flags.find('.tile-flags'));
    flags.appendTo(panel);
    panel.find('.tileSettingsTitle').after('<label class="style-field layer-source-field">Source du layer<select id="layerSourceSelect" aria-label="Source du layer"></select><small>Choisir une source l’affecte directement dans vMix. « Aucune source » désactive le layer.</small></label>');
    const styleGroups = {};
    [['text', 'Texte de la vignette'], ['audio', 'Audio'], ['frame', 'Tally & cadre']].forEach(([id, title]) => {
        styleGroups[id] = $('<fieldset class="tile-fieldset">').append($('<legend>').text(title), $('<div class="style-grid">')).appendTo(panel).find('.style-grid');
    });
    const choice = (name, label, options, group = 'text') => {
        const row = $('<label class="style-field">').text(label);
        const select = $('<select>').attr('data-tile-style', name);
        options.forEach(([value, text]) => select.append(new Option(text, value)));
        row.append(select).appendTo(styleGroups[group]);
        if(group === 'audio') row.addClass('wide-field');
    };
    choice('titlePosition', 'Position du texte', [['overlay-bottom', 'Sur l’image, en bas'], ['overlay-top', 'Sur l’image, en haut'], ['below', 'Sous la vignette'], ['above', 'Au-dessus']]);
    choice('titleBackground', 'Fond du texte', [['true', 'Avec fond'], ['false', 'Transparent']]);
    choice('tallyMix', 'Mix suivi par le tally', [[0, 'Tous les mix activés']], 'frame');
    choice('safeArea', 'Repères safe area', [['true', 'Réglages de cet écran'], ['false', 'Masqués sur cette vignette']], 'frame');
    choice('vuPosition', 'Position du vumètre', [['inside-left', 'Dans l’image, à gauche'], ['inside-right', 'Dans l’image, à droite'], ['outside-left', 'À gauche de la vignette'], ['outside-right', 'À droite de la vignette']], 'audio');
    const styleLabels = {borderWidth: 'Épaisseur du cadre', borderColor: 'Couleur du cadre', previewColor: 'Tally preview', programColor: 'Tally programme'};
    [{setting: 'titleFontSize', label: 'Taille du texte', type: 'number', min: 8, max: 100}, ...getLayerStyleControls()].forEach(item => {
        const row = $('<label class="style-field">').text(styleLabels[item.setting] || item.label);
        $('<input>').attr({type: item.type, min: item.min, max: item.max, 'data-tile-style': item.setting}).appendTo(row);
        row.appendTo(styleGroups[item.setting === 'titleFontSize' ? 'text' : 'frame']);
    });
    styleGroups.text.append('<small class="wide-field">Avec un fond transparent, le tally colore le texte.</small>');
    const viewNames = ['layouts', 'layers', 'options', 'connection', 'recall'];
    function renderThemeControls() {
        const theme = M.themeFor(state.screens[screenIndex]);
        $('#themeChoices button[data-theme]').each(function() { $(this).attr('aria-pressed', String(this.dataset.theme === theme)); });
        $('#layoutPreview').attr('data-theme', theme);
        $('#allRoleBadges').prop('checked', M.tileDefaultsFor(theme, state.textStyle, state.roleBadges).roleBadge);
        const text = M.textStyleFor(state);
        $('#sharedTitlePosition').val(text.titlePosition);
        $('#sharedTitleBackground').val(String(text.titleBackground));
        $('#sharedTitleFontSize').val(text.titleFontSize);
        renderMixControls();
        renderSafeAreaControls();
    }
    $('.theme-card').after(`<section class="studio-card tally-mix-card"><div class="section-intro"><h2>Tally des mix de cet écran</h2><p>Chaque mix a ses couleurs Preview et Program. Les inputs présents dans ses layers et ses mix imbriqués suivent le tally.</p></div>
        <div id="tallyMixRows" class="tally-mix-rows"></div><div class="mix-actions"><label class="style-field">Mix à configurer<select id="addTallyMix"></select></label><button id="configureTallyMix" type="button">Configurer ce mix</button><button id="resetTallyMixes" type="button">Couleurs par défaut</button></div>
        <small>Dans le style Tally latéraux, Preview est à gauche du nom et Program à droite. Le numéro du voyant indique le mix. Le cadre et le nom donnent priorité au programme, puis au premier mix.</small></section>
        <section class="studio-card safe-area-card"><div class="section-intro"><h2>Safe areas & cadrage</h2><p>Repères de cadrage pour les vignettes de cet écran.</p></div>
        <label class="check-field"><input type="checkbox" data-safe-area="enabled">Afficher les safe areas</label>
        <div class="style-grid"><label class="style-field">Préréglage des marges<select id="safeAreaPreset"><option value="custom">Personnalisé</option><option value="5,10">Action 5 % / titres 10 %</option><option value="3.5,5">Action 3,5 % / titres 5 %</option></select></label>
        <label class="style-field">Cadre de ratio<select data-safe-area="aspect"><option value="none">Aucun</option><option value="4:3">4:3</option><option value="1:1">1:1</option><option value="9:16">9:16</option><option value="2.39:1">2.39:1</option></select></label>
        <label class="check-field"><input type="checkbox" data-safe-area="action">Zone d’action</label><label class="style-field">Marge action (%)<input type="number" min="0" max="49" step="0.5" data-safe-area="actionInset"></label>
        <label class="check-field"><input type="checkbox" data-safe-area="title">Zone de titres</label><label class="style-field">Marge titres (%)<input type="number" min="0" max="49" step="0.5" data-safe-area="titleInset"></label>
        <label class="check-field"><input type="checkbox" data-safe-area="center">Croix centrale</label><label class="style-field">Couleur des repères<input type="color" data-safe-area="color"></label>
        <label class="style-field">Opacité (%)<input type="number" min="0" max="100" step="1" data-safe-area="opacity"></label><label class="style-field">Épaisseur (px)<input type="number" min="1" max="5" step="1" data-safe-area="lineWidth"></label>
        <label class="style-field">Trait des repères<select data-safe-area="lineStyle"><option value="dashed">Pointillé</option><option value="solid">Continu</option></select></label></div>
        <small>Les marges sont mesurées depuis chaque bord de l’image. Chaque vignette peut masquer ces repères dans Sources & layers.</small></section>`);
    for(let number = 1; number <= M.MAX_MIXES; number++) $('#addTallyMix').append(new Option('Mix ' + number, number));
    let mixControlsSignature;
    function renderMixControls() {
        const screen = state.screens[screenIndex];
        const palettes = M.tallyMixesFor(screen, vMixSettings.mixes);
        const signature = JSON.stringify([screenIndex, palettes, vMixSettings.mixes.map(m => m.number)]);
        if(signature === mixControlsSignature) return;
        mixControlsSignature = signature;
        const rows = $('#tallyMixRows').empty();
        palettes.forEach(palette => {
            const row = $('<div class="tally-mix-row">').attr('data-mix', palette.mix);
            $('<label class="check-field">').append($('<input type="checkbox" data-mix-field="enabled">').prop('checked', palette.enabled), $('<strong>').text('Mix ' + palette.mix)).appendTo(row);
            for(const [field, label] of [['previewColor', 'Preview'], ['programColor', 'Program']]) $('<label class="mix-color">').text(label).append($('<input type="color">').attr({'data-mix-field': field, 'aria-label': label + ' · Mix ' + palette.mix}).val(palette[field])).appendTo(row);
            if(!vMixSettings.mixes.some(m => m.number === palette.mix)) row.append($('<small>').text('Absent de l’API'));
            row.appendTo(rows);
        });
        const select = $('[data-tile-style="tallyMix"]').empty().append(new Option('Tous les mix activés', '0'));
        const selected = editableLayers().find(l => l.layerKey === vMixSettings.selectedInputKey);
        const current = selected ? getTileSettings(selected.layerKey, selected.inputKey).tallyMix : 0;
        const numbers = [...new Set([...palettes.map(p => p.mix), ...(current ? [current] : [])])].sort((a, b) => a - b);
        numbers.forEach(number => select.append(new Option('Mix ' + number, number)));
        select.val(String(current));
    }
    function saveScreenDisplay(field, value) {
        if(building || applying) return;
        publish();
        state.screens[screenIndex][field] = M.clone(value);
        state.updated = M.nextUpdate(state.updated);
        persist(); loadScreen();
    }
    $('#tallyMixRows').on('change', '[data-mix-field]', function() {
        const number = Number($(this).closest('[data-mix]').attr('data-mix'));
        const palettes = M.clone(state.screens[screenIndex].tallyMixes || []);
        let palette = palettes.find(p => p.mix === number);
        if(!palette) { palette = M.mixPalette(number, M.themeFor(state.screens[screenIndex])); palettes.push(palette); }
        palette[this.dataset.mixField] = this.type === 'checkbox' ? this.checked : this.value;
        saveScreenDisplay('tallyMixes', palettes.sort((a, b) => a.mix - b.mix));
    });
    $('#configureTallyMix').on('click', () => {
        const palettes = M.clone(state.screens[screenIndex].tallyMixes || []), number = Number($('#addTallyMix').val());
        if(!palettes.some(p => p.mix === number)) palettes.push(M.mixPalette(number, M.themeFor(state.screens[screenIndex])));
        saveScreenDisplay('tallyMixes', palettes.sort((a, b) => a.mix - b.mix));
    });
    $('#resetTallyMixes').on('click', () => saveScreenDisplay('tallyMixes', (state.screens[screenIndex].tallyMixes || []).map(p => ({...M.mixPalette(p.mix, M.themeFor(state.screens[screenIndex])), enabled: p.enabled}))));
    function renderSafeAreaControls() {
        const safe = M.safeAreaFor(state.screens[screenIndex]);
        $('[data-safe-area]').each(function() { this.type === 'checkbox' ? $(this).prop('checked', safe[this.dataset.safeArea]) : $(this).val(safe[this.dataset.safeArea]); });
        const preset = safe.actionInset + ',' + safe.titleInset;
        $('#safeAreaPreset').val(['5,10', '3.5,5'].includes(preset) ? preset : 'custom');
    }
    $('.safe-area-card').on('change', '[data-safe-area]', function() {
        const safe = M.safeAreaFor(state.screens[screenIndex]);
        safe[this.dataset.safeArea] = this.type === 'checkbox' ? this.checked : this.type === 'number' ? Number(this.value) : this.value;
        if(!M.validSafeArea(safe)) { renderSafeAreaControls(); notice('Réglages safe area invalides'); return; }
        saveScreenDisplay('safeArea', safe);
    });
    $('#safeAreaPreset').on('change', function() {
        if(this.value === 'custom') return;
        const [actionInset, titleInset] = this.value.split(',').map(Number);
        saveScreenDisplay('safeArea', {...M.safeAreaFor(state.screens[screenIndex]), enabled: true, action: true, title: true, actionInset, titleInset});
    });
    $('#allRoleBadges').on('change', function() {
        if(building || applying) return;
        publish();
        state = M.applyRoleBadges(state, this.checked, vMixInputs);
        state.updated = M.nextUpdate(state.updated);
        persist(); loadScreen();
        notice('Affichage des repères mis à jour sur tous les écrans de ce PC.');
    });
    $('#applySharedText').on('click', () => {
        if(building || applying) return;
        const style = {titlePosition: $('#sharedTitlePosition').val(), titleBackground: $('#sharedTitleBackground').val() === 'true', titleFontSize: Number($('#sharedTitleFontSize').val())};
        try {
            publish();
            state = M.applyTextStyle(state, style, vMixInputs);
            state.updated = M.nextUpdate(state.updated);
            persist(); loadScreen();
            notice('Réglages du texte appliqués à tous les écrans de ce PC.');
        } catch(error) { notice(error.message); }
    });
    M.themes.forEach(t => {
        $('<button type="button" class="theme-choice">').attr({'data-theme': t.id, 'aria-label': 'Thème ' + t.name, 'aria-pressed': 'false'})
            .append($('<span class="theme-sample" aria-hidden="true">').attr('data-theme', t.id).html('<i class="sample-preview"><span>PREVIEW</span></i><i class="sample-program"><span>PROGRAM</span></i>'),
                $('<span class="theme-caption">').append($('<strong>').text(t.name), $('<small>').text(t.description)), $('<span class="theme-check" aria-hidden="true">✓</span>'))
            .on('click', () => {
                if(building || applying) return;
                publish();
                const current = state.screens[screenIndex];
                if(M.themeFor(current) === t.id) return;
                mySettingMask = M.changeTheme(mySettingMask, M.themeFor(current), t.id);
                vMixSettings.theme = t.id;
                current.theme = t.id;
                current.tiles = M.clone(mySettingMask);
                // Theme-only changes must advance the bridge revision even if
                // the screen has no per-layer overrides yet.
                state.updated = M.nextUpdate(state.updated);
                persist(); loadScreen();
                notice('Thème ' + t.name + ' appliqué à l’écran ' + (screenIndex + 1) + '.');
            }).appendTo('#themeChoices');
    });
    $('.layout-filters').on('click', '[data-layout-filter]', function() {
        const filter = this.dataset.layoutFilter;
        $('.layout-filters [data-layout-filter]').each(function() { $(this).attr('aria-pressed', String(this.dataset.layoutFilter === filter)); });
        $('.layout-choice').each(function() { this.hidden = filter !== 'all' && this.dataset.category !== filter; });
    });
    function showView(name, focus = false, scrollToTop = false) {
        if(!viewNames.includes(name)) name = 'layouts';
        $('.studio-view').each(function() { this.hidden = this.id !== 'view-' + name; });
        $('.studio-nav [data-view]').each(function() { const active = this.dataset.view === name; $(this).attr({'aria-selected': String(active), tabindex: active ? 0 : -1}); if(active && focus) this.focus(); });
        if(scrollToTop) window.scrollTo(0, 0);
        try { localStorage.setItem(key(state.pc) + '.view', JSON.stringify(name)); } catch (_) {}
    }
    $('.studio-nav').on('click', '[data-view]', function() { showView(this.dataset.view, false, true); }).on('keydown', '[data-view]', function(event) {
        if(!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
        event.preventDefault();
        const n = viewNames.indexOf(this.dataset.view);
        showView(event.key === 'Home' ? viewNames[0] : event.key === 'End' ? viewNames.at(-1) : viewNames[(n + (event.key === 'ArrowRight' ? 1 : -1) + viewNames.length) % viewNames.length], true, true);
    });
    showView(read(key(state.pc) + '.view') || 'layouts');
    extraSettings.find('.settingGroup').each(function() {
        const prefix = $(this).find('input[id$="Enable"]').attr('id').replace(/Enable$/, '');
        ['Zoom', 'PanX', 'PanY'].forEach(prop => {
            $('#' + prefix + prop + 'Number').attr('aria-label', prefix + ' · ' + prop);
        });
    });
    const flagLabels = {tileEnabled: 'Habillage visible', tileTally: 'Couleurs tally', tileName: 'Nom de la source', tileRoleBadge: 'Repère PROGRAM/PREVIEW en haut', tileVU: 'Vumètre', tileTimer: 'Décompte vidéo / infos liste', tileFrame: 'Cadre'};
    Object.entries(flagLabels).forEach(([id, label]) => {
        $('#' + id).parent().contents().filter(function() { return this.nodeType === Node.TEXT_NODE; }).remove();
        $('#' + id).parent().append(document.createTextNode(label));
    });
    let layerListSignature;
    let controlLayersSignature;
    let gallerySpacing;
    function renderTemplatePreviews(spacing) {
        if(gallerySpacing === spacing) return;
        gallerySpacing = spacing;
        $('.layout-choice').each(function() {
            const template = M.templates.find(t => t.id === this.dataset.template);
            const slots = template.slots || M.templates.find(t => t.id === template.screens[0]).slots;
            const frames = M.templateFrames(slots, spacing);
            $(this).find('.layout-mini i').each(function(n) {
                const frame = frames[n];
                $(this).css({left: frame.x * 100 + '%', top: frame.y * 100 + '%', width: frame.w * 100 + '%', height: frame.h * 100 + '%'});
            });
        });
    }
    function selectLayer(layerKey) {
        vMixSettings.selectedInputKey = layerKey;
        showView('layers', false, $('#tab-layers').attr('aria-selected') !== 'true');
        renderSelectedInputPanel();
        drawPreview();
    }
    $('#layerList, #inactiveLayerList').on('click', '[data-layer-key]', function() { selectLayer(this.dataset.layerKey); });
    function editableLayers() {
        if(!state || screenIndex >= state.screens.length) return [];
        return M.configurableLayers(state.screens[screenIndex], vMixInputs);
    }
    function renderLayerPicker() {
        const layers = editableLayers();
        const select = $('#tileLayerSelect').empty().prop('disabled', !layers.length);
        const selected = layers.find(l => l.layerKey === vMixSettings.selectedInputKey) || layers.find(l => !l.disabled) || layers[0];
        vMixSettings.selectedInputKey = selected ? selected.layerKey : '';
        $('#layerEditorTitle').text(selected ? 'Layer ' + selected.layerNumber + ' · Entrée ' + selected.sourceNumber : 'Layer à configurer');
        const multipleParents = new Set(layers.map(l => l.sourceKey)).size > 1;
        layers.forEach(l => select.append(new Option((multipleParents ? 'Entrée ' + l.sourceNumber + ' · ' : '') + 'Layer ' + l.layerNumber + ' · ' + (l.disabled ? 'Désactivé' : l.inputName), l.layerKey, false, selected && l.layerKey === selected.layerKey)));
        if(!layers.length) select.append(new Option('Aucun layer configurable', ''));
        panel.toggleClass('empty', !selected);
        const disabled = layers.filter(l => l.disabled);
        $('#inactiveLayers').prop('hidden', !disabled.length);
        $('#inactiveLayersSummary').text('Layers désactivés (' + disabled.length + ')');
        const signature = JSON.stringify(layers.map(l => [l.layerKey, l.sourceNumber, l.layerNumber, l.inputName, !!l.disabled, !!l.pending]));
        const list = $('#layerList'), inactive = $('#inactiveLayerList');
        if(signature !== layerListSignature) {
            layerListSignature = signature;
            list.empty(); inactive.empty();
            layers.forEach((l, n) => {
                $('<button type="button" class="layer-row">').attr({'data-layer-key': l.layerKey, 'aria-label': 'Configurer layer ' + l.layerNumber + ' · ' + l.inputName})
                    .append($('<span class="layer-number">').text(String(n + 1).padStart(2, '0')),
                        $('<span class="layer-row-content">').append($('<strong>').attr('data-source-name', l.disabled ? null : '').text(l.disabled ? 'Layer ' + l.layerNumber + ' désactivé' : l.inputName), $('<small>').text('Entrée ' + l.sourceNumber + ' · Layer ' + l.layerNumber + (l.pending ? ' · En attente de vMix' : '')))).appendTo(l.disabled ? inactive : list);
            });
            if(!layers.length) list.append('<p class="empty-message">Appliquez un preset dans Disposition pour créer les vignettes.</p>');
        }
        $('#layerList, #inactiveLayerList').find('[data-layer-key]').each(function() { $(this).attr('aria-pressed', String(this.dataset.layerKey === vMixSettings.selectedInputKey)); });
    }
    function renderLayerFields() {
        const layer = editableLayers().find(l => l.layerKey === vMixSettings.selectedInputKey);
        $('[data-tile-style], .tile-flags input').prop('disabled', !layer || building);
        const source = $('#layerSourceSelect').empty().prop('disabled', !layer || building);
        source.append(new Option('Aucune source', ''));
        const details = $('#layerDetails').empty();
        if(!layer) { details.text('Appliquez un preset dans Disposition, ou choisissez une entrée multiview existante ci-dessous.'); return; }
        const s = state.screens[screenIndex];
        const blank = (s.layerSources || []).some(r => r.parent === layer.sourceKey && r.layer === layer.layerNumber && r.source === null);
        const parent = M.resolveSource(vMixInputs, layer.sourceKey);
        details.append($('<strong>').attr('data-source-name', blank ? null : '').text(blank ? 'Layer désactivé' : layer.inputName), $('<span>').text('Entrée ' + layer.sourceNumber + ' · Layer ' + layer.layerNumber + (parent ? ' — ' + parent.title : '')), $('<code>').text('ID de l’entrée : ' + layer.sourceKey));
        const audioInput = M.resolveSource(vMixInputs, layer.inputKey);
        if(audioInput && !blank) {
            const route = audioInput.audioSource || M.audioRoute(audioInput);
            details.append($('<span>').attr('data-audio-source', route).text('Vumètre : ' + (route === 'master' ? 'Master' : route === 'input' ? 'Audio de l’input' : 'BUS ' + route.slice(3)) +
                (audioInput.audioAvailable === false && route !== 'input' ? ' · indisponible dans vMix' : '')));
        }
        const available = B.candidates(vMixInputs, s).filter(i => i.key !== layer.sourceKey);
        for(const [role, label] of [['PVW', 'Ajouter Preview (PVW) dans vMix'], ['PGM', 'Ajouter Output (PGM) dans vMix']]) {
            if(available.some(i => M.role(i) === role)) continue;
            const option = new Option(label, 'add-' + role);
            option.dataset.monitor = role;
            source.append(option);
        }
        available.forEach(input => source.append(new Option('Entrée ' + input.number + ' · ' + (input.title || input.key), input.key, false, !blank && input.key === layer.inputKey)));
        if(blank) source.val('');
        const settings = getTileSettings(layer.layerKey, layer.inputKey);
        const tallySelect = $('[data-tile-style="tallyMix"]');
        if(settings.tallyMix && !tallySelect.find('option[value="' + settings.tallyMix + '"]').length) tallySelect.append(new Option('Mix ' + settings.tallyMix, settings.tallyMix));
        const checks = {tileEnabled: 'enabled', tileTally: 'tally', tileName: 'name', tileRoleBadge: 'roleBadge', tileVU: 'vu', tileTimer: 'timer', tileFrame: 'frame'};
        Object.entries(checks).forEach(([id, key]) => $('#' + id).prop('checked', settings[key]));
        $('[data-tile-style]').each(function() { $(this).val(String(settings[this.dataset.tileStyle])); });
    }
    panel.on('change', '#layerSourceSelect', async function() {
        if(building || applying) return;
        const layer = editableLayers().find(l => l.layerKey === vMixSettings.selectedInputKey);
        if(!layer) return;
        const role = this.selectedOptions[0]?.dataset.monitor;
        let sourceKey = this.value || null;
        publish(); building = true; receiving = true;
        $('.config-page input, .config-page select, .config-page button').prop('disabled', true);
        try {
            if(role) {
                const monitor = await B.ensureMonitor({role, screen: state.screens[screenIndex], readInputs: readLiveInputs, command});
                if(!monitor) throw new Error('vMix n’a pas confirmé la création de ' + role + '. Vérifiez les entrées dans vMix avant de réessayer.');
                sourceKey = monitor.key;
            }
            const updated = await B.assignLayer({screen: state.screens[screenIndex], layer, sourceKey, readInputs: readLiveInputs, command});
            saveOrUpdateEntry(updated.tiles, layer.layerKey, {...getTileSettings(layer.layerKey, layer.inputKey), enabled: sourceKey !== null});
            state.screens[screenIndex] = updated;
            state.updated = M.nextUpdate(state.updated); persist(); links();
            await readLiveInputs();
            notice(sourceKey ? 'Source du layer mise à jour dans vMix. Position et ID de l’entrée conservés.' : 'Layer désactivé dans vMix. Choisissez une source pour le réactiver.');
        } catch(error) { notice(error.message); }
        finally {
            building = false; receiving = false;
            $('.config-page input, .config-page select, .config-page button').prop('disabled', false);
            vMixSettings.selectedInputKey = layer.layerKey;
            loadScreen();
        }
    });
    panel.on('change', '[data-tile-style]', function() {
        const name = this.dataset.tileStyle;
        const value = ['titleBackground', 'safeArea'].includes(name) ? this.value === 'true' : this.type === 'number' || name === 'tallyMix' ? Number(this.value) : this.value;
        updateSelectedTileSetting(name, value);
    });
    function drawPreview() {
        const box = $('#layoutPreview').empty().attr('data-theme', M.themeFor(state.screens[screenIndex]));
        $('#previewHeading').text('Écran ' + (screenIndex + 1) + ' · Plan des layers');
        const layers = editableLayers();
        if(!layers.some(o => !o.disabled && !o.pending)) $('<p class="preview-empty">').text(vMixInputs.length ? 'Choisissez un modèle pour afficher le plan.' : 'Connectez vMix pour préparer votre écran.').appendTo(box);
        layers.forEach((o, n) => {
            if(o.disabled || o.pending) return;
            const settings = getTileSettings(o.layerKey, o.inputKey);
            const displayName = getLayerDisplayName(o);
            const monitorRole = getLayerMonitorRole(M.resolveSource(vMixInputs, o.inputKey));
            const tally = getLayerTally(o);
            const activeColor = tally.state ? tally[tally.state][0].color : '#ffffff';
            const frame = settings.enabled && settings.frame ? Math.max(0, Number(settings.borderWidth) || 0) : 0;
            const button = $('<button type="button" class="preview-layer">').addClass(tileSettingsClasses(o)).addClass(tally.state)
                .css({width: o.zoomX + '%', height: o.zoomY + '%', left: (o.panX / 2 + 50 - o.zoomX / 2) + '%', top: (-o.panY / 2 + 50 - o.zoomY / 2) + '%',
                    '--preview-title-size': Math.max(5, Math.min(32, settings.titleFontSize * .32)) + 'px',
                    '--preview-frame-width': (frame ? Math.max(.5, frame * .32) : 0) + 'px', '--preview-frame-color': settings.borderColor,
                    '--preview-tally-color': activeColor})
                .append(generateSafeArea(o), $('<span class="preview-title-band">').append(
                    $('<span class="layerTally layerTallyPreview">').html(generateTallyLights(tally, 'preview')),
                    $('<span class="preview-label" data-source-name>').text(displayName).prop('hidden', !settings.enabled || !settings.name),
                    $('<span class="layerTally layerTallyProgram">').html(generateTallyLights(tally, 'program'))))
                .attr('data-role', o.role || '')
                .attr('data-input-key', o.inputKey)
                .attr({title: o.layerName + ' · ' + o.inputName + (displayName !== o.inputName ? ' → ' + displayName : ''), 'aria-label': 'Configurer la vignette ' + (n + 1) + ' · ' + displayName, 'aria-pressed': String(o.layerKey === vMixSettings.selectedInputKey)})
                .on('click', () => selectLayer(o.layerKey)).appendTo(box);
            if(settings.enabled && settings.roleBadge && monitorRole) button.append($('<i class="preview-role">').text(monitorRole === 'PGM' ? 'PROGRAM' : 'PREVIEW'));
        });
    }
    function renderScreenControls() {
        if(!control || screenIndex >= state.screens.length) return;
        const s = state.screens[screenIndex];
        renderTemplatePreviews(M.spacingFor(s));
        if(!$('#presetSpacing, #presetSpacingSlider').is(':focus')) $('#presetSpacing, #presetSpacingSlider').val(M.spacingFor(s));
        $('#applySpacing').prop('disabled', !s.managed || !s.layout.length || building || applying);
        const htmlParent = s.managed && M.resolveSource(vMixInputs, s.managed.root);
        const htmlBrowser = s.managed && M.resolveSource(vMixInputs, s.managed.browser);
        const htmlReady = htmlParent && htmlBrowser && M.isBrowser(htmlBrowser) && !B.browserNeedsRepair(s, vMixInputs);
        const htmlMissing = !htmlBrowser || !M.isBrowser(htmlBrowser);
        $('#htmlLayerInfo').text(htmlReady ? 'Layer 10 de l’entrée ' + htmlParent.number + ' · Source HTML : entrée ' + htmlBrowser.number + '.' : s.managed ? 'Layer 10 · Source HTML à rétablir dans vMix.' : 'Le layer 10 de chaque écran est réservé à sa source HTML.');
        $('#htmlSourceParent').text(htmlParent ? 'Entrée ' + htmlParent.number + ' · ' + htmlParent.title : s.managed ? 'Entrée multiview introuvable dans vMix' : 'Écran ' + (screenIndex + 1) + ' · créé avec le preset');
        $('#htmlSourceInput').text(htmlMissing ? 'Source navigateur à créer pour cet écran' : 'Entrée ' + htmlBrowser.number + ' · ' + htmlBrowser.title);
        $('#htmlSourceID').text(htmlMissing ? '' : 'ID : ' + htmlBrowser.key).prop('hidden', htmlMissing);
        $('#htmlSourceStatus').attr('data-status', htmlReady ? 'connected' : s.managed ? 'warning' : 'waiting')
            .text(htmlReady ? 'Layer actif' : !s.managed ? 'À configurer' : !htmlParent ? 'Entrée absente' : htmlMissing ? 'Source manquante' : s.managed.htmlPending ? 'URL à charger' : 'Layer à rétablir');
        $('#openHTMLSource').attr('href', url(screenIndex)).prop('hidden', !s.managed);
        $('#repairHTML').text(htmlMissing ? 'Créer la source HTML' : s.managed && s.managed.htmlPending ? 'Recharger la source HTML' : 'Rétablir le layer 10')
            .prop('hidden', !s.managed || !!htmlReady).prop('disabled', !htmlParent || building || applying);
        $('#refreshHTMLPage').prop('hidden', !s.managed || htmlMissing).prop('disabled', !htmlParent || building || applying);
        $('#screenContext').text(state.pc + ' · ' + state.screens.length + (state.screens.length > 1 ? ' écrans' : ' écran') + (s.managed ? ' · ' + s.managed.sources.length + ' vignettes' : ' · À configurer'));
        $('.layout-choice').each(function() { $(this).attr('aria-pressed', String(!!s.managed && s.managed.template === this.dataset.template)); });
    }
    $('#presetSpacingSlider').on('input', function() { $('#presetSpacing').val(this.value); });
    $('#presetSpacing, #presetSpacingSlider').on('change', function() {
        const value = Number(this.value);
        if(this.value === '' || !Number.isFinite(value) || value < 0 || value > 20) {
            $('#presetSpacing, #presetSpacingSlider').val(M.spacingFor(state.screens[screenIndex]));
            notice('Choisissez un espacement entre 0 et 20 %.'); return;
        }
        state.screens[screenIndex].spacing = value;
        $('#presetSpacing, #presetSpacingSlider').val(value);
        state.updated = M.nextUpdate(state.updated); persist(); links();
    });
    $('#applySpacing').on('click', async () => {
        if(building || applying) return;
        publish();
        const index = screenIndex;
        const current = state.screens[index];
        if(!current.managed || !current.layout.length) { notice('Appliquez un modèle avant de régler son espacement.'); return; }
        const spacing = M.spacingFor(current);
        const next = M.clone(current);
        next.layout = M.resizeSpacing(current.layout, current.managed.spacing ?? M.LEGACY_SPACING, spacing);
        next.managed.spacing = spacing;
        try {
            M.validate({...state, screens: state.screens.map((s, n) => n === index ? next : s)});
            building = true; receiving = true;
            $('.config-page input, .config-page select, .config-page button').prop('disabled', true);
            await readLiveInputs();
            if(!await applyPositions({positions: next.layout, includeDisabled: true})) return;
            state.screens[index] = next;
            state.updated = M.nextUpdate(state.updated); persist(); links();
            await readLiveInputs();
            notice('Espacement de l’écran ' + (index + 1) + ' réglé à ' + spacing + ' %. Les sources et leurs IDs sont conservés.');
        } catch(error) { notice(error.message); }
        finally {
            building = false; receiving = false;
            $('.config-page input, .config-page select, .config-page button').prop('disabled', false);
            loadScreen();
        }
    });
    async function readLiveInputs() {
        readingInputs++;
        try {
            const response = await fetchWithTimeout('http://' + state.host + ':' + state.port + '/api');
            if(!response.ok) throw new Error('Connexion vMix indisponible.');
            const xml = new DOMParser().parseFromString(await response.text(), 'text/xml');
            if(xml.querySelector('parsererror') || !xml.querySelector('vmix')) throw new Error('Réponse vMix invalide.');
            vMixRefresh(xml);
            return M.clone(vMixInputs);
        } finally { readingInputs--; }
    }
    async function command(functionName, parameters) {
        const query = new URLSearchParams({Function: functionName, ...parameters});
        if(functionName === 'BrowserNavigate' && query.toString().length > 7000) throw new Error('URL trop longue pour la commande vMix. Copiez le lien complet depuis « Sauvegarde & URL » dans les propriétés de la source HTML.');
        let response;
        try { response = await fetchWithTimeout('http://' + state.host + ':' + state.port + '/api/?' + query); }
        catch(error) {
            if(error.code === 'LOCAL_NETWORK_ACCESS') throw error;
            if(typeof vmixConnection !== 'undefined') { vmixConnection.commandUnconfirmed = true; connectionChanged(); }
            throw new Error('La réponse de vMix à ' + functionName + ' n’a pas pu être lue. La commande a pu être exécutée ; vérifiez son résultat dans vMix avant de réessayer.');
        }
        if(!response.ok) throw new Error('vMix a refusé ' + functionName + ' (' + response.status + '). Relancez la construction après vérification.');
        if(typeof vmixConnection !== 'undefined') { vmixConnection.lastCommand = functionName; vmixConnection.commandUnconfirmed = false; connectionChanged(); }
    }
    const htmlRepairKey = s => [state.pc, state.host, state.port, s.managed.root, s.managed.browser].join('|');
    async function repairHTML(indices, automatic = false) {
        if(building || applying) return;
        publish(); building = true; receiving = true;
        $('.config-page input, .config-page select, .config-page button').prop('disabled', true);
        try {
            const failures = [];
            for(const index of indices) {
                if(automatic) htmlRepairAttempts.add(htmlRepairKey(state.screens[index]));
                try {
                    state.screens[index] = await B.repairBrowser({screen: M.clone(state.screens[index]), pc: state.pc, index, readInputs: readLiveInputs, command,
                        displayURL: () => browserURL(index), save: async next => {
                            state.screens[index] = next;
                            if(automatic) htmlRepairAttempts.add(htmlRepairKey(next));
                            state.updated = M.nextUpdate(state.updated); persist(); links(); renderScreenControls();
                        }});
                    state.updated = M.nextUpdate(state.updated); persist(); links();
                } catch(error) { failures.push('Écran ' + (index + 1) + ' : ' + error.message); }
            }
            await readLiveInputs();
            notice(failures.length ? failures.join(' ') + ' Réessayez avec le bouton de la source HTML dans « Sources & layers ».' :
                'Source HTML rétablie au layer 10 ' + (indices.length > 1 ? 'de chaque écran concerné' : 'de l’écran ' + (indices[0] + 1)) + '. Les IDs et les positions vidéo sont conservés.');
        } catch(error) { notice(error.message + ' Réessayez avec le bouton de la source HTML dans « Sources & layers ».'); }
        finally {
            building = false; receiving = false;
            $('.config-page input, .config-page select, .config-page button').prop('disabled', false);
            loadScreen();
        }
    }
    $('#repairHTML').on('click', () => repairHTML([screenIndex]));
    $('#refreshHTMLPage').on('click', () => repairHTML([screenIndex]));
    async function buildTemplates(targets, restore = {}) {
        if(building || applying) return false;
        publish();
        building = true;
        receiving = true;
        $('.config-page input, .config-page select, .config-page button').prop('disabled', true);
        document.body.classList.add('is-building');
        let success = false;
        const attemptedMonitors = new Set(), missing = new Set();
        try {
            await readLiveInputs();
            for(const {index, template} of targets) {
                notice('Construction du multiview de l’écran ' + (index + 1) + '…');
                const s = state.screens[index];
                const previousManaged = s.managed ? M.clone(s.managed) : null;
                const previousAssignments = M.clone(s.layerSources || []);
                const beforeLayers = M.collectLayers(vMixInputs, s.inputs, M.activeLayersFor(s, vMixInputs), s.layout).layers;
                const styles = new Map(beforeLayers.map(o => [o.inputKey, index === screenIndex ? getTileSettings(o.layerKey, o.inputKey) : normalizeTileSettings(s.tiles.find(t => t.key === o.layerKey || t.key === o.legacyLayerKey), getDefaultTileSettings(o.inputKey, s.hideOutputAudioByDefault === true))]));
                if(previousManaged) previousManaged.sources.forEach((key, n) => {
                    if(styles.has(key)) return;
                    const source = previousManaged.sources.length > 9 ? previousManaged.parts[Math.floor(n / 10)] : previousManaged.root;
                    const saved = s.tiles.find(t => t.key === M.layerKey(source, previousManaged.sources.length > 9 ? n % 10 : n));
                    if(saved) {
                        const value = normalizeTileSettings(saved, getDefaultTileSettings(key, s.hideOutputAudioByDefault === true));
                        if(!restore[index] && previousAssignments.some(r => r.parent === source && r.layer === (previousManaged.sources.length > 9 ? n % 10 + 1 : n + 1) && r.source === null)) value.enabled = true;
                        styles.set(key, value);
                    }
                });
                const candidate = s.inputs.length === 1 ? M.resolveSource(vMixInputs, s.inputs[0]) : null;
                const shared = candidate && state.screens.some((other, n) => n !== index && (other.inputs.some(ref => M.resolveSource(vMixInputs, ref) === candidate) || M.collectLayers(vMixInputs, other.inputs, M.activeLayersFor(other, vMixInputs)).layers.some(l => l.sourceKey === candidate.key)));
                const reusableRoot = candidate && !shared && candidate.layers.length && /^(Colour|Color)$/i.test(candidate.type) ? candidate.key : null;
                const screen = M.clone(s);
                // A fresh layout resets per-layer switches. A saved preset
                // must keep its explicitly disabled monitor slots disabled.
                if(!restore[index]) delete screen.layerSources;
                const result = await B.build({screen, template, pc: state.pc, index, readInputs: readLiveInputs, command, reusableRoot, attemptedMonitors,
                    displayURL: () => browserURL(index), save: async (managed, planned) => {
                        state.screens[index].managed = managed;
                        state.screens[index].inputs = [managed.root];
                        if(planned) {
                            state.screens[index].layout = restore[index] && previousManaged ? B.rebindLayout(restore[index], previousManaged, managed) : planned.layout;
                            if(restore[index] && previousManaged) state.screens[index].layerSources = B.rebindLayerSources(previousAssignments, previousManaged, managed);
                            else delete state.screens[index].layerSources;
                        }
                        state.updated = M.nextUpdate(state.updated); persist(); links();
                        loadScreen();
                    }});
                result.missingMonitors.forEach(role => missing.add(role));
                state.screens[index].inputs = result.inputs;
                state.screens[index].managed = result.managed;
                state.screens[index].layout = restore[index] && previousManaged ? B.rebindLayout(restore[index], previousManaged, result.managed) : result.layout;
                if(restore[index] && previousManaged) state.screens[index].managed.spacing = previousManaged.spacing ?? M.LEGACY_SPACING;
                if(restore[index] && previousManaged && previousAssignments.length) state.screens[index].layerSources = B.rebindLayerSources(previousAssignments, previousManaged, result.managed);
                else delete state.screens[index].layerSources;
                for(const layer of result.layers) if(styles.has(layer.inputKey)) {
                    const tileKey = M.layerKey(layer.sourceKey, layer.layerNumber - 1);
                    saveOrUpdateEntry(state.screens[index].tiles, tileKey, M.clone(styles.get(layer.inputKey)));
                }
                state.updated = M.nextUpdate(state.updated); persist(); links();
            }
            await readLiveInputs();
            success = true;
        } catch(error) { notice(error.message + ' Les IDs déjà créés sont conservés pour la prochaine tentative.'); }
        finally {
            building = false; receiving = false;
            document.body.classList.remove('is-building');
            $('.config-page input, .config-page select, .config-page button').prop('disabled', false);
            loadScreen();
        }
        if(success) {
            notice(missing.size ? 'Création non confirmée pour ' + [...missing].join(' / ') + '. Les cases restent vides. Vérifiez les entrées Preview et Output dans vMix, puis réappliquez la disposition.' :
                'Disposition appliquée dans vMix. Enregistrez votre preset vMix pour conserver les entrées et leurs IDs.');
        }
        return success;
    }
    async function applyLayerSources() {
        const previousBuilding = building, previousReceiving = receiving;
        building = true; receiving = true;
        $('.config-page input, .config-page select, .config-page button').prop('disabled', true);
        try {
            for(let index = 0; index < state.screens.length; index++) {
                for(const row of M.clone(state.screens[index].layerSources || [])) {
                    const position = state.screens[index].layout.find(p => p.source === row.parent && p.layer === row.layer);
                    state.screens[index] = await B.assignLayer({screen: state.screens[index], layer: {sourceKey: row.parent, layerNumber: row.layer, localPosition: position}, sourceKey: row.source, readInputs: readLiveInputs, command});
                }
            }
            state.updated = M.nextUpdate(state.updated); persist();
        } finally {
            building = previousBuilding; receiving = previousReceiving;
            if(!previousBuilding) $('.config-page input, .config-page select, .config-page button').prop('disabled', false);
            loadScreen();
        }
    }
    function layersFor(s) {
        if(!lastResponse) throw new Error('Connectez vMix avant de choisir une disposition.');
        const collected = M.collectLayers(vMixInputs, s.inputs, M.activeLayersFor(s, vMixInputs));
        if(collected.warnings.length) throw new Error(collected.warnings.join(' · '));
        return collected.layers;
    }
    async function applyPositions(options) {
        if(applying) return;
        const requested = options && Array.isArray(options.positions) ? options.positions : state.screens.flatMap(s => s.layout);
        const operations = requested.filter(p => {
            if(options && options.includeDisabled) return true;
            const source = M.resolveSource(vMixInputs, typeof p.source === 'number' ? p.source - 1 : p.source);
            return !state.screens.some(s => (s.layerSources || []).some(r => r.parent === (source ? source.key : p.source) && r.layer === p.layer && r.source === null));
        });
        if(!operations.length) { notice('Aucune position mémorisée. Choisissez un modèle ou mémorisez les positions actuelles.'); return false; }
        const assignments = new Map();
        try {
            M.validate(state);
            for(const p of operations) {
                const id = p.source + ':' + p.layer;
                if(assignments.has(id) && JSON.stringify(assignments.get(id)) !== JSON.stringify(p)) throw new Error('Plusieurs écrans demandent des positions différentes sur le même layer vMix. Affectez des entrées multiview distinctes aux écrans concernés.');
                assignments.set(id, p);
                if(Math.abs(p.zoomX - p.zoomY) > .01) throw new Error('Ce layer utilise un zoom X/Y différent. Le rappel automatique exige un zoom uniforme.');
                if(!lastResponse) throw new Error('Connectez vMix avant d’appliquer les positions.');
                const source = M.resolveSource(vMixInputs, typeof p.source === 'number' ? p.source - 1 : p.source);
                const slot = source && (source.layers || []).find((l, n) => M.layerNumber(l.index, n) === p.layer);
                const disabled = source && options && options.includeDisabled && !M.isBrowser(M.resolveSource(vMixInputs, slot && slot.inputKey)) && state.screens.some(s => (s.layerSources || []).some(r => r.parent === source.key && r.layer === p.layer && r.source === null));
                const valid = source && (disabled || state.screens.some(s => M.collectLayers(vMixInputs, s.inputs, M.activeLayersFor(s, vMixInputs)).layers.some(l => l.sourceKey === source.key && l.layerNumber === p.layer)));
                if(!valid) throw new Error('Layer vidéo introuvable : entrée ' + p.source + ', layer ' + p.layer);
            }
            applying = true;
            $('#applyLayout, .layout-choice, #recallPreset').prop('disabled', true);
            for(const p of assignments.values()) {
                for(const [suffix, value] of [['Zoom', p.zoomX / 100], ['PanX', p.panX / 100], ['PanY', p.panY / 100]]) {
                    const source = M.resolveSource(vMixInputs, typeof p.source === 'number' ? p.source - 1 : p.source);
                    const args = new URLSearchParams({Function: 'SetLayer' + p.layer + suffix, Input: source.key, Value: String(value)});
                    const response = await fetchWithTimeout('http://' + state.host + ':' + state.port + '/api/?' + args);
                    if(!response.ok) throw new Error('vMix a refusé une commande (' + response.status + '). Certaines positions peuvent déjà avoir changé.');
                }
            }
            notice('Positions appliquées dans vMix. Enregistrez aussi votre preset vMix.');
            return true;
        } catch(error) { notice(error.message); return false; }
        finally { applying = false; $('#applyLayout, .layout-choice, #recallPreset').prop('disabled', false); }
    }
    M.templates.forEach(t => {
        const category = t.screens ? 'dual' : t.id.startsWith('preset') || ['production', 'hero'].includes(t.id) ? 'production' : 'grid';
        const button = $('<button type="button" class="layout-choice">').attr({'aria-label': 'Appliquer ' + t.name, 'data-template': t.id, 'data-category': category, 'aria-pressed': 'false'});
        const mini = $('<span class="layout-mini" aria-hidden="true">');
        const slots = t.slots || M.templates.find(x => x.id === t.screens[0]).slots;
        M.templateFrames(slots).forEach(s => $('<i>').text(s.label || '').addClass(s.label === 'PGM' ? 'role-pgm' : s.label === 'PVW' ? 'role-pvw' : '').css({left: s.x * 100 + '%', top: s.y * 100 + '%', width: s.w * 100 + '%', height: s.h * 100 + '%'}).appendTo(mini));
        const [title, description] = t.name.split(' · ');
        const caption = $('<span class="preset-caption">').append($('<strong>').text(title), $('<small>').text(description || ''), $('<span class="preset-count">').text(t.slots ? t.slots.length + ' vignettes' : '2 écrans'), $('<span class="preset-apply">Appliquer ↗</span>'));
        button.append(mini, caption).on('click', async () => {
            try {
                if(t.screens && state.screens.length < 2) throw new Error('Activez au moins 2 écrans et choisissez des entrées multiview distinctes.');
                const targets = t.screens ? [0, 1] : [screenIndex];
                targets.forEach(index => { delete state.screens[index].videoInputs; });
                await buildTemplates(targets.map((index, i) => ({index, template: t.screens ? M.templates.find(x => x.id === t.screens[i]) : t})));
            } catch(error) { notice(error.message); }
        }).appendTo('#layoutGallery');
    });
    $('#captureLayout').on('click', () => {
        if(!lastResponse) { notice('Connectez vMix avant de mémoriser les positions.'); return; }
        state.screens[screenIndex].layout = editableLayers().map(o => {
            return {source: o.sourceKey, layer: o.layerNumber, ...o.localPosition};
        });
        state.updated = M.nextUpdate(state.updated); persist(); links(); notice('Positions de cet écran mémorisées. Vous pouvez enregistrer le modèle.');
    });
    $('#applyLayout').on('click', applyPositions);
    $('#activeScreen').on('change', function() { publish(); screenIndex = +this.value; loadScreen(); });
    function resizedScreens(count) {
        if(!Number.isInteger(count) || count < 1 || count > M.MAX_SCREENS) {
            throw new Error('Choisissez un nombre entier entre 1 et ' + M.MAX_SCREENS + ' écrans.');
        }
        const screens = M.clone(state.screens);
        const used = new Set(screens.flatMap(s => [...s.inputs.map(ref => M.resolveSource(vMixInputs, ref)?.key), ...(s.managed ? [s.managed.root, ...s.managed.parts] : [])]));
        while(screens.length < count) {
            const source = vMixInputs.find(input => !M.isBrowser(input) && input.layers.length && !used.has(input.key));
            const s = M.screen([source ? source.key : 0]);
            s.extras = M.clone(state.screens[0].extras);
            s.theme = M.themeFor(state.screens[screenIndex]);
            screens.push(s);
            if(source) used.add(source.key);
        }
        return screens.slice(0, count);
    }
    $('#screenCount').on('change', function() {
        // Saving the connection resizes the screens too. Do not reload the old
        // PC over unsaved edits when the operator tabs out of the count field.
        if($('#pcName').val() !== state.pc || $('#vmixHost').val() !== state.host || $('#vmixPort').val() !== String(state.port)) return;
        try {
            publish();
            state.screens = resizedScreens(Number(this.value));
            screenIndex = Math.min(screenIndex, state.screens.length - 1);
            state.updated = M.nextUpdate(state.updated); persist(); loadScreen();
        } catch(error) { this.value = state.screens.length; notice(error.message); }
    });
    function saveConnection() {
        try {
            const next = M.validate({...state, pc: $('#pcName').val().trim(), host: $('#vmixHost').val().trim(), port: $('#vmixPort').val(), screens: resizedScreens(Number($('#screenCount').val()))});
            state = next; screenIndex = Math.min(screenIndex, state.screens.length - 1); state.updated = M.nextUpdate(state.updated); connect(); persist(); lastResponse = undefined; loadScreen(); renderPresets();
            history.replaceState(null, '', url(screenIndex, true));
            notice('Connexion enregistrée. Utilisez les nouvelles URL pour les pages d’affichage.');
            if(typeof vmixConnection !== 'undefined') vmixConnection.nextAttempt = 0;
            renderConnectionStatus();
            return true;
        } catch(error) { notice(error.message); return false; }
    }
    $('#saveConnection').on('click', saveConnection);
    $('#applyDisplayMode').on('click', async function() {
        if(building || applying || htmlURLBusy) return;
        const mode = $('#displayMode').val();
        if(!['local', 'portable'].includes(mode)) return;
        state.displayMode = mode;
        state.updated = M.nextUpdate(state.updated);
        persist(false);
        links();
        clearTimeout(htmlURLTimer);
        htmlURLs.clear();
        if(!state.screens.some(s => s.managed?.browser && !s.managed.htmlPending)) {
            notice('Mode enregistré. Appliquez une disposition ou copiez les URL de rappel dans vos sources HTML.');
            return;
        }
        $(this).prop('disabled', true);
        try {
            if(await updateHTMLURLs()) notice('URL mises à jour. Enregistrez maintenant le preset dans vMix.');
        } finally { $(this).prop('disabled', false); }
    });
    $('#recoverScreens').on('click', async function() {
        if(building || applying || htmlURLBusy) return;
        $(this).prop('disabled', true);
        try {
            const inputs = await readLiveInputs();
            const names = new Set(inputs.filter(M.isBrowser).map(i => /^MV · (.+) · Écran \d+ · Habillage$/.exec(i.title)?.[1]).filter(Boolean));
            const target = names.size === 1 ? [...names][0] : state.pc;
            let reports = [...pageReports.values()].filter(r => r.pc === target && Date.now() - r.seenAt < 12000);
            let previous = read(key(target));
            if(bridge) {
                const search = '?PC=' + encodeURIComponent(target);
                const readBridge = async path => {
                    const response = await fetchWithTimeout(new URL(path + search, bridgeBase).href, {cache: 'no-store'}, 2500);
                    return response.ok ? response.json() : null;
                };
                const active = await readBridge('presence-api').catch(() => null);
                if(Array.isArray(active)) reports = active.concat(reports);
                const saved = await readBridge('control-api').catch(() => null);
                if(saved && (!previous || saved.updated > previous.updated)) previous = saved;
            }
            const recovered = M.recoverScreens(inputs, reports, target);
            if(!recovered) {
                notice('Aucun écran à récupérer. Vérifiez l’identifiant du PC et les pages connectées. Pour un ancien preset, mettez à jour les URL sur le PC d’origine.');
                return;
            }
            // Restore only verified layers, preserving any other saved screens.
            const base = target === state.pc ? state : previous && M.validate(previous);
            const screens = base ? M.clone(base.screens) : [];
            recovered.screens.forEach((s, i) => { if(s.managed || !screens[i]) screens[i] = s; });
            screenIndex = recovered.screens.findIndex(s => s.managed);
            state = M.validate({...recovered, screens, host: state.host, port: state.port,
                updated: M.nextUpdate(Math.max(previous?.updated || 0, recovered.updated || 0, base?.updated || 0))});
            clearTimeout(htmlURLTimer);
            htmlURLs.clear();
            pageReports.clear();
            connect();
            persist(false);
            loadScreen();
            renderPresets();
            notice('Écrans récupérés depuis le preset vMix. Vérifiez les sources et l’habillage.');
        } catch(error) { notice(error.message); }
        finally { $(this).prop('disabled', false); }
    });
    const presetKey = () => key(state.pc) + '.presets';
    function renderPresets() {
        $('#savedPresets').empty().append(new Option('Choisir un modèle enregistré', ''));
        (read(presetKey()) || []).forEach(p => $('#savedPresets').append(new Option(p.name, p.id)));
    }
    $('#savePreset').on('click', () => {
        const name = $('#presetName').val().trim();
        if(!name) { notice('Donnez un nom au modèle.'); return; }
        publish();
        const presets = read(presetKey()) || [];
        const existing = presets.find(p => p.name === name);
        if(existing) existing.config = M.clone(state);
        else presets.push({id: String(Date.now()), name, config: M.clone(state)});
        try { localStorage.setItem(presetKey(), JSON.stringify(presets)); renderPresets(); notice('Modèle « ' + name + ' » enregistré pour ce PC.'); }
        catch (_) { notice('Impossible de mémoriser le modèle : stockage local indisponible. Conservez les URL.'); }
    });
    $('#recallPreset').on('click', async () => {
        const preset = (read(presetKey()) || []).find(p => p.id === $('#savedPresets').val());
        if(!preset) return;
        try {
            state = M.validate(preset.config); state.updated = M.nextUpdate(state.updated); screenIndex = 0; connect(); persist(); loadScreen();
            await readLiveInputs();
            // Reattach the saved sources even when the same IDs are present:
            // another preset may have changed their layer assignments.
            const targets = state.screens.flatMap((s, index) => {
                if(!s.managed) return [];
                const template = M.templates.find(t => t.id === s.managed.template);
                if(!template) throw new Error('Le preset de construction est introuvable.');
                return [{index, template}];
            });
            if(targets.length) {
                const restore = Object.fromEntries(targets.map(({index}) => [index, M.clone(state.screens[index].layout)]));
                if(!await buildTemplates(targets, restore)) return;
            }
            if(state.screens.some(s => s.layerSources && s.layerSources.length)) await applyLayerSources();
            if(state.screens.some(s => s.layout.length)) await applyPositions();
            else notice('Habillage rappelé. Ce modèle ne contient pas de positions vMix.');
        } catch(error) { notice(error.message); }
    });
    $('#deletePreset').on('click', () => {
        try { localStorage.setItem(presetKey(), JSON.stringify((read(presetKey()) || []).filter(p => p.id !== $('#savedPresets').val()))); renderPresets(); notice('Modèle supprimé.'); }
        catch (_) { notice('Stockage local indisponible.'); }
    });
    // Keep the form readable even if the renderer's idle handler hides its handle.
    $('.hideContainer').addClass('isOpen');
    const oldVmixRefresh = vMixRefresh;
    vMixRefresh = function(data) {
        readingInputs++;
        try { oldVmixRefresh(data); } finally { readingInputs--; }
        // New inputs must appear in the picker even when existing layers stay
        // unchanged. The picker keeps its DOM when its source list is stable.
        renderScreenControls();
        renderMixControls();
        const signature = JSON.stringify([screenIndex, vMixSettings.mixes, vMixSettings.tallyGraph.map(m => [m.number, [...m.preview], [...m.program]]), editableLayers(), vMixInputs.map(i => [i.key, i.number, i.title, i.type])]);
        if(signature !== controlLayersSignature) {
            controlLayersSignature = signature;
            renderSourceInputs(); renderLayerPicker(); renderLayerFields(); drawPreview();
            if(building) $('.config-page input, .config-page select, .config-page button').prop('disabled', true);
        }
        // Migrate existing screens once connected, without rebuilding videos or
        // interrupting an explicit build, recall or source assignment.
        if(!building && !applying && !receiving && !readingInputs && !htmlRepairQueued) {
            const indices = state.screens.flatMap((s, index) => s.managed && s.layout.length && B.browserNeedsRepair(s, vMixInputs) && !htmlRepairAttempts.has(htmlRepairKey(s)) ? [index] : []);
            if(indices.length) {
                htmlRepairQueued = true;
                queueMicrotask(() => { htmlRepairQueued = false; repairHTML(indices, true); });
            }
        }
    };
    connect(); loadScreen(); renderPresets(); publish(false);
})();
