# Ideas: the parking place

Everything suggested that is **not** in the roadmap lives here, so good ideas are not lost and nobody is promised anything. Last updated 2026-11-23, first filled from the 2026-11-19 Rotary presentation (see `RCLI_FEEDBACK.pdf`).

How it works:
- Anyone can suggest an idea; Rolands adds it with the source and date.
- Status: **Planned** (it is in ROADMAP.md), **Parked** (maybe later), **Not now** (with the reason), **Ask** (needs an answer before we decide).
- An idea moves into ROADMAP.md only if it fits the time before the Dec 17 feature freeze (about 35 h) and the customer agrees. Decisions are logged in DECISIONS.md.

## Features and gamification

| Idea | From | Status | Note |
|---|---|---|---|
| 3 daily tasks: easy, medium, bold | Contact, 11-19 | Planned (built: D16, sets since D22) | |
| Say what points are for (levels, badges) | Poll, 11-19 | Planned | No levels (D19): XP ranks the league (D21) and counts towards nothing else; several badges since 12-10 (D24) |
| Names of the developers on the site | Poll, 11-19 | Planned | Footer, agreed with the customer 12-10 (D25) |
| Brighter accent colour (orange or another bright colour) | Poll x2, 11-19 | Planned | In the styling step; mixed signal (one form respondent liked the colours) |
| Safety hint on tasks involving strangers | Contact, 11-19 | Planned | Public place, no personal details |
| Check venue hours and costs before content goes live | Contact, 11-19 | Planned | Source logged in SOURCES.md (D10) |
| 7-day streak bonus XP | Contact, 11-19 | Parked | Backend rule (Timofei) |
| Variety badge: tasks from all four themes in one week | Contact, 11-19 | Parked | Tasks have no theme field yet (id + set + tier only). A candidate for the badge list (D24, D-open-7) |
| Universal and city-specific tasks | Contact, 11-19 | Parked | One city in v1. A pool can be copied to a new city with `import-daily.mjs --city` |
| Monthly "Rotary Moment": a club member meets a newcomer | Contact, 11-19 | Parked, **Ask** the club | Needs members to commit. Starts as a normal task "Visit an RCLI meeting" |
| Proof of a task by one-line reflection or optional photo | Contact, 11-19 | Not now | D6 minimal data; photos mean storage, moderation, GDPR. Ticking stays enough |
| Four seasons of one spot (photo each season) | Contact, 11-19 | Not now | Months-long quest, not a daily tick |
| Tips page, then user-submitted tips | Rolands, 11-05 | Parked | Step 1 is frontend only (tips in content JSON). Step 2 needs backend, accounts and moderation, plus EN/FI and GDPR |

## Daily task candidates

Source key: **C** = contact's list, **F** = Google Form, **P** = live poll. Tier is proposed from the contact's XP (10-15 easy, 20-25 medium, 30 hard) mapped onto D16 (5/10/15 XP). Flags: **S** = involves strangers, add safety hint; **V** = a place or cost to verify and log in SOURCES.md; **?** = unclear, ask who wrote it; **R** = reword so it works every time it is offered.

Overlaps to merge: Finnish words (C, F, P and the placeholder "Practise Finnish"), invite someone for a meal (P, placeholder), library (C, F), sauna and swimming (C, F), RCLI (P x2).

### Easy (5 XP)
| Task | From | Flags |
|---|---|---|
| Finnish in the wild: learn three words from signs and use one | C | |
| Learn some Finnish words today (merge with the line above) | F, P | |
| Swap a word: teach one word, learn one | C | S |
| Compliment mission: three sincere compliments, ideally in Finnish | C | S |
| Market hall treasure hunt: try a food you have never eaten | C | V |
| Public transport explorer: new bus route, get off at an unknown stop | C | V |
| Library quest: borrow something unexpected | C, F | V, R (card is a one-off) |
| Nature reset: 30 minutes outdoors, phone in pocket | C | V (Mukkula, Pesäkallio, Messilä) |
| Sort your waste the Finnish way | F | needs source (Salpakierto / lahti.fi) |
| Talk to a cashier in a local shop | P | S |
| Ask something at the bus stop | P | S |
| Greet your neighbours | P | S |
| Look at what is coming up in the RCLI calendar | P ("Check RCLI.fi") | R |

### Medium (10 XP)
| Task | From | Flags |
|---|---|---|
| Coffee roulette: invite someone from another country or programme for coffee | C | S |
| Ask a local for a secret spot, then visit it | C | S |
| Lake-to-ski-jump walk: Vesijärvi to the Salpausselkä ski jumps | C | V |
| Museum hop: one Lahti museum, find your favourite object | C | V (hours, price) |
| Sibelius Hall moment: learn one fact, share it | C | V |
| Decode a tradition: ask a Finn what vappu, juhannus or pikkujoulu means | C | S |
| Say it in Finnish: order coffee or lunch entirely in Finnish | C | |
| Random act of Lahti: one small helpful thing for someone | C | S |
| Swimming pool and sauna visit | F, C (Sauna stranger without the stranger part) | V (price, hours; Sports services source exists) |
| Visit the library or the harbour | F | V |
| Talk to someone with a dog | P | S |
| Play sähly | P | ?, V (where can newcomers join?) |
| Visit an RCLI meeting (no meeting day, see SOURCES.md) | P ("Come visit RCLI weekly meeting") | R, S |

### Hard (15 XP)
| Task | From | Flags |
|---|---|---|
| Sauna stranger: public sauna, talk to someone, ask for their favourite Finnish word | C | S, V |
| Join a club taster: one session of a club you never tried (sports, choir, board games, Rotary...) | C | S, V |
| Volunteer snapshot: a clean-up, charity shop shift or Rotary activity | C | S, V |
| Newcomer buddy: show someone who arrived later one practical thing | C | S |
| Invite 2 Finns for dinner | P | S, R |

### Not as daily tasks
| Task | From | Why |
|---|---|---|
| Get a Moveo membership | P | One-time. Already in Students: Sports |
| Find your club in Kortteliliiga | P | ? unclear what it is; one-time, may fit Meet people content instead |
| Go play Pipolätkä | P | ? unclear |
| Be a dogsitter | P | Too big for a day; part of "talk to someone with a dog" |
| Four seasons of one spot | C | See above |

## Website name

**Decided 2026-12-10 (D23, customer meeting):** the site is called **Townie**, domain www.townie.fi. The list below is kept as a record of the vote.

Still open (D-open-6). Process proposed by the contact: members suggest for 1 week, a top 5 is picked, students rate it. Checks before any vote: domain (.fi, .com, .app), PRH trademark register, say it aloud (a Finn and a non-native speaker), meaning in other languages, clashes with existing relocation apps. **None done yet.**

- **Contact (city-neutral, 10):** Landed, Kickstart City, Sidequest, Hello Neighbour, Rooted, Townie, Wayfinder, Moveln (spelling as in the source), Homestretch, Arrive & Thrive. His top picks: Landed, Sidequest, Wayfinder; personal favourite Arrive & Thrive.
- **Live poll (6, Lahti-specific; "piste" is Finnish for "dot"):** welcometolahti.fi, newtolahti.fi, New in Lahti, Welcoming Lahti, New students SOS, Lost and found.
- **Form (1):** WhatNow.Lahti.fi. Not usable as written: lahti.fi is the City's domain, so a subdomain needs the City's permission.
- **Note:** Townie may not be understood by everyone (contact's own remark).
