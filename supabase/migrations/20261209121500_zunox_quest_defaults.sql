insert into public.zunox_quests(title,description,audience,quest_type,period_type,target,reward_coins,active,sort_order)
select v.title,v.description,v.audience,v.quest_type,v.period_type,v.target,v.reward_coins,true,v.sort_order
from (values
  ('Erster Run','Spiele heute eine Runde in einem beliebigen ZUNOX-Spiel.','players','play_sessions','daily',1,100,10),
  ('Noch eine Runde','Sammle heute drei Spielrunden in ZUNOX.','players','play_sessions','daily',3,200,20),
  ('Entdecker','Spiele heute zwei verschiedene ZUNOX-Spiele.','players','unique_games','daily',2,250,30),
  ('Ticket-Scout','Bearbeite heute drei Community-Tickets.','team','staff_tickets','daily',3,0,10),
  ('Community-Wächter','Führe heute eine Moderationsaktion regelkonform aus.','team','staff_moderation','daily',1,0,20)
) as v(title,description,audience,quest_type,period_type,target,reward_coins,sort_order)
where not exists(select 1 from public.zunox_quests q where q.title=v.title and q.audience=v.audience);
