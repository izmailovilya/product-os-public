import { topicNav } from '../ui-components.js'

export function signalNavigation(active, week = '') {
  const query = week ? '?week=' + encodeURIComponent(week) : ''
  const collection = new URLSearchParams({ tab: 'collection' })
  if (week) collection.set('week', week)
  return topicNav({
    label: 'Сигналы пользователей',
    active,
    items: [
      { id: 'map', label: 'Карта связей', href: '#signals' + query },
      { id: 'collection', label: 'Сбор информации', href: '#signals?' + collection },
      { id: 'behavior', label: 'Поведение пользователей', href: '#behavior' + query },
      { id: 'feedback', label: 'Фидбэк-лупы', href: '#communications?tab=feedback' },
    ],
  })
}
