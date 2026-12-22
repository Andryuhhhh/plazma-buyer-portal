import { describe, expect, it } from 'vitest'
import orderData from '../data/order.json'
import { formatKopecks, isMatched, originalOrder, parseOrder, summarizeItems } from './order'
import { createScenario, initialStage } from './scenarios'

describe('Учебная заявка', () => {
  it('считает предложения и суммы в копейках', () => {
    expect(summarizeItems(originalOrder.items)).toEqual({
      totalCount: 10,
      processedCount: 9,
      totalKopecks: 13_178_600,
    })
    expect(originalOrder.items.find(item => item.id === 8)).toMatchObject({
      quantity: 10,
      unitPriceKopecks: 487_000,
      lineTotalKopecks: 4_870_000,
    })
    expect(originalOrder.payer).toMatchObject({ inn: '0000000000', kpp: '000000000' })
  })

  it('сохраняет количество строки №10 и оставляет поля предложения пустыми', () => {
    expect(originalOrder.items.find(item => item.id === 10)).toMatchObject({
      status: 'pending',
      quantity: 4,
      unit: 'шт.',
      supplierName: null,
      supplierSku: null,
      unitPriceKopecks: null,
      lineTotalKopecks: null,
      shippingEta: null,
    })
  })

  it('сохраняет обе группы сроков и допускает неизвестный срок', () => {
    const matched = originalOrder.items.filter(isMatched)
    const short = matched.filter(item => item.shippingEta === '2-3 рабочих дня после оплаты')
    const long = matched.filter(item => item.shippingEta === '5-7 рабочих дней после оплаты')
    expect(summarizeItems(short)).toMatchObject({ processedCount: 7, totalKopecks: 6_584_400 })
    expect(summarizeItems(long)).toMatchObject({ processedCount: 2, totalKopecks: 6_594_200 })

    const copy = structuredClone(orderData)
    copy.items[0].shippingEta = null
    expect(parseOrder(copy).items[0].shippingEta).toBeNull()
  })

  it('форматирует рубли и сохраняет ненулевые копейки', () => {
    expect(formatKopecks(13_178_600).replace(/\s/g, ' ')).toBe('131 786 ₽')
    expect(formatKopecks(100_001).replace(/\s/g, ' ')).toBe('1 000,01 ₽')
  })

  it('отклоняет неверный итог, счётчик и цену строки', () => {
    expect(() => parseOrder({ ...orderData, totalKopecks: 1 })).toThrow(/итог/)
    expect(() => parseOrder({ ...orderData, processedCount: 10 })).toThrow(/счётчики/)
    const copy = structuredClone(orderData)
    copy.items[0].unitPriceKopecks = 1
    expect(() => parseOrder(copy)).toThrow(/сумма в строке 1/)
  })

  it('пересчитывает согласованную копию и скрывает исходный счёт при изменении его позиций', () => {
    const copy = structuredClone(orderData)
    copy.items[0].unitPriceKopecks = 203_801
    copy.items[0].lineTotalKopecks = 1_630_408
    copy.totalKopecks += 8
    const scenario = createScenario(parseOrder(copy), initialStage)
    expect(scenario.summary.totalKopecks).toBe(13_178_608)
    expect(scenario.invoice).toBeNull()
    expect(originalOrder.totalKopecks).toBe(13_178_600)
  })
})

describe('Сценарии обработки заявки', () => {
  it.each([
    ['received', [], null],
    ['sourcing', [1, 2, 3], 5_018_400],
  ] as const)('показывает только доступные предложения на этапе %s', (stage, matchedIds, totalKopecks) => {
    const scenario = createScenario(originalOrder, stage)
    expect(scenario.isExample).toBe(true)
    expect(scenario.invoice).toBeNull()
    expect(scenario).not.toHaveProperty('processingNote')
    expect(scenario).not.toHaveProperty('paymentStatus')
    expect(scenario.items.filter(isMatched).map(item => item.id)).toEqual(matchedIds)
    expect(scenario.items.map(({ id, quantity, unit }) => ({ id, quantity, unit }))).toEqual(
      originalOrder.items.map(({ id, quantity, unit }) => ({ id, quantity, unit })),
    )
    expect(scenario.summary).toEqual({
      totalCount: 10,
      processedCount: matchedIds.length,
      totalKopecks,
    })
    for (const item of scenario.items.filter(item => item.status === 'pending')) {
      expect(item).toMatchObject({
        supplierName: null,
        supplierSku: null,
        unitPriceKopecks: null,
        lineTotalKopecks: null,
        shippingEta: null,
      })
    }
  })

  it('возвращает исходные позиции и счёт после просмотра ранних этапов', () => {
    const initial = createScenario(originalOrder, initialStage)
    createScenario(originalOrder, 'received')
    createScenario(originalOrder, 'sourcing')
    const restored = createScenario(originalOrder, initialStage)
    expect(restored).toEqual(initial)
    expect(restored.items).toEqual(orderData.items)
    expect(restored.isExample).toBe(false)
    expect(restored.invoice).toMatchObject({
      number: 'DEMO-853933',
      filename: 'invoice-demo.pdf',
      url: '/materials/invoice-demo.pdf',
      totalKopecks: 13_178_600,
      paymentStatus: 'unpaid',
    })
  })

  it('отделяет состояние оплаты счёта от обработки заявки', () => {
    const unpaid = createScenario(originalOrder, initialStage)
    const paid = createScenario(parseOrder({ ...orderData, paymentStatus: 'paid' }), initialStage)
    expect(paid.title).toBe(unpaid.title)
    expect(paid.summary).toEqual(unpaid.summary)
    expect(paid.invoice?.paymentStatus).toBe('paid')
  })
})
