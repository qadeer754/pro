import express from 'express';
import Post from '../models/Post.js';
import { protect } from '../middleware/auth.js';
import { uploadToCloudinary, deleteFromCloudinary } from '../utils/cloudinary.js';
import slugify from 'slugify';

const router = express.Router();

// GET all posts
router.get('/', async (req, res) => {
  const posts = await Post.find().sort({ createdAt: -1 });
  res.json(posts);
});

// GET by category
router.get('/category/:category', async (req, res) => {
  const posts = await Post.find({ category: req.params.category }).sort({ createdAt: -1 });
  res.json(posts);
});

// GET single post
router.get('/:slug', async (req, res) => {
  const post = await Post.findOne({ slug: req.params.slug });
  if (!post) return res.status(404).json({ message: 'Post not found' });
  res.json(post);
});

// CREATE post (Protected)
router.post('/', protect, async (req, res) => {
  try {
    const { title, heading, paragraph, category } = req.body;
    const imageFile = req.files?.image;

    if (!imageFile) return res.status(400).json({ message: 'Image is required' });

    const image = await uploadToCloudinary(imageFile.data);

    const slug = slugify(title, { lower: true, strict: true });
    const existing = await Post.findOne({ slug });
    if (existing) return res.status(400).json({ message: 'Title must be unique' });

    const post = await Post.create({
      title, heading, paragraph, category,
      image: image.url,
      imagePublicId: image.public_id,
      slug
    });

    res.status(201).json({ success: true, post });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// UPDATE post (Protected)
router.put('/:id', protect, async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);
    if (!post) return res.status(404).json({ message: 'Post not found' });

    const { title, heading, paragraph, category } = req.body;
    let imageUrl = post.image;
    let imagePublicId = post.imagePublicId;

    if (req.files?.image) {
      await deleteFromCloudinary(post.imagePublicId);
      const uploaded = await uploadToCloudinary(req.files.image.data);
      imageUrl = uploaded.url;
      imagePublicId = uploaded.public_id;
    }

    const newSlug = title !== post.title ? slugify(title, { lower: true, strict: true }) : post.slug;

    await Post.findByIdAndUpdate(req.params.id, {
      title, heading, paragraph, category,
      image: imageUrl,
      imagePublicId,
      slug: newSlug
    });

    res.json({ success: true, message: 'Post updated' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// DELETE post (Protected)
router.delete('/:id', protect, async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);
    if (!post) return res.status(404).json({ message: 'Post not found' });

    if (post.imagePublicId) {
      await deleteFromCloudinary(post.imagePublicId);
    }

    await Post.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'Post deleted' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

export default router;