const { db } = require('../db/database');
const {
  ALLOWED_POLICIES,
  POLICY_LABELS,
  normalizePriorityConfig,
  safeParseJson,
} = require('../utils/priorityEngine');

const BASE_ITEM_SELECT = `
  SELECT
    i.id,
    i.owner_id,
    i.title,
    i.description,
    i.category,
    i.condition,
    i.status,
    i.priority_policy,
    i.priority_config,
    i.created_at,
    u.name AS owner_name,
    u.block_location AS owner_block,
    u.block_location AS block_location,
    u.trust_score AS owner_trust_score,
    u.trust_score AS trust_score,
    u.completed_returns AS owner_completed_returns
  FROM items i
  JOIN users u ON i.owner_id = u.id
`;

function formatItemRow(row) {
  if (!row) return null;
  const policy = row.priority_policy || 'fcfs';
  const parsedConfig = normalizePriorityConfig(policy, safeParseJson(row.priority_config, {}));
  return {
    ...row,
    priority_policy: policy,
    priority_policy_label: POLICY_LABELS[policy] || POLICY_LABELS.fcfs,
    priority_config: parsedConfig,
  };
}

function getItems(req, res) {
  try {
    const search = (req.query.search || '').trim().toLowerCase();
    const category = (req.query.category || '').trim();
    const availableOnly =
      req.query.availableOnly === 'true' ||
      req.query.availableOnly === '1' ||
      req.query.available_only === 'true';

    const conditions = [];
    const params = [];

    if (search) {
      const likeTerm = `%${search}%`;
      conditions.push(
        `(LOWER(i.title) LIKE ? OR LOWER(i.description) LIKE ? OR LOWER(i.category) LIKE ? OR LOWER(u.name) LIKE ? OR LOWER(u.block_location) LIKE ?)`
      );
      params.push(likeTerm, likeTerm, likeTerm, likeTerm, likeTerm);
    }

    if (category && category.toLowerCase() !== 'all') {
      conditions.push(`LOWER(i.category) = LOWER(?)`);
      params.push(category);
    }

    if (availableOnly) {
      conditions.push(`i.status = 'available'`);
    }

    let sql = BASE_ITEM_SELECT;
    if (conditions.length > 0) {
      sql += ` WHERE ${conditions.join(' AND ')}`;
    }
    sql += ` ORDER BY i.created_at DESC, i.id DESC`;

    const items = db.prepare(sql).all(...params).map(formatItemRow);
    return res.json(items);
  } catch (err) {
    console.error('[Get Items Error]', err);
    return res.status(500).json({ error: 'Failed to fetch items.' });
  }
}

function getItemById(req, res) {
  try {
    const itemId = Number(req.params.id);
    const item = db.prepare(`${BASE_ITEM_SELECT} WHERE i.id = ?`).get(itemId);
    if (!item) {
      return res.status(404).json({ error: 'Item not found.' });
    }
    return res.json(formatItemRow(item));
  } catch (err) {
    console.error('[Get Item Error]', err);
    return res.status(500).json({ error: 'Failed to fetch item.' });
  }
}

function createItem(req, res) {
  try {
    const title = (req.body.title || '').trim();
    const description = (req.body.description || '').trim();
    const category = (req.body.category || '').trim();
    const condition = (req.body.condition || 'Good').trim();
    const priorityPolicy = String(req.body.priority_policy || 'fcfs')
      .trim()
      .toLowerCase();

    if (!title || !category || !condition) {
      return res.status(400).json({
        error: 'title, category, and condition are required.',
      });
    }

    if (!ALLOWED_POLICIES.includes(priorityPolicy)) {
      return res.status(400).json({
        error: `Invalid priority_policy. Allowed: ${ALLOWED_POLICIES.join(', ')}.`,
      });
    }

    const normalizedConfig = normalizePriorityConfig(priorityPolicy, req.body.priority_config);

    const result = db
      .prepare(
        `INSERT INTO items (owner_id, title, description, category, condition, status, priority_policy, priority_config)
         VALUES (?, ?, ?, ?, ?, 'available', ?, ?)`
      )
      .run(
        req.user.id,
        title,
        description,
        category,
        condition,
        priorityPolicy,
        JSON.stringify(normalizedConfig)
      );

    const createdItem = db
      .prepare(`${BASE_ITEM_SELECT} WHERE i.id = ?`)
      .get(result.lastInsertRowid);

    return res.status(201).json(formatItemRow(createdItem));
  } catch (err) {
    console.error('[Create Item Error]', err);
    return res.status(500).json({ error: 'Failed to create item.' });
  }
}

