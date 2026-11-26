# Supabase migrations

All **new** database changes for AURELIA go here.

Rules:

1. Every migration is a new, numbered, idempotent `.sql` file.
2. Use `create table if not exists`, `create or replace function`, `drop policy if exists` before `create policy`, and `alter table ... add column if not exists`.
3. Never drop existing tables or delete existing data in a migration.
4. Never put secrets, service_role keys or owner phone numbers in a migration.
5. Test each migration against the live project only after reading it in full.

`../aurelia_database.sql` is the historical reference schema and is not edited here. Legacy SQL lineages are preserved in the repository `_archive/` folder.
