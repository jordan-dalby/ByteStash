import express from 'express';
import jwt from 'jsonwebtoken';
import { JWT_SECRET, TOKEN_EXPIRY, ALLOW_NEW_ACCOUNTS, DISABLE_ACCOUNTS, DISABLE_INTERNAL_ACCOUNTS, getOrCreateAnonymousUser, authenticateToken, getUserFromToken, getTokenFromRequest, setAuthCookie, clearAuthCookie, ALLOW_PASSWORD_CHANGES } from '../middleware/auth.js';
import userService from '../services/userService.js';
import userRepository from '../repositories/userRepository.js';
import snippetRepository from '../repositories/snippetRepository.js';
import { isAdmin } from '../middleware/adminAuth.js';
import Logger from '../logger.js';

const router = express.Router();

router.get('/config', async (req, res) => {
  try {
    const userCount = await userRepository.count();
    const hasUsers = userCount > 0;
    
    res.json({ 
      authRequired: true,
      allowNewAccounts: !DISABLE_ACCOUNTS && (!hasUsers || ALLOW_NEW_ACCOUNTS),
      hasUsers,
      disableAccounts: DISABLE_ACCOUNTS,
      disableInternalAccounts: DISABLE_INTERNAL_ACCOUNTS,
      allowPasswordChanges: ALLOW_PASSWORD_CHANGES
    });
  } catch (error) {
    Logger.error('Error getting auth config:', error);
    res.status(500).json({ error: 'Failed to get auth configuration' });
  }
});

router.post('/register', async (req, res) => {
  try {
    if (DISABLE_ACCOUNTS) {
      return res.status(403).json({ error: 'Accounts are disabled' });
    }

    if (DISABLE_INTERNAL_ACCOUNTS) {
      return res.status(403).json({ error: 'Internal account registration is disabled' });
    }

    const userCount = await userRepository.count();
    const hasUsers = userCount > 0;
    
    if (hasUsers && !ALLOW_NEW_ACCOUNTS) {
      return res.status(403).json({ error: 'New account registration is disabled' });
    }

    const { username, password } = req.body;
    const user = await userService.createUser(username, password);
    
    if (!hasUsers) {
      await snippetRepository.assignOrphanedSnippets(user.id);
    }
    
    const token = jwt.sign({ 
      id: user.id,
      username: user.username 
    }, JWT_SECRET, 
      TOKEN_EXPIRY ? { expiresIn: TOKEN_EXPIRY } : undefined
    );    

    setAuthCookie(req, res, token);
    res.json({
      token,
      user: {
        id: user.id,
        username: user.username,
        created_at: user.created_at,
        is_admin: isAdmin(user)
      }
    });
  } catch (error) {
    Logger.error('Registration error:', error);
    res.status(400).json({ error: error.message });
  }
});

router.post('/login', async (req, res) => {
  try {
    if (DISABLE_INTERNAL_ACCOUNTS) {
      return res.status(403).json({ error: 'Internal accounts are disabled' });
    }

    const { username, password } = req.body;
    const user = await userService.validateUser(username, password);

    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    if (user.is_active === 0 || user.is_active === false) {
      return res.status(403).json({ error: 'Account has been deactivated' });
    }

    await userRepository.updateLastLogin(user.id);

    const token = jwt.sign({
      id: user.id,
      username: user.username
    }, JWT_SECRET,
      TOKEN_EXPIRY ? { expiresIn: TOKEN_EXPIRY } : undefined
    );

    const userResponse = {
      ...user,
      is_admin: isAdmin(user)
    };

    setAuthCookie(req, res, token);
    res.json({ token, user: userResponse });
  } catch (error) {
    Logger.error('Login error:', error);
    res.status(500).json({ error: 'An error occurred during login' });
  }
});

router.get('/verify', async (req, res) => {
  const token = getTokenFromRequest(req);

  if (!token) {
    return res.status(401).json({ valid: false });
  }

  try {
    const user = await getUserFromToken(token);

    if (!user) {
      clearAuthCookie(req, res);
      return res.status(401).json({ valid: false });
    }

    if (!req.headers['bytestashauth']) {
      setAuthCookie(req, res, token);
    }

    res.status(200).json({
      valid: true,
      user: {
        id: user.id,
        username: user.username,
        created_at: user.created_at,
        is_admin: isAdmin(user),
        oidc_id: user.oidc_id || undefined
      }
    });
  } catch (err) {
    res.status(401).json({ valid: false });
  }
});

router.post('/logout', (req, res) => {
  clearAuthCookie(req, res);
  res.json({ success: true });
});

router.post('/anonymous', async (req, res) => {
  if (!DISABLE_ACCOUNTS) {
    return res.status(403).json({ error: 'Anonymous login not allowed' });
  }

  try {
    const anonymousUser = await getOrCreateAnonymousUser();
    const token = jwt.sign({ 
      id: anonymousUser.id,
      username: anonymousUser.username 
    }, JWT_SECRET, {
      expiresIn: TOKEN_EXPIRY
    });

    setAuthCookie(req, res, token);
    res.json({ token, user: anonymousUser });
  } catch (error) {
    Logger.error('Error in anonymous login:', error);
    res.status(500).json({ error: 'Failed to create anonymous session' });
  }
});

router.post('/change-password', authenticateToken, async (req, res) => {
  try {
    if (!ALLOW_PASSWORD_CHANGES) {
      return res.status(403).json({ error: 'Password changes are disabled' });
    }

    if (DISABLE_INTERNAL_ACCOUNTS) {
      return res.status(403).json({ error: 'Internal accounts are disabled' });
    }

    const { currentPassword, newPassword } = req.body;
    const userId = req.user.id;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: 'Current password and new password are required' });
    }

    // Check if user is using OIDC authentication
    const user = await userService.findById(userId);
    if (user?.oidc_id) {
      return res.status(403).json({ error: 'Password change not available for external authentication accounts' });
    }

    await userService.changePassword(userId, currentPassword, newPassword);
    
    res.json({ success: true, message: 'Password changed successfully' });
  } catch (error) {
    Logger.error('Change password error:', error);
    res.status(400).json({ error: error.message });
  }
});

export default router;