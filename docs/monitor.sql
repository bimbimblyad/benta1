\echo '=== live connections (your app + psql) ==='
select datname as db,
       coalesce(application_name,'(none)') as app,
       state,
       count(*) as conns,
       max(now() - state_change) as longest_in_state
from pg_stat_activity
where pid <> pg_backend_pid()
  and datname is not null          -- hides Postgres background workers
group by 1,2,3
order by conns desc;

\echo '=== every connection to ebentau, newest query ==='
select pid,
       usename as db_user,
       coalesce(application_name,'(none)') as app,
       client_addr as client,
       state,
       now() - state_change as idle_or_active_for,
       left(regexp_replace(coalesce(query,''), '\s+', ' ', 'g'), 70) as last_query
from pg_stat_activity
where datname = 'ebentau'
order by state_change;

\echo '=== currently running queries > 1s ==='
select pid,
       now() - query_start as duration,
       state,
       left(regexp_replace(query, '\s+', ' ', 'g'), 80) as query
from pg_stat_activity
where state = 'active'
  and pid <> pg_backend_pid()
  and now() - query_start > interval '1 second';

\echo '=== database size ==='
select pg_size_pretty(pg_database_size('ebentau')) as ebentau_size;

\echo '=== top 10 tables by size ==='
select relname as table,
       n_live_tup as rows,
       pg_size_pretty(pg_total_relation_size(relid)) as total_size
from pg_stat_user_tables
order by pg_total_relation_size(relid) desc
limit 10;

\echo '=== cache hit ratio (want > 0.99) ==='
select round(sum(blks_hit)::numeric / nullif(sum(blks_hit + blks_read), 0), 4) as cache_hit_ratio,
       sum(xact_commit) as commits,
       sum(xact_rollback) as rollbacks
from pg_stat_database
where datname = 'ebentau';

\echo '=== blocked / waiting queries ==='
select pid, wait_event_type, wait_event, state, left(query, 60) as query
from pg_stat_activity
where wait_event_type is not null
  and pid <> pg_backend_pid();
