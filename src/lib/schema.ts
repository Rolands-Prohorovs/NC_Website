/**
 * Shape of every content file in src/content/. Objects are strict, so a typo'd or
 * misplaced key fails the build with the file and field name instead of silently
 * disappearing. Types for components are inferred from these schemas.
 */
import { z } from 'astro/zod';
import { TIERS } from './daily';
import { PAGES } from './pages';

const link = z.strictObject({ label: z.string(), url: z.url() });
// A link to another page of the same city and language, optionally to one topic on it (its `id`).
const pageLink = z.strictObject({
  label: z.string(),
  page: z.enum(PAGES),
  topic: z.string().optional(),
});

const tierNumbers = {
  easy: z.number().int().min(0),
  medium: z.number().int().min(0),
  hard: z.number().int().min(0),
};

// src/content/<city>/city.json
export const citySchema = z.strictObject({
  name: z.string(),
  languages: z.array(z.string()).min(1),
  // `xp` is the XP every user starts with (0).
  stats: z.strictObject({ xp: z.number() }),
  // To-do list: only things nearly every newcomer has to do (DECISIONS.md D15). Done once.
  tasks: z.array(z.strictObject({ id: z.string(), group: z.string(), xp: z.number() })),
  // Daily tasks (DECISIONS.md D22): the XP of each tier. The pool of sets is in daily.json.
  daily: z.strictObject({
    xp: z.strictObject(tierNumbers),
    // DEPRECATED (D22): the frontend ignores it. Only backend/src/content.ts still reads it,
    // until the backend shows sets; remove it then.
    perDay: z.strictObject(tierNumbers),
  }),
});

// src/content/<city>/daily.json — the pool of daily tasks: id, tier and set (DECISIONS.md D22).
// A set is three tasks, one of each tier; a day offers one set. Texts are per language in
// <lang>/daily.json. Written by scripts/import-daily.mjs, or by hand.
export const dailyPoolSchema = z
  .strictObject({
    tasks: z.array(
      z.strictObject({
        id: z.string().regex(/^[a-z0-9-]+$/),
        tier: z.enum(TIERS),
        set: z.number().int().min(1),
      })
    ),
  })
  .refine((p) => new Set(p.tasks.map((t) => t.id)).size === p.tasks.length, {
    message: 'daily task ids must be unique',
  })
  .refine((p) => new Set(p.tasks.map((t) => `${t.set}:${t.tier}`)).size === p.tasks.length, {
    message: 'a daily task set has two tasks of the same tier (each set: one easy, one medium, one hard)',
  });

// src/content/<city>/<lang>/site.json — strings used on every page
export const siteSchema = z.strictObject({
  club: z.string(),
  // Accessible name of the header logo link, which goes to the site's home page.
  homeLink: z.string(),
  xp: z.string(),
  ui: z.strictObject({
    nav: z.strictObject({
      home: z.string(),
      progress: z.string(),
      students: z.string(),
      living: z.string(),
      meet: z.string(),
    }),
    openMenu: z.string(),
    closeMenu: z.string(),
    language: z.string(),
    city: z.string(),
    // `streakDays` takes {n}; `streakStart` is shown instead while the streak is 0.
    streakDays: z.string(),
    streakStart: z.string(),
    jumpTo: z.string(),
    sources: z.string(),
    officialSource: z.string(),
    need: z.string(),
    cost: z.string(),
    time: z.string(),
    // Account control in the header. `loggedInAs` takes {nickname}.
    account: z.strictObject({
      login: z.string(),
      register: z.string(),
      logout: z.string(),
      menu: z.string(),
      loggedInAs: z.string(),
    }),
  }),
  // Search engines and link previews: <meta name="description"> of each page that is indexed
  // (login and register are not). About 150 characters at most, or search results cut it.
  meta: z.strictObject({
    description: z.strictObject({
      home: z.string(),
      progress: z.string(),
      students: z.string(),
      living: z.string(),
      meet: z.string(),
    }),
  }),
  // The 404 page (src/pages/404.astro). It is one page for the whole site, so it shows the
  // default language and a line in each other language.
  notFound: z.strictObject({ title: z.string(), text: z.string(), cta: z.string() }),
});

const start = z.strictObject({
  title: z.string(),
  desc: z.string(),
  cta: z.string(),
  page: z.enum(PAGES),
  hash: z.string().optional(),
});

