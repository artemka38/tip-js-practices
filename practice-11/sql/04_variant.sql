-- Вариант 1. Невыполненные задачи категории «Учёба»
SELECT t.id, t.title, t.completed, t.priority,
       t.category_id, c.name AS category_name
FROM public.tasks t
JOIN public.categories c ON t.category_id = c.id
WHERE t.completed = false
    AND c.name = 'Учёба'
ORDER BY t.id;