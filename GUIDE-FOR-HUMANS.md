# The Plyaz-stack skills, explained like you are five

A plain-English tour of the six "build" skills (silva-platform, silva-adapter, silva-cms,
silva-storage, silva-payments, silva-notify), the forge generator, and how they fit together.
No jargon without a translation. Read top to bottom once and you will get the whole thing.

---

## The one big idea (read this first)

Imagine a restaurant.

- The **kitchen** is where all the real cooking happens. One kitchen. Everything goes through it.
- The **waiters** just carry plates back and forth. They do not cook. They are thin.
- The kitchen uses **suppliers** for ingredients: a fish guy, a veg guy, a wine guy. If the
  fish guy gets too expensive, you swap him for another fish guy and the kitchen does not change.

That is the entire philosophy:

> **All the real logic lives in one place (the "core" SDK, the kitchen). Your apps are thin
> waiters. Every outside service (database, payments, email, CMS) is a swappable supplier you
> reach through one counter, never directly.**

Why people care:
- **Swap a supplier in one move.** Changing from Stripe to another payment processor is a
  one-line config change, not a month of surgery.
- **Test with the lights off.** You can run your whole test suite without a real payment
  processor or real email server, because each supplier has a fake stand-in ("mock").
- **No mess leaks.** No app file ever imports the Stripe SDK or the database driver directly,
  so vendor weirdness stays trapped in one spot.

Everything below is just tools that make this restaurant easy to build.

---

## The pieces, one analogy each

### silva-platform = the building's frame, wiring, and plumbing
**What it is:** the starter skeleton for a brand new project. It gives you the kitchen (the
core SDK), the empty waiter stations (thin Next.js + NestJS apps), and the house rules.

**Analogy:** when you build a house you do not start by choosing curtains. You pour the
foundation, frame the walls, run the electrical and plumbing. silva-platform is that. The
rooms (features) come later and snap into the wiring that is already there.

**Inside it you get, ready to use and tested:**
- A **Core** object: your one counter. `Core.storage`, `Core.payments`, `Core.get('users')`.
- A **BaseDomainService**: a template every feature inherits, so "create / read / update /
  delete" already works and you only write the special rules.
- Errors, config (env vars), and a logger that auto-hides passwords. Boring plumbing you never
  want to rewrite.

**When you use it:** day one of any new product. "I am starting from scratch."

---

### forge = the cookie cutter (or a 3D printer for features)
**What it is:** a tiny command-line tool that stamps out a new feature in the exact same shape
every time, so feature #50 looks like feature #1.

**Analogy:** instead of hand-rolling each cookie (and making them all slightly wrong), you
press a cookie cutter. Same shape, every time, in one second.

**Examples:**
```bash
forge feature campaign
# stamps out: the data type, the logic service, validation, an API controller,
# a frontend hook, and a test. A whole vertical slice of an app feature.

forge adapter sanity --for cms
# stamps out a new supplier ("Sanity") for an existing counter ("cms"),
# including a test that proves it follows the rules.
```

**Why it matters:** consistency. New devs (or future you) never have to guess "where does this
go". The cutter already knows.

---

### silva-adapter = the universal travel plug
**What it is:** the kit that makes any outside service swappable. It is the "counter" pattern
plus three safety features.

**Analogy:** you travel to Japan, the UK, the US. Different sockets everywhere. You carry ONE
universal adapter and plug into any wall. Your laptop never knows or cares which country it is
in. silva-adapter is that universal plug for software vendors.

**The three safety features (in human terms):**
- **Circuit breaker:** if a supplier stops answering the phone, stop calling them for a bit
  instead of letting every order hang. Like a fuse that trips so the whole house does not burn.
- **Instrumentation:** a clipboard that quietly logs how long every call took, for dashboards.
- **Versioning:** lets you change the shape of a response later without breaking old callers.
  Like adding a new menu without reprinting everyone's existing order.

**When you use it:** any time you connect to something you do not own and might want to swap:
a database, an AI provider, a search engine, anything.

---

### silva-cms = a whiteboard your non-coder teammates can edit
**What it is:** lets editors (marketing, content people) change website text, blog posts, and
landing pages without touching code or asking a developer, while your app stays decoupled from
whichever CMS tool you picked (Strapi by default).

**Analogy:** a whiteboard on the office wall. Anyone can rewrite what is on it. The building
(your app) does not get rebuilt every time someone updates the whiteboard. Your app just reads
the whiteboard whenever it loads a page.

**Includes a clever bit, the upload provider:** when an editor uploads an image in the CMS, the
file does NOT get stuck in the CMS vendor's storage. It gets quietly redirected into YOUR
storage (silva-storage), so all your files live in one place you control.

