const { db } = require('../db/database');
const {
  POLICY_LABELS,
  URGENCY_LABELS,
  safeParseJson,
  normalizePriorityConfig,
  validateRequesterPriorityInputs,
  rankPendingRequestsForItem,
} = require('../utils/priorityEngine');

const BASE_REQUEST_SELECT = `
  SELECT
    br.id,
    br.item_id,
    br.borrower_id,
    br.start_date,
    br.end_date,
    br.note,
    br.status,
    br.returned_late,
    br.urgency_level,
    br.purpose,
    br.urgency_reason,
    br.estimated_hours,
    br.pickup_block,
    br.return_commitment,
    br.custom_answers,
    br.created_at,
    i.title AS item_title,
    i.category AS item_category,
    i.condition AS item_condition,
    i.status AS item_status,
    i.priority_policy AS item_priority_policy,
    i.priority_config AS item_priority_config,
    i.owner_id AS owner_id,
    owner.name AS owner_name,
    owner.email AS owner_email,
    owner.block_location AS owner_block,
    owner.trust_score AS owner_trust_score,
    borrower.name AS borrower_name,
    borrower.email AS borrower_email,
    borrower.block_location AS borrower_block,
    borrower.trust_score AS borrower_trust_score,
    borrower.completed_returns AS borrower_completed_returns,
    (SELECT COUNT(*) FROM request_messages rm WHERE rm.request_id = br.id) AS message_count
  FROM borrow_requests br
  JOIN items i ON br.item_id = i.id
  JOIN users owner ON i.owner_id = owner.id
  JOIN users borrower ON br.borrower_id = borrower.id
`;

function getTodayLocalIso() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function diffDaysIso(laterIso, earlierIso) {
  const [y1, m1, d1] = String(laterIso).split('-').map(Number);
  const [y2, m2, d2] = String(earlierIso).split('-').map(Number);
  const utc1 = Date.UTC(y1, m1 - 1, d1);
  const utc2 = Date.UTC(y2, m2 - 1, d2);
  return Math.max(0, Math.round((utc1 - utc2) / (1000 * 60 * 60 * 24)));
}

function isValidIsoDate(dateStr) {
  if (!dateStr || typeof dateStr !== 'string') return false;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return !Number.isNaN(Date.parse(dateStr));
  }
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

const overlapStmtSql = `
  SELECT
    br.id,
    br.borrower_id,
    u.name AS borrower_name,
    br.start_date,
    br.end_date,
    br.status
  FROM borrow_requests br
  JOIN users u ON br.borrower_id = u.id
  WHERE br.item_id = ?
    AND br.id != ?
    AND br.status IN ('pending', 'approved')
    AND br.start_date <= ?
    AND br.end_date >= ?
  ORDER BY br.start_date ASC, br.id ASC
`;

function computePriorityMapForItemIds(itemIds) {
  const uniqueIds = Array.from(new Set(itemIds.filter(Boolean)));
  const combinedMap = new Map();
  if (uniqueIds.length === 0) return combinedMap;

  const placeholders = uniqueIds.map(() => '?').join(', ');
  const allPending = db
    .prepare(
      `${BASE_REQUEST_SELECT}
       WHERE br.status = 'pending' AND br.item_id IN (${placeholders})`
    )
    .all(...uniqueIds);

  const byItem = new Map();
  for (const row of allPending) {
    if (!byItem.has(row.item_id)) byItem.set(row.item_id, []);
    byItem.get(row.item_id).push(row);
  }

  for (const [, pendingGroup] of byItem.entries()) {
    const groupRanks = rankPendingRequestsForItem(pendingGroup);
    for (const [reqId, meta] of groupRanks.entries()) {
      combinedMap.set(reqId, meta);
    }
  }

  return combinedMap;
}

