import { pageHeader, button, notice, loadingState, escapeHTML as esc } from './ui-components.js'
const root = document.querySelector('#chrome-root'), requestId = new URL(location.href).searchParams.get('request')
let state
async function api(path, body) {
  const response = await fetch(`/api/chrome/${path}`, body ? { method: 'POST', headers: { 'content-type': 'application/json', 'x-product-os-token': state.csrfToken }, body: JSON.stringify(body) } : {})
  const data = await response.json(); if (!response.ok) throw Error(data.error || 'Не удалось выполнить действие.'); return data
}
function render(message = '') {
  const pending = requestId ? state.pending : null
  root.innerHTML = pageHeader({ title: 'Подключение Chrome', back: '<a href="/">← Вернуться в Product OS</a>' }) +
    (message ? notice({ message }) : '') + `<p>Воркспейс: <strong>${esc(state.product.label)}</strong>.</p>` +
    (requestId ? pending ? pending.approved ? notice({ message: 'Подключение подтверждено. Вернитесь на лендинг и откройте боковую панель расширения.' }) :
      `<p>Расширение сможет читать сегменты и работы этого продукта и отправлять текст открытого лендинга на разбор локальному Codex. Разбор расходует доступный лимит вашего Codex. Разбор не изменяет ваше исследование: результаты сохраняются отдельными отчётами.</p><div class="chrome-actions">${button({ label: 'Подключить Chrome', variant: 'primary', attributes: { id: 'approve' } })}</div><details><summary>Сведения о расширении</summary><p class="chrome-code">${esc(pending.extensionId)}</p></details>` :
      notice({ kind: 'warning', message: 'Запрос подключения истёк. Начните подключение из расширения заново.' }) : '') +
    (!state.analysisAvailable ? notice({ kind: 'warning', message: 'Для AI-разбора нужен установленный Codex CLI с действующим входом. Подключение и просмотр сегментов доступны сейчас.' }) : '') +
    `<h2>Локальная установка</h2><ol><li><a href="/chrome-extension.zip">Скачайте расширение</a> и распакуйте архив.</li><li>Откройте <code>chrome://extensions</code>, включите режим разработчика и нажмите «Загрузить распакованное расширение». Выберите распакованную папку.</li><li>Откройте лендинг и нажмите значок Product OS. В боковой панели укажите адрес <code>${esc(location.origin)}</code> и нажмите «Подключить».</li><li>Подтвердите подключение здесь, вернитесь на лендинг и нажмите «Разобрать страницу». Элементы коммуникации и вероятные сегменты определяются автоматически.</li></ol>` +
    `<h2>Подключённые расширения</h2>` + (state.connections.length ? state.connections.map(c => `<section class="chrome-connection"><p>Chrome · подключено ${esc(new Date(c.approvedAt).toLocaleDateString('ru-RU'))}</p>${button({ label: 'Отозвать доступ', attributes: { 'data-revoke': c.id } })}</section>`).join('') : '<p>Пока нет подключений.</p>')
  root.setAttribute('aria-busy', 'false')
  root.querySelector('#approve')?.addEventListener('click', async event => {
    event.currentTarget.disabled = true
    try { await api('approve', { id: pending.id }); await load('Chrome подключён.'); root.querySelector('[role=status]')?.setAttribute('tabindex', '-1'); root.querySelector('[role=status]')?.focus() } catch (e) { failure(e) }
  })
  root.querySelectorAll('[data-revoke]').forEach(b => b.addEventListener('click', async () => { b.disabled = true; try { await api('revoke', { id: b.dataset.revoke }); await load('Доступ отозван.'); } catch (e) { failure(e) } }))
}
function failure(error) { root.insertAdjacentHTML('afterbegin', notice({ kind: 'error', message: error.message })); root.querySelectorAll('button').forEach(b => b.disabled = false); root.setAttribute('aria-busy', 'false') }
async function load(message) { state = await api('state' + (requestId ? `?request=${encodeURIComponent(requestId)}` : '')); render(message) }
root.innerHTML = loadingState({ kind: 'page', title: 'Подключение Chrome', label: 'Загружаю состояние подключения' })
load().catch(failure)
