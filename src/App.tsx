import { useRef, useState } from 'react'
import { formatKopecks, originalOrder } from './domain/order'
import { createScenario, initialStage, stageOrder, stages } from './domain/scenarios'
import type { Stage } from './domain/scenarios'
import { Positions, type Filter } from './Positions'

type Scenario = ReturnType<typeof createScenario>

function Header({ stage, onChange }: { stage: Stage; onChange: (stage: Stage) => void }) {
  return (
    <header>
      <div className="wrap bar">
        <div className="brand">
          <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true">
            <path fill="currentColor" d="M15 1 30 9 15 17 0 9Z M0 15l4-2 11 6 11-6 4 2-15 8Z M0 21l4-2 11 6 11-6 4 2-15 8Z" />
          </svg>
          Кабинет покупателя
        </div>
        <label className="demo">
          Демо · этап заявки
          <select value={stage} onChange={event => onChange(event.target.value as Stage)}>
            {stageOrder.map(key => <option key={key} value={key}>{stages[key].title}</option>)}
          </select>
        </label>
      </div>
    </header>
  )
}

function OrderHeading({ orderNumber, payer }: Scenario) {
  return (
    <div className="heading">
      <h1>Заявка №{orderNumber}</h1>
      <span>{payer.name}</span>
      <details>
        <summary>Реквизиты</summary>
        <dl>
          <div><dt>Плательщик</dt><dd>{payer.name}</dd></div>
          <div><dt>ИНН</dt><dd>{payer.inn}</dd></div>
          <div><dt>КПП</dt><dd>{payer.kpp}</dd></div>
          <div><dt>Адрес</dt><dd>{payer.address}</dd></div>
          <div><dt>Электронная почта</dt><dd>{payer.email}</dd></div>
        </dl>
        <p>{payer.note}</p>
      </details>
    </div>
  )
}

const stepLabels = { received: 'Заявка получена', sourcing: 'Подбор начат', partial: 'Часть готова' }

function Steps({ stage }: { stage: Stage }) {
  return (
    <ol aria-label="Ход обработки">
      {stageOrder.map((key, index) => {
        const done = index < stageOrder.indexOf(stage)
        return (
          <li key={key} className={done ? 'done' : ''} aria-current={key === stage ? 'step' : undefined}>
            <span aria-hidden="true">{done ? '✓' : index + 1}</span>
            {done && <span className="sr">Пройдено. </span>}
            {stepLabels[key]}
          </li>
        )
      })}
    </ol>
  )
}

function Billing({ invoice, summary }: Scenario) {
  const amount = invoice?.totalKopecks ?? summary.totalKopecks
  return (
    <section className="billing" aria-label="Сумма и счёт">
      <h3>{invoice ? 'Счёт №' + invoice.number : 'Предварительный итог'}</h3>
      {invoice && <span className="payment">{invoice.paymentStatus === 'paid' ? 'Оплачен' : 'Не оплачен'}</span>}
      {amount !== null && <strong className="amount">{formatKopecks(amount)}</strong>}
      {invoice ? (
        <>
          <a className="download" href={import.meta.env.BASE_URL + invoice.url.slice(1)} download={invoice.filename}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4" />
            </svg>
            Скачать счёт (PDF)
          </a>
          <small>Учебный счёт. Не для оплаты.</small>
        </>
      ) : (
        <p>{amount === null ? 'Сумма появится после подбора первых товаров.' : 'Сумма указана за подобранные товары.'} Счёт ещё не сформирован.</p>
      )}
    </section>
  )
}

export function App() {
  const [stage, setStage] = useState<Stage>(initialStage)
  const [filter, setFilter] = useState<Filter>('all')
  const list = useRef<HTMLElement>(null)
  const pendingButton = useRef<HTMLButtonElement>(null)
  const scenario = createScenario(originalOrder, stage)
  const { processedCount, totalCount } = scenario.summary
  const pending = scenario.items.filter(item => item.status === 'pending')

  function showPending() {
    setFilter('pending')
    pendingButton.current?.focus({ preventScroll: true })
    list.current?.scrollIntoView()
  }

  return (
    <>
      <Header stage={stage} onChange={key => {
        setStage(key)
        setFilter('all')
      }} />
      <main className="wrap">
        <OrderHeading {...scenario} />
        <div className="overview" aria-live="polite">
          <section className="progress">
            {scenario.isExample && <small>Учебный пример</small>}
            <h2>{scenario.title}</h2>
            <Steps stage={stage} />
            <strong>{scenario.invoice ? 'В счёте' : 'Подобрано'} {processedCount} из {totalCount} позиций</strong>
            <p>{scenario.description} {scenario.action}</p>
            {pending.length > 0 && (
              <div className="waiting">
                <span>{pending.length === 1 ? pending[0].clientName : `${scenario.pendingCopy.summary} · ${pending.length}`}</span>
                <button onClick={showPending}>Показать в списке <span aria-hidden="true">↓</span></button>
              </div>
            )}
          </section>
          <Billing {...scenario} />
        </div>
        <section ref={list} aria-labelledby="positions" className="positions">
          <Positions
            items={scenario.items}
            hasInvoice={!!scenario.invoice}
            pendingCopy={scenario.pendingCopy}
            pendingButton={pendingButton}
            filter={filter}
            onChange={setFilter}
          />
        </section>
      </main>
    </>
  )
}
