import { ApiError } from './errors.js';

export function validateTaskInput(
  value,
  { partial = false, categoryIds }
) {
  const details = Object.create(null);
  const result = {};

  // Проверка типа тела запроса
  if (
    value === null ||
    typeof value !== 'object' ||
    Array.isArray(value)
  ) {
    throw new ApiError(
      400,
      'VALIDATION_ERROR',
      'Данные не прошли проверку.',
      { body: 'Ожидается JSON-объект.' }
    );
  }

  // Разрешённые поля для POST и PATCH
  const allowedFields = partial
    ? ['title', 'priority', 'categoryId', 'completed']
    : ['title', 'priority', 'categoryId'];

  // Проверка неизвестных полей
  for (const key of Object.keys(value)) {
    if (!allowedFields.includes(key)) {
      details[key] = 'Недопустимое поле.';
    }
  }

  // Проверка пустого PATCH
  if (partial && Object.keys(value).length === 0) {
    details.body = 'Необходимо передать хотя бы одно поле.';
  }

  // Проверка названия
  if (!partial || Object.hasOwn(value, 'title')) {
    if (
      typeof value.title !== 'string' ||
      value.title.trim().length === 0 ||
      value.title.trim().length > 100
    ) {
      details.title = 'Название должно содержать от 1 до 100 символов.';
    } else {
      result.title = value.title.trim();
    }
  }

  // Проверка приоритета
  if (!partial || Object.hasOwn(value, 'priority')) {
    if (!['low', 'medium', 'high'].includes(value.priority)) {
      details.priority = 'Недопустимый приоритет.';
    } else {
      result.priority = value.priority;
    }
  }

  // Проверка категории
  if (!partial || Object.hasOwn(value, 'categoryId')) {
    if (
      !Number.isSafeInteger(value.categoryId) ||
      value.categoryId <= 0 ||
      !categoryIds.has(value.categoryId)
    ) {
      details.categoryId = 'Неизвестная или некорректная категория.';
    } else {
      result.categoryId = value.categoryId;
    }
  }

  // Проверка статуса при PATCH
  if (partial && Object.hasOwn(value, 'completed')) {
    if (typeof value.completed !== 'boolean') {
      details.completed = 'Статус должен быть boolean.';
    } else {
      result.completed = value.completed;
    }
  }

  // Если обнаружены ошибки, отклоняем запрос
  if (Object.keys(details).length > 0) {
    throw new ApiError(
      400,
      'VALIDATION_ERROR',
      'Данные не прошли проверку.',
      details
    );
  }

  // Возвращаем проверенные данные
  return result;
}