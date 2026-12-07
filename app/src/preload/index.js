// Pont sécurisé entre les pages et le processus principal (contextIsolation) : seules ces fonctions sont visibles des pages.
const { contextBridge, ipcRenderer } = require('electron');
const q = new URLSearchParams(location.search);
const sid = q.get('sid');

if (sid) {
  // Feuille MD d'une setlist : l'app.js de la feuille lit window.MDHOST
  const sl = ipcRenderer.sendSync('sl:get', sid);
  contextBridge.exposeInMainWorld('MDHOST', {
    sid,
    name: sl ? sl.name : '',
    data: () => (sl && sl.state) ? sl.state : { meta: { date: '' }, songs: [], rev: 0 },
    cfg: () => ipcRenderer.sendSync('cfg', sid),
    save: state => ipcRenderer.send('sheet:save', sid, state),
    home: () => ipcRenderer.send('go:home'),
    viewerUrl: () => ipcRenderer.sendSync('viewerUrl', sid),
    copy: t => ipcRenderer.send('copy', t),
    refDiff: song => ipcRenderer.invoke('lib:refDiff', song),
    refStatus: song => ipcRenderer.invoke('lib:status', [song], true).then(r => r[0]),
    toRef: (song, ids, publish) => ipcRenderer.invoke('lib:toRef', song, ids, !!publish),
    resetInfo: song => ipcRenderer.invoke('lib:resetInfo', song),
    resetSong: (song, verId, keep) => ipcRenderer.invoke('lib:reset', song, verId, keep)
  });
} else {
  // Écran d'accueil : bibliothèque + setlists
  contextBridge.exposeInMainWorld('API', {
    lib: () => ipcRenderer.sendSync('lib:get'),
    saveLib: lib => ipcRenderer.invoke('lib:save', lib),
    syncLib: () => ipcRenderer.invoke('lib:sync'),
    libRefSong: id => ipcRenderer.invoke('lib:refSong', id),
    libStatus: (songs, setlist) => ipcRenderer.invoke('lib:status', songs, !!setlist),
    publishWeb: song => ipcRenderer.invoke('lib:publishWeb', song),
    libsCfg: () => ipcRenderer.invoke('libs:cfg'),
    libsSetCfg: c => ipcRenderer.invoke('libs:setCfg', c),
    libsIndex: force => ipcRenderer.invoke('libs:index', !!force),
    libsOpen: id => ipcRenderer.invoke('libs:open', id),
    libsImport: (id, songId, verId) => ipcRenderer.invoke('libs:import', id, songId, verId || null),
    libsConnect: (id, carry) => ipcRenderer.invoke('libs:connect', id, !!carry),
    libsPublishAll: () => ipcRenderer.invoke('libs:publishAll'),
    libsDrop: () => ipcRenderer.invoke('libs:drop'),
    libsAddCode: code => ipcRenderer.invoke('libs:addCode', code),
    libsAccess: (act, arg, role) => ipcRenderer.invoke('libs:access', act, arg, role),
    libsCopy: c => ipcRenderer.invoke('libs:copy', c),
    libsMyKey: () => ipcRenderer.invoke('libs:myKey'),
    libsRefuse: n => ipcRenderer.invoke('libs:refuse', n),
    libsClaim: () => ipcRenderer.invoke('libs:claim'),
    libsClaimCheck: () => ipcRenderer.invoke('libs:claimCheck'),
    libsNew: fiche => ipcRenderer.invoke('libs:new', fiche),
    libsEdit: (fiche, owners) => ipcRenderer.invoke('libs:edit', fiche, owners),
    libsSuggest: (song, note) => ipcRenderer.invoke('libs:suggest', song, note),
    libsSuggestions: () => ipcRenderer.invoke('libs:suggestions'),
    libsAccept: sug => ipcRenderer.invoke('libs:accept', sug),
    libsOpenIssue: n => ipcRenderer.invoke('libs:openIssue', n),
    onLibChanged: fn => ipcRenderer.on('lib:changed', (e, r) => fn(r)),
    list: () => ipcRenderer.invoke('sl:list'),
    get: id => ipcRenderer.sendSync('sl:get', id),
    save: s => ipcRenderer.invoke('sl:save', s),
    create: base => ipcRenderer.invoke('sl:new', base),
    remove: id => ipcRenderer.invoke('sl:delete', id),
    open: id => ipcRenderer.send('go:sheet', id),
    viewerUrl: id => ipcRenderer.sendSync('viewerUrl', id),
    copy: t => ipcRenderer.send('copy', t),
    exportSetlist: id => ipcRenderer.invoke('export:setlist', id),
    exportSong: song => ipcRenderer.invoke('export:song', song),
    exportLibrary: () => ipcRenderer.invoke('export:library'),
    importFile: () => ipcRenderer.invoke('import:file'),
    openFolder: () => ipcRenderer.invoke('open:folder'),
    openUrl: u => ipcRenderer.invoke('open:url', u),
    info: () => ipcRenderer.invoke('info'),
    updCheck: () => ipcRenderer.invoke('upd:check'),
    updGet: () => ipcRenderer.invoke('upd:get'),
    updPage: () => ipcRenderer.invoke('upd:page'),
    onUpdProg: fn => ipcRenderer.on('upd:prog', (e, p) => fn(p)),
    onUpdInstall: fn => ipcRenderer.on('upd:install', () => fn()),
    onUpdNotes: fn => ipcRenderer.on('upd:notes', () => fn())
  });
}
