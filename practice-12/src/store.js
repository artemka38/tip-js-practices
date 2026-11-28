import {
  buildListTasksQuery,
  buildUpdateTaskQuery,
  taskColumns
} from './query-builders.js';

const noFilters = {
  completed: null,
  priority: null,
  categoryId: null,
  q: ''
};

export function createPostgresStore(pool) {
  if (!pool || typeof pool.query !== 'function') {
    throw new TypeError('Требуется пул PostgreSQL.');
  }

  return {
    // Проверка подключения к базе
    async ping() {
      const result = await pool.query('SELECT 1 AS ok');
      return result.rows[0]?.ok === 1;
    },

    // Получение списка категорий
    async listCategories() {
      const result = await pool.query(
        'SELECT id, name FROM public.categories ORDER BY id'
      );

      return result.rows;
    },

    // Получение списка задач с фильтрами
    async listTasks(filters = noFilters) {
      const query = buildListTasksQuery(filters);
      const result = await pool.query(query);

      return result.rows;
    },

    // Получение задачи по id
    async getTask(id) {
      const result = await pool.query(
        `SELECT ${taskColumns}
         FROM public.tasks
         WHERE id = $1`,
        [id]
      );

      return result.rows[0] ?? null;
    },

    // Создание новой задачи
    async createTask(value) {
      const result = await pool.query(
        `INSERT INTO public.tasks (title, priority, category_id)
         VALUES ($1, $2, $3)
         RETURNING ${taskColumns}`,
        [value.title, value.priority, value.categoryId]
      );

      return result.rows[0];
    },

    // Частичное обновление задачи
    async updateTask(id, changes) {
      const query = buildUpdateTaskQuery(id, changes);
      const result = await pool.query(query);

      return result.rows[0] ?? null;
    },

    // Удаление задачи
    async deleteTask(id) {
      const result = await pool.query(
        'DELETE FROM public.tasks WHERE id = $1',
        [id]
      );

      return result.rowCount === 1;
    },

    // Восстановление исходного набора данных
    async reset() {
      const client = await pool.connect();

      try {
        // Начало транзакции
        await client.query('BEGIN');

        // Удаление текущих данных
        await client.query('DELETE FROM public.tasks');
        await client.query('DELETE FROM public.categories');

        // Восстановление категорий
        await client.query(`
          INSERT INTO public.categories (id, name) VALUES
          (1, 'Учёба'),
          (2, 'Проект'),
          (3, 'Организация')
        `);

        // Восстановление задач
        await client.query(`
          INSERT INTO public.tasks
          (id, title, completed, priority, category_id)
          VALUES
          (1, 'Изучить функции', true, 'medium', 1),
          (4, 'Подготовить модель задач', false, 'high', 2),
          (7, 'Проверить методы массивов', false, 'low', 1),
          (10, 'Оформить README', true, 'medium', 3),
          (13, 'Разобрать Promise', false, 'high', 1),
          (16, 'Проверить учебный API', true, 'high', 2),
          (19, 'Описать контракт запросов', false, 'medium', 3),
          (22, 'Подготовить демонстрацию', false, 'low', 2),
          (25, 'Исправить обработку ошибок', true, 'high', 2),
          (28, 'Добавить фильтры API', false, 'medium', 2),
          (31, 'Сверить отчёт', true, 'low', 3),
          (34, 'Провести рефакторинг клиента', false, 'high', 2)
        `);

        // Синхронизация последовательности категорий
        await client.query(`
          SELECT setval(
            pg_get_serial_sequence('public.categories', 'id'),
            (SELECT max(id) FROM public.categories),
            true
          )
        `);

        // Синхронизация последовательности задач
        await client.query(`
          SELECT setval(
            pg_get_serial_sequence('public.tasks', 'id'),
            (SELECT max(id) FROM public.tasks),
            true
          )
        `);

        // Подтверждение изменений
        await client.query('COMMIT');

        return { reset: true, total: 12 };

      } catch (error) {
        // Отмена изменений при ошибке
        await client.query('ROLLBACK');
        throw error;

      } finally {
        // Возвращение соединения в пул
        client.release();
      }
    },
  };
}