function updateItem(req, res) {
  try {
    const itemId = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM items WHERE id = ?').get(itemId);

    if (!existing) {
      return res.status(404).json({ error: 'Item not found.' });
    }

    if (existing.owner_id !== req.user.id) {
      return res.status(403).json({ error: 'Only the owner can update this item.' });
    }

    const title = req.body.title !== undefined ? String(req.body.title).trim() : existing.title;
    const description =
      req.body.description !== undefined
        ? String(req.body.description).trim()
        : existing.description;
    const category =
      req.body.category !== undefined ? String(req.body.category).trim() : existing.category;
    const condition =
      req.body.condition !== undefined ? String(req.body.condition).trim() : existing.condition;
    const status =
      req.body.status !== undefined ? String(req.body.status).trim() : existing.status;
    const priorityPolicy =
      req.body.priority_policy !== undefined
        ? String(req.body.priority_policy).trim().toLowerCase()
        : existing.priority_policy || 'fcfs';

    if (!['available', 'borrowed'].includes(status)) {
      return res.status(400).json({ error: "status must be 'available' or 'borrowed'." });
    }

    if (!ALLOWED_POLICIES.includes(priorityPolicy)) {
      return res.status(400).json({
        error: `Invalid priority_policy. Allowed: ${ALLOWED_POLICIES.join(', ')}.`,
      });
    }

    if (!title || !category || !condition) {
      return res.status(400).json({ error: 'title, category, and condition cannot be empty.' });
    }

    const rawConfig =
      req.body.priority_config !== undefined
        ? req.body.priority_config
        : existing.priority_config;
    const normalizedConfig = normalizePriorityConfig(priorityPolicy, rawConfig);

    db.prepare(
      `UPDATE items
       SET title = ?, description = ?, category = ?, condition = ?, status = ?, priority_policy = ?, priority_config = ?
       WHERE id = ?`
    ).run(
      title,
      description,
      category,
      condition,
      status,
      priorityPolicy,
      JSON.stringify(normalizedConfig),
      itemId
    );

    const updated = db.prepare(`${BASE_ITEM_SELECT} WHERE i.id = ?`).get(itemId);
    return res.json(formatItemRow(updated));
  } catch (err) {
    console.error('[Update Item Error]', err);
    return res.status(500).json({ error: 'Failed to update item.' });
  }
}

function deleteItem(req, res) {
  try {
    const itemId = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM items WHERE id = ?').get(itemId);

    if (!existing) {
      return res.status(404).json({ error: 'Item not found.' });
    }

    if (existing.owner_id !== req.user.id) {
      return res.status(403).json({ error: 'Only the owner can delete this item.' });
    }

    if (existing.status === 'borrowed') {
      return res.status(400).json({
        error: 'Cannot delete an item while it is currently borrowed.',
      });
    }

    db.prepare('DELETE FROM items WHERE id = ?').run(itemId);
    return res.json({ message: 'Item deleted successfully.', id: itemId });
  } catch (err) {
    console.error('[Delete Item Error]', err);
    return res.status(500).json({ error: 'Failed to delete item.' });
  }
}

module.exports = {
  getItems,
  getItemById,
  createItem,
  updateItem,
  deleteItem,
};
