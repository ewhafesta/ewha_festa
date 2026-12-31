-- Retire public buddy lounge actions. Preserve historical posts for moderation.
begin;
revoke execute on function public.festa_lounge_create_guest(text,text[],text,text,text,text,timestamptz,int,text,boolean,uuid),
 public.festa_lounge_list_guest(int,boolean,uuid),
 public.festa_lounge_join_guest(uuid,boolean,uuid),
 public.festa_lounge_close_guest(uuid,uuid) from public,anon,authenticated;
revoke execute on function public.festa_community_create(text,text[],text,text,text,text,timestamptz,int,text,boolean),
 public.festa_community_list(text,int,boolean),
 public.festa_community_join(uuid,boolean),
 public.festa_community_close(uuid) from public,anon,authenticated;
commit;
