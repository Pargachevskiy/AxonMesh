import { ION_COLORS, STRUCTURE_COLORS } from '../ui/palette';

export type ProbeEntityId =
  | 'soma1'
  | 'myelin'
  | 'ranvier_node'
  | 'mitochondria'
  | 'ca_channels'
  | 'vesicles'
  | 'reuptake_pump'
  | 'ampa_receptor'
  | 'nmda_receptor'
  | 'dendrite2'
  | 'soma2'
  | 'third_axon'
  | 'caffeine_blocker';

export interface ProbeEntityInfo {
  readonly id: ProbeEntityId;
  readonly title: string;
  readonly roleTag: string;
  readonly color: string;
  readonly whatItDoes: string;
  readonly whyItMatters: string;
  readonly relatedMetric: string;
}

export const PROBE_ENTITIES: Readonly<Record<ProbeEntityId, ProbeEntityInfo>> = {
  soma1: {
    id: 'soma1',
    title: 'Сома Нейрона 1 (тело клетки)',
    roleTag: 'Генератор импульса',
    color: STRUCTURE_COLORS.neuron1Emissive,
    whatItDoes:
      'Суммирует все входящие сигналы с дендритов. Если суммарный заряд достигает порога −55 mV, аксонный холмик запускает потенциал действия (+40 mV).',
    whyItMatters:
      'Работает по правилу «всё или ничего»: слабый шум отсекается, а надпороговый сигнал идёт дальше без затухания.',
    relatedMetric: 'Голубая кривая Vm1 на осциллографе',
  },
  myelin: {
    id: 'myelin',
    title: 'Миелиновая оболочка',
    roleTag: 'Электроизоляция аксона',
    color: STRUCTURE_COLORS.neuron1Myelin,
    whatItDoes:
      'Многослойная липидная изоляция вокруг аксона, которая не даёт ионному току утекать наружу через мембрану.',
    whyItMatters:
      'Ускоряет проведение сигнала с ~1 м/с до 120 м/с за счёт «прыжков» между перехватами Ранвье и экономит АТФ.',
    relatedMetric: 'Скорость прохождения спайка по Аксону 1',
  },
  ranvier_node: {
    id: 'ranvier_node',
    title: 'Перехват Ранвье (каналы Na⁺/K⁺)',
    roleTag: 'Усилитель импульса',
    color: ION_COLORS.na,
    whatItDoes:
      'Открытый участок мембраны между муфтами миелина, плотно усеянный потенциал-зависимыми каналами Na⁺ и K⁺.',
    whyItMatters:
      'В каждом перехвате импульс «перезаряжается» до полных +40 mV — как ретранслятор на длинной линии связи.',
    relatedMetric: 'Восходящий фронт спайка Vm1 (−55 → +40 mV)',
  },
  mitochondria: {
    id: 'mitochondria',
    title: 'Митохондрия в терминали',
    roleTag: 'Электростанция (АТФ)',
    color: STRUCTURE_COLORS.mitochondriaEmissive,
    whatItDoes:
      'Производит молекулы АТФ прямо внутри синаптической бляшки для работы ионных насосов и перезарядки везикул.',
    whyItMatters:
      'Активный синапс расходует огромный объём энергии; побочный продукт расхода АТФ — аденозин, создающий чувство усталости.',
    relatedMetric: 'Устойчивость выброса везикул при серии импульсов',
  },
  ca_channels: {
    id: 'ca_channels',
    title: 'Кальциевые каналы (Ca²⁺)',
    roleTag: 'Электрика → Химия',
    color: ION_COLORS.ca,
    whatItDoes:
      'Открываются в момент прихода спайка в терминаль и впускают ионы Ca²⁺ из внеклеточной среды внутрь бляшки.',
    whyItMatters:
      'Кальций — это буквальный механический «спусковой крючок» для белков SNARE, заставляющий везикулы слиться с мембраной.',
    relatedMetric: 'Пик концентрации Ca²⁺ перед выбросом медиатора',
  },
  vesicles: {
    id: 'vesicles',
    title: 'Синаптические везикулы',
    roleTag: 'Контейнеры с медиатором',
    color: STRUCTURE_COLORS.vesicle,
    whatItDoes:
      'Микроскопические липидные пузырьки, каждый из которых хранит ~5 000 молекул нейромедиатора до прихода Ca²⁺.',
    whyItMatters:
      'Обеспечивают квантовый, дозированный выброс медиатора в щель и защищают его от преждевременного распада.',
    relatedMetric: 'Фоновая кривая «Медиатор в щели (%)» на осциллографе',
  },
  reuptake_pump: {
    id: 'reuptake_pump',
    title: 'Насос обратного захвата (Reuptake)',
    roleTag: 'Сброс сигнала',
    color: STRUCTURE_COLORS.reuptakeEmissive,
    whatItDoes:
      'Белок-транспортёр на пресинаптической мембране (EAAT / DAT / SERT), который активно откачивает медиатор из щели обратно в терминаль.',
    whyItMatters:
      'Без быстрого сброса рецепторы залипли бы в состоянии «ВКЛ», а нейрон потерял бы способность различать частые импульсы.',
    relatedMetric: 'Спад кривой «Медиатор в щели» к 0%',
  },
  ampa_receptor: {
    id: 'ampa_receptor',
    title: 'AMPA-рецептор (или GABAₐ при торможении)',
    roleTag: 'Быстрый клапан «замок-ключ»',
    color: STRUCTURE_COLORS.ampaEmissive,
    whatItDoes:
      'Ионотропный рецептор: при связывании глутамата мгновенно открывает пору для входа Na⁺ (возбуждение). При ГАМК работают хлорные каналы Cl⁻ (торможение).',
    whyItMatters:
      'Переводит химический сигнал обратно в электрический ток Нейрона 2 за 1–2 миллисекунды.',
    relatedMetric: 'Зелёная кривая Vm2 (EPSP вверх / IPSP вниз)',
  },
  nmda_receptor: {
    id: 'nmda_receptor',
    title: 'NMDA-рецептор с пробкой Mg²⁺',
    roleTag: 'Детектор совпадений (Память)',
    color: STRUCTURE_COLORS.nmdaEmissive,
    whatItDoes:
      'В покое его канал заткнут ионом магния (Mg²⁺). Пробка вылетает только при одновременном приходе медиатора и сильной деполяризации Нейрона 2.',
    whyItMatters:
      'Открытый NMDA впускает Ca²⁺, запуская встраивание новых AMPA-рецепторов — так физически усиливается связь (LTP / обучение).',
    relatedMetric: 'Усиление отклика Vm2 (особенно в режиме Дофамин)',
  },
  dendrite2: {
    id: 'dendrite2',
    title: 'Дендрит Нейрона 2 (без миелина)',
    roleTag: 'Приёмная антенна',
    color: STRUCTURE_COLORS.neuron2Emissive,
    whatItDoes:
      'Проводит локальный постсинаптический потенциал (EPSP/IPSP) от шипика к телу Нейрона 2.',
    whyItMatters:
      'На дендритах нет миелина, потому что вся их поверхность должна быть открыта для приёма тысяч синаптических контактов.',
    relatedMetric: 'Зелёная волна Vm2 на осциллографе',
  },
  soma2: {
    id: 'soma2',
    title: 'Сома Нейрона 2',
    roleTag: 'Интегратор ответа',
    color: STRUCTURE_COLORS.neuron2Core,
    whatItDoes:
      'Принимает волну от дендрита и решает, преодолел ли суммарный заряд порог −55 mV для отправки спайка дальше в свой миелинизированный Аксон 2.',
    whyItMatters:
      'При глутамате и дофамине стреляет, при ГАМК уходит в −84 mV (молчит), при серотонине сглаживает отклик.',
    relatedMetric: 'Пик зелёной кривой Vm2 относительно линии −55 mV',
  },
  third_axon: {
    id: 'third_axon',
    title: '3-й модулирующий аксон',
    roleTag: 'Регулятор «громкости»',
    color: '#f43f5e',
    whatItDoes:
      'Выделяет медленные нейромодуляторы (дофамин, норадреналин, ацетилхолин, серотонин) в область синаптической щели.',
    whyItMatters:
      'Не передаёт «бит данных» напрямую, а меняет чувствительность, отношение сигнал/шум и режим обучения основного синапса.',
    relatedMetric: 'Сравнительные шкалы усиления и точности в Модуле 2',
  },
  caffeine_blocker: {
    id: 'caffeine_blocker',
    title: 'Рецептор A1/A2A и заглушка кофеина',
    roleTag: 'Рычаг усталости',
    color: STRUCTURE_COLORS.caffeineEmissive,
    whatItDoes:
      'Аденозин садится на A1/A2A и тормозит выброс везикул. Молекула кофеина имеет похожую форму и затыкает этот «замок», не запуская торможение.',
    whyItMatters:
      'Кофеин не создаёт энергию — он лишь временно скрывает накопленный аденозин, который продолжает копиться в щели.',
    relatedMetric: 'Скачок «Выброс в щель» с 25% до 100% при включении кофеина',
  },
};
