import express from 'express';
import { v2 as cloudinary } from 'cloudinary';
import multer from 'multer';
import { requireAuth } from '../middleware/auth.js';
import { userStore } from '../services/storeService.js';

const router = express.Router();

// Configure Cloudinary
cloudinary.config({
  cloud_name: process.env.CLOUD_NAME || process.env.CLOUDINARY_CLOUD_NAME || 'dpoufodoc',
  api_key: process.env.CLOUD_API_KEY || process.env.CLOUDINARY_API_KEY || '419293463141733',
  api_secret: process.env.CLOUD_API_SECRET || process.env.CLOUDINARY_API_SECRET || 'OWPBFCsRlJVDv8M8QAF4ODL6egk',
  secure: true,
});

// Multer memory storage (up to 25MB for media/audio)
const storage = multer.memoryStorage();
const upload = multer({
  storage,
  limits: { fileSize: 25 * 1024 * 1024 }, // 25 MB max
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/') || file.mimetype.startsWith('audio/') || file.mimetype.startsWith('video/')) {
      cb(null, true);
    } else {
      cb(null, true); // Allow all media attachments
    }
  },
});

/**
 * Helper to upload buffer to Cloudinary
 */
const uploadBufferToCloudinary = (buffer, options = {}) => {
  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder: options.folder || 'seyal/uploads',
        transformation: options.transformation,
        resource_type: options.resource_type || 'auto',
      },
      (error, result) => {
        if (error) return reject(error);
        resolve(result);
      }
    );
    uploadStream.end(buffer);
  });
};

// @route   POST /api/upload/image
// @desc    Upload an image (avatar, cover, or attachment) via multipart/form-data
router.post('/image', requireAuth, upload.single('image'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'No image file uploaded.' });
    }

    const { targetType } = req.body; // 'avatar' | 'cover' | 'general'
    const folder = targetType === 'avatar' ? 'seyal/avatars' : targetType === 'cover' ? 'seyal/covers' : 'seyal/uploads';

    const result = await uploadBufferToCloudinary(req.file.buffer, { folder });

    // Automatically update user profile if targetType is avatar or cover
    let updatedUser = null;
    if (targetType === 'avatar') {
      updatedUser = await userStore.findByIdAndUpdate(
        req.userId,
        { avatar: result.secure_url },
        { new: true }
      );
    } else if (targetType === 'cover') {
      updatedUser = await userStore.findByIdAndUpdate(
        req.userId,
        { coverImage: result.secure_url },
        { new: true }
      );
    }

    const userJson = updatedUser ? { ...(updatedUser.toObject ? updatedUser.toObject() : updatedUser) } : null;
    if (userJson) delete userJson.password;

    return res.json({
      success: true,
      url: result.secure_url,
      publicId: result.public_id,
      user: userJson,
      message: `${targetType === 'avatar' ? 'Profile picture' : targetType === 'cover' ? 'Cover image' : 'Image'} uploaded successfully!`,
    });
  } catch (error) {
    console.error('Cloudinary upload error:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Image upload failed. Please try again.',
    });
  }
});

// @route   POST /api/upload/base64
// @desc    Upload base64 image data (e.g. from canvas or file reader)
router.post('/base64', requireAuth, async (req, res) => {
  try {
    const { dataUrl, targetType } = req.body;
    if (!dataUrl) {
      return res.status(400).json({ success: false, message: 'dataUrl is required.' });
    }

    const folder = targetType === 'avatar' ? 'seyal/avatars' : targetType === 'cover' ? 'seyal/covers' : 'seyal/uploads';

    const result = await cloudinary.uploader.upload(dataUrl, {
      folder,
      resource_type: 'image',
    });

    let updatedUser = null;
    if (targetType === 'avatar') {
      updatedUser = await userStore.findByIdAndUpdate(
        req.userId,
        { avatar: result.secure_url },
        { new: true }
      );
    } else if (targetType === 'cover') {
      updatedUser = await userStore.findByIdAndUpdate(
        req.userId,
        { coverImage: result.secure_url },
        { new: true }
      );
    }

    const userJson = updatedUser ? { ...(updatedUser.toObject ? updatedUser.toObject() : updatedUser) } : null;
    if (userJson) delete userJson.password;

    return res.json({
      success: true,
      url: result.secure_url,
      publicId: result.public_id,
      user: userJson,
      message: 'Image uploaded successfully!',
    });
  } catch (error) {
    console.error('Cloudinary base64 upload error:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Image upload failed.',
    });
  }
});

// @route   POST /api/upload/audio
// @desc    Upload voice recording or audio file (.webm, .mp3, .wav, .m4a)
router.post('/audio', requireAuth, upload.single('audio'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'No audio file uploaded.' });
    }

    const result = await uploadBufferToCloudinary(req.file.buffer, {
      folder: 'seyal/audio',
      resource_type: 'video', // Cloudinary handles audio files under the video resource_type
    });

    return res.json({
      success: true,
      url: result.secure_url,
      publicId: result.public_id,
      duration: result.duration || 0,
      format: result.format,
      message: 'Audio recording uploaded successfully!',
    });
  } catch (error) {
    console.error('Audio upload error:', error);
    // Graceful fallback to data URL if Cloudinary errors out
    if (req.file) {
      const mime = req.file.mimetype || 'audio/webm';
      const base64 = req.file.buffer.toString('base64');
      const dataUrl = `data:${mime};base64,${base64}`;
      return res.json({
        success: true,
        url: dataUrl,
        message: 'Audio stored locally as data audio track.',
      });
    }
    return res.status(500).json({
      success: false,
      message: error.message || 'Audio upload failed.',
    });
  }
});

// @route   POST /api/upload/media
// @desc    Generic media uploader for notes (images, audio, files)
router.post('/media', requireAuth, upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'No file provided.' });
    }

    const isAudio = req.file.mimetype.startsWith('audio/');
    const result = await uploadBufferToCloudinary(req.file.buffer, {
      folder: isAudio ? 'seyal/audio' : 'seyal/media',
      resource_type: isAudio ? 'video' : 'auto',
    });

    return res.json({
      success: true,
      url: result.secure_url,
      name: req.file.originalname,
      size: req.file.size,
      mimetype: req.file.mimetype,
      message: 'Media uploaded successfully!',
    });
  } catch (error) {
    if (req.file) {
      const mime = req.file.mimetype;
      const base64 = req.file.buffer.toString('base64');
      return res.json({
        success: true,
        url: `data:${mime};base64,${base64}`,
        name: req.file.originalname,
        size: req.file.size,
        mimetype: req.file.mimetype,
        message: 'Media saved as local track.',
      });
    }
    return res.status(500).json({ success: false, message: error.message || 'Upload failed.' });
  }
});

export default router;
