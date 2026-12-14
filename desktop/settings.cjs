const {contextBridge,ipcRenderer} = require('electron');

contextBridge.exposeInMainWorld('officeSettings',{
  save:address => ipcRenderer.invoke('settings:save',address),
  onInitial:callback => ipcRenderer.once('settings:initial',(_event,settings) => callback(settings)),
  onError:callback => ipcRenderer.on('settings:error',(_event,message) => callback(message)),
});
