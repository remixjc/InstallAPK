const { app, BrowserWindow, dialog, ipcMain, Menu } = require('electron')
const path = require('node:path')
const { createAdb, apkInfo } = require('./adb.cjs')

const host = process.platform === 'win32' ? 'win' : process.platform
const folder = app.isPackaged ? path.join(process.resourcesPath, 'adb') : path.join(__dirname, '../.vendor', host)
const adb = createAdb(path.join(folder, host === 'win' ? 'adb.exe' : 'adb'))
let win
let pending
let busy = false

function openWindow() {
  win = new BrowserWindow({
    width: 560, height: 520, minWidth: 410, minHeight: 470,
    title: 'InstallAPK · 安装APK', backgroundColor: '#ffffff', show: false,
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), sandbox: true, contextIsolation: true, nodeIntegration: false }
  })
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  win.webContents.on('will-navigate', event => event.preventDefault())
  win.once('ready-to-show', () => win.show())
  win.on('close', event => {
    if (busy) {
      event.preventDefault()
      dialog.showMessageBox(win, { message: '正在安装，请等待设备返回结果后再关闭。' })
    }
  })
  win.on('closed', () => { win = null; pending = null })
  win.loadFile(path.join(__dirname, 'index.html'))
}

function handle(channel, action) {
  ipcMain.handle(channel, async (event, ...args) => {
    if (event.senderFrame !== win?.webContents.mainFrame) return { error: '无效窗口' }
    try {
      return await action(...args)
    } catch (error) {
      return { error: error.message }
    }
  })
}
handle('devices', adb.devices)
handle('file', async file => {
  if (busy) throw new Error('已有安装任务')
  if (file === undefined) {
    const result = await dialog.showOpenDialog(win, {
      title: '选择 APK 文件', properties: ['openFile'], filters: [{ name: 'Android 安装包', extensions: ['apk'] }]
    })
    if (result.canceled) return null
    file = result.filePaths[0]
  }
  pending = null
  const info = await apkInfo(file)
  pending = file
  return info
})
handle('install', async (serial, automatic) => {
  if (busy || !pending) throw new Error('请重新选择 APK 文件。')
  busy = true
  try {
    await adb.install(pending, serial, automatic)
    pending = null
    return { ok: true }
  } finally {
    busy = false
  }
})

app.whenReady().then(() => {
  Menu.setApplicationMenu(process.platform === 'darwin' ? Menu.buildFromTemplate([
    { role: 'appMenu' }, { role: 'editMenu' }, { role: 'windowMenu' }
  ]) : null)
  openWindow()
  app.on('activate', () => { if (!win) openWindow() })
})
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit() })
