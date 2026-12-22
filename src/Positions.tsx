import { useRef, type Ref } from 'react'
import { formatKopecks } from './domain/order'
import type { OrderItem } from './domain/order'

const filters = [
  { key: 'all', title: 'Все' },
  { key: 'matched', title: 'Подобраны' },
  { key: 'pending' },
] as const

export type Filter = typeof filters[number]['key']

type PendingCopy = { filter: string; status: string; price: string }

type Props = {
  items: OrderItem[]
  hasInvoice: boolean
  pendingCopy: PendingCopy
  pendingButton: Ref<HTMLButtonElement>
  filter: Filter
  onChange: (key: Filter) => void
}

function productName(name: string) {
  return name.replace(/(\d) (мм|м)$/u, '$1\u00a0$2')
}

function Position({ item, hasInvoice, pendingCopy }: {
  item: OrderItem
  hasInvoice: boolean
  pendingCopy: PendingCopy
}) {
  const matched = item.status === 'matched'
  return (
    <tr>
      <th scope="row">
        <div className="product">
          <span className="number">№{item.id}</span>
          <span className="label">В заявке</span>
          <span>{productName(item.clientName)}</span>
          {matched ? (
            <>
              <span className="label">Предлагаем</span>
              <strong>{productName(item.supplierName)}</strong>
              <small>Арт. {item.supplierSku}</small>
            </>
          ) : <strong className="pending">{pendingCopy.status}</strong>}
        </div>
      </th>
      <td><span className="mobile" aria-hidden="true">Количество</span>{item.quantity} {item.unit}</td>
      {matched ? (
        <>
          <td><span className="mobile" aria-hidden="true">Цена за ед.</span>{formatKopecks(item.unitPriceKopecks)}</td>
          <td><span className="mobile" aria-hidden="true">Сумма</span><strong>{formatKopecks(item.lineTotalKopecks)}</strong></td>
          <td>
            <span className="mobile" aria-hidden="true">Отгрузка</span>
            <span>{item.shippingEta?.replace(/(\d)-(\d)/, '$1–$2').replace('после оплаты', 'после\u00a0оплаты') ?? 'Срок уточняется'}</span>
          </td>
        </>
      ) : (
        <td colSpan={3} className="unpriced">{pendingCopy.price}{hasInvoice && <small>В счёт не входит</small>}</td>
      )}
    </tr>
  )
}

export function Positions({ items, hasInvoice, pendingCopy, pendingButton, filter, onChange }: Props) {
  const allButton = useRef<HTMLButtonElement>(null)
  const visible = items.filter(item => filter === 'all' || item.status === filter)

  function showAll() {
    onChange('all')
    allButton.current?.focus()
  }
  return (
    <>
      <div className="toolbar">
        <h2 id="positions">Позиции заявки</h2>
        <div className="filters" role="group" aria-label="Фильтр позиций">
          {filters.map(item => (
            <button
              key={item.key}
              ref={item.key === 'all' ? allButton : item.key === 'pending' ? pendingButton : undefined}
              aria-pressed={item.key === filter}
              onClick={() => onChange(item.key)}
            >
              {item.key === 'pending' ? pendingCopy.filter : item.title}{' '}
              <span>{item.key === 'all' ? items.length : items.filter(position => position.status === item.key).length}</span>
            </button>
          ))}
        </div>
      </div>
      <span className="sr" role="status">Показано позиций — {visible.length}</span>
      {visible.length ? (
        <table aria-labelledby="positions">
          <thead>
            <tr>
              <th scope="col">Товар</th>
              <th scope="col">Количество</th>
              <th scope="col">Цена за ед.</th>
              <th scope="col">Сумма</th>
              <th scope="col">Отгрузка</th>
            </tr>
          </thead>
          <tbody>
            {visible.map(item => (
              <Position key={item.id} item={item} hasInvoice={hasInvoice} pendingCopy={pendingCopy} />
            ))}
          </tbody>
        </table>
      ) : (
        <div className="empty">
          <p>По этому фильтру пока нет позиций.</p>
          <button onClick={showAll}>Показать все</button>
        </div>
      )}
    </>
  )
}
