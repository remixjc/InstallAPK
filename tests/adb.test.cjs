const { test } = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const fs = require('node:fs')
const os = require('node:os')
const { createAdb, apkInfo, parseDevices, errorMessage } = require('../src/adb.cjs')
const one = 'List of devices attached\r\nabc device model:Pixel_9 transport_id:2\r\n'
const two = one + 'emulator-5554 device model:Virtual_Phone\n'

test('parse devices, ignore startup messages and preserve unavailable targets', () => {
  const rows = parseDevices('* daemon started successfully\n' + two + 'xyz unauthorized\nd offline\nxx no permissions (udev)\n')
  assert.deepEqual(rows[0], { serial: 'abc', model: 'Pixel 9', state: 'device' })
  assert.deepEqual(rows.map(d => d.state), ['device','device','unauthorized','offline','no permissions'])
  assert.deepEqual(parseDevices('List of devices attached\n'), [])
})
test('reject invalid files', async () => {
  await assert.rejects(apkInfo('demo.apk'))
  await assert.rejects(apkInfo(__filename))
  await assert.rejects(apkInfo(path.resolve('missing.apk')))
})
test('use explicit serial and a single literal path, guard automatic installs', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'installapk-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  const file = path.join(dir, '中文 & test.APK')
  fs.writeFileSync(file, 'test')
  let output = two
  const commands = []
  const adb = createAdb('adb', async (_, args) => {
    if (args[0] === 'devices') return { stdout: output }
    commands.push(args)
    return { stdout: 'Performing Streamed Install\r\nSuccess\r\n' }
  })
  await assert.rejects(adb.install(file, 'abc', true))
  await assert.rejects(adb.install(file, 'missing', false))
  assert.equal(commands.length, 0)
  await adb.install(file, 'emulator-5554', false)
  assert.deepEqual(commands[0], ['-s', 'emulator-5554', 'install', '-r', file])
  output = 'abc unauthorized'
  await assert.rejects(adb.install(file, 'abc', true))
  output = one
  await adb.install(file, 'abc', true)
  assert.equal(commands.length, 2)
})
test('display actionable install errors', () => {
  assert.match(errorMessage('Failure [INSTALL_FAILED_UPDATE_INCOMPATIBLE]'), /签名/)
  assert.match(errorMessage('INSTALL_FAILED_VERSION_DOWNGRADE'), /版本/)
  assert.match(errorMessage('INSTALL_FAILED_INSUFFICIENT_STORAGE'), /存储/)
  assert.match(errorMessage('INSTALL_FAILED_USER_RESTRICTED'), /权限/)
})
