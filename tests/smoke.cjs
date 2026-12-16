const { _electron } = require('playwright')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

async function test() {
  const app = await _electron.launch({ args: ['.'], timeout: 45000 })
  try {
    const win = await app.firstWindow()
    win.setDefaultTimeout(9000)
    win.on('pageerror', console.error)
    await win.waitForSelector('#zone[data-state=idle]')
    await win.click('#help')
    await win.click('dialog button')
    assert.equal(await win.locator('dialog').isVisible(), false)
    await win.click('#refresh')
    await win.waitForSelector('#refresh:enabled')
    fs.mkdirSync('artifacts', { recursive: true })
    await win.screenshot({ path: 'artifacts/window.png' })

    async function drop(file) {
      await win.evaluate(() => {
        const input = document.createElement('input')
        input.type = 'file'
        input.id = 'testfile'
        input.hidden = true
        document.body.append(input)
      })
      await win.setInputFiles('#testfile', file)
      await win.evaluate(() => {
        const input = document.querySelector('#testfile')
        const dataTransfer = new DataTransfer()
        dataTransfer.items.add(input.files[0])
        window.dispatchEvent(new DragEvent('drop', { dataTransfer }))
        input.remove()
      })
    }
    await drop('README.md')
    await win.waitForSelector('#zone[data-state=error]')
    assert.match(await win.textContent('#description'), /仅支持/)
    // Only run actual installations on an explicitly requested, isolated emulator.
    if (process.env.TEST_APK) {
      const file = path.resolve(process.env.TEST_APK)
      const devices = await win.evaluate(() => window.installer.devices())
      assert.equal(devices.length, 1)
      assert.equal(devices[0].serial, 'emulator-5580')
      await drop(file)
      await win.waitForSelector('#zone[data-state=success]')
      await win.screenshot({ path: 'artifacts/success.png' })
      await app.evaluate(({dialog}, f) => {
        dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [f] })
      }, file)
      await win.click('#primary')
      await win.waitForSelector('#zone[data-state=success]')
      await drop('artifacts/test.apk')
      await win.waitForSelector('#zone[data-state=error]')
      await win.click('#primary')
      await win.waitForSelector('#zone[data-state=error]')
      await win.click('#reset')
      await win.waitForSelector('#zone[data-state=idle]')
    }
    console.log('Window checks passed, closing Electron')
  } catch (e) {
    console.error(await (await app.firstWindow()).locator('body').innerText())
    throw e
  } finally {
    await app.close()
    console.log('Electron closed')
  }
}
test().catch(error => { console.error(error); process.exitCode = 1 })