const card = z.strictObject({ title: z.string(), desc: z.string(), icon: z.string(), tone: z.string() });

// src/content/<city>/<lang>/home.json
export const homeSchema = z.strictObject({
  welcome: z.string(),
  tagline: z.string(),
  subtitle: z.string(),
  // Emergency line in the Home hero: "{label} {call}" as plain text (deliberately not a tel:
  // link, so nobody calls by accident) and a link to the emergency topic (`page` + `topic`).
  emergency: z.strictObject({
    label: z.string(),
    call: z.string(),
    more: z.string(),
    page: z.enum(PAGES),
    topic: z.string(),
  }),
  // The dashboard at the top of Home: stats row, today's daily tasks, the to-do list card.
  // Tile labels and task texts come from progress.json; these are Home's own strings.
  dashboard: z.strictObject({
    // Accessible name of the stats row.
    statsLabel: z.string(),
    // XP tile at 0 XP, instead of progress.json `xpHint`.
    xpEmpty: z.string(),
    dailyTitle: z.string(),
    dailyDesc: z.string(),
    todoTitle: z.string(),
    // Line above the next task: nothing ticked yet / some ticked. `todoAllDone` replaces both.
    todoEmpty: z.string(),
    todoNext: z.string(),
    todoAllDone: z.string(),
    todoCta: z.string(),
  }),
  whereTitle: z.string(),
  whereHint: z.string(),
  stages: z.array(
    z.strictObject({ id: z.string(), icon: z.string(), title: z.string(), desc: z.string() })
  ),
  startTitle: z.string(),
  // Keyed by stage id; "none" is shown before a stage is picked.
  starts: z
    .record(z.string(), start)
    .refine((s) => 'none' in s, { message: 'starts needs a "none" entry' }),
  exploreTitle: z.string(),
  pages: z.strictObject({
    progress: card,
    students: card,
    living: card,
    meet: card,
  }),
});

const taskCopy = z.strictObject({ label: z.string(), hint: z.string() });

// src/content/<city>/<lang>/progress.json
export const progressSchema = z.strictObject({
  title: z.string(),
  subtitle: z.string(),
  xpLabel: z.string(),
  // Under the XP total: where XP comes from. There are no levels (DECISIONS.md D19).
  xpHint: z.string(),
  streakLabel: z.string(),
  streakHint: z.string(),
  tasksLabel: z.string(),
  tasksDone: z.string(),
  // Daily tasks section; `done` is the counter, e.g. "{done}/{total} today". `loading` and
  // `error` show while today's tasks are fetched after the page has loaded. `loginPrompt` +
  // `loginCta` (a link) show when logged out: ticking needs an account (DECISIONS.md D17).
  // `finished` replaces the list once the user has done a task from every set (D22).
  daily: z.strictObject({
    title: z.string(),
    desc: z.string(),
    done: z.string(),
    loading: z.string(),
    error: z.string(),
    finished: z.string(),
    loginPrompt: z.string(),
    loginCta: z.string(),
  }),
  // Heading of the to-do list, above the groups.
  todo: z.strictObject({ title: z.string(), desc: z.string() }),
  // Group order here is the order shown on the page.
  groups: z.record(z.string(), z.strictObject({ title: z.string(), desc: z.string() })),
  tasks: z.record(z.string(), taskCopy),
  // League table. `rank` takes {n} (screen readers); the login line shows when logged out.
  league: z.strictObject({
    title: z.string(),
    desc: z.string(),
    you: z.string(),
    rank: z.string(),
    loginPrompt: z.string(),
    loginCta: z.string(),
    empty: z.string(),
  }),
});

// src/content/<city>/<lang>/daily.json — text of every daily task in the pool, keyed by id
export const dailyCopySchema = z.record(z.string(), taskCopy);

// Short format (ROADMAP.md "Content format"): the answer in one sentence, then a few
// numbered steps or bulleted facts, plus optional chips. Shared by topics and sub-sections.
const short = {
  summary: z.string().optional(),
  steps: z.array(z.string()).min(1).max(5).optional(),
  facts: z.array(z.string()).min(1).max(5).optional(),
  need: z.array(z.string()).optional(),
  cost: z.string().optional(),
  time: z.string().optional(),
  // Words or phrases with their meaning (useful phrases, sauna words, labels on bins): the
  // term is shown in bold next to its meaning.
  terms: z
    .array(z.strictObject({ term: z.string(), meaning: z.string() }))
    .min(1)
    .optional(),
  // Longer text, only where it really helps. Blank lines ("\n\n") split it into paragraphs.
  body: z.string().optional(),
  links: z.array(z.union([link, pageLink])).optional(),
};

