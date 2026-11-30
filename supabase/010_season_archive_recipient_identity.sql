begin;

-- Preserve legitimate repeated record performances
-- by including the performance week in the
-- award recipient uniqueness index.

drop index if exists
  public.season_archive_unique_award_recipient;

create unique index
  season_archive_unique_award_recipient
on public.season_archive_award_recipients (
  archive_id,
  award_key,
  manager_key,
  lower(btrim(coalesce(player_name, ''))),
  coalesce(week, 0)
);

-- Week zero represents season-wide awards.
-- Actual performance weeks remain restricted
-- to weeks 1 through 18 by the existing schema.
--
-- Duplicate recipients for the same award,
-- manager, player and week remain prohibited.
--
-- No table permissions, publication settings,
-- existing records or RLS policies are changed.

commit;