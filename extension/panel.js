(() => {
  const host = document.createElement('div')
  const root = host.attachShadow({mode: 'closed'})
  root.adoptedStyleSheets = [sheet]
  const el = (tag, text = '', className = '') => {
    const node = document.createElement(tag)
    node.textContent = text
    node.className = className
    return node
  }
  const box = el('section')
  box.lang = 'zh-CN'
  box.dir = 'ltr'
  for (const type of ['keydown','keyup','input','paste','copy','click']) {
    root.addEventListener(type, event => event.stopPropagation())
  }
  const status = el('div')
  status.setAttribute('role', 'status')
  root.append(box)
  const say = message => { status.textContent = message }
  const safe = fn => async event => {
    try { await fn(event) } catch (err) { say(err.message) }
  }
  function button(text, fn, cls = '', title = text) {
    const b = el('button', text, cls)
    b.type = 'button'
    b.title = title
    b.setAttribute('aria-label', title)
    b.onclick = safe(fn)
    return b
  }
  function row(...nodes) {
    const r = el('div', '', 'row')
    r.append(...nodes)
    return r
  }
  function input(title, max, value = '') {
    const i = el('input')
    i.placeholder = title
    i.setAttribute('aria-label', title)
    i.maxLength = max
    i.autocomplete = 'off'
    i.value = value
    return i
  }

  let state, revision, page = 'list', query = '', favorites = false
  let floating = true, busy = false
  const folded = new Set()
  const scheme = matchMedia('(prefers-color-scheme: dark)')
  function theme() {
    const classes = document.documentElement.classList
    box.classList.toggle('dark', classes.contains('dark') || (!classes.contains('light') && scheme.matches))
  }
  scheme.onchange = theme
  new MutationObserver(theme).observe(document.documentElement, {attributes:true, attributeFilter:['class']})

  async function sync(save, next = 'list') {
    if (busy) return
    busy = true
    try {
      const reply = await chrome.runtime.sendMessage({save, revision})
      if (reply.error) {
        if (page === 'list') {
          const latest = await chrome.runtime.sendMessage({})
          state = Model.check(latest.data)
          revision = latest.revision
          draw()
        }
        throw Error(reply.error)
      }
      state = Model.check(reply.data)
      revision = reply.revision
      page = next
      draw()
    } finally { busy = false }
  }
  const change = (props, next) => sync({...state, ...props}, next)
  function go(next) {
    if (state.open && !state.hidden) { page = next; draw(); return }
    return change({hidden:false, open:true}, next)
  }
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local' || !changes.record || busy) return
    if (page === 'list' || page === 'new') {
      const record = changes.record.newValue
      if (page === 'new' && record && !record.data.hidden && record.data.open) {
        state = Model.check(record.data)
        revision = record.revision
      } else safe(() => sync())()
    }
    else {
      say('其他标签已更新，请返回列表后重试')
    }
  })
  chrome.runtime.onMessage.addListener(safe(command => {
    if (!state) return
    if (command === 'toggle') return change({hidden:!state.hidden})
    return go(command === 'new-task' ? 'new' : 'add')
  }))

  // Probe only the sidebar container. Avoid observing message mutations.
  function mount() {
    if (!chrome.runtime?.id) { host.remove(); clearInterval(timer); return }
    if (!state || state.hidden || document.hidden) return
    const nav = document.querySelector('#stage-slideover-sidebar nav, #sidebar-header + nav, aside nav, nav[aria-label="Chat history"], nav[aria-label="聊天历史记录"]')
    const rect = nav?.getBoundingClientRect()
    floating = !(rect && rect.width >= 210 && rect.width <= 480 && rect.left >= 0 &&
      rect.right <= innerWidth && rect.height >= 200 && innerWidth >= 760)
    const parent = floating ? document.body : nav
    box.classList.toggle('float', floating)
    if (host.parentNode !== parent) {
      if (floating) parent.append(host)
      else parent.prepend(host)
    }
  }
  const timer = setInterval(mount, 2000)
  document.addEventListener('visibilitychange', mount)
  window.addEventListener('resize', mount)
  function draw() {
    if (state.hidden) { host.remove(); return }
    mount()
    theme()
    say('')
    box.classList.toggle('shut', !state.open)
    const head = el('header')
    const toggle = button((state.open ? '▾' : '▸') + ' Dot Manager  ·  ' + state.tasks.length,
      () => change({open:!state.open}), 'brand grow', '展开或折叠任务')
    toggle.setAttribute('aria-expanded', String(state.open))
    head.append(toggle, button('＋', () => go('new'), 'accent', '快速新建任务'),
      button('×', () => change({hidden:true}), '', '隐藏，点击扩展图标恢复'))
    box.replaceChildren(head, status)
    if (!state.open) return
    const main = el('main')
    box.append(main)
    if (page === 'list') return list(main)
    main.append(button('‹ 返回任务', () => sync(), 'accent'))
    if (page === 'new') compose(main)
    else if (page === 'config') config(main)
    else edit(main, page)
  }

  function list(main) {
    const search = input('搜索任务或分组', 80, query)
    search.type = 'search'
    const results = el('div')
    const filter = button('★', () => {
      favorites = !favorites
      refresh()
    }, '', '仅看收藏')
    function refresh() {
      filter.className = favorites ? 'on' : ''
      filter.setAttribute('aria-pressed', String(favorites))
      results.replaceChildren()
      const groups = new Map()
      for (const task of state.tasks) {
        if (favorites && !task.star) continue
        if (!(task.name + ' ' + task.group).toLowerCase().includes(query.trim().toLowerCase())) continue
        if (!groups.has(task.group)) {
          const group = el('details')
          group.open = !folded.has(task.group) || !!query
          group.append(el('summary', task.group || '未分组'))
          group.ontoggle = () => {
            if (group.isConnected && !query) {
              if (group.open) folded.delete(task.group)
              else folded.add(task.group)
            }
          }
          groups.set(task.group, group)
          results.append(group)
        }
        const a = el('a', task.name, 'grow')
        a.href = task.url
        a.title = task.name
        a.referrerPolicy = 'no-referrer'
        groups.get(task.group).append(row(
          button(task.star ? '★' : '☆', () => change({tasks:state.tasks.map(t =>
            t === task ? {...t, star:!t.star} : t)}), 'accent', task.star ? '取消收藏' : '收藏'),
          a, button('···', () => { page = task; draw() }, '', '编辑 ' + task.name)))
      }
      if (!groups.size) results.append(el('p', state.tasks.length ? '没有匹配的任务' :
        '请 Dot 开启独立任务，再打开任务对话，选择「加入当前」。'))
    }
    search.oninput = () => { query = search.value; refresh() }
    const foot = el('footer')
    foot.append(button('导入与导出', () => { page = 'config'; draw() }), '仅本机')
    main.append(row(button('新建任务', () => go('new'), 'primary grow'),
      button('加入当前', () => go('add'), 'grow')), row(search, filter), results, foot)
    refresh()
  }

  function compose(main) {
    const model = el('select')
    model.setAttribute('aria-label', '模型偏好')
    for (const option of ['自动', 'Instant', 'GPT-6 Pro', 'GPT-6.3 Astra', '自定义']) {
      model.append(new Option(option, option))
    }
    const custom = input('填写官方模型名称', 80)
    custom.hidden = true
    const area = el('textarea')
    area.rows = 4
    area.maxLength = 4000
    area.placeholder = '描述任务、交付物和操作边界'
    area.setAttribute('aria-label', '任务要求')
    const preview = el('textarea')
    preview.rows = 6
    preview.readOnly = true
    preview.setAttribute('aria-label', '提示词预览')
    function update() {
      custom.hidden = model.value !== '自定义'
      const choice = custom.hidden ? model.value : custom.value.trim()
      const preference = model.value === '自动' ? '模型选择：自动，按官方默认方式处理。' :
        '模型偏好：' + (choice || '（请填写模型名称）') + '。仅在当前账号和任务支持时使用。若无法指定或确认，请说明并先询问我，不要擅自替换。'
      preview.value = '请在 ChatGPT 中新建一个我能打开的独立任务对话，完成以下任务，并提供对话入口。若无法新建，请说明。对外发送、付款或修改数据前请先征求我的确认。\n' + preference + '\n\n' + area.value.trim()
    }
    model.onchange = custom.oninput = area.oninput = update
    update()
    const open = el('a', '打开 Dot ↗', 'grow')
    open.href = 'https://chatgpt.com/dots'
    open.target = '_blank'
    open.rel = 'noopener noreferrer'
    main.append(el('p','1 · 选择模型偏好（仅写入提示词，以官方实际可用性为准）'), model, custom, area, preview,
      row(button('复制提示词', async () => {
        if (!custom.hidden && !custom.value.trim()) return say('请填写模型名称')
        if (!area.value.trim()) return say('请先填写任务要求')
        try { await navigator.clipboard.writeText(preview.value); say('已复制，请到 Dot 粘贴并确认发送') }
        catch { preview.select(); say('请按 Ctrl+C 或 ⌘C 复制') }
      }, 'primary'), open), el('p','2 · 在 Dot 手动粘贴、确认并发送。打开返回的任务页后选择「加入当前」。扩展不会发送或保存草稿。'))
    area.focus()
  }

  function edit(main, task) {
    const adding = task === 'add'
    let url
    try {
      url = adding ? Model.link(location.href) : task.url
      if (adding && state.tasks.some(t => t.url.split('/').pop() === url.split('/').pop()))
        return say('该对话已经加入')
    } catch { return say('请先打开独立对话（/c/…），再加入当前') }
    const name = input('任务名称', 80, adding ? '' : task.name)
    const group = input('分组（留空取消分组）', 40, adding ? '' : task.group)
    const choices = el('datalist')
    choices.id = 'groups'
    for (const g of new Set(state.tasks.map(t => t.group).filter(Boolean))) choices.append(new Option(g, g))
    group.setAttribute('list', choices.id)
    const tasks = [...state.tasks]
    const index = tasks.findIndex(t => t.url === url)
    function save(delta = 0) {
      if (adding && Model.link(location.href) !== url) throw Error('页面已变化，请重新加入')
      const item = {url, name:name.value, group:group.value, star:task.star || false}
      const copy = tasks.slice()
      if (adding) copy.push(item)
      else {
        copy[index] = item
        if (delta) {
          if (item.group !== task.group) return say('请先保存分组修改')
          let other = index + delta
          while (copy[other] && copy[other].group !== task.group) other += delta
          if (!copy[other]) return say('已到组内边界')
          copy[index] = copy[other]
          copy[other] = item
        }
      }
      const data = Model.check({...state,tasks:copy})
      query = ''
      favorites = false
      folded.delete(group.value.trim())
      return sync(data)
    }
    main.append(el('p','请确认任务链接。本地名称和分组仅对此浏览器配置有效。'), el('p',url),
      name, group, choices, button('保存', () => save(), 'primary'))
    if (!adding) {
      const remove = button('移除', () => {
        remove.replaceWith(button('确认从本地移除', () => change({tasks:tasks.filter(t => t.url !== url)})))
      })
      main.append(row(button('↑ 上移', () => save(-1)), button('↓ 下移', () => save(1)), remove))
    }
    name.focus()
  }

  function config(main) {
    const file = el('input')
    file.type = 'file'
    file.accept = '.json'
    file.setAttribute('aria-label','选择配置')
    main.append(el('p','导出包含名称与私有链接，请妥善保管。切换账号仍共享列表。'),
      button('导出 JSON', () => {
        const a = el('a')
        a.href = URL.createObjectURL(new Blob([JSON.stringify(state,null,2)], {type:'application/json'}))
        a.download = 'dot-manager.json'
        a.click()
        setTimeout(() => URL.revokeObjectURL(a.href), 10000)
      }), file, button('检查导入文件', async () => {
        const f = file.files[0]
        if (!f || f.size > 4000000) throw Error('请选择 4 MB 以内的 JSON 文件')
        const data = Model.check(JSON.parse(await f.text()))
        main.replaceChildren(button('取消', () => sync()), el('p','将覆盖本机全部任务与偏好，请确认已备份。'),
          button('确认导入 ' + data.tasks.length + ' 项', () => {
            query = ''; favorites = false; folded.clear()
            return sync({...data,hidden:false,open:true})
          }, 'primary'))
      }))
  }
  safe(() => sync())()
})()
