import { Router } from 'express';
import { z } from 'zod';
import { AuthenticatedRequest, getUserDb, requireAuth } from '../middleware/auth';

const router = Router();
router.use(requireAuth);

const updateProfileSchema = z.object({
  display_name: z.string().trim().min(1).max(60).optional(),
  bio: z.string().trim().max(240).optional(),
  role_title: z.string().trim().max(60).optional(),
});

router.get('/', async (req: AuthenticatedRequest, res) => {
  try {
    const db = getUserDb(req);
    const { data, error } = await db
      .from('profiles')
      .select('id, email, display_name, avatar_url, bio, role_title, created_at, updated_at')
      .eq('id', req.user!.id)
      .single();

    if (error) {
      res.status(404).json({ error: 'Profile not found.' });
      return;
    }

    res.json({ profile: data });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load profile.' });
  }
});

router.patch('/', async (req: AuthenticatedRequest, res) => {
  try {
    const parsed = updateProfileSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid profile update payload.' });
      return;
    }

    const db = getUserDb(req);
    const { data, error } = await db
      .from('profiles')
      .update(parsed.data)
      .eq('id', req.user!.id)
      .select('id, email, display_name, avatar_url, bio, role_title, created_at, updated_at')
      .single();

    if (error) {
      res.status(500).json({ error: error.message });
      return;
    }

    res.json({ profile: data });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to update profile.' });
  }
});

export default router;
