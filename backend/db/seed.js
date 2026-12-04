const bcrypt = require('bcryptjs');
const { db, initSchema } = require('./database');

function formatLocalIso(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addDaysFromToday(offsetDays) {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + offsetDays);
  return formatLocalIso(d);
}

// Compute upcoming Sunday so Sun–Wed and Tue–Fri overlapping demo requests are always clean
function nextSundayOffset() {
  const todayDow = new Date().getDay(); // 0 = Sun .. 6 = Sat
  return todayDow === 0 ? 7 : 7 - todayDow;
}

function seedIfEmpty() {
  initSchema();

  const userCount = db.prepare('SELECT COUNT(*) AS count FROM users').get().count;
  const itemCount = db.prepare('SELECT COUNT(*) AS count FROM items').get().count;

  if (userCount > 0 || itemCount > 0) {
    return { seeded: false, userCount, itemCount };
  }

  const passwordHash = bcrypt.hashSync('password123', 10);

  const sunOffset = nextSundayOffset();
  const sunDate = addDaysFromToday(sunOffset); // Sun
  const wedDate = addDaysFromToday(sunOffset + 3); // Wed
  const tueDate = addDaysFromToday(sunOffset + 2); // Tue (overlaps Sun–Wed)
  const friDate = addDaysFromToday(sunOffset + 5); // Fri

  const overdueStart = addDaysFromToday(-5); // 5 days ago
  const overdueEnd = addDaysFromToday(-2); // 2 days ago (overdue!)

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
      INSERT INTO items (owner_id, title, description, category, condition, status, priority_policy, priority_config)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const itemsData = [
      [
        aaravId,
        'Casio FX-991EX Scientific Calculator',
        'Non-programmable scientific calculator allowed in engineering exams. Fresh battery installed.',
        'Calculators',
        'Like New',
        'available',
        'urgency',
        '{}',
      ],
      [
        aaravId,
        'Digital Multimeter & Soldering Iron Kit',
        'Auto-ranging multimeter, 60W temperature-controlled soldering iron, and solder wire for ECE labs.',
        'Tools',
        'Good',
        'available',
        'shortest_duration',
        '{}',
      ],
      [
        aaravId,
        'CLRS Introduction to Algorithms (3rd Ed.)',
        'Clean hardcover textbook with zero markings, great for DSA and placement prep.',
        'Books',
        'Good',
        'available',
        'fcfs',
        '{}',
      ],
      [
        aaravId,
        'Bosch Precision Screwdriver Set (24-in-1)',
        'Magnetic S2 steel bits for laptop upgrades, specs repair, and electronics tinkering.',
        'Tools',
        'Like New',
        'borrowed',
        'fcfs',
        '{}',
      ],
      [
        priyaId,
        'Wacom One Drawing Tablet',
        'Compact pen tablet with pressure-sensitive stylus and USB-C cable for digital notes and diagrams.',
        'Electronics',
        'Like New',
        'available',
        'trust_score',
        JSON.stringify({ min_preferred_trust: 4.5 }),
      ],
      [
        priyaId,
        'Yonex Astrox Badminton Racquet (Pair)',
        'Two lightweight graphite racquets with a tube of feather shuttlecocks for evening court games.',
        'Sports',
        'Good',
        'available',
        'proximity',
        '{}',
      ],
      [
        priyaId,
        'TI-84 Plus CE Graphing Calculator',
        'Color display graphing calculator with USB charging cable—ideal for stats, control systems, and labs.',
        'Calculators',
        'Like New',
        'available',
        'urgency',
        '{}',
      ],
      [
        kabirId,
        'USB-C to HDMI 4K Presentation Adapter',
        'Plug-and-play multiport hub (HDMI + USB 3.0 + PD) for seminar room projectors.',
        'Electronics',
        'Like New',
        'available',
        'shortest_duration',
        '{}',
      ],
      [
        kabirId,
        'Operating System Concepts (10th Ed.)',
        'Dinosaur book hardcover in great shape—essential reference for OS midterms and interviews.',
        'Books',
        'Good',
        'available',
        'fcfs',
        '{}',
      ],
      [
        kabirId,
        'Nivia Storm Football + Hand Air Pump',
        'Size 5 all-weather turf football with needle and compact pump for hostel ground matches.',
        'Sports',
        'Good',
        'available',
        'proximity',
        '{}',
      ],
    ];

    const insertedItemIds = itemsData.map((item) => insertItem.run(...item).lastInsertRowid);

    const insertRequest = db.prepare(`
      INSERT INTO borrow_requests (item_id, borrower_id, start_date, end_date, note, status, urgency_level, purpose, urgency_reason)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    // 1 & 2: Two overlapping pending requests on Aarav's Casio FX-991EX Scientific Calculator (Item #1, urgency policy)
    const priyaOverlapReqId = insertRequest.run(
      insertedItemIds[0],
      priyaId,
      sunDate,
      wedDate,
      'Need it for my Sunday prep through Wednesday afternoon lab exam.',
      'pending',
      4,
      'Lab Practical',
      'Graded ECE lab exam on Wednesday afternoon where non-programmable calculators are mandatory.'
    ).lastInsertRowid;

    const kabirOverlapReqId = insertRequest.run(
      insertedItemIds[0],
      kabirId,
      tueDate,
      friDate,
      'Have numerical methods tutorials Tue–Fri—can pick up from Block A.',
      'pending',
      2,
      'Coursework / Study',
      'Weekly tutorial problem sets.'
    ).lastInsertRowid;

    // 3: Approved borrow request whose end_date was 2 days ago (overdue!) on Aarav's Bosch Screwdriver Set (Item #4)
    insertRequest.run(
      insertedItemIds[3],
      kabirId,
      overdueStart,
      overdueEnd,
      'Upgrading my laptop SSD over the weekend—will return right after!',
      'approved',
      null,
      '',
      ''
    );

    // Seed a starter negotiation message on Kabir's overlapping request so thread UI is immediately demonstrable
    const insertMessage = db.prepare(`
      INSERT INTO request_messages (request_id, sender_id, message)
      VALUES (?, ?, ?)
    `);

    insertMessage.run(
      kabirOverlapReqId,
      aaravId,
      `Hey Kabir, Priya also requested this calculator for ${sunDate} to ${wedDate}. Could you shift your start date to Thursday so I can approve both of you?`
    );

    insertMessage.run(
      priyaOverlapReqId,
      priyaId,
      `Hi Aarav! Let me know if Wednesday evening drop-off works.`
    );
  });

  runSeed();

  const finalUsers = db.prepare('SELECT COUNT(*) AS count FROM users').get().count;
  const finalItems = db.prepare('SELECT COUNT(*) AS count FROM items').get().count;
  const finalRequests = db.prepare('SELECT COUNT(*) AS count FROM borrow_requests').get().count;
  console.log(
    `[Seed] Seeded ${finalUsers} users, ${finalItems} items, and ${finalRequests} demo borrow requests.`
  );
  return { seeded: true, userCount: finalUsers, itemCount: finalItems, requestCount: finalRequests };
}

if (require.main === module) {
  const result = seedIfEmpty();
  if (!result.seeded) {
    console.log(
      `[Seed] Database already contains ${result.userCount} users and ${result.itemCount} items. Skipping.`
    );
  }
}

module.exports = { seedIfEmpty };
