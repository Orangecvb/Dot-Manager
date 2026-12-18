importScripts('model.js')

function dispatch(tab, command) {
  if (tab?.id) chrome.tabs.sendMessage(tab.id, command).catch(() => {})
}
chrome.action.onClicked.addListener(tab => dispatch(tab, 'toggle'))
chrome.commands.onCommand.addListener((command, tab) => dispatch(tab, command))

// Serialize writes from different tabs. Stale edits must be retried explicitly.
let queue = Promise.resolve()
chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (sender.origin !== 'https://chatgpt.com' || sender.frameId !== 0) return
  queue = queue.then(async () => {
    const {record = {revision: 0, data: Model.initial()}} = await chrome.storage.local.get('record')
    if (message.save) {
      if (record.revision !== message.revision) throw Error('其他标签已更新，请重新操作')
      record.data = Model.check(message.save)
      record.revision++
      await chrome.storage.local.set({record})
    }
    reply(record)
  }).catch(error => reply({error: error.message}))
  return true
})
