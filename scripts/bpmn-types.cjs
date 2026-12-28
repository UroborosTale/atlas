'use strict';

// The SVG and BPMN XML use the same classification. Classify the activity
// before the actor: a call or a gateway can also sit in a person's lane.
const flowTypes = new Map([
  ['start', 'startEvent'],
  ['end', 'endEvent'],
  ['decision', 'exclusiveGateway'],
  ['merge', 'exclusiveGateway'],
  ['call', 'callActivity'],
  ['portal', 'link'] // Reader shortcut between sheets of the same process.
]);

const users = new Set(['Оператор', 'Администратор', 'Пользователь', 'Оператор ПК 9']);

// Only named software components with automated work in the catalogue.
// Shared responsibilities, hardware, UI surfaces, and external participants
// don't by themselves establish whether a service performs the task.
const services = new Set([
  'systemd', 'Оркестратор фермы', 'Рабочий парсера', 'Фоновый сканер',
  'Модуль поиска турниров', 'Модуль хранения парсера', 'Telegram-бот фермы',
  'Сборщик стеков', 'Процессы OCR', 'Поток записи', 'Модуль экспорта',
  'Модуль рейтинга', 'Модель Glicko-2', 'Сервер рейтинга',
  'Модуль запуска локальной БД', 'Модуль авторизации', 'Сервер маркетов',
  'API маркетов', 'Модуль синхронизации', 'Модель вероятностей',
  'Биржа', 'Маркет-мейкер', 'Стратегия котирования', 'Торговые боты',
  'Симулятор турнира', 'Симулятор', 'Модуль данных стресс-теста',
  'Модуль серийных прогонов', 'Движок стресс-теста', 'Генератор отчётов'
]);

function element({id, type, role}) {
  if (flowTypes.has(type)) return flowTypes.get(type);
  if (type !== 'action') throw new Error('Unknown BPMN node type ' + type + ' at ' + id);
  // The Poly failover specification (21.4) explicitly assigns the manual
  // switch to the owner. Subsequent entry on PC 9 is a separate user task.
  if (role === 'Владелец' && id === 'switch') return 'manualTask';
  if (users.has(role)) return 'userTask';
  if (services.has(role)) return 'serviceTask';
  return 'task';
}

const laneName = role => role === 'Управление потоком' ? 'Логика процесса' : role;
module.exports = {element, laneName};
