-- Drop deprecated HanziHome Practice group schema objects:
-- 1. Learning Loop ("Hàng ôn tập"): public.hanzihome_learning_loop_items + 3 functions/trigger
-- 2. Memory Tips ("Nhắc nhanh"): public.hanzihome_memory_tips + trigger function
--
-- Note: public.hanzihome_practice_attempts is preserved because textbooks,
-- dictation, reader, and shadowing continue to write practice attempts there.

drop function if exists public.hanzihome_rate_learning_loop_item_as_server(
  uuid,
  text,
  text,
  integer
);

drop function if exists public.hanzihome_rate_learning_loop_item(
  text,
  text,
  integer
);

drop table if exists public.hanzihome_learning_loop_items cascade;

drop function if exists public.hanzihome_learning_loop_touch_updated_at();

drop table if exists public.hanzihome_memory_tips cascade;

drop function if exists public.set_hanzihome_memory_tips_updated_at();
