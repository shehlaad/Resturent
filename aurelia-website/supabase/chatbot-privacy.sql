-- Chatbot privacy: add server-side token hash for conversation ownership checks.
-- Safe to re-run. Does not modify or touch any other table.

alter table public.chat_conversations
  add column if not exists access_token_hash text;

notify pgrst, 'reload schema';
