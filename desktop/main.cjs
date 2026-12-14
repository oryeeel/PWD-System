const {app,BrowserWindow,Menu,ipcMain,shell,dialog} = require('electron');
const {readFile,writeFile,rename} = require('node:fs/promises');
const path = require('node:path');

let officeWindow;
let settingsWindow;
let serverOrigin;
let connectionAttempt = 0;

function getOrigin(value) {
  const url = new URL(value.trim());
  const local = ['localhost','127.0.0.1','[::1]'].includes(url.hostname);
  if ((url.protocol !== 'https:' && !(local && url.protocol === 'http:')) ||
      url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
    throw new Error('Enter the office server HTTPS address, without a page path.');
  }
  return url.origin;
}

function preferences() {
  return {sandbox:true,contextIsolation:true,nodeIntegration:false};
}

function configureSettings(message = '') {
  if (settingsWindow && !settingsWindow.isDestroyed()) {
    settingsWindow.focus();
    return;
  }
  const window = new BrowserWindow({
    title:'Office server',width:510,height:320,minWidth:420,minHeight:300,show:false,
    webPreferences:{...preferences(),preload:path.join(__dirname,'settings.cjs')},
  });
  settingsWindow = window;
  window.setMenu(null);
  window.webContents.setWindowOpenHandler(() => ({action:'deny'}));
  window.webContents.on('will-navigate',event => event.preventDefault());
  window.webContents.once('did-finish-load',() => window.webContents.send('settings:initial',{serverOrigin,message}));
  window.once('ready-to-show',() => window.show());
  window.on('closed',() => {
    if (settingsWindow === window) settingsWindow = null;
    if (!officeWindow?.isVisible()) officeWindow?.close();
  });
  void window.loadFile(path.join(__dirname,'settings.html'));
}

function openOfficeWindow() {
  if (officeWindow && !officeWindow.isDestroyed()) return officeWindow;
  const window = new BrowserWindow({
    title:'PWD Information System',width:1360,height:900,minWidth:760,minHeight:560,show:false,
    webPreferences:preferences(),
  });
  officeWindow = window;
  const checkNavigation = (event,url) => {
    const target = URL.parse(typeof url === 'string' ? url : event.url);
    if (target?.origin !== serverOrigin) event.preventDefault();
  };
  window.webContents.on('will-navigate',checkNavigation);
  window.webContents.on('will-redirect',checkNavigation);
  window.webContents.setWindowOpenHandler(({url}) => {
    const target = URL.parse(url);
    if (target?.protocol === 'https:' && target.origin !== serverOrigin) {
      void shell.openExternal(target.href).catch(() => {});
    }
    return {action:'deny'};
  });
  window.webContents.session.setPermissionRequestHandler((_contents,_permission,callback,details) => {
    const requestingOrigin = URL.parse(details.requestingUrl || '')?.origin;
    callback(_permission === 'media' && requestingOrigin === serverOrigin &&
      details.mediaTypes?.length === 1 && details.mediaTypes[0] === 'video');
  });
  window.webContents.session.setPermissionCheckHandler((_contents,permission,origin,details) =>
    permission === 'media' && origin === serverOrigin && details.mediaType === 'video');
  window.on('closed',() => {
    if (officeWindow === window) officeWindow = null;
  });
  return window;
}

async function showOffice() {
  if (!serverOrigin) return configureSettings();
  const origin = serverOrigin;
  const attempt = ++connectionAttempt;
  const window = openOfficeWindow();
  try {
    await window.loadURL(origin);
    if (attempt !== connectionAttempt || window.isDestroyed()) return;
    window.show();
    window.focus();
    settingsWindow?.close();
  } catch {
    if (attempt !== connectionAttempt || window.isDestroyed()) return;
    const message = 'Could not open the office server. Check the address, your office network, and the server certificate.';
    if (settingsWindow) {
      settingsWindow.webContents.send('settings:error',message);
    } else {
      configureSettings(message);
    }
    window.hide();
  }
}

const settingsPath = () => path.join(app.getPath('userData'),'office-server.json');

ipcMain.handle('settings:save', async (event,value) => {
  if (event.sender !== settingsWindow?.webContents || event.senderFrame !== event.sender.mainFrame) {
    throw new Error('Settings window required.');
  }
  let origin;
  try {
    origin = getOrigin(value);
  } catch {
    throw new Error('Enter the office server HTTPS address, without a page path.');
  }
  const filename = settingsPath();
  await writeFile(`${filename}.tmp`,JSON.stringify({serverOrigin:origin}) + '\n');
  await rename(`${filename}.tmp`,filename);
  serverOrigin = origin;
  await showOffice();
});

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance',() => {
    const window = settingsWindow || officeWindow;
    if (window?.isMinimized()) window.restore();
    window?.focus();
  });
  app.whenReady().then(async () => {
    app.setAppUserModelId('ph.pwd.office.registry');
    Menu.setApplicationMenu(Menu.buildFromTemplate([
      {label:'Connection',submenu:[
        {label:'Office server settings',click:() => configureSettings()},
        {label:'Reconnect',accelerator:'Ctrl+R',click:() => void showOffice()},
        {type:'separator'},
        {role:'quit'},
      ]},
      {label:'Edit',submenu:[{role:'cut'},{role:'copy'},{role:'paste'},{role:'selectAll'}]},
    ]));
    try {
      const settings = JSON.parse(await readFile(settingsPath(),'utf8'));
      serverOrigin = getOrigin(settings.serverOrigin);
    } catch (error) {
      if (error.code !== 'ENOENT') return configureSettings('Enter the office server address again.');
    }
    await showOffice();
  }).catch(() => {
    dialog.showErrorBox('PWD Information System','The desktop app could not start.');
    app.quit();
  });
  app.on('window-all-closed',() => app.quit());
}
