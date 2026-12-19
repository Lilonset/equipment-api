// Тестовые данные: npm run db:seed (повторный запуск безопасен)
import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const rounds = Number(process.env.BCRYPT_ROUNDS) || 10;

async function main() {
  const adminEmail = process.env.SEED_ADMIN_EMAIL || 'admin@example.com';
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || 'Admin12345';
  const userEmail = process.env.SEED_USER_EMAIL || 'user@example.com';
  const userPassword = process.env.SEED_USER_PASSWORD || 'User12345';

  // Пользователи
  const admin = await prisma.user.upsert({
    where: { email: adminEmail },
    update: {},
    create: { email: adminEmail, name: 'Администратор', role: 'admin', passwordHash: await bcrypt.hash(adminPassword, rounds) },
  });
  const user = await prisma.user.upsert({
    where: { email: userEmail },
    update: {},
    create: { email: userEmail, name: 'Сотрудник', role: 'user', passwordHash: await bcrypt.hash(userPassword, rounds) },
  });

  // Места размещения
  const locationNames = [
    ['Склад', 'Центральный склад, 1 этаж'],
    ['Кабинет 101', 'Компьютерный класс'],
    ['Кабинет 205', 'Лаборатория'],
    ['Серверная', 'Серверная комната, 2 этаж'],
    ['Сервисный центр', 'Внешний сервис, ремонт'],
  ];
  const locations = {};
  for (const [name, description] of locationNames) {
    locations[name] = await prisma.location.upsert({ where: { name }, update: {}, create: { name, description } });
  }

  // Оборудование (+ первичное размещение в истории)
  const items = [
    { name: 'Ноутбук Lenovo ThinkPad E15', inventoryNumber: 'INV-0001', serialNumber: 'PF3K1A2B', status: 'IN_USE', purchaseDate: '2024-09-01', place: 'Кабинет 101', owner: user },
    { name: 'Монитор Samsung 24"', inventoryNumber: 'INV-0002', serialNumber: 'SM24-77881', status: 'IN_USE', purchaseDate: '2023-03-15', place: 'Кабинет 101', owner: admin },
    { name: 'Проектор Epson EB-X49', inventoryNumber: 'INV-0003', serialNumber: 'EP-X49-0045', status: 'IN_STORAGE', purchaseDate: '2022-11-20', place: 'Склад', owner: admin },
    { name: 'Коммутатор Cisco SG350', inventoryNumber: 'INV-0004', serialNumber: 'CS350-9912', status: 'IN_USE', purchaseDate: '2024-01-10', place: 'Серверная', owner: admin },
    { name: 'Принтер HP LaserJet Pro', inventoryNumber: 'INV-0005', serialNumber: 'HP-LJ-3321', status: 'REPAIR', purchaseDate: '2021-06-05', place: 'Сервисный центр', owner: user },
    { name: 'Осциллограф Rigol DS1054Z', inventoryNumber: 'INV-0006', serialNumber: 'RG-1054-201', status: 'IN_USE', purchaseDate: '2023-09-12', place: 'Кабинет 205', owner: admin },
    { name: 'Системный блок Dell OptiPlex 3080', inventoryNumber: 'INV-0007', serialNumber: 'DL-3080-118', status: 'IN_USE', purchaseDate: '2023-02-20', place: 'Кабинет 101', owner: admin },
    { name: 'Клавиатура Logitech K120', inventoryNumber: 'INV-0008', serialNumber: 'LG-K120-5521', status: 'IN_USE', purchaseDate: '2023-02-20', place: 'Кабинет 101', owner: user },
    { name: 'Мышь Logitech M90', inventoryNumber: 'INV-0009', serialNumber: 'LG-M90-3307', status: 'IN_STORAGE', purchaseDate: '2022-05-14', place: 'Склад', owner: user },
    { name: 'Сервер HP ProLiant DL380', inventoryNumber: 'INV-0010', serialNumber: 'HP-DL380-7742', status: 'IN_USE', purchaseDate: '2022-08-30', place: 'Серверная', owner: admin },
    { name: 'ИБП APC Smart-UPS 1500', inventoryNumber: 'INV-0011', serialNumber: 'APC-1500-9034', status: 'IN_USE', purchaseDate: '2022-08-30', place: 'Серверная', owner: admin },
    { name: 'МФУ Canon i-SENSYS MF3010', inventoryNumber: 'INV-0012', serialNumber: 'CN-MF3010-266', status: 'REPAIR', purchaseDate: '2020-10-09', place: 'Сервисный центр', owner: user },
    { name: 'Маршрутизатор MikroTik hAP ac2', inventoryNumber: 'INV-0013', serialNumber: 'MT-AC2-4410', status: 'IN_STORAGE', purchaseDate: '2024-04-02', place: 'Склад', owner: admin },
    { name: 'Паяльная станция Lukey 702', inventoryNumber: 'INV-0014', serialNumber: 'LK-702-1185', status: 'IN_USE', purchaseDate: '2021-12-01', place: 'Кабинет 205', owner: user },
    { name: 'Старый монитор LG 17"', inventoryNumber: 'INV-0015', serialNumber: 'LG-17-0093', status: 'WRITTEN_OFF', purchaseDate: '2016-03-18', place: 'Склад', owner: admin },
  ];

  for (const item of items) {
    const exists = await prisma.equipment.findUnique({ where: { inventoryNumber: item.inventoryNumber } });
    if (exists) continue;
    await prisma.equipment.create({
      data: {
        name: item.name,
        inventoryNumber: item.inventoryNumber,
        serialNumber: item.serialNumber,
        status: item.status,
        purchaseDate: new Date(item.purchaseDate),
        locationId: locations[item.place].id,
        createdById: item.owner.id,
        movements: {
          create: { toLocationId: locations[item.place].id, movedById: item.owner.id, comment: 'Первичное размещение' },
        },
      },
    });
  }

  // Пример перемещения: проектор со склада в кабинет 205
  const projector = await prisma.equipment.findUnique({ where: { inventoryNumber: 'INV-0003' } });
  const moved = await prisma.movement.count({ where: { equipmentId: projector.id } });
  if (moved === 1) {
    await prisma.$transaction([
      prisma.equipment.update({ where: { id: projector.id }, data: { locationId: locations['Кабинет 205'].id, status: 'IN_USE' } }),
      prisma.movement.create({
        data: {
          equipmentId: projector.id,
          fromLocationId: locations['Склад'].id,
          toLocationId: locations['Кабинет 205'].id,
          movedById: admin.id,
          comment: 'Выдан для проведения лекций',
        },
      }),
    ]);
  }

  console.log('Seed выполнен.');
  console.log(`  admin: ${adminEmail}`);
  console.log(`  user:  ${userEmail}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
