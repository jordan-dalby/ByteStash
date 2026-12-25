import express from 'express';
import { authenticateToken, getUserFromToken, getTokenFromRequest } from '../middleware/auth.js';
import shareRepository from '../repositories/shareRepository.js';
import Logger from '../logger.js';

const router = express.Router();

// Returns why a share can't be viewed, or null if it can
async function getShareError(req, share) {
  if (!share) {
    return { status: 404, message: 'Share not found' };
  }

  if (share.share?.requiresAuth) {
    const token = getTokenFromRequest(req);

    if (!token) {
      return { status: 401, message: 'Authentication required' };
    }

    if (!(await getUserFromToken(token))) {
      return { status: 401, message: 'Invalid or expired token' };
    }
  }

  if (share.share?.expired) {
    return { status: 410, message: 'Share has expired' };
  }

  return null;
}

router.post('/', authenticateToken, async (req, res) => {
  try {
    const { snippetId, requiresAuth, expiresIn } = req.body;
    const share = await shareRepository.createShare({
      snippetId,
      requiresAuth: !!requiresAuth,
      expiresIn: expiresIn ? parseInt(expiresIn) : null
    }, req.user.id);
    res.status(201).json(share);
  } catch (error) {
    Logger.error('Error creating share:', error);
    if (error.message === 'Unauthorized') {
      res.status(403).json({ error: 'You do not have permission to share this snippet' });
    } else if (error.message === 'Invalid snippet ID') {
      res.status(400).json({ error: 'Invalid snippet ID provided' });
    } else {
      res.status(500).json({ error: 'Failed to create share' });
    }
  }
});

router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const share = await shareRepository.getShare(id);
    const shareError = await getShareError(req, share);

    if (shareError) {
      return res.status(shareError.status).json({ error: shareError.message });
    }

    res.json(share);
  } catch (error) {
    Logger.error('Error getting share:', error);
    res.status(500).json({ error: 'Failed to get share' });
  }
});

// Raw shared snippet endpoint for plain text access
router.get('/:id/:fragmentId/raw', async (req, res) => {
  try {
    const { id, fragmentId } = req.params;
    const share = await shareRepository.getShare(id);
    const shareError = await getShareError(req, share);

    if (shareError) {
      return res.status(shareError.status).send(shareError.message);
    }

    const fragment = share.fragments.find(fragment => fragment.id === parseInt(fragmentId));
    if (!fragment) {
      return res.status(404).send('Fragment not found');
    }

    res.set('Content-Type', 'text/plain; charset=utf-8');
    // Remove carriage returns to fix bash script execution issues
    const normalizedCode = fragment.code.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    res.send(normalizedCode);
  } catch (error) {
    Logger.error('Error in GET /share/:id/raw:', error);
    res.status(500).send('Internal server error');
  }
});

router.get('/snippet/:snippetId', authenticateToken, async (req, res) => {
  try {
    const { snippetId } = req.params;
    const shares = await shareRepository.getSharesBySnippetId(snippetId, req.user.id);
    res.json(shares);
  } catch (error) {
    Logger.error('Error listing shares:', error);
    res.status(500).json({ error: 'Failed to list shares' });
  }
});

router.delete('/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    await shareRepository.deleteShare(id, req.user.id);
    res.json({ success: true });
  } catch (error) {
    Logger.error('Error deleting share:', error);
    res.status(500).json({ error: 'Failed to delete share' });
  }
});

export default router;