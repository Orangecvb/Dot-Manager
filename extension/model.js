const Model = (() => {
  function link(raw) {
    if (typeof raw !== 'string') throw Error('链接格式错误')
    const url = new URL(raw)
    if (url.origin !== 'https://chatgpt.com' || url.username || url.password ||
        !/^\/(?:g\/[a-zA-Z0-9_-]+\/)?c\/[a-zA-Z0-9_-]{1,128}\/?$/.test(url.pathname))
      throw Error('请打开独立的 ChatGPT 对话页（/c/…）')
    return url.origin + url.pathname.replace(/\/$/, '')
  }

  function label(value, max, required = false) {
    if (typeof value !== 'string' || value.length > max || (required && !value.trim()) ||
        /[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/.test(value)) throw Error('名称格式或长度有误')
    return value.trim()
  }

  function check(data) {
    if (data?.version !== 1 || !Array.isArray(data.tasks) || data.tasks.length > 1000 ||
        typeof data.open !== 'boolean' || typeof data.hidden !== 'boolean') throw Error('配置无效或超过 1000 项')
    const ids = new Set()
    const tasks = data.tasks.map(t => {
      const url = link(t.url)
      const id = url.split('/').pop()
      if (ids.has(id)) throw Error('该对话已经加入')
      ids.add(id)
      if (typeof t.star !== 'boolean') throw Error('收藏格式错误')
      return {name: label(t.name, 80, true), group: label(t.group, 40), url, star: t.star}
    })
    return {version: 1, open: data.open, hidden: data.hidden, tasks}
  }
  return {link, check, initial: () => ({version: 1, open: false, hidden: false, tasks: []})}
})()
