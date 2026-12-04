const ALLOWED_POLICIES = [
  'fcfs',
  'urgency',
  'shortest_duration',
  'trust_score',
  'proximity',
  'custom',
];

const POLICY_LABELS = {
  fcfs: 'First-Come, First-Served',
  urgency: 'Urgency-Based',
  shortest_duration: 'Shortest Duration (SJF)',
  trust_score: 'Trust Score Priority',
  proximity: 'Block Proximity',
  custom: 'Custom Priority',
};

const URGENCY_LABELS = {
  4: 'Critical',
  3: 'High',
  2: 'Medium',
  1: 'Low',
};

function safeParseJson(raw, fallback = {}) {
  if (!raw) return fallback;
  if (typeof raw === 'object') return raw;
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function normalizePriorityConfig(policy, rawConfig) {
  const cfg = safeParseJson(rawConfig, {});
  if (policy === 'trust_score') {
    const minTrust = Number(cfg.min_preferred_trust);
    return {
      min_preferred_trust:
        !Number.isNaN(minTrust) && minTrust >= 1 && minTrust <= 5 ? minTrust : 4.0,
    };
  }
  if (policy === 'custom') {
    const rawWeights = cfg.weights && typeof cfg.weights === 'object' ? cfg.weights : {};
    const clampW = (v, def = 0) => {
      const n = Number(v);
      return Number.isNaN(n) ? def : Math.max(0, Math.min(5, Math.round(n)));
    };
    const weights = {
      urgency: clampW(rawWeights.urgency, 3),
      trust_score: clampW(rawWeights.trust_score, 2),
      shortest_duration: clampW(rawWeights.shortest_duration, 1),
      proximity: clampW(rawWeights.proximity, 1),
      fcfs: clampW(rawWeights.fcfs, 1),
    };
    const customQuestions = Array.isArray(cfg.custom_questions)
      ? cfg.custom_questions
          .map((q) => ({
            label: String(q?.label || q || '').trim(),
            required: q?.required !== false,
          }))
          .filter((q) => q.label.length > 0)
          .slice(0, 5)
      : [];

    return { weights, custom_questions: customQuestions };
  }
  return {};
}

function durationDaysInclusive(startIso, endIso) {
  const [y1, m1, d1] = String(startIso).split('-').map(Number);
  const [y2, m2, d2] = String(endIso).split('-').map(Number);
  const utc1 = Date.UTC(y1, m1 - 1, d1);
  const utc2 = Date.UTC(y2, m2 - 1, d2);
  if (Number.isNaN(utc1) || Number.isNaN(utc2)) return 1;
  return Math.max(1, Math.round((utc2 - utc1) / (1000 * 60 * 60 * 24)) + 1);
}

function extractBlockCode(blockStr) {
  const str = String(blockStr || '').toUpperCase();
  const match = str.match(/BLOCK\s*([A-Z0-9])/i) || str.match(/\b([A-Z])\s*-\s*\d+/i);
  if (match) return match[1].toUpperCase();
  return str.trim();
}

function computeProximityInfo(ownerBlock, requesterBlock) {
  const oCode = extractBlockCode(ownerBlock);
  const rCode = extractBlockCode(requesterBlock);

  if (oCode && rCode && oCode === rCode) {
    return { distance: 0, score: 100, label: `Same Block (${oCode})` };
  }
  if (
    oCode &&
    rCode &&
    oCode.length === 1 &&
    rCode.length === 1 &&
    Math.abs(oCode.charCodeAt(0) - rCode.charCodeAt(0)) === 1
  ) {
    return { distance: 1, score: 75, label: `Adjacent Block (${rCode})` };
  }
  return { distance: 2, score: 45, label: requesterBlock ? `${requesterBlock}` : 'Other Block' };
}

/**
 * Validate required requester fields based on the item's priority_policy & priority_config.
 * Returns { ok: true, sanitized } or { ok: false, error }.
 */
function validateRequesterPriorityInputs(item, body, borrowerUser) {
  const policy = item.priority_policy || 'fcfs';
  const config = normalizePriorityConfig(policy, item.priority_config);

  const urgencyLevelRaw =
    body.urgency_level !== undefined && body.urgency_level !== null && body.urgency_level !== ''
      ? Number(body.urgency_level)
      : null;
  const purpose = String(body.purpose || '').trim();
  const urgencyReason = String(body.urgency_reason || '').trim();
  const estimatedHoursRaw =
    body.estimated_hours !== undefined &&
    body.estimated_hours !== null &&
    body.estimated_hours !== ''
      ? Number(body.estimated_hours)
      : null;
  const pickupBlock = String(body.pickup_block || borrowerUser?.block_location || '').trim();
  const returnCommitment = String(body.return_commitment || '').trim();
  const customAnswers = safeParseJson(body.custom_answers, {});

  const needsUrgency =
    policy === 'urgency' || (policy === 'custom' && config.weights.urgency > 0);
  const needsDuration =
    policy === 'shortest_duration' ||
    (policy === 'custom' && config.weights.shortest_duration > 0);
  const needsTrustCommitment =
    policy === 'trust_score' || (policy === 'custom' && config.weights.trust_score > 0);
  const needsProximity =
    policy === 'proximity' || (policy === 'custom' && config.weights.proximity > 0);

  if (needsUrgency) {
    if (![1, 2, 3, 4].includes(urgencyLevelRaw)) {
      return {
        ok: false,
        error: 'Please select an urgency level (Low, Medium, High, or Critical) for this item.',
      };
    }
    if (policy === 'urgency' && !purpose) {
      return {
        ok: false,
        error: 'Please select the borrow purpose (e.g., Exam, Lab Practical, Assignment).',
      };
    }
    if (!urgencyReason) {
      return {
        ok: false,
        error: 'Please provide a brief urgency justification or deadline.',
      };
    }
  }

  if (needsDuration) {
    if (estimatedHoursRaw === null || Number.isNaN(estimatedHoursRaw) || estimatedHoursRaw <= 0) {
      return {
        ok: false,
        error: 'Please specify your estimated usage hours (greater than 0) for Shortest Duration priority.',
      };
    }
  }

  if (needsTrustCommitment && !returnCommitment) {
    return {
      ok: false,
      error: 'Please confirm your return plan / commitment for Trust Score priority.',
    };
  }

  if (needsProximity && !String(body.pickup_block || '').trim()) {
    return {
      ok: false,
      error: 'Please confirm your pickup hostel block / room for Proximity priority.',
    };
  }

  if (policy === 'custom' && Array.isArray(config.custom_questions)) {
    for (const q of config.custom_questions) {
      if (q.required && !String(customAnswers[q.label] || '').trim()) {
        return {
          ok: false,
          error: `Please fill out the required field: "${q.label}".`,
        };
      }
    }
  }

  return {
    ok: true,
    sanitized: {
      urgency_level:
        urgencyLevelRaw && [1, 2, 3, 4].includes(urgencyLevelRaw) ? urgencyLevelRaw : null,
      purpose,
      urgency_reason: urgencyReason,
      estimated_hours:
        estimatedHoursRaw && !Number.isNaN(estimatedHoursRaw) && estimatedHoursRaw > 0
          ? Math.round(estimatedHoursRaw * 10) / 10
          : null,
      pickup_block: pickupBlock,
      return_commitment: returnCommitment,
      custom_answers: JSON.stringify(customAnswers),
    },
  };
}

/**
 * Given all pending requests for a single item, computes priority_score (0–100),
 * priority_rank (1..N), and priority_summary for each request according to the item's policy.
 */
function rankPendingRequestsForItem(pendingRows) {
  if (!pendingRows || pendingRows.length === 0) return new Map();

  const policy = pendingRows[0].item_priority_policy || 'fcfs';
  const config = normalizePriorityConfig(policy, pendingRows[0].item_priority_config);

  // Determine FCFS chronological index (earliest created_at, then smallest id)
  const byFcfs = [...pendingRows].sort((a, b) => {
    if (a.created_at !== b.created_at) return a.created_at < b.created_at ? -1 : 1;
    return a.id - b.id;
  });
  const fcfsIndexMap = new Map();
  byFcfs.forEach((r, idx) => fcfsIndexMap.set(r.id, idx));

  const scored = pendingRows.map((r) => {
    const fcfsIdx = fcfsIndexMap.get(r.id) ?? 0;
    const fcfsScore = Math.max(20, 100 - fcfsIdx * 15);

    const urgLevel = Number(r.urgency_level) || 1;
    const urgencyScore = urgLevel * 25; // 25, 50, 75, 100

    const days = durationDaysInclusive(r.start_date, r.end_date);
    const estHours = r.estimated_hours ? Number(r.estimated_hours) : days * 12;
    const durationScore = Math.max(
      15,
      Math.min(100, Math.round(108 - days * 10 - Math.min(18, estHours / 4)))
    );

    const trust = Number(r.borrower_trust_score ?? 5.0);
    const returns = Number(r.borrower_completed_returns ?? 0);
    const trustScore = Math.min(
      100,
      Math.max(15, Math.round(((trust - 1) / 4) * 85 + Math.min(15, returns * 2)))
    );

    const prox = computeProximityInfo(
      r.owner_block,
      r.pickup_block || r.borrower_block
    );

    let finalScore = fcfsScore;
    let summary = `FCFS #${fcfsIdx + 1}`;

    if (policy === 'fcfs') {
      finalScore = fcfsScore;
      summary = `FCFS #${fcfsIdx + 1} · Requested in order`;
    } else if (policy === 'urgency') {
      finalScore = urgencyScore;
      const uLabel = URGENCY_LABELS[urgLevel] || 'Standard';
      summary = `${uLabel} urgency${r.purpose ? ` · ${r.purpose}` : ''}`;
    } else if (policy === 'shortest_duration') {
      finalScore = durationScore;
      summary = `${days} ${days === 1 ? 'day' : 'days'}${
        r.estimated_hours ? ` (${r.estimated_hours}h use)` : ''
      }`;
    } else if (policy === 'trust_score') {
      finalScore = trustScore;
      summary = `${trust.toFixed(1)}★ trust · ${returns} returns`;
    } else if (policy === 'proximity') {
      finalScore = prox.score;
      summary = prox.label;
    } else if (policy === 'custom') {
      const w = config.weights;
      const totalW =
        (w.urgency || 0) +
        (w.trust_score || 0) +
        (w.shortest_duration || 0) +
        (w.proximity || 0) +
        (w.fcfs || 0);
      if (totalW > 0) {
        finalScore = Math.round(
          (urgencyScore * w.urgency +
            trustScore * w.trust_score +
            durationScore * w.shortest_duration +
            prox.score * w.proximity +
            fcfsScore * w.fcfs) /
            totalW
        );
      } else {
        finalScore = fcfsScore;
      }
      summary = `Weighted score ${finalScore}/100`;
    }

    return {
      row: r,
      fcfsIdx,
      urgLevel,
      days,
      estHours,
      trust,
      returns,
      proxDistance: prox.distance,
      finalScore,
      summary,
    };
  });

  // Sort deterministically according to the item's chosen algorithm
  scored.sort((a, b) => {
    if (policy === 'fcfs') {
      return a.fcfsIdx - b.fcfsIdx;
    }
    if (policy === 'urgency') {
      if (b.urgLevel !== a.urgLevel) return b.urgLevel - a.urgLevel;
      if (b.trust !== a.trust) return b.trust - a.trust;
      if (a.days !== b.days) return a.days - b.days;
      return a.fcfsIdx - b.fcfsIdx;
    }
    if (policy === 'shortest_duration') {
      if (a.days !== b.days) return a.days - b.days;
      if (a.estHours !== b.estHours) return a.estHours - b.estHours;
      if (b.trust !== a.trust) return b.trust - a.trust;
      return a.fcfsIdx - b.fcfsIdx;
    }
    if (policy === 'trust_score') {
      if (b.trust !== a.trust) return b.trust - a.trust;
      if (b.returns !== a.returns) return b.returns - a.returns;
      return a.fcfsIdx - b.fcfsIdx;
    }
    if (policy === 'proximity') {
      if (a.proxDistance !== b.proxDistance) return a.proxDistance - b.proxDistance;
      if (b.trust !== a.trust) return b.trust - a.trust;
      return a.fcfsIdx - b.fcfsIdx;
    }
    // custom weighted
    if (b.finalScore !== a.finalScore) return b.finalScore - a.finalScore;
    if (b.urgLevel !== a.urgLevel) return b.urgLevel - a.urgLevel;
    if (b.trust !== a.trust) return b.trust - a.trust;
    return a.fcfsIdx - b.fcfsIdx;
  });

  const resultMap = new Map();
  const poolSize = scored.length;
  scored.forEach((entry, index) => {
    resultMap.set(entry.row.id, {
      priority_rank: index + 1,
      pending_pool_size: poolSize,
      priority_score: entry.finalScore,
      priority_summary: entry.summary,
      duration_days: entry.days,
    });
  });

  return resultMap;
}

module.exports = {
  ALLOWED_POLICIES,
  POLICY_LABELS,
  URGENCY_LABELS,
  safeParseJson,
  normalizePriorityConfig,
  durationDaysInclusive,
  validateRequesterPriorityInputs,
  rankPendingRequestsForItem,
};