function enrichRequestRow(row, todayIso = getTodayLocalIso(), priorityMap = null) {
  if (!row) return null;

  let overlappingRequests = [];
  if (row.status === 'pending' || row.status === 'approved') {
    overlappingRequests = db
      .prepare(overlapStmtSql)
      .all(row.item_id, row.id, row.end_date, row.start_date);
  }

  let dueStatus = null;
  let daysOverdue = 0;
  if (row.status === 'approved') {
    if (row.end_date < todayIso) {
      dueStatus = 'overdue';
      daysOverdue = diffDaysIso(todayIso, row.end_date);
    } else if (row.end_date === todayIso) {
      dueStatus = 'due_today';
      daysOverdue = 0;
    } else {
      dueStatus = 'on_track';
      daysOverdue = 0;
    }
  }

  const policy = row.item_priority_policy || 'fcfs';
  const parsedPolicyConfig = normalizePriorityConfig(policy, row.item_priority_config);
  const parsedCustomAnswers = safeParseJson(row.custom_answers, {});

  let priorityMeta = {
    priority_rank: null,
    pending_pool_size: 0,
    priority_score: null,
    priority_summary: null,
    duration_days: diffDaysIso(row.end_date, row.start_date) + 1,
  };

  if (row.status === 'pending') {
    const mapToUse =
      priorityMap || computePriorityMapForItemIds([row.item_id]);
    if (mapToUse.has(row.id)) {
      priorityMeta = mapToUse.get(row.id);
    }
  }

  return {
    ...row,
    returned_late: Boolean(row.returned_late),
    urgency_label: row.urgency_level ? URGENCY_LABELS[row.urgency_level] || null : null,
    custom_answers: parsedCustomAnswers,
    item_priority_policy: policy,
    item_priority_policy_label: POLICY_LABELS[policy] || POLICY_LABELS.fcfs,
    item_priority_config: parsedPolicyConfig,
    ...priorityMeta,
    has_overlap: overlappingRequests.length > 0,
    overlapping_requests: overlappingRequests,
    due_status: dueStatus,
    days_overdue: daysOverdue,
  };
}

function enrichRequestRows(rows) {
  const todayIso = getTodayLocalIso();
  const pendingItemIds = rows
    .filter((r) => r.status === 'pending')
    .map((r) => r.item_id);
  const priorityMap = computePriorityMapForItemIds(pendingItemIds);
  return rows.map((r) => enrichRequestRow(r, todayIso, priorityMap));
}

class HttpError extends Error {
  constructor(statusCode, message) {
    super(message);
    this.statusCode = statusCode;
  }
}

