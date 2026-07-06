import { Request, Response } from 'express';
import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';
import Receipt from '../models/Receipt.js';

const dataDir = path.join(process.cwd(), 'data');
const dbFile = path.join(dataDir, 'receipts.json');

// Helper to load local receipts
const getLocalReceipts = (): any[] => {
  try {
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
    if (!fs.existsSync(dbFile)) {
      fs.writeFileSync(dbFile, JSON.stringify([]));
      return [];
    }
    const raw = fs.readFileSync(dbFile, 'utf8');
    return JSON.parse(raw);
  } catch (err) {
    console.error('Error reading local JSON db:', err);
    return [];
  }
};

// Helper to save local receipts
const saveLocalReceipts = (receipts: any[]): void => {
  try {
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
    fs.writeFileSync(dbFile, JSON.stringify(receipts, null, 2));
  } catch (err) {
    console.error('Error writing local JSON db:', err);
  }
};

export const uploadReceipt = async (req: Request, res: Response): Promise<void> => {
  try {
    const { itemName, price, purchaseDate, warrantyMonths, tags } = req.body;
    
    if (!req.file) {
      res.status(400).json({ message: 'Receipt image/pdf is required' });
      return;
    }

    const purchaseDateObj = new Date(purchaseDate);
    const expiryDateObj = new Date(purchaseDateObj);
    expiryDateObj.setMonth(expiryDateObj.getMonth() + parseInt(warrantyMonths, 10));

    const parsedTags = tags ? tags.split(',').map((t: string) => t.trim()).filter(Boolean) : [];
    
    // Choose between Cloudinary image URL and local server static path
    const imageUrl = req.file.path.startsWith('http') 
      ? req.file.path 
      : `/uploads/${req.file.filename}`;

    if (mongoose.connection.readyState === 1) {
      const newReceipt = new Receipt({
        userId: 'default_user', // Hardcoded for single user SaaS demo
        itemName,
        price: parseFloat(price),
        purchaseDate: purchaseDateObj,
        warrantyMonths: parseInt(warrantyMonths, 10),
        expiryDate: expiryDateObj,
        imageUrl,
        tags: parsedTags,
      });

      await newReceipt.save();
      res.status(201).json(newReceipt);
    } else {
      // Fallback to local JSON storage
      const localReceipts = getLocalReceipts();
      const newReceipt = {
        _id: new mongoose.Types.ObjectId().toString(),
        userId: 'default_user',
        itemName,
        price: parseFloat(price),
        purchaseDate: purchaseDateObj.toISOString(),
        warrantyMonths: parseInt(warrantyMonths, 10),
        expiryDate: expiryDateObj.toISOString(),
        imageUrl,
        tags: parsedTags,
        isAlertSent: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      
      localReceipts.push(newReceipt);
      saveLocalReceipts(localReceipts);
      res.status(201).json(newReceipt);
    }
  } catch (error: any) {
    console.error('Upload Error:', error);
    res.status(500).json({ message: 'Error uploading receipt', error: error.message });
  }
};

export const getReceipts = async (req: Request, res: Response): Promise<void> => {
  try {
    if (mongoose.connection.readyState === 1) {
      const receipts = await Receipt.find().sort({ createdAt: -1 });
      res.status(200).json(receipts);
    } else {
      // Fallback to local JSON storage
      const receipts = getLocalReceipts();
      receipts.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      res.status(200).json(receipts);
    }
  } catch (error: any) {
    res.status(500).json({ message: 'Error fetching receipts', error: error.message });
  }
};

export const deleteReceipt = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    if (mongoose.connection.readyState === 1) {
      await Receipt.findByIdAndDelete(id);
      res.status(200).json({ message: 'Receipt deleted successfully' });
    } else {
      // Fallback to local JSON storage
      let localReceipts = getLocalReceipts();
      localReceipts = localReceipts.filter(r => r._id !== id);
      saveLocalReceipts(localReceipts);
      res.status(200).json({ message: 'Receipt deleted successfully' });
    }
  } catch (error: any) {
    res.status(500).json({ message: 'Error deleting receipt', error: error.message });
  }
};
