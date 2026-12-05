# e-benTAU UML Use Case Diagrams

## Single full diagram (recommended)
| Diagram | Source | PNG | PDF |
|---|---|---|---|
| Full use case diagram (all actors & use cases) | [`usecase-thesis-full.dot`](usecase-thesis-full.dot) | [`usecase-thesis-full.png`](usecase-thesis-full.png) | [`usecase-thesis-full.pdf`](usecase-thesis-full.pdf) · [`usecase-thesis-full-print.pdf`](usecase-thesis-full-print.pdf) (A3 portrait) |

## Split diagrams (optional, for narrower pages)
| Diagram | Source | PNG | PDF |
|---|---|---|---|
| Core commerce and identity | [`usecase-thesis-core.dot`](usecase-thesis-core.dot) | [`usecase-thesis-core.png`](usecase-thesis-core.png) | [`usecase-thesis-core.pdf`](usecase-thesis-core.pdf) |
| Community, moderation, and assistant | [`usecase-thesis-community.dot`](usecase-thesis-community.dot) | [`usecase-thesis-community.png`](usecase-thesis-community.png) | [`usecase-thesis-community.pdf`](usecase-thesis-community.pdf) |

The diagrams are rendered at high resolution with Graphviz (`dot`). Re-render after editing a `.dot` file:

```bash
dot -Tpng -Gdpi=200 -o docs/usecase-thesis-core.png docs/usecase-thesis-core.dot
dot -Tpdf -o docs/usecase-thesis-core.pdf docs/usecase-thesis-core.dot
dot -Tpng -Gdpi=200 -o docs/usecase-thesis-community.png docs/usecase-thesis-community.dot
dot -Tpdf -o docs/usecase-thesis-community.pdf docs/usecase-thesis-community.dot
```

## Actors
Guest (public visitor), Pending User, Verified Member (Student/Employee), Seller/Business Owner, Approved Tutor, Administrator, Moderator, and the external actors PayMongo, AI Provider, and the trust-score scheduler.

## Important accuracy note
The diagrams include only use cases that are actually implemented in `src/app/api`. In particular, the `Appeal`, `Payout`, and `Dispute` models exist, but there are no API routes or UI pages that create or process them in the current code, so they are intentionally not shown as use cases. `MODERATOR` currently has only one practical permission: viewing school ID photos; all `/admin` pages require `ADMIN`.