**And the block-renderer:** the CMS stores a page as a list of "blocks" (a heading, a
paragraph, an image, a custom "campaign card"). The block-renderer turns that list into an
actual web page. Think of LEGO instructions: the blocks are the bricks, the renderer is the
instruction booklet that assembles them into the finished model. You can invent custom bricks
(a live "campaign card" that pulls real data) and the renderer knows how to place them.

**When you use it:** "the marketing team keeps asking me to change wording on the site."

---

### silva-storage = the filing cabinet
**What it is:** where uploaded files live (images, PDFs, documents), behind one counter, so you
can swap between Supabase, Cloudflare R2, or Amazon S3 without changing app code.

**Analogy:** a filing cabinet. You hand it a document, it files it and gives you a ticket. Some
documents are public (a poster anyone can see), some are private (a contract that needs a
time-limited "signed" link to open). The cabinet handles both.

**When you use it:** "users upload profile photos / we generate invoices / editors add images."

---

### silva-payments = the cash register
**What it is:** taking money (checkout, refunds, subscriptions) behind one counter, Stripe by
default, swappable.

**Analogy:** a cash register with two non-negotiable rules baked in:
1. **No double charging.** If the customer's card machine hiccups and the request gets sent
   twice, the register is smart enough to charge once. (This is called "idempotency". The fancy
   word just means "doing it twice is the same as doing it once".)
2. **You cannot refund more than they paid.** The register physically refuses.

**When you use it:** "we need to take payments / sell subscriptions."

---

### silva-notify = the post office
**What it is:** sending emails, texts, and push notifications behind one counter, SendGrid by
default, swappable.

**Analogy:** the post office. You hand it a letter ("welcome email to Ian"), it delivers it.
The fake version for tests keeps every letter in a visible outbox, so your tests can check
"did we actually send the welcome email?" without spamming real inboxes.

**When you use it:** "send a confirmation email / an OTP code / a receipt."

---

## How they all click together (a little story)

You want to build a new product, "FanClub". Here is the order you would reach for things:

1. **silva-platform** lays the foundation. You now have a kitchen and empty waiter stations.
2. **forge feature membership** stamps out your first real feature (memberships) in the right
   shape. You fill in the specific rules. Repeat for `forge feature event`, `forge feature post`.
3. You need to take money, so you turn on **silva-payments**. Now `Core.payments.createCheckout(...)`
   just works. Stripe today, swappable tomorrow.
4. You need to email receipts, so you turn on **silva-notify**. `Core.notifications.sendEmail(...)`.
5. Members upload avatars, so you turn on **silva-storage**. `Core.storage.put(...)`.
6. Marketing wants to edit the homepage themselves, so you turn on **silva-cms**. They edit in
   Strapi, your app reads it, the block-renderer paints the page.
7. Under the hood, every one of those (payments, notify, storage, cms) is built on the same
   **silva-adapter** universal-plug pattern, which is why each is swappable and testable.

Notice you never wrote "connect to Stripe" spaghetti in a button handler. You reached the
counter. That is the whole trick.

---

## Real use cases

**"A client wants a blog they can edit themselves."**
Turn on silva-cms with Strapi. Editors get an admin panel. Your site reads posts over HTTP. The
block-renderer paints them. Images they upload land in your own storage via the upload provider.
You wrote almost no glue code.

**"I'm starting a SaaS this weekend."**
silva-platform for the skeleton. `forge feature` for each thing (projects, teams, invites).
silva-payments for subscriptions, silva-notify for the welcome + receipt emails. You have a
real, testable backend by Sunday.

**"We're on SendGrid but switching to Postmark."**
Write one new adapter (copy the SendGrid template, change the API calls). Flip
`NOTIFY_PROVIDER=postmark`. Done. No feature code changes. Your tests still pass because they
run against the fake outbox, not a live server.

**"Our checkout sometimes double-charges on flaky wifi."**
That bug is impossible with silva-payments, because the idempotency key makes a repeated
request return the same charge instead of a new one.

---

## The golden rules, in plain English

1. **Define things once.** Types and shapes live in one shared place, never copy-pasted around.
2. **Apps are dumb on purpose.** Pages and buttons call the counter and show the result. No
   business logic, no direct vendor calls in the UI.
3. **Never import a supplier directly in app code.** Always go through the counter
   (`Core.payments`, not `import Stripe`).
4. **Every supplier has a fake twin (mock)** so tests run offline.
5. **Money is always in the smallest unit** (pence, cents), never decimals, to avoid rounding bugs.
6. **Webhooks that fail verification throw an error,** they never quietly pass. A bad signature
   is a slammed door, not a shrug.

---

## How to actually use this

