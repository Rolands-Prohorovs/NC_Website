import { TIERS } from '../lib/daily';
import { fmt, pageUrl, type PageId } from '../lib/pages';
import { useDaily } from '../lib/progress';
import type { City, ProgressCopy } from '../lib/schema';

type Props = {
  city: City;
  lang: string;
  /** Strings from progress.json `daily`; `title` and `desc` can be overridden per page. */
  copy: ProgressCopy['daily'];
  title?: string;
  desc?: string;
  xpLabel: string;
  /** Must be unique on the page: it labels the section. */
  headingId: string;
  /** The page this is on: logging in from the login line comes back here. */
  page: PageId;
};

/**
 * Today's daily tasks as a tickable list (Progress page and Home). Both use the same store, so
 * a tick on one page shows on the other.
 *
 * Today's tasks are only known in the browser (see `useDaily`), so the server renders
 * placeholder rows of the same height and the real tasks replace them without moving the page.
 *
 * Logged out, the tasks are shown without checkboxes and a line asks to log in: ticking a
 * daily task needs an account (DECISIONS.md D17). A day offers one set of three (D22); once the
 * user has done a task from every set, a "you've done them all" line replaces the list.
 */
export default function DailyTasks({ city, lang, copy, title, desc, xpLabel, headingId, page }: Props) {
  const daily = useDaily(city, lang);
  const loc = { city: city.id, lang, languages: city.languages };
  const loginUrl = `${pageUrl(loc, 'login')}?next=${encodeURIComponent(pageUrl(loc, page))}`;

  // Nothing in the pool (a city without daily tasks).
  if (daily.status === 'ready' && daily.total === 0 && !daily.finished) return null;

  return (
    <section
      className="task-group daily"
      aria-labelledby={headingId}
      aria-busy={daily.status === 'loading'}
    >
      <div className="group-head">
        <h2 id={headingId}>{title ?? copy.title}</h2>
        {daily.status === 'ready' && !daily.finished && (
          <span className="group-count">
            {fmt(copy.done, { done: daily.doneCount, total: daily.total })}
          </span>
        )}
      </div>
      <p className="block-hint">{desc ?? copy.desc}</p>

      {daily.status === 'error' && (
        <p className="daily-status" role="status">
          {copy.error}
        </p>
      )}

      {daily.status === 'loading' && (
        <div className="tasks">
          <p className="sr-only" role="status">
            {copy.loading}
          </p>
          {TIERS.map((_, i) => (
            <div key={i} className="task task-skeleton" aria-hidden="true" />
          ))}
        </div>
      )}

      {daily.status === 'ready' && daily.finished && (
        <p className="daily-status" role="status">
          {copy.finished}
        </p>
      )}

      {daily.status === 'ready' && !daily.finished && (
        <div className="tasks">
          {daily.tasks.map((task) => {
            const content = (
              <>
                <span className="task-text">
                  <strong>{task.label}</strong>
                  {task.hint && <small>{task.hint}</small>}
                </span>
                <span className="task-xp">
                  +{task.xp} {xpLabel}
                </span>
              </>
            );
            return daily.locked ? (
              <div key={task.id} className="task task-locked">
                <span className="box" aria-hidden="true" />
                {content}
              </div>
            ) : (
              <label key={task.id} className="task">
                <input
                  type="checkbox"
                  checked={daily.done.has(task.id)}
                  onChange={() => daily.toggle(task.id)}
                />
                <span className="box" aria-hidden="true" />
                {content}
              </label>
            );
          })}
        </div>
      )}

      {daily.status === 'ready' && daily.locked && (
        <p className="daily-login">
          {copy.loginPrompt} <a href={loginUrl}>{copy.loginCta}</a>
        </p>
      )}
    </section>
  );
}
