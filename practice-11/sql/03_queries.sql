-- Q1. Все задачи с названием категории
SELECT t.id, t.title, t.completed, t.priority,
       t.category_id, c.name AS category_name
FROM public.tasks t
JOIN public.categories c ON t.category_id = c.id
ORDER BY t.id;


-- Q2. Невыполненные задачи высокого приоритета категории 2
SELECT id, title, completed, priority, category_id
FROM public.tasks
WHERE completed = false
    AND priority = 'high'
    AND category_id = 2
ORDER BY id;


-- Q3. Поиск названия без учёта регистра
SELECT id, title, completed, priority, category_id
FROM public.tasks
WHERE title ILIKE '%ПРОВЕР%'
ORDER BY id;


-- Q4. Количество задач в каждой категории
SELECT c.id, c.name, count(t.id) AS task_count
FROM public.categories c
LEFT JOIN public.tasks t ON c.id = t.category_id
GROUP BY c.id, c.name
ORDER BY c.id;


-- Q5. Количество выполненных и невыполненных задач
SELECT c.id, c.name,
       count(t.id) FILTER (WHERE t.completed = true) AS completed_count,
       count(t.id) FILTER (WHERE t.completed = false) AS incomplete_count
FROM public.categories c
LEFT JOIN public.tasks t ON c.id = t.category_id
GROUP BY c.id, c.name
ORDER BY c.id;


-- Q6. Категории, содержащие не менее четырёх задач
SELECT c.id, c.name, count(t.id) AS task_count
FROM public.categories c
LEFT JOIN public.tasks t ON c.id = t.category_id
GROUP BY c.id, c.name
HAVING count(t.id) >= 4
ORDER BY c.id;


-- Q7. Задача с id 4 и именами полей API
SELECT id, title, completed, priority,
       category_id AS "categoryId"
FROM public.tasks
WHERE id = 4
ORDER BY id;