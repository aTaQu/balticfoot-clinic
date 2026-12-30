# Booking platform for two podiatry clinics

One codebase runs two live clinic websites in Lithuania: online booking, an admin for the
clinic's staff, and the public site around them. The interface is in Lithuanian.

|  | [podologija-siauliai.lt](https://www.podologija-siauliai.lt) | [podotorium.lt](https://www.podotorium.lt) |
| --- | --- | --- |
| Clinic | Baltic Foot, Šiauliai | PODOTORIUM, Vilnius |
| Bookable times | Closed by default: only the windows the owner publishes | Open by default: each specialist's weekly schedule, minus time off |
| Only here | Patient reviews per specialist | Gift vouchers, client directory, SMS reminders |

Both clinics confirm bookings in the admin, edit their own services, prices and blog, and send
email notifications. Admin roles separate running the clinic from editing content.

**Stack:** Next.js 16 (App Router), React 19, TypeScript in strict mode, Payload CMS 3 inside the
same Next.js app, PostgreSQL, CSS Modules, React Email with Brevo for email and SMS, Vitest.
Deployed on Railway from one Dockerfile, with a separate service and database per clinic.

## Three decisions worth reading

**One variable decides which clinic this is.** `CLINIC_PROFILE` is read once at boot and picks a
complete, typed profile from [`src/lib/profile.ts`](src/lib/profile.ts). Collections, admin menu,
seed data and booking rules all follow from it. It is not a database setting, so nobody can switch
a clinic's behaviour by a wrong click in the admin, and an unknown value stops the boot.
[Why](docs/DECISIONS.md#vilnius-second-instance--clinic-profile-mechanism-wayfinder-map-14-ticket-15--decided-2026-12-08)

**Two availability models share one slot computer.** The clinics work in opposite ways, but they
differ only in how a day's open windows are found. Cutting those windows into free slots is one
function, `computeDaySlots` in [`src/lib/availability.ts`](src/lib/availability.ts). The second
clinic could be added without touching how the first one, already live, computes its slots.
[Why](docs/DECISIONS.md#vilnius-second-instance--two-mode-availability-engine-wayfinder-map-14-ticket-16--decided-2026-12-08)

**Voucher numbers are allocated under a Postgres lock.** Two people ordering at the same moment
must not get the same number. Retrying after a clash doesn't work here, because the failed insert
aborts the whole transaction, so the create hook takes an advisory lock first. A test creates six
vouchers at once.
[Why](docs/DECISIONS.md#g1-62--gift-voucher-register-dovanų-kuponai--implemented-2026-12-22)

## Run it

With Docker, as the Šiauliai clinic:

```sh
cp .env.example .env   # then fill in SEED_VENETA_PASSWORD and SEED_LINA_PASSWORD
docker compose up --build
```

The site is on <http://localhost:3000> and the admin on <http://localhost:3000/admin>. The first
start creates the logins listed in [`src/lib/seeds/siauliai.ts`](src/lib/seeds/siauliai.ts) with
the passwords you set. The booking calendar stays empty until you publish a window under
*Darbo laikai* in the admin. The reviews page has no specialists here, because their photos need
the S3 storage that this setup leaves out.

To develop, open the repo in its [dev container](.devcontainer/devcontainer.json), which installs
Node and PostgreSQL 16 and sets the variables:

```sh
npm run dev
npx tsc --noEmit
npm test                                                     # as Šiauliai
createdb -h localhost -U postgres podologija_vilnius_test    # once
npm run test:vilnius                                         # as Vilnius
```

There are two test runs because the profile is fixed at boot, so one process can only be one
clinic. The integration tests run against a real PostgreSQL database.

Keep `BREVO_API_KEY` unset on your machine: the seed data has the clinics' real addresses, and
without the key no email or SMS goes out.

## How it was built

I build this with [Claude Code](https://claude.com/claude-code), and most commits are co-written
with it; they carry a `Co-Authored-By` line. What keeps that under control is in the repo:

- [`CLAUDE.md`](CLAUDE.md): what the agent reads first, and the rules it works under.
- [`CONTEXT.md`](CONTEXT.md): the glossary. Each clinic term has one meaning and one name.
- [`plans/`](plans/): the first build, cut into phases with acceptance criteria. Later features are
  planned in [GitHub issues](https://github.com/aTaQu/balticfoot-clinic/issues?q=is%3Aissue).
- [`docs/DECISIONS.md`](docs/DECISIONS.md): what was chosen, what was rejected and why.
- [`.claude/commands/`](.claude/commands/): the steps for closing a phase and reviewing a pull
  request. Nothing merges until I approve it.
- Tests next to the code they cover.

The same way of working, as a template for new projects:
[agentic-workflow-template](https://github.com/aTaQu/agentic-workflow-template).

Built by Deividas Margis, [github.com/aTaQu](https://github.com/aTaQu).
