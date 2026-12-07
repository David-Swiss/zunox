-- ZUNOX ticket reward extension
-- Adds a one-time 50,000 coin reward when an Owner or Mod confirms a helpful ticket.
alter table public.feedback_reports
  add column if not exists rewarded_at timestamptz,
  add column if not exists rewarded_by uuid references auth.users(id);

create or replace function public.zunox_reward_feedback_report(
  p_report_id bigint,
  p_reviewer_id uuid
)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_report public.feedback_reports%rowtype;
  v_role text;
  v_balance bigint;
begin
  if p_reviewer_id is null then
    raise exception 'Ungültiger Moderator.';
  end if;

  if p_reviewer_id <> '882282c8-df8a-4015-b901-f5ac3f3353b1'::uuid then
    select role into v_role from public.staff_roles where user_id = p_reviewer_id;
    if v_role is distinct from 'mod' then
      raise exception 'Nur Owner oder Mods dürfen Tickets belohnen.';
    end if;
  end if;

  select * into v_report
  from public.feedback_reports
  where id = p_report_id
  for update;

  if not found then raise exception 'Ticket wurde nicht gefunden.'; end if;
  if v_report.rewarded_at is not null then
    raise exception 'Für dieses Ticket wurden bereits Coins vergeben.';
  end if;

  update public.player_rank_economy
  set coins = coins + 50000, updated_at = now()
  where user_id = v_report.user_id
  returning coins into v_balance;

  if not found then
    insert into public.player_rank_economy(user_id, coins)
    values (v_report.user_id, 50000)
    returning coins into v_balance;
  end if;

  insert into public.rank_transactions(user_id, transaction_type, coin_delta, note)
  values (v_report.user_id, 'admin_adjustment', 50000, 'Hilfreiches ZUNOX-Ticket #' || p_report_id);

  update public.feedback_reports
  set status = 'done', rewarded_at = now(), rewarded_by = p_reviewer_id
  where id = p_report_id;

  insert into public.admin_audit_log(admin_id, target_user_id, action, reason)
  values (p_reviewer_id, v_report.user_id, 'ticket-reward', 'Ticket #' || p_report_id || ' · +50.000 Coins');

  return jsonb_build_object('ok', true, 'report_id', p_report_id, 'user_id', v_report.user_id, 'coins', v_balance, 'reward', 50000);
end;
$$;

revoke all on function public.zunox_reward_feedback_report(bigint, uuid) from public, anon, authenticated;
grant execute on function public.zunox_reward_feedback_report(bigint, uuid) to service_role;
notify pgrst, 'reload schema';
