const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('mianApi', {
  init: () => ipcRenderer.invoke('app:init'),
  saveApiKey: (apiKey) => ipcRenderer.invoke('settings:saveApiKey', apiKey),
  listCompanies: () => ipcRenderer.invoke('companies:list'),
  getCompany: (id) => ipcRenderer.invoke('companies:get', id),
  listExperiences: (filters) => ipcRenderer.invoke('experiences:list', filters),
  createExperience: (payload) => ipcRenderer.invoke('experiences:create', payload),
  toggleFavorite: (id) => ipcRenderer.invoke('experiences:favorite', id),
  listProcesses: () => ipcRenderer.invoke('processes:list'),
  startProcess: (payload) => ipcRenderer.invoke('processes:start', payload),
  updateProcessRound: (payload) => ipcRenderer.invoke('processes:updateRound', payload),
  removeProcess: (id) => ipcRenderer.invoke('processes:remove', id),
  listOffers: () => ipcRenderer.invoke('offers:list'),
  saveOffer: (offer) => ipcRenderer.invoke('offers:save', offer),
  analyzeOffers: () => ipcRenderer.invoke('offers:analyze'),
  getProfile: () => ipcRenderer.invoke('profile:get'),
  saveProfile: (profile) => ipcRenderer.invoke('profile:save', profile),
  uploadFile: (options) => ipcRenderer.invoke('files:upload', options),
  openUrl: (url) => ipcRenderer.invoke('platform:openUrl', url),
  aiChat: (payload) => ipcRenderer.invoke('ai:chat', payload),
  finishInterview: (payload) => ipcRenderer.invoke('ai:finishInterview', payload),
  aiAudio: (payload) => ipcRenderer.invoke('ai:audio', payload),
  aiAnalyze: () => ipcRenderer.invoke('ai:analyze'),
  summarizeExperience: (payload) => ipcRenderer.invoke('ai:summarizeExperience', payload)
});