```bash
# the standard way, works in any agent that reads SKILL.md, no clone needed
npx skills add I-N-SILVA/silva-skills --skill silva-platform,silva-adapter,silva-cms

# or from a clone. Project-scoped by default, --global is opt-in on purpose:
# every global skill costs tokens in EVERY session whether it fires or not.
node ~/silva-skills/install.mjs add silva-platform silva-adapter silva-cms
node ~/silva-skills/install.mjs add --profile build   # the whole Plyaz-stack lane
node ~/silva-skills/install.mjs cost                  # what you are already paying

# then, in a project, scaffold features
node cli/forge.mjs feature membership            # full feature
node cli/forge.mjs adapter postmark --for notifications   # a new supplier

# prove a kit works (each ships its own tests)
cd platform-kit && npx tsx --test test/*.test.ts
```

Or just talk to Claude Code in plain English: "start a new project", "add a CMS to this app",
"integrate Stripe", "let me swap email providers". The right skill triggers itself.

---

## FAQ

**Do I have to use all six?** No. They stack but each stands alone. Want only a CMS on an
existing app? Use silva-cms. The others are there when you need them.

**Is this only for the Plyaz app?** No. It is the Plyaz architecture extracted into reusable
parts. The `@yourorg/*` names are placeholders you rename to your project.

**What is a "mock" again?** A fake stand-in for a real service that behaves correctly but does
nothing dangerous. The payment mock "charges" without touching a real card. The email mock
"sends" into a list you can inspect. They let tests run fast, free, and offline.

**What is an "adapter"?** The piece of code that translates between your clean counter and one
specific vendor's messy API. One adapter per vendor. Swap the adapter, swap the vendor.

**Where does my real code go?** Inside a domain service (made by `forge feature`). That is the
one place you write the actual rules of your product.

---

## The rest of the registry (the other 23, one line each)

This guide is about the Plyaz-stack build skills. The registry has more. Grouped by what you
are actually trying to do, in plain English.

### I have an idea and I need to think straight
| Skill | In one line |
|---|---|
| `silva-grill` | Interrogates a half-formed idea until it is sharp, then writes the spec. |
| `silva-radar` | Goes and reads what people actually say about a topic right now, for free. |
| `silva-frontendmaster` | Decides what the thing should look like, then builds the design system. |

### I am building
| Skill | In one line |
|---|---|
| `silva-arch` | Finds the messiest, most-edited part of the code and cleans exactly that. |
| `silva-cli` | Lets an app call an AI model using your subscriptions instead of paying per token. |
| `silva-gram` | Pulls a client's Instagram photos into their site as real, self-hosted files. |
| `silva-spotify` | Same idea for a musician's Spotify tracks. |
| `silva-motion` | Turns one still image into a gently moving background video for a homepage. |
| `silva-demo` | Turns something you built into a polished demo video. |

### I am making a phone app
| Skill | In one line |
|---|---|
| `silva-android` | The whole pipeline: idea to an Android app running on a simulated phone. |
| `silva-android-scaffold` | Builds the empty-but-working app skeleton so it compiles first try. |
| `silva-android-design` | Picks the colours, type and icons, and generates the artwork. |
| `silva-android-run` | Boots the fake phone, installs the app, takes pictures of every screen. |
| `silva-mobbin` | Looks at how real, shipped apps solved this screen, and copies the good parts. |

### I need to be sure it works
| Skill | In one line |
|---|---|
| `silva-tdd` | Makes you write the test FIRST and watch it fail, so it is a real test. |
| `silva-debug` | Stops you guessing at a bug. Reproduce it, prove the cause, then fix it. |
| `silva-qa` | Opens a real browser and clicks everything like an annoying user would. |
| `silva-cso` | Checks nobody can steal data, see another customer's stuff, or pay the wrong price. |

### I am shipping it
| Skill | In one line |
|---|---|
| `silva-ship` | Checks everything, deploys, looks at the live site, and writes down how to undo it. |
| `silva-post` | Puts something on social media, and asks you first. Always. |

### Keeping the machine healthy
| Skill | In one line |
|---|---|
| `silva-lean` | Tells you which skills are secretly slowing every session down, and which never get used. |
| `silva-handoff` | Writes down where you got to, so tomorrow's session is not starting cold. |
| `silva-skillsmith` | Turns something you just built into a new reusable skill, and keeps this list honest. |

### The two rules worth knowing

**Install per project, not globally.** Every skill you install globally costs a little bit of
the AI's memory in *every* conversation, forever, whether you use it or not. There is a hard
budget. Go past it and skills quietly stop working, with no error. `node install.mjs cost`
tells you where you stand.

**"Verified" means somebody actually ran it.** In `registry.json` each skill has a
`lastVerified` date. If it says nothing, it means untested, not broken. It is recorded honestly
rather than assumed, because a registry that claims everything works is a registry you cannot
trust.