function getRequestWithParticipantsOrThrow(requestId, actorId) {
  const reqRow = db
    .prepare(
      `SELECT br.*, i.owner_id, i.title AS item_title
       FROM borrow_requests br
       JOIN items i ON br.item_id = i.id
       WHERE br.id = ?`
    )
    .get(requestId);

  if (!reqRow) {
    throw new HttpError(404, 'Borrow request not found.');
  }

  if (reqRow.owner_id !== actorId && reqRow.borrower_id !== actorId) {
    throw new HttpError(
      403,
      'Access denied. Only the item owner or borrower can access this request.'
    );
  }

  return reqRow;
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

    if (!isValidIsoDate(startDate) || !isValidIsoDate(endDate)) {
      return res.status(400).json({
        error: 'Invalid start_date or end_date format.',
      });
    }

    if (endDate < startDate) {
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

    // Validate required priority parameters based on item.priority_policy & item.priority_config
    const priorityValidation = validateRequesterPriorityInputs(item, req.body, req.user);
    if (!priorityValidation.ok) {
      return res.status(400).json({ error: priorityValidation.error });
    }

    const p = priorityValidation.sanitized;

    const result = db
      .prepare(
        `INSERT INTO borrow_requests (
           item_id,
           borrower_id,
           start_date,
           end_date,
           note,
           status,
           urgency_level,
           purpose,
           urgency_reason,
           estimated_hours,
           pickup_block,
           return_commitment,
           custom_answers
         )
         VALUES (?, ?, ?, ?, ?, 'pending', ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        itemId,
        req.user.id,
        startDate,
        endDate,
        note,
        p.urgency_level,
        p.purpose,
        p.urgency_reason,
        p.estimated_hours,
        p.pickup_block,
        p.return_commitment,
        p.custom_answers
      );

    const created = db
      .prepare(`${BASE_REQUEST_SELECT} WHERE br.id = ?`)
      .get(result.lastInsertRowid);

    return res.status(201).json(enrichRequestRow(created));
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
    return res.json(enrichRequestRows(requests));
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
    return res.json(enrichRequestRows(requests));
  } catch (err) {
    console.error('[Get Outgoing Requests Error]', err);
    return res.status(500).json({ error: 'Failed to fetch outgoing requests.' });
  }
}

function getRequestMessages(req, res) {
  try {
    const requestId = Number(req.params.id);
    getRequestWithParticipantsOrThrow(requestId, req.user.id);

    const messages = db
      .prepare(
        `SELECT
           rm.id,
           rm.request_id,
           rm.sender_id,
           rm.message,
           rm.created_at,
           u.name AS sender_name
         FROM request_messages rm
         JOIN users u ON rm.sender_id = u.id
         WHERE rm.request_id = ?
         ORDER BY rm.created_at ASC, rm.id ASC`
      )
      .all(requestId);

    return res.json(messages);
  } catch (err) {
    if (err instanceof HttpError) {
      return res.status(err.statusCode).json({ error: err.message });
    }
    console.error('[Get Request Messages Error]', err);
    return res.status(500).json({ error: 'Failed to load messages.' });
  }
}

function createRequestMessage(req, res) {
  try {
    const requestId = Number(req.params.id);
    getRequestWithParticipantsOrThrow(requestId, req.user.id);

    const messageText = String(req.body.message || '').trim();
    if (!messageText) {
      return res.status(400).json({ error: 'Message text cannot be empty.' });
    }

    const result = db
      .prepare(
        `INSERT INTO request_messages (request_id, sender_id, message)
         VALUES (?, ?, ?)`
      )
      .run(requestId, req.user.id, messageText);

    const created = db
      .prepare(
        `SELECT
           rm.id,
           rm.request_id,
           rm.sender_id,
           rm.message,
           rm.created_at,
           u.name AS sender_name
         FROM request_messages rm
         JOIN users u ON rm.sender_id = u.id
         WHERE rm.id = ?`
      )
      .get(result.lastInsertRowid);

    return res.status(201).json(created);
  } catch (err) {
    if (err instanceof HttpError) {
      return res.status(err.statusCode).json({ error: err.message });
    }
    console.error('[Create Request Message Error]', err);
    return res.status(500).json({ error: 'Failed to send message.' });
  }
}

function updateRequestDates(req, res) {
  try {
    const requestId = Number(req.params.id);
    const existing = getRequestWithParticipantsOrThrow(requestId, req.user.id);

    if (existing.status !== 'pending') {
      return res.status(400).json({
        error: 'Dates can only be updated on pending requests.',
      });
    }

    const startDate = String(req.body.start_date || req.body.startDate || '').trim();
    const endDate = String(req.body.end_date || req.body.endDate || '').trim();

    if (!startDate || !endDate) {
      return res.status(400).json({
        error: 'start_date and end_date are required.',
      });
    }

    if (!isValidIsoDate(startDate) || !isValidIsoDate(endDate)) {
      return res.status(400).json({
        error: 'Invalid start_date or end_date format.',
      });
    }

    if (endDate < startDate) {
      return res.status(400).json({
        error: 'end_date must be greater than or equal to start_date.',
      });
    }

    db.prepare(
      `UPDATE borrow_requests
       SET start_date = ?, end_date = ?
       WHERE id = ?`
    ).run(startDate, endDate, requestId);

    const updated = db.prepare(`${BASE_REQUEST_SELECT} WHERE br.id = ?`).get(requestId);
    return res.json(enrichRequestRow(updated));
  } catch (err) {
    if (err instanceof HttpError) {
      return res.status(err.statusCode).json({ error: err.message });
    }
    console.error('[Update Request Dates Error]', err);
    return res.status(500).json({ error: 'Failed to update request dates.' });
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

  let autoRejectedCount = 0;
  let wasLateReturn = false;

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

    // 3. Auto-reject ONLY other 'pending' requests whose dates OVERLAP with the approved request
    const rejectResult = db
      .prepare(
        `UPDATE borrow_requests
         SET status = 'rejected'
         WHERE item_id = ?
           AND id != ?
           AND status = 'pending'
           AND start_date <= ?
           AND end_date >= ?`
      )
      .run(request.item_id, requestId, request.end_date, request.start_date);
    autoRejectedCount = rejectResult.changes;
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

    const todayIso = getTodayLocalIso();
    wasLateReturn = request.end_date < todayIso;

    // 1. Set request status to 'returned' and record late flag
    db.prepare(
      `UPDATE borrow_requests
       SET status = 'returned', returned_late = ?
       WHERE id = ?`
    ).run(wasLateReturn ? 1 : 0, requestId);

    // 2. Set item status back to 'available'
    db.prepare(`UPDATE items SET status = 'available' WHERE id = ?`).run(request.item_id);

    // 3. Update borrower's trust_score & completed_returns based on timeliness
    const borrower = db
      .prepare('SELECT trust_score, completed_returns FROM users WHERE id = ?')
      .get(request.borrower_id);

    const currentTrust = Number(borrower?.trust_score ?? 5.0);
    if (wasLateReturn) {
      const reducedTrust = Math.max(1.0, Math.round((currentTrust - 0.5) * 10) / 10);
      db.prepare(`UPDATE users SET trust_score = ? WHERE id = ?`).run(
        reducedTrust,
        request.borrower_id
      );
    } else {
      const boostedTrust = Math.min(5.0, Math.round((currentTrust + 0.1) * 10) / 10);
      db.prepare(
        `UPDATE users
         SET completed_returns = completed_returns + 1,
             trust_score = ?
         WHERE id = ?`
      ).run(boostedTrust, request.borrower_id);
    }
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

  const updatedRow = db.prepare(`${BASE_REQUEST_SELECT} WHERE br.id = ?`).get(requestId);
  return {
    ...enrichRequestRow(updatedRow),
    auto_rejected_count: autoRejectedCount,
    was_late_return: wasLateReturn,
  };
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
  getRequestMessages,
  createRequestMessage,
  updateRequestDates,
  updateRequestStatus,
};
