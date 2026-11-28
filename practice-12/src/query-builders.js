export const taskColumns = `
  id,
  title,
  completed,
  priority,
  category_id AS "categoryId"`;

// Экранирование специальных символов поиска
export function escapeLikePattern(value) {
  return value.replace(/[\\%_]/g, '\\$&');
}

// Формирование SELECT с фильтрами
export function buildListTasksQuery(filters) {
  const conditions = [];
  const values = [];

  // Фильтр по статусу
  if (filters.completed !== null && filters.completed !== undefined) {
    values.push(filters.completed);
    conditions.push(`completed = $${values.length}`);
  }

  // Фильтр по приоритету
  if (filters.priority !== null && filters.priority !== undefined) {
    values.push(filters.priority);
    conditions.push(`priority = $${values.length}`);
  }

  // Фильтр по категории
  if (filters.categoryId !== null && filters.categoryId !== undefined) {
    values.push(filters.categoryId);
    conditions.push(`category_id = $${values.length}`);
  }

  // Поиск по названию
  if (filters.q) {
    values.push(`%${escapeLikePattern(filters.q)}%`);
    conditions.push(`title ILIKE $${values.length} ESCAPE '\\'`);
  }

  let text = `SELECT ${taskColumns} FROM public.tasks`;

  // Добавляем условия, если есть фильтры
  if (conditions.length > 0) {
    text += ` WHERE ${conditions.join(' AND ')}`;
  }

  text += ' ORDER BY id';

  return { text, values };
}

// Формирование UPDATE для частичного изменения
export function buildUpdateTaskQuery(id, changes) {
  const fields = [
    ['title', 'title'],
    ['completed', 'completed'],
    ['priority', 'priority'],
    ['categoryId', 'category_id']
  ];

  const assignments = [];
  const values = [];

  // Проверка неизвестных полей
  for (const key of Object.keys(changes)) {
    if (!fields.some(([field]) => field === key)) {
      throw new Error('Недопустимое поле: ' + key);
    }
  }

  // Добавляем только переданные поля
  for (const [field, column] of fields) {
    if (Object.hasOwn(changes, field)) {
      values.push(changes[field]);
      assignments.push(`${column} = $${values.length}`);
    }
  }

  // Проверка пустого изменения
  if (assignments.length === 0) {
    throw new Error('Нет полей для обновления.');
  }

  // Идентификатор добавляется последним
  values.push(id);

  const text = `UPDATE public.tasks
    SET ${assignments.join(', ')}
    WHERE id = $${values.length}
    RETURNING ${taskColumns}`;

  return { text, values };
}