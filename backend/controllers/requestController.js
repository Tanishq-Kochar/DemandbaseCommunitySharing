const { db } = require('../db/database');

const BASE_REQUEST_SELECT = `
  SELECT
    br.id,
    br.item_id,
    br.borrower_id,
    br.start_date,
    br.end_date,
    br.note,
    br.status,
    br.created_at,
    i.title AS item_title,
    i.category AS item_category,
    i.condition AS item_condition,
    i.status AS item_status,
    i.owner_id AS owner_id,
    owner.name AS owner_name,
    owner.email AS owner_email,
    owner.block_location AS owner_block,
    owner.trust_score AS owner_trust_score,
    borrower.name AS borrower_name,
    borrower.email AS borrower_email,
    borrower.block_location AS borrower_block,
    borrower.trust_score AS borrower_trust_score,
    borrower.completed_returns AS borrower_completed_returns
  FROM borrow_requests br
  JOIN items i ON br.item_id = i.id
  JOIN users owner ON i.owner_id = owner.id
  JOIN users borrower ON br.borrower_id = borrower.id
`;

function isValidDateString(dateStr) {
  if (!dateStr || typeof dateStr !== 'string') return false;
  const parsed = Date.parse(dateStr);
  return !Number.isNaN(parsed);
}

function createRequest(req, res) {
  try {
    const itemId = Number(req.body.item_id ?? req.body.itemId);
    const startDate = (req.body.start_date || req.body.startDate || '').trim();
    const endDate = (req.body.end_date || req.body.endDate || '').trim();
    const note = (req.body.note || '').trim();

    if (!itemId || !startDate || !endDate) {
      return res.status(400).json({
        error: 'item_id, start_date, and end_date are required.',
      });
    }

    if (!isValidDateString(startDate) || !isValidDateString(endDate)) {
      return res.status(400).json({
        error: 'Invalid start_date or end_date format.',
      });
    }

    if (new Date(endDate).getTime() < new Date(startDate).getTime()) {
      return res.status(400).json({
        error: 'end_date must be greater than or equal to start_date.',
      });
    }

    const item = db.prepare('SELECT * FROM items WHERE id = ?').get(itemId);
    if (!item) {
      return res.status(404).json({ error: 'Item not found.' });
    }

    if (item.owner_id === req.user.id) {
      return res.status(400).json({ error: 'You cannot borrow your own item.' });
    }

    if (item.status !== 'available') {
      return res.status(400).json({
        error: 'This item is currently borrowed and unavailable.',
      });
    }

    const existingPending = db
      .prepare(
        `SELECT id FROM borrow_requests
         WHERE item_id = ? AND borrower_id = ? AND status = 'pending'`
      )
      .get(itemId, req.user.id);

    if (existingPending) {
      return res.status(400).json({
        error: 'You already have a pending request for this item.',
      });
    }

    const result = db
      .prepare(
        `INSERT INTO borrow_requests (item_id, borrower_id, start_date, end_date, note, status)
         VALUES (?, ?, ?, ?, ?, 'pending')`
      )
      .run(itemId, req.user.id, startDate, endDate, note);

    const created = db
      .prepare(`${BASE_REQUEST_SELECT} WHERE br.id = ?`)
      .get(result.lastInsertRowid);

    return res.status(201).json(created);
  } catch (err) {
    console.error('[Create Request Error]', err);
    return res.status(500).json({ error: 'Failed to create borrow request.' });
  }
}

function getIncomingRequests(req, res) {
  try {
    const requests = db
      .prepare(
        `${BASE_REQUEST_SELECT}
         WHERE i.owner_id = ?
         ORDER BY br.created_at DESC, br.id DESC`
      )
      .all(req.user.id);
    return res.json(requests);
  } catch (err) {
    console.error('[Get Incoming Requests Error]', err);
    return res.status(500).json({ error: 'Failed to fetch incoming requests.' });
  }
}

function getOutgoingRequests(req, res) {
  try {
    const requests = db
      .prepare(
        `${BASE_REQUEST_SELECT}
         WHERE br.borrower_id = ?
         ORDER BY br.created_at DESC, br.id DESC`
      )
      .all(req.user.id);
    return res.json(requests);
  } catch (err) {
    console.error('[Get Outgoing Requests Error]', err);
    return res.status(500).json({ error: 'Failed to fetch outgoing requests.' });
  }
}

function normalizeTargetStatus(raw) {
  const val = String(raw || '').trim().toLowerCase();
  if (val === 'approve' || val === 'approved') return 'approved';
  if (val === 'reject' || val === 'rejected') return 'rejected';
  if (val === 'returned' || val === 'mark_returned') return 'returned';
  if (val === 'cancel' || val === 'cancelled') return 'cancelled';
  return null;
}

