import orderData from '../data/order.json'

type RequestItem = Readonly<{
  id: number
  clientName: string
  quantity: number
  unit: string
}>

export type MatchedItem = RequestItem & Readonly<{
  status: 'matched'
  supplierName: string
  supplierSku: string
  unitPriceKopecks: number
  lineTotalKopecks: number
  shippingEta: string | null
}>

type PendingItem = RequestItem & Readonly<{
  status: 'pending'
  supplierName: null
  supplierSku: null
  unitPriceKopecks: null
  lineTotalKopecks: null
  shippingEta: null
}>

export type OrderItem = MatchedItem | PendingItem
export type PaymentStatus = 'unpaid' | 'paid'

type Payer = Readonly<{
  name: string
  inn: string
  kpp: string
  address: string
  email: string
  isFictional: true
  note: string
}>

export type Invoice = Readonly<{
  number: string
  filename: string
  url: string
  isTraining: true
  note: string
}>

export type Order = Readonly<{
  number: string
  currency: 'RUB'
  paymentStatus: PaymentStatus
  payer: Payer
  invoice: Invoice
  items: readonly OrderItem[]
  totalCount: number
  processedCount: number
  totalKopecks: number
  processingNote: string
}>

export function isMatched(item: OrderItem): item is MatchedItem {
  return item.status === 'matched'
}

export function summarizeItems(items: readonly OrderItem[]) {
  const matched = items.filter(isMatched)
  return {
    totalCount: items.length,
    processedCount: matched.length,
    totalKopecks: matched.length
      ? matched.reduce((total, item) => total + item.lineTotalKopecks, 0)
      : null,
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isText(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0
}

function isNonnegativeInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
}

function isPayer(value: unknown): value is Payer {
  return isRecord(value)
    && isText(value.name)
    && isText(value.inn) && /^\d{10}$/.test(value.inn)
    && isText(value.kpp) && /^\d{9}$/.test(value.kpp)
    && isText(value.address)
    && isText(value.email)
    && isText(value.note)
    && value.isFictional === true
}

function isInvoice(value: unknown): value is Invoice {
  return isRecord(value)
    && isText(value.number)
    && isText(value.filename) && /^[\w-]+\.pdf$/.test(value.filename)
    && value.url === `/materials/${value.filename}`
    && value.isTraining === true
    && isText(value.note)
}

function validateItem(value: unknown, index: number): asserts value is OrderItem {
  const row = index + 1
  if (!isRecord(value)
    || !isNonnegativeInteger(value.id) || value.id === 0
    || !isNonnegativeInteger(value.quantity) || value.quantity === 0
    || !isText(value.clientName) || !isText(value.unit)) {
    throw new Error(`Некорректный запрос в строке ${row}`)
  }

  const { status, supplierName, supplierSku, unitPriceKopecks, lineTotalKopecks, shippingEta } = value
  if (status === 'pending') {
    if ([supplierName, supplierSku, unitPriceKopecks, lineTotalKopecks, shippingEta].some(field => field !== null)) {
      throw new Error(`В строке ${row} в подборе указано предложение`)
    }
    return
  }

  if (status !== 'matched'
    || !isText(supplierName) || !isText(supplierSku)
    || (shippingEta !== null && !isText(shippingEta))
    || !isNonnegativeInteger(unitPriceKopecks) || !isNonnegativeInteger(lineTotalKopecks)) {
    throw new Error(`Некорректное предложение в строке ${row}`)
  }
  if (value.quantity * unitPriceKopecks !== lineTotalKopecks) {
    throw new Error(`Некорректная сумма в строке ${row}`)
  }
}

export function parseOrder(value: unknown): Order {
  if (!isRecord(value) || !isText(value.number) || value.currency !== 'RUB'
    || (value.paymentStatus !== 'unpaid' && value.paymentStatus !== 'paid')
    || !isPayer(value.payer) || !isInvoice(value.invoice) || !isText(value.processingNote)
    || !Array.isArray(value.items)) {
    throw new Error('Некорректные данные заявки')
  }

  const items = (value.items as unknown[]).map((item, index) => {
    validateItem(item, index)
    return item
  })
  if (new Set(items.map(item => item.id)).size !== items.length) {
    throw new Error('Номера позиций повторяются')
  }

  const { totalCount, processedCount, totalKopecks } = summarizeItems(items)
  if (value.totalCount !== totalCount || value.processedCount !== processedCount
    || !isNonnegativeInteger(value.totalKopecks) || value.totalKopecks !== (totalKopecks ?? 0)) {
    throw new Error('Некорректные счётчики или итог заявки')
  }

  return {
    number: value.number,
    currency: value.currency,
    paymentStatus: value.paymentStatus,
    payer: value.payer,
    invoice: value.invoice,
    processingNote: value.processingNote,
    items,
    totalCount,
    processedCount,
    totalKopecks: value.totalKopecks,
  }
}

const rubles = new Intl.NumberFormat('ru-RU', {
  style: 'currency',
  currency: 'RUB',
  minimumFractionDigits: 0,
})

const rublesWithKopecks = new Intl.NumberFormat('ru-RU', {
  style: 'currency',
  currency: 'RUB',
  minimumFractionDigits: 2,
})

export function formatKopecks(kopecks: number): string {
  const whole = BigInt(kopecks) / 100n
  const fraction = kopecks % 100
  if (fraction === 0) return rubles.format(whole)
  return rublesWithKopecks.formatToParts(whole)
    .map(part => part.type === 'fraction' ? String(fraction).padStart(2, '0') : part.value)
    .join('')
}

export const originalOrder = parseOrder(orderData)
