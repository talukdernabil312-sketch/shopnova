-- The public RPC is an invoker wrapper; the private implementation validates auth.uid() and the current Auth session.
grant execute on function private.bazarika_record_device_session_v2(text,text,text,text,text,text) to authenticated;
