# e-benTAU Activity Diagrams

## Single full diagram (1 page)
| Diagram | Source | PNG | PDF |
|---|---|---|---|
| Checkout, payment, meetup and completion | [`activity-thesis-full.dot`](activity-thesis-full.dot) | [`activity-thesis-full.png`](activity-thesis-full.png) | [`activity-thesis-full.pdf`](activity-thesis-full.pdf) · [`activity-thesis-full-print.pdf`](activity-thesis-full-print.pdf) (A3 portrait) |

## Split diagrams (optional, for larger text)
| Diagram | Source | PNG | PDF |
|---|---|---|---|
| Checkout and payment | [`activity-thesis-checkout-payment.dot`](activity-thesis-checkout-payment.dot) | [`activity-thesis-checkout-payment.png`](activity-thesis-checkout-payment.png) | [`activity-thesis-checkout-payment.pdf`](activity-thesis-checkout-payment.pdf) |
| Meetup, delivery and completion | [`activity-thesis-fulfillment.dot`](activity-thesis-fulfillment.dot) | [`activity-thesis-fulfillment.png`](activity-thesis-fulfillment.png) | [`activity-thesis-fulfillment.pdf`](activity-thesis-fulfillment.pdf) |
| Combined (2 pages) | — | — | [`activity-thesis-combined.pdf`](activity-thesis-combined.pdf) |

Re-render after editing a `.dot` file:

```bash
dot -Tpng -Gdpi=200 -o docs/activity-thesis-checkout-payment.png docs/activity-thesis-checkout-payment.dot
dot -Tpdf -o docs/activity-thesis-checkout-payment.pdf docs/activity-thesis-checkout-payment.dot
dot -Tpng -Gdpi=200 -o docs/activity-thesis-fulfillment.png docs/activity-thesis-fulfillment.dot
dot -Tpdf -o docs/activity-thesis-fulfillment.pdf docs/activity-thesis-fulfillment.dot
```

## Notation
Oval = start/end, box = action, diamond = decision. The checkout diagram shows the cash vs PayMongo (trust-gated) paths, stock reservation, HMAC-verified webhook handling, and cancellation. The fulfillment diagram shows handover-code validation, escrow release, ledger posting, and trust-score recalculation.
