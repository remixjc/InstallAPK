const { execFile } = require('node:child_process')
const { promisify } = require('node:util')
const { stat } = require('node:fs/promises')
const path = require('node:path')

function parseDevices(output) {
  const devices = []
  for (const line of output.split(/\r?\n/)) {
    const match = line.match(/^(\S+)\s+(no permissions|device|unauthorized|authorizing|offline|recovery|sideload|bootloader|rescue|connecting)\b/)
    if (!match) continue
    const [, serial, state] = match
    const model = line.match(/\bmodel:(\S+)/)?.[1]?.replaceAll('_', ' ') || serial
    devices.push({ serial, model, state })
  }
  return devices
}

const issues = [
  [/UPDATE_INCOMPATIBLE|INCONSISTENT_CERTIFICATES/, '签名与已安装的应用不同，请使用同一签名的安装包。'],
  [/VERSION_DOWNGRADE/, '设备上的版本更高，请换用较新的安装包。'],
  [/INSUFFICIENT_STORAGE/, '设备存储空间不足，请清理后重试。'],
  [/USER_RESTRICTED|INSTALL_CANCELED_BY_USER/, '设备拒绝了安装，请检查 USB 安装权限并在手机上确认。'],
  [/NO_MATCHING_ABIS|CPU_ABI_INCOMPATIBLE/, '此 APK 不支持当前设备的处理器架构。'],
  [/OLDER_SDK|DEPRECATED_SDK_VERSION/, '此 APK 与设备的 Android 版本不兼容。'],
  [/MISSING_SPLIT/, '缺少分包，请使用完整的单文件 APK。'],
  [/INVALID_APK|INSTALL_PARSE|not a valid|failed to parse/i, '无法解析安装包，请检查 APK 是否完整。'],
  [/offline|not found|unauthorized|closed|disconnected/i, '设备连接已中断，请重新连接并授权。']
]

function errorMessage(output) {
  return issues.find(([pattern]) => pattern.test(output))?.[1] ||
    output.trim().slice(-240) || '没有收到设备的安装结果，请检查设备。'
}

async function apkInfo(file) {
  if (!file || !path.isAbsolute(file) || path.extname(file).toLowerCase() !== '.apk')
    throw new Error('仅支持 .apk 文件，请选择一个完整的 APK。')
  const info = await stat(file).catch(() => null)
  if (!info?.isFile() || !info.size) throw new Error('文件为空或不可读取，请重新选择。')
  return { name: path.basename(file), size: info.size }
}

function createAdb(binary, execute = promisify(execFile)) {
  async function run(args, timeout) {
    try {
      const { stdout } = await execute(binary, args, { timeout, windowsHide: true })
      return stdout
    } catch (error) {
      if (error.killed) throw new Error('等待设备超时，请先在设备上检查结果。')
      if (error.code === 'ENOENT') throw new Error('未找到 ADB，请重新安装 InstallAPK。')
      throw new Error(errorMessage([error.stdout, error.stderr].filter(Boolean).join('\n') || error.message))
    }
  }
  async function devices() {
    return parseDevices(await run(['devices', '-l'], 10000))
  }
  async function install(file, serial, automatic) {
    await apkInfo(file)
    const list = await devices()
    if (!list.some(d => d.serial === serial && d.state === 'device') || (automatic && list.length !== 1))
      throw new Error('设备列表已变化，请确认目标设备后重试。')
    const output = await run(['-s', serial, 'install', '-r', file], 300000)
    if (!/^Success\s*$/m.test(output)) throw new Error(errorMessage(output))
  }
  return { devices, install }
}

module.exports = { createAdb, apkInfo, parseDevices, errorMessage }
