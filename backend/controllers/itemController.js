const { db } = require('../db/database');

const BASE_ITEM_SELECT = `
  SELECT
    i.id,
    i.owner_id,
    i.title,
    i.description,
    i.category,
    i.condition,
    i.status,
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

    const items = db.prepare(sql).all(...params);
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
    return res.json(item);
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

    if (!title || !category || !condition) {
      return res.status(400).json({
        error: 'title, category, and condition are required.',
      });
    }

    const result = db
      .prepare(
        `INSERT INTO items (owner_id, title, description, category, condition, status)
         VALUES (?, ?, ?, ?, ?, 'available')`
      )
      .run(req.user.id, title, description, category, condition);

    const createdItem = db
      .prepare(`${BASE_ITEM_SELECT} WHERE i.id = ?`)
      .get(result.lastInsertRowid);

    return res.status(201).json(createdItem);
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

    if (!['available', 'borrowed'].includes(status)) {
      return res.status(400).json({ error: "status must be 'available' or 'borrowed'." });
    }

    if (!title || !category || !condition) {
      return res.status(400).json({ error: 'title, category, and condition cannot be empty.' });
    }

    db.prepare(
      `UPDATE items
       SET title = ?, description = ?, category = ?, condition = ?, status = ?
       WHERE id = ?`
    ).run(title, description, category, condition, status, itemId);

    const updated = db.prepare(`${BASE_ITEM_SELECT} WHERE i.id = ?`).get(itemId);
    return res.json(updated);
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
