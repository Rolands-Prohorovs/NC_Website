-- Daily sets (D22) and the new badge rule (D20, D22). API.md "Daily sets" and "Progress".

-- Which set each user was shown on which day. Written on the user's first GET /daily of a
-- (Helsinki) day, so later calls that day return the same set. A set counts as done when a
-- task was completed on a day it was shown: ticking is only allowed for today's set, so
-- daily_done + daily_shown tell which sets are done without storing the set twice.
create table daily_shown (
  user_id    bigint  not null references users (id) on delete cascade,
  city       text    not null,
  day        date    not null,          -- calendar day in Europe/Helsinki
  set_number integer not null check (set_number >= 1),
  primary key (user_id, city, day)
);

-- The badge no longer belongs to the to-do list: it needs all to-do tasks and a task from
-- every daily set. Badges given under the old rule (to-do list only) don't meet the new one.
alter table todo_badge rename to badge;
delete from badge;
