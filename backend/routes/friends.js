/**
 * Friends Routes: /api/friends
 * Send/accept/reject friend requests, list friends, search users
 */

const express = require('express');
const router  = express.Router();
const User    = require('../models/User');
const { protect } = require('../middleware/auth');

// ─── GET /api/friends/search?q=name ───────────────────────────────────────────
router.get('/search', protect, async (req, res, next) => {
  try {
    const q = req.query.q?.trim();
    if (!q || q.length < 2) {
      return res.json({ success: true, users: [] });
    }

    const users = await User.find({
      _id: { $ne: req.user._id },
      $or: [
        { name:  { $regex: q, $options: 'i' } },
        { email: { $regex: q, $options: 'i' } }
      ]
    })
    .select('name email collegeName overallAccuracy totalQuizzesTaken avatarColor')
    .limit(10)
    .lean();

    // Mark friend status for each result
    const me = await User.findById(req.user._id).lean();
    const friendIds   = (me.friends || []).map(f => f.toString());
    const sentIds     = (me.friendRequestsSent || []).map(f => f.toString());
    const receivedIds = (me.friendRequestsReceived || []).map(f => f.toString());

    const result = users.map(u => ({
      ...u,
      friendStatus: friendIds.includes(u._id.toString()) ? 'friend'
        : sentIds.includes(u._id.toString()) ? 'sent'
        : receivedIds.includes(u._id.toString()) ? 'received'
        : 'none'
    }));

    res.json({ success: true, users: result });
  } catch (err) { next(err); }
});

// ─── GET /api/friends ──────────────────────────────────────────────────────────
router.get('/', protect, async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id)
      .populate('friends', 'name email collegeName overallAccuracy totalQuizzesTaken avatarColor')
      .populate('friendRequestsReceived', 'name email collegeName avatarColor')
      .populate('friendRequestsSent', 'name email avatarColor')
      .lean();

    res.json({
      success: true,
      friends:  user.friends || [],
      received: user.friendRequestsReceived || [],
      sent:     user.friendRequestsSent || []
    });
  } catch (err) { next(err); }
});

// ─── POST /api/friends/request/:userId ────────────────────────────────────────
router.post('/request/:userId', protect, async (req, res, next) => {
  try {
    const targetId = req.params.userId;
    if (targetId === req.user._id.toString()) {
      return res.status(400).json({ success: false, message: "Can't friend yourself." });
    }

    const [me, target] = await Promise.all([
      User.findById(req.user._id),
      User.findById(targetId)
    ]);

    if (!target) return res.status(404).json({ success: false, message: 'User not found.' });

    if (me.friends?.includes(targetId)) {
      return res.status(409).json({ success: false, message: 'Already friends.' });
    }

    if (!me.friendRequestsSent) me.friendRequestsSent = [];
    if (!target.friendRequestsReceived) target.friendRequestsReceived = [];

    if (me.friendRequestsSent.includes(targetId)) {
      return res.status(409).json({ success: false, message: 'Request already sent.' });
    }

    me.friendRequestsSent.push(targetId);
    target.friendRequestsReceived.push(req.user._id);

    await Promise.all([me.save(), target.save()]);
    res.json({ success: true, message: 'Friend request sent!' });
  } catch (err) { next(err); }
});

// ─── POST /api/friends/accept/:userId ─────────────────────────────────────────
router.post('/accept/:userId', protect, async (req, res, next) => {
  try {
    const senderId = req.params.userId;
    const [me, sender] = await Promise.all([
      User.findById(req.user._id),
      User.findById(senderId)
    ]);

    if (!sender) return res.status(404).json({ success: false, message: 'User not found.' });

    // Add to friends list
    if (!me.friends) me.friends = [];
    if (!sender.friends) sender.friends = [];
    me.friends.push(senderId);
    sender.friends.push(req.user._id);

    // Remove from requests
    me.friendRequestsReceived = (me.friendRequestsReceived || []).filter(id => id.toString() !== senderId);
    sender.friendRequestsSent = (sender.friendRequestsSent || []).filter(id => id.toString() !== req.user._id.toString());

    await Promise.all([me.save(), sender.save()]);
    res.json({ success: true, message: 'Friend request accepted!' });
  } catch (err) { next(err); }
});

// ─── POST /api/friends/reject/:userId ─────────────────────────────────────────
router.post('/reject/:userId', protect, async (req, res, next) => {
  try {
    const senderId = req.params.userId;
    const [me, sender] = await Promise.all([
      User.findById(req.user._id),
      User.findById(senderId)
    ]);

    me.friendRequestsReceived = (me.friendRequestsReceived || []).filter(id => id.toString() !== senderId);
    if (sender) {
      sender.friendRequestsSent = (sender.friendRequestsSent || []).filter(id => id.toString() !== req.user._id.toString());
      await sender.save();
    }

    await me.save();
    res.json({ success: true, message: 'Request rejected.' });
  } catch (err) { next(err); }
});

// ─── DELETE /api/friends/:userId ──────────────────────────────────────────────
router.delete('/:userId', protect, async (req, res, next) => {
  try {
    const friendId = req.params.userId;
    await User.findByIdAndUpdate(req.user._id, { $pull: { friends: friendId } });
    await User.findByIdAndUpdate(friendId, { $pull: { friends: req.user._id } });
    res.json({ success: true, message: 'Friend removed.' });
  } catch (err) { next(err); }
});

module.exports = router;
