import type { DemoAttribute } from './types'

export const attributes: DemoAttribute[] = [
  {
    id: 'sme-indicator',
    name: 'Enterprise size indicator',
    domain: 'customer',
    derivation:
      'Derived from turnover, balance sheet total and headcount, against thresholds that apply to the whole group — linked and partner enterprises count. Requires financial statements, a group structure and a reference date, from more than one source. It feeds through into capital treatment.',
    journey: [
      {
        stepNumber: 1,
        narrative:
          'The request asks for this indicator to be reported, for eight entities: Mainbank, ICS, New10, Neuflize, ABF, Bethmann, AAHG and Clearing. The intake finds the definition and its thresholds, derives three data requirements, marks the indicator as critical, and reports that turnover with two years of history is available for Mainbank, ICS, Neuflize, New10 and ABF, but missing for AAHG, Clearing and Bethmann; the balance sheet total is missing across the board. The group structure is flagged as uncertain.',
      },
      {
        stepNumber: 2,
        narrative:
          'No FRIM term covers a group-level size threshold today; the model agent finds only an entity-level "small business flag" that stops short of what the request needs. The modelling agent proposes a new term, "Enterprise size indicator", with a formula that aggregates turnover, balance sheet total and headcount across linked and partner enterprises before comparing them to the thresholds. The FRIM team approves the new term and accords the formula.',
      },
      {
        stepNumber: 3,
        narrative:
          'Turnover is still missing for AAHG, Clearing and Bethmann, and the balance sheet total and headcount are missing for all eight. The sourcing agent proposes the Financial Statements Register as authoritative for the financials and the Group Structure Registry as authoritative for the linked and partner enterprises — the same registry that will later carry counterparty structure for the default-status attribute. FRDD designates both sources and agrees an annual refresh, with a quarterly window for restatements.',
      },
      {
        stepNumber: 4,
        narrative:
          'The transformation logic aggregates turnover, balance sheet total and headcount across every entity the Group Structure Registry links to a given counterparty, then compares the aggregate to the thresholds to produce a single group-level flag. The first delivery from the Financial Statements Register lands balance sheet totals for Mainbank, ICS, Neuflize, New10 and ABF; AAHG, Clearing and Bethmann remain outstanding. The semantic bridge agent documents this aggregation step in plain language, tied back to the enterprise size indicator term.',
      },
      {
        stepNumber: 5,
        narrative:
          'The quality checks run cleanly for Mainbank, ICS, Neuflize, New10 and ABF, the five with full turnover history; for AAHG, Clearing and Bethmann, still missing balance sheet data, the check returns a deviation flagged as "insufficient history" rather than a hard failure. Anomaly detection flags an unusually large single-year jump in turnover at New10 for review. The evidence package documents both exceptions, and the data product owner releases the product with them noted.',
      },
      {
        stepNumber: 6,
        narrative:
          'Reconciliation confirms the group-level flag matches the figure already used in capital treatment reporting for those five — Mainbank, ICS, Neuflize, New10 and ABF. Coverage analysis flags AAHG, Clearing and Bethmann, still without a balance sheet total, as needing a follow-up control before the next reporting cycle. The requester, the capital planning team, confirms the answer, accepting the flagged gap as a known limitation.',
      },
      {
        stepNumber: 7,
        narrative:
          'The regulatory lineage agent links the group-level size thresholds, through the new FRIM term and the Financial Statements and Group Structure Registries, to the reported capital treatment figure. Provenance records that carrying AAHG, Clearing and Bethmann forward without a balance sheet total was a human judgement call — accepted with a note — rather than an agent output, so the gap stays visible rather than silently smoothed over.',
      },
    ],
  },
  {
    id: 'default-status',
    name: 'Default status of the instrument',
    domain: 'credit',
    derivation:
      'Derived from days past due, unlikely-to-pay signals, forbearance and propagation from counterparty level, with a threshold amount, a time window and a return criterion.',
    journey: [
      {
        stepNumber: 1,
        narrative:
          'The request asks for default status to be reported per instrument. The intake finds the definition — ninety days past due combined with a materiality threshold of five hundred euros, unlikely-to-pay signals, and forbearance — derives four data requirements, and marks the status as critical. Days-past-due data is available for the whole book; unlikely-to-pay signals only for the corporate lending entities, Mainbank, New10 and ABF; a forbearance flag is not available anywhere yet.',
      },
      {
        stepNumber: 2,
        narrative:
          'A FRIM term for "default status" already exists and covers the days-past-due trigger, but not the forbearance-driven variant or the propagation from counterparty to instrument. The modelling agent proposes an extension to the existing term rather than a new one, adding the forbearance flag and a counterparty-to-instrument propagation rule. The FRIM team approves the extension.',
      },
      {
        stepNumber: 3,
        narrative:
          'Days-past-due data already has an authorised source; the gap is the forbearance flag. The sourcing agent proposes a Forbearance Register as the authoritative source and updates the Data Sharing Agreement and standard feed definition accordingly. The impact analysis shows three existing reports already consume default status and would see their figures shift once forbearance is added. FRDD designates the register as authoritative and agrees a monthly delivery starting with Mainbank, New10 and ABF, the corporate lending entities, with ICS, AAHG and Bethmann to follow for the retail book.',
      },
      {
        stepNumber: 4,
        narrative:
          'The transformation logic combines the ninety-days-past-due trigger, the unlikely-to-pay signal, and the forbearance flag, with a three-month cure period before an instrument can return to non-default status. A propagation rule then pushes counterparty-level default status down onto every instrument that counterparty holds — the same Group Structure Registry link that carries group membership for the enterprise size indicator. The semantic bridge agent documents the cascade in plain language.',
      },
      {
        stepNumber: 5,
        narrative:
          'The quality checks run against the combined logic. Anomaly detection flags a spike in defaults in New10’s portfolio, traced to a late delivery from the Forbearance Register rather than a genuine change in risk. The evidence package documents the delivery-timing issue as the explanation, and the data product owner releases the product once that explanation is recorded.',
      },
      {
        stepNumber: 6,
        narrative:
          'Reconciliation compares the new default count against the existing credit risk report and finds a mismatch on twelve instruments, concentrated in Mainbank and New10, traced to a timing difference in when counterparty-level status propagates down. Coverage analysis flags the forbearance-driven cases as still resting on a single control. The requester, the credit risk reporting team, confirms the reconciled figure answers the question, on condition that the propagation timing gets documented.',
      },
      {
        stepNumber: 7,
        narrative:
          'The regulatory lineage agent traces the chain from the regulatory default definition, through the extended FRIM term and the Forbearance Register, to the reported figure and the twelve reconciled instruments. Provenance records that the three-month cure period is a human-set parameter, not a value derived from any source, so it stays visible as a judgement call the moment anyone asks why an instrument returned to non-default when it did.',
      },
    ],
  },
]
