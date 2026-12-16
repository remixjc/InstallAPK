const button = document.querySelector('#main-download')
const other = document.querySelector('#other')
const mobile = navigator.userAgentData?.mobile || /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)
const platform = mobile ? '' : navigator.userAgentData?.platform || navigator.platform
function recommend(label, id) {
  button.lastElementChild.textContent = label
  button.href = id ? document.querySelector('[data-id="' + id + '"]').href : '#mac'
}
if (/Win/i.test(platform)) recommend('下载 Windows 版', 'win')
else if (/Mac/i.test(platform) && !navigator.maxTouchPoints) {
  recommend('选择 macOS 版本')
  navigator.userAgentData?.getHighEntropyValues(['architecture']).then(({architecture}) => {
    if (['arm','x86'].includes(architecture)) recommend('下载 macOS 版', architecture === 'arm' ? 'arm' : 'intel')
  }).catch(() => {})
} else if (/Linux/i.test(platform) && /x86_64/.test(navigator.platform)) {
  recommend('下载 Linux 版', 'linux')
} else {
  other.href = '#guide'
  other.firstChild.textContent = '使用指南 '
}
for (const link of document.querySelectorAll('.platforms a')) {
  link.insertAdjacentHTML('beforeend', '<svg aria-hidden="true"><use href="#download"/></svg>')
}
