import { Router, Response } from 'express';
import { requireAuth, AuthRequest } from '../middlewares/auth.middleware';
import { getAdminClient } from '../services/supabase';

const router = Router();

// Test protected route
router.get('/me', requireAuth, (req: AuthRequest, res: Response) => {
  res.json({
    message: 'Authentication successful',
    user: req.user
  });
});

router.put('/profile', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { name, email, phone, company, currency, timezone, notifications, avatarUrl } = req.body;
    const userId = req.user.id;
    const adminSupabase = getAdminClient();

    // Update Auth User (only include email when it actually changed)
    const authUpdates: { email?: string; user_metadata: { full_name: string } } = {
      user_metadata: { full_name: name },
    };
    if (email && email !== req.user.email) {
      authUpdates.email = email;
    }

    const { error: authError } = await adminSupabase.auth.admin.updateUserById(userId, authUpdates);

    if (authError) {
      return res.status(400).json({ error: authError.message });
    }

    // Update profiles table (allow clearing avatar_url back to null)
    const { error: profileError } = await adminSupabase
      .from('profiles')
      .update({
        full_name: name,
        phone,
        business_name: company,
        currency,
        timezone,
        preferences: notifications,
        avatar_url: avatarUrl ? avatarUrl.trim() : null,
      })
      .eq('id', userId);

    if (profileError) {
      return res.status(400).json({ error: profileError.message });
    }

    res.json({ message: 'Profile updated successfully' });
  } catch (error: any) {
    console.error("Profile update error:", error);
    res.status(500).json({ error: error.message || 'Internal server error' });
  }
});

export default router;
