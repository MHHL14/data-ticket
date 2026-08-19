import { useCases, useCaseById, totalRequirementCount } from './useCases'

describe('useCases', () => {
  test('there are ten', () => {
    expect(useCases).toHaveLength(10)
  })

  test('their requirement counts total 558', () => {
    expect(totalRequirementCount()).toBe(558)
  })

  test('AnaCredit is the one established figure', () => {
    const anacredit = useCaseById('anacredit')
    expect(anacredit.requirementCount).toBe(88)
    expect(anacredit.provenance).toBe('established')
  })

  test('exactly one use case is established and one is derived', () => {
    expect(useCases.filter((useCase) => useCase.provenance === 'established')).toHaveLength(1)
    expect(useCases.filter((useCase) => useCase.provenance === 'derived')).toHaveLength(1)
  })

  test('the loan tape is an investor consumer, not a supervisory one', () => {
    expect(useCaseById('cre-loan-tape').kind).toBe('investor')
  })

  test('three of them are model use cases', () => {
    const modelKinds = useCases.filter((useCase) => useCase.kind === 'model' || useCase.kind === 'model-governance')
    expect(modelKinds).toHaveLength(3)
  })
})
