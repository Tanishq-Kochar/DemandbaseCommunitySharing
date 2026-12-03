const bcrypt = require('bcryptjs');
const { db, initSchema } = require('./database');

function seedIfEmpty() {
  initSchema();

  const userCount = db.prepare('SELECT COUNT(*) AS count FROM users').get().count;
  const itemCount = db.prepare('SELECT COUNT(*) AS count FROM items').get().count;

  if (userCount > 0 || itemCount > 0) {
    return { seeded: false, userCount, itemCount };
  }

  const passwordHash = bcrypt.hashSync('password123', 10);

  const runSeed = db.transaction(() => {
    const insertUser = db.prepare(`
      INSERT INTO users (name, email, password_hash, block_location, trust_score, completed_returns)
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    const aaravId = insertUser.run(
      'Aarav',
      'aarav@campus.edu',
      passwordHash,
      'Hostel Block A - 204',
      4.9,
      6
    ).lastInsertRowid;

    const priyaId = insertUser.run(
      'Priya',
      'priya@campus.edu',
      passwordHash,
      'Hostel Block B - 112',
      5.0,
      9
    ).lastInsertRowid;

    const kabirId = insertUser.run(
      'Kabir',
      'kabir@campus.edu',
      passwordHash,
      'Hostel Block C - 308',
      4.8,
      4
    ).lastInsertRowid;

    const insertItem = db.prepare(`
      INSERT INTO items (owner_id, title, description, category, condition, status)
      VALUES (?, ?, ?, ?, ?, 'available')
    `);

    const itemsData = [
      [
        aaravId,
        'Casio FX-991EX Scientific Calculator',
        'Non-programmable scientific calculator allowed in engineering exams. Fresh battery installed.',
        'Calculators',
        'Like New',
      ],
      [
        aaravId,
        'Digital Multimeter & Soldering Iron Kit',
        'Auto-ranging multimeter, 60W temperature-controlled soldering iron, and solder wire for ECE labs.',
        'Tools',
        'Good',
      ],
      [
        aaravId,
        'CLRS Introduction to Algorithms (3rd Ed.)',
        'Clean hardcover textbook with zero markings, great for DSA and placement prep.',
        'Books',
        'Good',
      ],
      [
        aaravId,
        'Bosch Precision Screwdriver Set (24-in-1)',
        'Magnetic S2 steel bits for laptop upgrades, specs repair, and electronics tinkering.',
        'Tools',
        'Like New',
      ],
      [
        priyaId,
        'Wacom One Drawing Tablet',
        'Compact pen tablet with pressure-sensitive stylus and USB-C cable for digital notes and diagrams.',
        'Electronics',
        'Like New',
      ],
      [
        priyaId,
        'Yonex Astrox Badminton Racquet (Pair)',
        'Two lightweight graphite racquets with a tube of feather shuttlecocks for evening court games.',
        'Sports',
        'Good',
      ],
      [
        priyaId,
        'TI-84 Plus CE Graphing Calculator',
        'Color display graphing calculator with USB charging cable—ideal for stats, control systems, and labs.',
        'Calculators',
        'Like New',
      ],
      [
        kabirId,
        'USB-C to HDMI 4K Presentation Adapter',
        'Plug-and-play multiport hub (HDMI + USB 3.0 + PD) for seminar room projectors.',
        'Electronics',
        'Like New',
      ],
      [
        kabirId,
        'Operating System Concepts (10th Ed.)',
        'Dinosaur book hardcover in great shape—essential reference for OS midterms and interviews.',
        'Books',
        'Good',
      ],
      [
        kabirId,
        'Nivia Storm Football + Hand Air Pump',
        'Size 5 all-weather turf football with needle and compact pump for hostel ground matches.',
        'Sports',
        'Good',
      ],
    ];

    const insertedItemIds = itemsData.map((item) => insertItem.run(...item).lastInsertRowid);

    // Seed 2 sample pending borrow requests so items remain 'available' while requests UI has realistic data
    const insertRequest = db.prepare(`
      INSERT INTO borrow_requests (item_id, borrower_id, start_date, end_date, note, status)
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    insertRequest.run(
      insertedItemIds[4], // Priya's Wacom One Drawing Tablet
      aaravId,
      '2026-12-05',
      '2026-12-07',
      'Need to sketch architecture diagrams for my system design presentation!',
      'pending'
    );

    insertRequest.run(
      insertedItemIds[0], // Aarav's Casio FX-991EX Calculator
      kabirId,
      '2026-12-07',
      '2026-12-09',
      'Need it for my numerical methods quiz on Monday.',
      'pending'
    );
  });

  runSeed();

  const finalUsers = db.prepare('SELECT COUNT(*) AS count FROM users').get().count;
  const finalItems = db.prepare('SELECT COUNT(*) AS count FROM items').get().count;
  console.log(`[Seed] Seeded ${finalUsers} users, ${finalItems} items, and 2 sample borrow requests.`);
  return { seeded: true, userCount: finalUsers, itemCount: finalItems };
}

if (require.main === module) {
  const result = seedIfEmpty();
  if (!result.seeded) {
    console.log(`[Seed] Database already contains ${result.userCount} users and ${result.itemCount} items. Skipping.`);
  }
}

module.exports = { seedIfEmpty };
