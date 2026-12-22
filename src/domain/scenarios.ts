import { isMatched, originalOrder, summarizeItems } from './order'
import type { Invoice, Order, OrderItem, PaymentStatus } from './order'

const sourcingPendingCopy = {
  summary: 'В подборе',
  filter: 'В подборе',
  status: 'Подбираем товар',
  price: 'Цена уточняется',
}

export const stages = {
  received: {
    title: 'Заявка получена',
    description: 'Менеджер проверит список и начнёт подбор товаров.',
    action: 'От вас пока ничего не требуется.',
    pendingCopy: {
      summary: 'Ожидают подбора',
      filter: 'Ожидают',
      status: 'Ожидает подбора',
      price: 'Цены пока нет',
    },
  },
  sourcing: {
    title: 'Подбираем товары',
    description: 'Менеджер ищет поставщиков и уточняет цены и сроки.',
    action: 'Уже можно посмотреть найденные предложения.',
    pendingCopy: sourcingPendingCopy,
  },
  partial: {
    title: 'Часть предложения готова',
    description: 'Продолжаем подбор. Когда уточним цену, итог заявки может измениться.',
    action: 'От вас пока ничего не требуется.',
    pendingCopy: sourcingPendingCopy,
  },
} as const

export type Stage = keyof typeof stages
export const initialStage: Stage = 'partial'
export const stageOrder: readonly Stage[] = ['received', 'sourcing', 'partial']

type AvailableInvoice = Invoice & {
  paymentStatus: PaymentStatus
  totalKopecks: number
}

function getAvailableInvoice(order: Order): AvailableInvoice | null {
  const invoiceItems = originalOrder.items.filter(isMatched)
  const items = order.items.filter(isMatched)
  const sameItems = items.length === invoiceItems.length && items.every(item =>
    invoiceItems.some(invoiceItem =>
      item.id === invoiceItem.id
      && item.supplierName === invoiceItem.supplierName
      && item.quantity === invoiceItem.quantity
      && item.unit === invoiceItem.unit
      && item.unitPriceKopecks === invoiceItem.unitPriceKopecks
      && item.lineTotalKopecks === invoiceItem.lineTotalKopecks,
    ),
  )

  if (!sameItems || order.number !== originalOrder.number
    || order.payer.name !== originalOrder.payer.name || order.payer.inn !== originalOrder.payer.inn
    || order.payer.kpp !== originalOrder.payer.kpp || order.payer.address !== originalOrder.payer.address
    || order.payer.email !== originalOrder.payer.email
    || order.invoice.number !== originalOrder.invoice.number || order.invoice.url !== originalOrder.invoice.url) {
    return null
  }
  return {
    ...order.invoice,
    paymentStatus: order.paymentStatus,
    totalKopecks: originalOrder.totalKopecks,
  }
}

export function createScenario(order: Order, stage: Stage) {
  const visibleOffers = stage === 'sourcing'
    ? new Set(order.items.filter(isMatched).slice(0, 3).map(item => item.id))
    : new Set<number>()

  const items = order.items.map((item): OrderItem => {
    if (stage === 'partial' || visibleOffers.has(item.id) || item.status === 'pending') {
      return item
    }

    return {
      id: item.id,
      clientName: item.clientName,
      quantity: item.quantity,
      unit: item.unit,
      status: 'pending',
      supplierName: null,
      supplierSku: null,
      unitPriceKopecks: null,
      lineTotalKopecks: null,
      shippingEta: null,
    }
  })

  return {
    ...stages[stage],
    isExample: stage !== initialStage,
    orderNumber: order.number,
    payer: order.payer,
    items,
    summary: summarizeItems(items),
    invoice: stage === 'partial' ? getAvailableInvoice(order) : null,
  }
}
