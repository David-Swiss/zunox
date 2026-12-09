alter table public.rank_transactions drop constraint if exists rank_transactions_transaction_type_check;
alter table public.rank_transactions add constraint rank_transactions_transaction_type_check
  check (transaction_type = any (array['daily_reward','rank_purchase','admin_adjustment','shop_purchase','fish_sale','game_reward','quest']::text[]));
create index if not exists zunox_quests_created_by_idx on public.zunox_quests(created_by);
