# Diagrams

The source for every diagram is a Mermaid file under `mmd/`, and the pictures
under `images/` are generated from them, in the same folders. Don't edit the
PNGs by hand.

```
mmd/ and images/
  requirements/   use case diagram and the system sequence diagrams
  models/         domain model and data model (ER)
  design/         packages, runtime architecture, design classes
  interactions/   sequence and communication diagrams
  patterns/       GoF patterns
  behavior/       activity diagrams and state machines
```

```
npm run diagrams              # render everything
npm run diagrams -- erd patterns/   # only paths that contain erd or patterns/
DIAGRAM_SCALE=2 npm run diagrams    # smaller files. the default is 4x
```

It runs mermaid-cli through `npx`, using Chrome if it's installed. Every diagram
shares the look set in `mermaid.config.json` and `mermaid.css`, so change those
instead of styling diagrams one at a time.

Layout tips if you add one:
- Keep it compact. Render it both ways (`TB` and `LR`, `elk` and `dagre`) and keep
  whichever is smaller and closest to a page shape. Wide trees usually do better
  `LR` (the ERD, the rule tree, the cert check), and short labels keep the
  decision diamonds from ballooning.
- Busy class, flow and ER diagrams usually look cleaner with `layout: elk` in the
  front matter (straight right-angle lines). The domain model looked better with
  the default layout, so try both.
- Mermaid has no use case, activity or communication diagram, so those are
  flowcharts. Copy an existing one to keep the same conventions.

Marked **E2** or **E3** if it was added in Elaboration 2 or 3.

## requirements/

| Diagram | Source |
|---|---|
| Use case diagram | [usecase](mmd/requirements/usecase.mmd) |
| SSD: Declare availability (UC-01) | [ssd_availability](mmd/requirements/ssd_availability.mmd) |
| SSD: Request and decide time off (UC-02, UC-10) | [ssd_timeoff](mmd/requirements/ssd_timeoff.mmd) |
| SSD: Claim posted shift (UC-05) | [ssd_claim](mmd/requirements/ssd_claim.mmd) |
| SSD: Publish schedule (UC-08) | [ssd_publish](mmd/requirements/ssd_publish.mmd) |
| **E2** SSD: Approve or deny swap (UC-09) | [ssd_approve_swap](mmd/requirements/ssd_approve_swap.mmd) |
| **E2** SSD: Coverage and labor report (UC-11) | [ssd_report](mmd/requirements/ssd_report.mmd) |
| **E2** SSD: Override a violation (UC-12) | [ssd_override](mmd/requirements/ssd_override.mmd) |

![Use case diagram](images/requirements/usecase.png)

## models/

| Diagram | Source |
|---|---|
| Domain model, updated with CertType, Certificate and Notice | [domain](mmd/models/domain.mmd) |
| **E2** Data model (ER), every table from migrations 001 to 006 | [erd](mmd/models/erd.mmd) |
| **E3** Domain model, refined: generalization, abstract classes, association classes, composition | [domain_refined](mmd/models/domain_refined.mmd) |

The refined model has association classes, which mermaid can't draw on its own.
Each association runs through a hidden class (`J1`, `J2`, ...) and the association
class hangs off it with a dashed line. `npm run diagrams` notices those, renders the
diagram through SVG, and `scripts/bridge-junctions.js` joins the line back up. That
step needs Chrome. Without it the diagram still renders, with a small gap.

![Domain model](images/models/domain.png)
![Data model](images/models/erd.png)
![Domain model, refined](images/models/domain_refined.png)

## design/

| Diagram | Source |
|---|---|
| Package diagram | [packages](mmd/design/packages.mmd) |
| **E2** Runtime architecture | [architecture](mmd/design/architecture.mmd) |
| Design class diagram | [classdiagram](mmd/design/classdiagram.mmd) |
| **E3** Deployment: where it runs (GitHub Actions, DigitalOcean, Cloudflare) | [deployment](mmd/design/deployment.mmd) |

![Package diagram](images/design/packages.png)
![Design class diagram](images/design/classdiagram.png)
![Deployment](images/design/deployment.png)

## interactions/

| Diagram | Source |
|---|---|
| Sequence: Validate schedule (UC-07) | [sd_validate](mmd/interactions/sd_validate.mmd) |
| Sequence: Claim posted shift (UC-05) | [sd_claim](mmd/interactions/sd_claim.mmd) |
| **E2** Sequence: Approve swap (UC-09) | [sd_approve_swap](mmd/interactions/sd_approve_swap.mmd) |
| **E2** Sequence: Publish with Observer (UC-08) | [sd_publish](mmd/interactions/sd_publish.mmd) |
| **E2** Sequence: Override (UC-12) | [sd_override](mmd/interactions/sd_override.mmd) |
| **E2** Sequence: Coverage and labor report (UC-11) | [sd_report](mmd/interactions/sd_report.mmd) |
| **E2** Communication: Claim posted shift | [comm_claim](mmd/interactions/comm_claim.mmd) |

## patterns/

| Pattern | Where | Source |
|---|---|---|
| Strategy + Composite | the rule classes | [gof_rules.mmd](mmd/patterns/gof_rules.mmd) |
| **E2** Factory | the rule tree `RuleFactory` builds | [gof_rule_tree.mmd](mmd/patterns/gof_rule_tree.mmd) |
| **E2** Observer | `EventBus` and `observers.js`, notices (through `Notifier` since E3) and the audit log | [gof_observer.mmd](mmd/patterns/gof_observer.mmd) |
| **E2** Adapter | `SqliteRepository` | [gof_adapter.mmd](mmd/patterns/gof_adapter.mmd) |
| **E2** Facade | `RuleEngine` | [gof_facade.mmd](mmd/patterns/gof_facade.mmd) |
| **E3** State | `SwapRequest` and the state objects in `swapStates.js` | [gof_state.mmd](mmd/patterns/gof_state.mmd) |

Singleton was considered for the rule engine and turned down, so it has no diagram.

![Strategy and Composite](images/patterns/gof_rules.png)
![Observer](images/patterns/gof_observer.png)
![State](images/patterns/gof_state.png)

## behavior/

| Diagram | Source |
|---|---|
| Activity: Claim and approve a posted shift | [activity_claim](mmd/behavior/activity_claim.mmd) |
| **E2** Activity: Startup, migrations and seeding | [activity_startup](mmd/behavior/activity_startup.mmd) |
| **E2** Activity: Certification check (R10) | [activity_cert_check](mmd/behavior/activity_cert_check.mmd) |
| State machine: Shift | [state_shift](mmd/behavior/state_shift.mmd) |
| State machine: SwapRequest | [state_swap](mmd/behavior/state_swap.mmd) |
| **E3** Activity: Build and publish a week (UC-06, 07, 08, 12) | [activity_publish](mmd/behavior/activity_publish.mmd) |
| **E3** Activity: Request and decide time off (UC-02, UC-10) | [activity_timeoff](mmd/behavior/activity_timeoff.mmd) |
| **E3** State machine: SchedulePeriod | [state_period](mmd/behavior/state_period.mmd) |
| **E3** State machine: TimeOffRequest | [state_timeoff](mmd/behavior/state_timeoff.mmd) |
