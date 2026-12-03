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
        'Electronics',
        'Like New',
      ],
      [
        aaravId,
        'Arduino Uno Starter Kit + Breadboard',
        'Includes Arduino Uno R3, jumper wires, ultrasonic sensor, LEDs, and resistors for embedded labs.',
        'Lab & Study',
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
        'Magnetic bits for laptop upgrades, specs repair, and electronics tinkering.',
        'Tools',
        'Like New',
      ],
      [
        priyaId,
        'Wacom One Drawing Tablet',
        'Compact pen tablet with USB-C cable for digital notes, diagrams, and UI design.',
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
        'Philips Garment Steamer',
        'Handheld clothes steamer—heats up in 30 seconds, ideal before placement interviews and presentations.',
        'Appliances',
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
        'Yamaha F280 Acoustic Guitar',
        'Tuned steel-string acoustic guitar with padded gig bag and capo.',
        'Musical Instruments',
        'Good',
      ],
      [
        kabirId,
        'Quechua 2-Person Camping Tent',
        'Waterproof dome tent, easy 10-minute setup for weekend treks and astronomy club nights.',
        'Outdoors',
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
      insertedItemIds[6], // Priya's Philips Garment Steamer
      aaravId,
      '2026-12-05',
      '2026-12-06',
      'Have a campus placement interview tomorrow morning—will return right after!',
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
