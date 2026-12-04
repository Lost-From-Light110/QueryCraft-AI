import 'dotenv/config';
import dns from 'node:dns';
import { MongoClient } from 'mongodb';
import { maskMongoUri } from '../config/db.js';

if (process.env.DNS_SERVERS?.trim()) {
  dns.setServers(process.env.DNS_SERVERS.split(',').map((s) => s.trim()).filter(Boolean));
}

const SEED_URI =
  process.env.SEED_MONGODB_URI?.trim() ||
  process.env.MONGODB_URI?.trim() ||
  'mongodb://localhost:27017';
const SEED_DB_NAME = process.env.SEED_DB_NAME?.trim() || 'querycraft_sample';

function daysAgo(days) {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000);
}

async function seed() {
  const client = new MongoClient(SEED_URI, {
    connectTimeoutMS: 5000,
    serverSelectionTimeoutMS: 5000,
  });

  try {
    await client.connect();
    const db = client.db(SEED_DB_NAME);
    console.log(`[Seed] Connected to ${maskMongoUri(SEED_URI)} (db: ${SEED_DB_NAME})`);

    // Clear existing sample collections
    await Promise.all([
      db.collection('users').deleteMany({}),
      db.collection('orders').deleteMany({}),
      db.collection('products').deleteMany({}),
    ]);

    // 1. Seed Users
    const usersData = [
      { name: 'Aarav Sharma', email: 'aarav.sharma@example.com', age: 29, city: 'Bengaluru', registrationDate: daysAgo(3) },
      { name: 'Priya Patel', email: 'priya.patel@example.com', age: 34, city: 'Mumbai', registrationDate: daysAgo(12) },
      { name: 'Rohan Verma', email: 'rohan.verma@example.com', age: 22, city: 'Delhi', registrationDate: daysAgo(5) },
      { name: 'Sneha Iyer', email: 'sneha.iyer@example.com', age: 27, city: 'Bengaluru', registrationDate: daysAgo(20) },
      { name: 'Vikram Nair', email: 'vikram.nair@example.com', age: 41, city: 'Hyderabad', registrationDate: daysAgo(45) },
      { name: 'Ananya Gupta', email: 'ananya.gupta@example.com', age: 24, city: 'Mumbai', registrationDate: daysAgo(2) },
      { name: 'Kabir Mehta', email: 'kabir.mehta@example.com', age: 31, city: 'Pune', registrationDate: daysAgo(18) },
      { name: 'Meera Reddy', email: 'meera.reddy@example.com', age: 36, city: 'Hyderabad', registrationDate: daysAgo(60) },
      { name: 'Arjun Joshi', email: 'arjun.joshi@example.com', age: 26, city: 'Delhi', registrationDate: daysAgo(6) },
      { name: 'Divya Krishnan', email: 'divya.k@example.com', age: 30, city: 'Bengaluru', registrationDate: daysAgo(25) },
    ];

    const userInsert = await db.collection('users').insertMany(usersData);
    const userIds = Object.values(userInsert.insertedIds);

    // 2. Seed Products
    const productsData = [
      { name: 'Mechanical Keyboard Pro', category: 'Peripherals', price: 4500, stock: 24 },
      { name: '4K USB-C Monitor', category: 'Displays', price: 28000, stock: 6 },
      { name: 'Ergonomic Wireless Mouse', category: 'Peripherals', price: 2200, stock: 42 },
      { name: 'NVMe SSD 1TB', category: 'Storage', price: 6800, stock: 8 },
      { name: 'Noise Cancelling Headphones', category: 'Audio', price: 12500, stock: 15 },
      { name: 'Thunderbolt Dock', category: 'Accessories', price: 8900, stock: 4 },
      { name: 'Laptop Stand Aluminum', category: 'Accessories', price: 1800, stock: 55 },
      { name: 'Webcam 1080p HD', category: 'Peripherals', price: 3400, stock: 9 },
    ];

    await db.collection('products').insertMany(productsData);

    // 3. Seed Orders (referencing inserted userIds)
    const ordersData = [
      { userId: userIds[0], productName: '4K USB-C Monitor', amount: 28000, orderDate: daysAgo(1), status: 'delivered' },
      { userId: userIds[0], productName: 'Mechanical Keyboard Pro', amount: 4500, orderDate: daysAgo(2), status: 'delivered' },
      { userId: userIds[0], productName: 'Ergonomic Wireless Mouse', amount: 2200, orderDate: daysAgo(2), status: 'shipped' },
      { userId: userIds[0], productName: 'Laptop Stand Aluminum', amount: 1800, orderDate: daysAgo(3), status: 'processing' },
      { userId: userIds[1], productName: 'Noise Cancelling Headphones', amount: 12500, orderDate: daysAgo(4), status: 'delivered' },
      { userId: userIds[1], productName: 'NVMe SSD 1TB', amount: 6800, orderDate: daysAgo(8), status: 'delivered' },
      { userId: userIds[2], productName: 'Webcam 1080p HD', amount: 3400, orderDate: daysAgo(3), status: 'shipped' },
      { userId: userIds[3], productName: 'Thunderbolt Dock', amount: 8900, orderDate: daysAgo(7), status: 'delivered' },
      { userId: userIds[3], productName: 'Mechanical Keyboard Pro', amount: 4500, orderDate: daysAgo(10), status: 'delivered' },
      { userId: userIds[3], productName: 'NVMe SSD 1TB', amount: 6800, orderDate: daysAgo(14), status: 'delivered' },
      { userId: userIds[3], productName: 'Webcam 1080p HD', amount: 3400, orderDate: daysAgo(19), status: 'cancelled' },
      { userId: userIds[4], productName: '4K USB-C Monitor', amount: 28000, orderDate: daysAgo(22), status: 'delivered' },
      { userId: userIds[5], productName: 'Laptop Stand Aluminum', amount: 1800, orderDate: daysAgo(1), status: 'processing' },
      { userId: userIds[6], productName: 'Noise Cancelling Headphones', amount: 12500, orderDate: daysAgo(11), status: 'delivered' },
      { userId: userIds[7], productName: 'Ergonomic Wireless Mouse', amount: 2200, orderDate: daysAgo(35), status: 'delivered' },
      { userId: userIds[8], productName: 'Thunderbolt Dock', amount: 8900, orderDate: daysAgo(5), status: 'shipped' },
      { userId: userIds[9], productName: 'NVMe SSD 1TB', amount: 6800, orderDate: daysAgo(15), status: 'delivered' },
    ];

    await db.collection('orders').insertMany(ordersData);

    console.log(
      `[Seed] Inserted ${usersData.length} users, ${productsData.length} products, ${ordersData.length} orders into "${SEED_DB_NAME}".`
    );
  } catch (err) {
    console.error('[Seed] Failed:', err.message);
    process.exitCode = 1;
  } finally {
    await client.close().catch(() => {});
  }
}

seed();
