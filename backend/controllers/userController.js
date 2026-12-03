const { db } = require('../db/database');

function getUserStats(req, res) {
  try {
    const userId = Number(req.params.id);
    const user = db
      .prepare(
        'SELECT id, name, email, block_location, trust_score, completed_returns FROM users WHERE id = ?'
      )
      .get(userId);

    if (!user) {
      return res.status(404).json({ error: 'User not found.' });
    }

    const itemsShared = db
      .prepare('SELECT COUNT(*) AS count FROM items WHERE owner_id = ?')
      .get(userId).count;

    const activeLends = db
      .prepare("SELECT COUNT(*) AS count FROM items WHERE owner_id = ? AND status = 'borrowed'")
      .get(userId).count;

    const activeBorrows = db
      .prepare(
        "SELECT COUNT(*) AS count FROM borrow_requests WHERE borrower_id = ? AND status = 'approved'"
      )
      .get(userId).count;

    return res.json({
      id: user.id,
      name: user.name,
      email: user.email,
      block_location: user.block_location,
      trust_score: user.trust_score,
      completed_returns: user.completed_returns,
      returns_completed: user.completed_returns,
      items_shared: itemsShared,
      active_lends: activeLends,
      active_borrows: activeBorrows,
    });
  } catch (err) {
    console.error('[Get User Stats Error]', err);
    return res.status(500).json({ error: 'Failed to fetch user stats.' });
  }
}

module.exports = {
  getUserStats,
};
