-- Hitlists (part 1 of 2): notification types for task completion and
-- assignment. Kept separate from hitlists.sql because a new enum value cannot
-- be used inside the transaction that adds it, and the task trigger in the
-- next migration inserts rows of these types.

alter type public.notification_type add value if not exists 'task_completed';
alter type public.notification_type add value if not exists 'task_assigned';