const notStepsAndFacts = (t: { steps?: unknown; facts?: unknown }) => !(t.steps && t.facts);
const stepsOrFacts = { message: 'use steps or facts, not both' };

const topicSection = z
  .strictObject({ label: z.string(), ...short })
  .refine(notStepsAndFacts, stepsOrFacts)
  .refine((s) => s.summary || s.body || s.terms, {
    message: 'a sub-section needs a summary, body or terms',
  });

const topic = z
  .strictObject({
    // Anchor for links from other pages ({ page, topic }); lowercase letters, digits and dashes.
    id: z
      .string()
      .regex(/^[a-z0-9-]+$/)
      .optional(),
    label: z.string(),
    ...short,
    sections: z.array(topicSection).optional(),
    // Official page the facts come from. When it was last confirmed is logged in SOURCES.md only.
    source: link.optional(),
  })
  .refine(notStepsAndFacts, stepsOrFacts)
  // Every short-format topic needs an official source (DECISIONS.md D10).
  .refine((t) => !t.summary || t.source, { message: 'a topic with a summary needs a source' })
  // No empty placeholders: a topic that isn't written yet stays out of the file.
  .refine((t) => t.summary || t.body || t.terms || t.sections?.length, {
    message: 'a topic needs a summary, body, terms or sections',
  });

// src/content/<city>/<lang>/{students,living,meet}.json
export const infoSchema = z.strictObject({
  title: z.string(),
  subtitle: z.string(),
  sections: z.array(
    z.strictObject({
      id: z.string(),
      title: z.string(),
      intro: z.string().optional(),
      topics: z.array(topic),
    })
  ),
  sources: z.array(link).optional(),
});

const authPage = z.strictObject({
  title: z.string(),
  subtitle: z.string(),
  submit: z.string(),
  // Button text while the request is in flight.
  busy: z.string(),
  // "No account yet?" + link to the other form.
  switchPrompt: z.string(),
  switchLink: z.string(),
});

// src/content/<city>/<lang>/auth.json — login and register pages (one island each)
export const authSchema = z.strictObject({
  nickname: z.string(),
  password: z.string(),
  // Rules shown under the fields on the register page only.
  nicknameHint: z.string(),
  passwordHint: z.string(),
  showPassword: z.string(),
  hidePassword: z.string(),
  // Shown instead of the form when already logged in; {nickname}.
  loggedIn: z.string(),
  continue: z.string(),
  errors: z.strictObject({
    // Stable API codes (API.md "Accounts"), plus `network` when there is no answer.
    nickname_taken: z.string(),
    invalid_nickname: z.string(),
    weak_password: z.string(),
    wrong_credentials: z.string(),
    too_many_attempts: z.string(),
    not_logged_in: z.string(),
    network: z.string(),
    // Client-side checks only.
    nicknameRequired: z.string(),
    passwordRequired: z.string(),
    passwordTooLong: z.string(),
  }),
  // Forgotten password (DECISIONS.md D-open-5, undecided): one line on the login page.
  login: authPage.extend({ forgot: z.string() }),
  register: authPage,
});

export type CityData = z.infer<typeof citySchema>;
export type City = CityData & { id: string };
export type CityLink = { id: string; name: string };
export type Task = CityData['tasks'][number];
export type SiteCopy = z.infer<typeof siteSchema>;
export type HomeCopy = z.infer<typeof homeSchema>;
export type ProgressCopy = z.infer<typeof progressSchema>;
export type InfoCopy = z.infer<typeof infoSchema>;
export type AuthCopy = z.infer<typeof authSchema>;
/** What one auth page island gets: the shared strings plus its own page's. */
export type AuthPageCopy = Omit<AuthCopy, 'login' | 'register'> & {
  page: AuthCopy['register'] & { forgot?: string };
};
export type TopicLink = z.infer<typeof link> | z.infer<typeof pageLink>;
export type ShortContent = z.infer<z.ZodObject<typeof short>>;
