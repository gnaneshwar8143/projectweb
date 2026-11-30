import { Router, Request, Response } from 'express';
import mongoose from 'mongoose';
import { Project } from '../models/Project';

const router = Router();

// GET /live/:slug — serve live published website
router.get('/:slug', async (req: Request, res: Response): Promise<void> => {
  try {
    const { slug } = req.params;
    let query: any = { publishedSlug: slug.toLowerCase() };

    if (mongoose.Types.ObjectId.isValid(slug)) {
      query = {
        $or: [
          { publishedSlug: slug.toLowerCase() },
          { _id: slug },
        ],
      };
    }

    const project = await Project.findOne(query);

    if (!project || !project.isPublished || !project.publishedHtml) {
      res.status(404).send(`
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Website Not Found — WebCraft Studio</title>
  <style>
    body {
      margin: 0; padding: 0; min-height: 100vh; display: flex; align-items: center; justify-content: center;
      background: #090d16; color: #f8fafc; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; text-align: center;
    }
    .card {
      background: #111827; border: 1px solid #1f2937; padding: 48px; border-radius: 20px; max-width: 480px; box-shadow: 0 20px 50px rgba(0,0,0,0.5);
    }
    h1 { font-size: 28px; margin: 0 0 12px; color: #6370f1; }
    p { color: #94a3b8; font-size: 15px; line-height: 1.6; margin: 0 0 24px; }
    a { display: inline-block; background: #6370f1; color: white; padding: 12px 28px; border-radius: 8px; text-decoration: none; font-weight: 600; font-size: 14px; }
  </style>
</head>
<body>
  <div class="card">
    <h1>Site Not Published Yet</h1>
    <p>This WebCraft Studio site either hasn't been published yet or the URL is incorrect.</p>
    <a href="http://localhost:5173/">Open WebCraft Studio</a>
  </div>
</body>
</html>
      `);
      return;
    }

    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(project.publishedHtml);
  } catch (err) {
    console.error('Live site error:', err);
    res.status(500).send('Internal Server Error');
  }
});

export default router;
