import { Router, Response } from 'express';
import { authMiddleware, AuthRequest } from '../middleware/auth';
import { Project } from '../models/Project';
import mongoose from 'mongoose';

const router = Router();
router.use(authMiddleware);

// GET /api/projects — list user's projects
router.get('/', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const projects = await Project.find({ userId: req.user!._id })
      .sort({ updatedAt: -1 })
      .select('-pages'); // don't return full pages on list
    res.json({ success: true, data: projects });
  } catch {
    res.status(500).json({ success: false, error: 'Failed to load projects' });
  }
});

// POST /api/projects — create project
router.post('/', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { name, pages, settings } = req.body;
    if (!name?.trim()) {
      res.status(400).json({ success: false, error: 'Project name is required' });
      return;
    }
    const project = await Project.create({
      name: name.trim(),
      userId: req.user!._id,
      pages: (pages && pages.length > 0) ? pages : [{
        id: new mongoose.Types.ObjectId().toString(),
        name: 'Home',
        slug: 'home',
        sections: [],
        meta: { title: name.trim(), description: '', keywords: '' },
      }],
      settings: settings ?? { fonts: ['Inter'], globalStyles: '', primaryColor: '#6370f1' },
      version: 1,
    });
    res.status(201).json({ success: true, data: project });
  } catch {
    res.status(500).json({ success: false, error: 'Failed to create project' });
  }
});

// GET /api/projects/:id — get single project with pages
router.get('/:id', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      res.status(400).json({ success: false, error: 'Invalid project ID' });
      return;
    }
    const project = await Project.findOne({ _id: req.params.id, userId: req.user!._id });
    if (!project) {
      res.status(404).json({ success: false, error: 'Project not found' });
      return;
    }
    res.json({ success: true, data: project });
  } catch {
    res.status(500).json({ success: false, error: 'Failed to load project' });
  }
});

// PUT /api/projects/:id — update project
router.put('/:id', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      res.status(400).json({ success: false, error: 'Invalid project ID' });
      return;
    }
    const { name, pages, settings, description } = req.body;
    const update: Record<string, unknown> = { updatedAt: new Date() };
    if (name !== undefined) update.name = String(name).trim().slice(0, 200);
    if (pages !== undefined) update.pages = pages;
    if (settings !== undefined) update.settings = settings;
    if (description !== undefined) update.description = String(description).slice(0, 500);

    const project = await Project.findOneAndUpdate(
      { _id: req.params.id, userId: req.user!._id },
      { $set: update, $inc: { version: 1 } },
      { new: true }
    );
    if (!project) {
      res.status(404).json({ success: false, error: 'Project not found' });
      return;
    }
    res.json({ success: true, data: project });
  } catch {
    res.status(500).json({ success: false, error: 'Failed to update project' });
  }
});

// DELETE /api/projects/:id
router.delete('/:id', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      res.status(400).json({ success: false, error: 'Invalid project ID' });
      return;
    }
    const deleted = await Project.findOneAndDelete({ _id: req.params.id, userId: req.user!._id });
    if (!deleted) {
      res.status(404).json({ success: false, error: 'Project not found' });
      return;
    }
    res.json({ success: true, message: 'Project deleted' });
  } catch {
    res.status(500).json({ success: false, error: 'Failed to delete project' });
  }
});

// POST /api/projects/:id/publish — publish website live
router.post('/:id/publish', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      res.status(400).json({ success: false, error: 'Invalid project ID' });
      return;
    }
    const { html, slug } = req.body;
    if (!html || typeof html !== 'string') {
      res.status(400).json({ success: false, error: 'Compiled HTML content is required to publish' });
      return;
    }

    const cleanSlug = (slug || req.params.id)
      .toLowerCase()
      .replace(/[^a-z0-9-_]/g, '-')
      .replace(/--+/g, '-');

    const project = await Project.findOneAndUpdate(
      { _id: req.params.id, userId: req.user!._id },
      {
        $set: {
          isPublished: true,
          publishedHtml: html,
          publishedAt: new Date(),
          publishedSlug: cleanSlug,
          updatedAt: new Date(),
        },
      },
      { new: true }
    );

    if (!project) {
      res.status(404).json({ success: false, error: 'Project not found' });
      return;
    }

    const host = req.get('host') || 'localhost:5000';
    const protocol = req.protocol || 'http';
    const liveUrl = `${protocol}://${host}/live/${cleanSlug}`;

    res.json({
      success: true,
      data: {
        liveUrl,
        slug: cleanSlug,
        publishedAt: project.publishedAt,
      },
    });
  } catch (err: any) {
    console.error('Publish error:', err);
    res.status(500).json({ success: false, error: 'Failed to publish project' });
  }
});

export default router;
