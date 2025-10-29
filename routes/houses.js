const express = require('express');
const crypto = require('crypto');

module.exports = (pool, ensureAuthenticated) => {
    const router = express.Router();

    function genToken() { return crypto.randomBytes(18).toString('hex'); }

    // --- NEW: вернуть все membership текущего пользователя ---
    router.get('/my', ensureAuthenticated, async (req, res) => {
        try {
            const q = await pool.query(
              `SELECT hm.house_id, hm.role, h.name AS house_name
               FROM house_memberships hm
               LEFT JOIN houses h ON h.id = hm.house_id
               WHERE hm.user_id = $1
               ORDER BY h.name NULLS LAST`,
              [req.user.id]
            );
            return res.json(q.rows);
        } catch (err) {
            console.error('GET /api/houses/my error', err);
            return res.status(500).json({ error: 'server error' });
        }
    });

    // --- NEW: вернуть роль текущего пользователя в указанном доме ---
    router.get('/:id/role', ensureAuthenticated, async (req, res) => {
        const houseId = Number(req.params.id);
        try {
            const q = await pool.query('SELECT role FROM house_memberships WHERE house_id=$1 AND user_id=$2', [houseId, req.user.id]);
            if (q.rowCount > 0) return res.json({ house_id: houseId, role: q.rows[0].role });
            const hq = await pool.query('SELECT user_id FROM houses WHERE id=$1', [houseId]);
            if (hq.rowCount > 0 && hq.rows[0].user_id === req.user.id) return res.json({ house_id: houseId, role: 'owner' });
            return res.json({ house_id: houseId, role: null });
        } catch (err) {
            console.error('GET /api/houses/:id/role error', err);
            return res.status(500).json({ error: 'server error' });
        }
    });

    // POST /api/houses/:id/invite
    router.post('/:id/invite', ensureAuthenticated, async (req, res) => {
        const houseId = Number(req.params.id);
        const role = req.body.role || 'viewer';
        try {
            const q = await pool.query('SELECT role FROM house_memberships WHERE house_id=$1 AND user_id=$2', [houseId, req.user.id]);
            const curRole = q.rowCount ? q.rows[0].role : null;
            if (!(req.user.is_admin || curRole === 'owner' || curRole === 'admin' || curRole === 'editor')) {
                return res.status(403).json({ error: 'Нет прав' });
            }
            const token = genToken();
            const expiresAt = new Date(Date.now() + 7*24*60*60*1000);
            await pool.query(
                'INSERT INTO house_invites(house_id, token, role, created_by, expires_at, created_at) VALUES($1,$2,$3,$4,$5,now())',
                [houseId, token, role, req.user.id, expiresAt]
            );
            const host = req.get('origin') || `${req.protocol}://${req.get('host')}`;
            return res.json({ token, invite_url: `${host}/?house_id=${houseId}&invite=${token}`, expires_at: expiresAt });
        } catch (err) {
            console.error(err);
            return res.status(500).json({ error: 'server error' });
        }
    });

    // POST /api/houses/:id/join
    router.post('/:id/join', ensureAuthenticated, async (req, res) => {
        const houseId = Number(req.params.id);
        const token = req.body.token;
        if (!token) return res.status(400).json({ error: 'Токен обязателен' });
        try {
            const q = await pool.query('SELECT * FROM house_invites WHERE house_id=$1 AND token=$2 AND (expires_at IS NULL OR expires_at > now())', [houseId, token]);
            if (q.rowCount === 0) return res.status(404).json({ error: 'Приглашение не найдено или просрочено' });
            const invite = q.rows[0];
            await pool.query(
                `INSERT INTO house_memberships(house_id, user_id, role, created_at)
                 VALUES($1,$2,$3,now())
                 ON CONFLICT (house_id,user_id) DO UPDATE SET role = EXCLUDED.role`,
                [houseId, req.user.id, invite.role]
            );
            await pool.query('UPDATE house_invites SET used = true WHERE id=$1', [invite.id]);
            if (invite.created_by) {
                const msg = `${req.user.name || req.user.email || 'Пользователь'} присоединился к дому (role=${invite.role})`;
                await pool.query('INSERT INTO notifications(user_id, payload, message, created_at) VALUES($1,$2,$3,now())',
                    [invite.created_by, JSON.stringify({ type: 'house_join', house_id: houseId, user_id: req.user.id, role: invite.role }), msg]);
            }
            const r = await pool.query('SELECT id, name FROM houses WHERE id=$1', [houseId]);
            return res.json({ success:true, house_id: houseId, house_name: r.rows[0] ? r.rows[0].name : null, role: invite.role });
        } catch (err) {
            console.error(err);
            return res.status(500).json({ error: 'server error' });
        }
    });

    // POST /api/houses/join-by-token
    router.post('/join-by-token', ensureAuthenticated, async (req, res) => {
        const token = req.body.token;
        if (!token) return res.status(400).json({ error: 'Токен обязателен' });
        try {
            const q = await pool.query('SELECT * FROM house_invites WHERE token=$1 AND (expires_at IS NULL OR expires_at > now())', [token]);
            if (q.rowCount === 0) return res.status(404).json({ error: 'Приглашение не найдено' });
            const invite = q.rows[0];
            await pool.query(
                `INSERT INTO house_memberships(house_id, user_id, role, created_at)
                 VALUES($1,$2,$3,now())
                 ON CONFLICT (house_id,user_id) DO UPDATE SET role = EXCLUDED.role`,
                [invite.house_id, req.user.id, invite.role]
            );
            await pool.query('UPDATE house_invites SET used = true WHERE id=$1', [invite.id]);
            if (invite.created_by) {
                const msg = `${req.user.name || req.user.email || 'Пользователь'} присоединился к дому (role=${invite.role})`;
                await pool.query('INSERT INTO notifications(user_id, payload, message, created_at) VALUES($1,$2,$3,now())',
                    [invite.created_by, JSON.stringify({ type: 'house_join', house_id: invite.house_id, user_id: req.user.id, role: invite.role }), msg]);
            }
            const r = await pool.query('SELECT id, name FROM houses WHERE id=$1', [invite.house_id]);
            return res.json({ success:true, house_id: invite.house_id, house_name: r.rows[0] ? r.rows[0].name : null, role: invite.role });
        } catch (err) {
            console.error(err);
            return res.status(500).json({ error: 'server error' });
        }
    });

    return router;
};