drop trigger if exists bazarika_auth_account_audit on auth.users;
create trigger bazarika_auth_account_audit
after insert or update of email, email_confirmed_at, phone_confirmed_at, last_sign_in_at, encrypted_password
on auth.users
for each row execute function private.audit_auth_account_event();