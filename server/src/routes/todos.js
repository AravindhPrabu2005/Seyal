import express from 'express';
import { todoStore } from '../services/storeService.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();
router.use(requireAuth);

// GET /api/todos - list user's todos
router.get('/', async (req, res) => {
  try {
    const todos = await todoStore.find({ userId: req.userId });
    return res.json({ success: true, count: todos.length, data: todos });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// POST /api/todos - create todo
router.post('/', async (req, res) => {
  try {
    const { title, description, priority, category, dueDate, subtasks, tags, isMyDay, isImportant, reminderDate, repeat, notes, focusMinutes, linkedNoteId } = req.body;
    if (!title) {
      return res.status(400).json({ success: false, message: 'Title is required' });
    }

    const todo = await todoStore.create({
      userId: req.userId,
      title: title.trim(),
      description: description || '',
      priority: priority || 'medium',
      category: category || 'General',
      dueDate: dueDate ? new Date(dueDate) : null,
      subtasks: subtasks || [],
      tags: tags || [],
      isMyDay: Boolean(isMyDay),
      isImportant: Boolean(isImportant),
      reminderDate: reminderDate ? new Date(reminderDate) : null,
      repeat: repeat || 'none',
      notes: notes || '',
      focusMinutes: Number(focusMinutes) || 0,
      linkedNoteId: linkedNoteId || null,
      completed: false,
    });

    return res.status(201).json({ success: true, data: todo });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// PUT /api/todos/:id - update todo
router.put('/:id', async (req, res) => {
  try {
    const todo = await todoStore.findById(req.params.id);
    if (!todo) {
      return res.status(404).json({ success: false, message: 'Todo not found' });
    }
    if (todo.userId.toString() !== req.userId) {
      return res.status(403).json({ success: false, message: 'Unauthorized' });
    }

    const updates = { ...req.body };
    if (updates.completed !== undefined) {
      updates.completedAt = updates.completed ? new Date() : null;
    }

    const updated = await todoStore.findByIdAndUpdate(req.params.id, updates, { new: true });
    return res.json({ success: true, data: updated });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// PATCH /api/todos/:id/toggle - toggle completion
router.patch('/:id/toggle', async (req, res) => {
  try {
    const todo = await todoStore.findById(req.params.id);
    if (!todo || todo.userId.toString() !== req.userId) {
      return res.status(404).json({ success: false, message: 'Todo not found' });
    }

    const nextCompleted = !todo.completed;
    const updated = await todoStore.findByIdAndUpdate(
      req.params.id,
      {
        completed: nextCompleted,
        completedAt: nextCompleted ? new Date() : null,
      },
      { new: true }
    );

    return res.json({ success: true, data: updated });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// PATCH /api/todos/:id/star - toggle important/starred (Microsoft To Do style)
router.patch('/:id/star', async (req, res) => {
  try {
    const todo = await todoStore.findById(req.params.id);
    if (!todo || todo.userId.toString() !== req.userId) {
      return res.status(404).json({ success: false, message: 'Todo not found' });
    }

    const updated = await todoStore.findByIdAndUpdate(
      req.params.id,
      { isImportant: !todo.isImportant },
      { new: true }
    );

    return res.json({ success: true, data: updated });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// PATCH /api/todos/:id/my-day - toggle My Day focus
router.patch('/:id/my-day', async (req, res) => {
  try {
    const todo = await todoStore.findById(req.params.id);
    if (!todo || todo.userId.toString() !== req.userId) {
      return res.status(404).json({ success: false, message: 'Todo not found' });
    }

    const updated = await todoStore.findByIdAndUpdate(
      req.params.id,
      { isMyDay: !todo.isMyDay },
      { new: true }
    );

    return res.json({ success: true, data: updated });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// DELETE /api/todos/:id - delete todo
router.delete('/:id', async (req, res) => {
  try {
    const todo = await todoStore.findById(req.params.id);
    if (!todo || todo.userId.toString() !== req.userId) {
      return res.status(404).json({ success: false, message: 'Todo not found' });
    }

    await todoStore.findByIdAndDelete(req.params.id);
    return res.json({ success: true, message: 'Todo deleted successfully' });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

export default router;
