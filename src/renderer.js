const $ = selector => document.querySelector(selector)
const api = window.installer
const zone = $('#zone')
const primary = $('#primary')
const select = $('#devices')
const title = $('#title')
const description = $('#description')
const refresh = $('#refresh')
let state = 'idle'
let file = null
let devices = []
let target = null
let deviceError = ''
let scanning = false
let picking = false
let feedback = ''

function show(mode, message = '') {
  state = mode
  feedback = message
  render()
}

function render() {
  const ready = target?.state === 'device'
  const busy = state === 'busy'
  const retry = state === 'error' && file
  const hint = {
    unauthorized: '请解锁设备并允许此电脑进行 USB 调试',
    authorizing: '请在设备上确认 USB 调试授权',
    offline: '设备离线，请重新连接 USB 数据线',
    'no permissions': '无访问权限，请检查 Linux USB 权限',
    device: '已连接'
  }
  const multiple = devices.length > 1
  $('#target').hidden = multiple
  select.hidden = !multiple
  select.disabled = busy
  $('#target').textContent = target?.model || (deviceError ? '检测失败' : '未连接设备')
  $('#target').title = target?.serial || ''
  $('#status').textContent = deviceError || (target
    ? hint[target.state] || '设备尚未就绪，请等待系统启动'
    : multiple ? '请选择一台设备进行安装' : '请连接安卓设备并开启 USB 调试')
  $('#status').title = $('#status').textContent
  $('footer').classList.toggle('ready', ready)
  const filename = file?.name
  const details = filename + ' · ' + (file?.size / 1048576).toFixed(2) + ' MB'
  const content = {
    idle: ['', '将 APK 文件拖到这里', '或点击下方按钮选择本地文件', '选择 APK 文件'],
    wait: ['↓', filename, ready ? '将安装到 ' + target.model : '请先连接并选择已授权的设备', '开始安装'],
    busy: ['', '正在安装…', filename + ' · 请留意设备上的确认提示', '正在安装'],
    success: ['✓', '安装成功', feedback, '继续选择 APK'],
    error: ['!', retry ? '安装失败' : '无法选择文件', feedback, retry ? '重试安装' : '重新选择']
  }[state]
  zone.dataset.state = state
  $('#parcel').hidden = state !== 'idle'
  $('#mark').hidden = state === 'idle'
  $('#mark').textContent = content[0]
  if (title.textContent !== content[1]) title.textContent = content[1]
  title.title = file ? details : ''
  description.textContent = content[2]
  description.title = content[2]
  primary.querySelector('span').textContent = content[3]
  primary.querySelector('svg').toggleAttribute('hidden', state !== 'idle')
  primary.disabled = picking || busy || (!!file && !ready)
  $('#reset').hidden = !(retry || state === 'wait')
  refresh.disabled = busy || scanning

}

async function scan(manual = false) {
  if (scanning || state === 'busy') return
  scanning = true
  if (manual) refresh.disabled = true
  const result = await api.devices()
  if (manual) await new Promise(resolve => setTimeout(resolve, 350))
  scanning = false
  if (state === 'busy') return
  refresh.disabled = false
  if (JSON.stringify(result) === JSON.stringify(devices) && !deviceError && zone.dataset.state) return
  deviceError = result.error || ''
  devices = deviceError ? [] : result
  target = devices.length === 1 ? devices[0] : devices.find(d => d.serial === target?.serial)
  select.replaceChildren(new Option('选择目标设备', ''))
  for (const d of devices) select.add(new Option(d.model + ' · ' + d.serial, d.serial))
  select.value = target?.serial || ''
  render()
}

async function install(automatic) {
  if (target?.state !== 'device' || !file || state === 'busy') return
  const name = target.model
  show('busy')
  const result = await api.install(target.serial, automatic)
  if (result.error) show('error', result.error)
  else {
    const message = file.name + ' 已安装到 ' + name
    file = null
    show('success', message)
  }
  scan()
}

async function choose(dropped) {
  if (state === 'busy' || picking) return
  picking = true
  const original = devices.length === 1 && target?.state === 'device' ? target.serial : null
  const result = dropped ? await api.drop(dropped) : await api.pick()
  picking = false
  if (!result) return
  file = result.error ? null : result
  if (result.error) return show('error', result.error)
  if (original && original === target?.serial && devices.length === 1 && target.state === 'device')
    return install(true)
  show('wait')
}

select.onchange = () => {
  target = devices.find(d => d.serial === select.value)
  render()
}
refresh.onclick = () => scan(true)
$('#help').onclick = () => $('dialog').showModal()
$('#reset').onclick = () => { file = null; show('idle') }
zone.onclick = event => {
  if (event.target.closest('button')) return
  if (state === 'idle') choose()
}
primary.onclick = () => file ? install(false) : choose()
window.ondragover = event => {
  event.preventDefault()
  if (state !== 'busy' && !picking && !$('dialog').open) zone.classList.add('over')
}
window.ondragleave = event => { if (!event.relatedTarget) zone.classList.remove('over') }
window.ondrop = event => {
  event.preventDefault()
  zone.classList.remove('over')
  if (state === 'busy' || picking || $('dialog').open) return
  const files = event.dataTransfer.files
  if (files.length !== 1) {
    file = null
    return show('error', '请一次拖入一个 APK 文件。')
  }
  choose(files[0])
}
scan()
setInterval(scan, 2000)