class HttpError extends Error {
  constructor(statusCode, message) {
    super(message);
    this.statusCode = statusCode;
  }
}

const processStatusUpdateTx = db.transaction((requestId, targetStatus, actorId) => {
  const request = db
    .prepare(
      `SELECT br.*, i.owner_id, i.status AS current_item_status
       FROM borrow_requests br
       JOIN items i ON br.item_id = i.id
       WHERE br.id = ?`
    )
    .get(requestId);

  if (!request) {
    throw new HttpError(404, 'Borrow request not found.');
  }

  if (targetStatus === 'approved') {
    if (request.owner_id !== actorId) {
      throw new HttpError(403, 'Only the item owner can approve this request.');
    }
    if (request.status !== 'pending') {
      throw new HttpError(400, `Cannot approve a request with status '${request.status}'.`);
    }

    // Re-verify item availability inside transaction
    const item = db.prepare('SELECT status FROM items WHERE id = ?').get(request.item_id);
    if (!item || item.status !== 'available') {
      throw new HttpError(400, 'Item is no longer available to approve.');
    }

    // 1. Set this request to 'approved'
    db.prepare(`UPDATE borrow_requests SET status = 'approved' WHERE id = ?`).run(requestId);

    // 2. Set item status to 'borrowed'
    db.prepare(`UPDATE items SET status = 'borrowed' WHERE id = ?`).run(request.item_id);

    // 3. Auto-reject all other 'pending' requests for this item
    db.prepare(
      `UPDATE borrow_requests
       SET status = 'rejected'
       WHERE item_id = ? AND id != ? AND status = 'pending'`
    ).run(request.item_id, requestId);
  } else if (targetStatus === 'rejected') {
    if (request.owner_id !== actorId) {
      throw new HttpError(403, 'Only the item owner can reject this request.');
    }
    if (request.status !== 'pending') {
      throw new HttpError(400, `Cannot reject a request with status '${request.status}'.`);
    }

    db.prepare(`UPDATE borrow_requests SET status = 'rejected' WHERE id = ?`).run(requestId);
  } else if (targetStatus === 'returned') {
    if (request.owner_id !== actorId) {
      throw new HttpError(403, 'Only the item owner can mark this item as returned.');
    }
    if (request.status !== 'approved') {
      throw new HttpError(
        400,
        `Only 'approved' requests can be marked as returned (current: '${request.status}').`
      );
    }

    // 1. Set request status to 'returned'
    db.prepare(`UPDATE borrow_requests SET status = 'returned' WHERE id = ?`).run(requestId);

    // 2. Set item status back to 'available'
    db.prepare(`UPDATE items SET status = 'available' WHERE id = ?`).run(request.item_id);

    // 3. Increment borrower's completed_returns
    db.prepare(
      `UPDATE users
       SET completed_returns = completed_returns + 1
       WHERE id = ?`
    ).run(request.borrower_id);
  } else if (targetStatus === 'cancelled') {
    if (request.borrower_id !== actorId) {
      throw new HttpError(403, 'Only the borrower can cancel this request.');
    }
    if (request.status !== 'pending') {
      throw new HttpError(
        400,
        `Only 'pending' requests can be cancelled (current: '${request.status}').`
      );
    }

    db.prepare(`UPDATE borrow_requests SET status = 'cancelled' WHERE id = ?`).run(requestId);
  }

  return db.prepare(`${BASE_REQUEST_SELECT} WHERE br.id = ?`).get(requestId);
});

function updateRequestStatus(req, res) {
  try {
    const requestId = Number(req.params.id);
    const targetStatus = normalizeTargetStatus(req.body.status || req.body.action);

    if (!targetStatus) {
      return res.status(400).json({
        error:
          "Invalid status/action. Allowed values: 'approved' ('approve'), 'rejected' ('reject'), 'returned' ('mark_returned'), or 'cancelled' ('cancel').",
      });
    }

    const updated = processStatusUpdateTx(requestId, targetStatus, req.user.id);
    return res.json(updated);
  } catch (err) {
    if (err instanceof HttpError) {
      return res.status(err.statusCode).json({ error: err.message });
    }
    console.error('[Update Request Status Error]', err);
    return res.status(500).json({ error: 'Failed to update borrow request status.' });
  }
}

module.exports = {
  createRequest,
  getIncomingRequests,
  getOutgoingRequests,
  updateRequestStatus,
};
