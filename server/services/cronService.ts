import cron from 'node-cron';
import nodemailer from 'nodemailer';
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

export const startCronJob = () => {
  // Run daily at midnight
  cron.schedule('0 0 * * *', async () => {
    try {
      console.log('Running daily warranty check cron job...');
      
      if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
         console.log('Email credentials not configured, skipping cron notifications.');
         return;
      }

      const transporter = nodemailer.createTransport({
        service: 'gmail',
        auth: {
          user: process.env.EMAIL_USER,
          pass: process.env.EMAIL_PASS,
        },
      });

      // 30 days from now
      const targetDate = new Date();
      targetDate.setDate(targetDate.getDate() + 30);
      
      const startOfDay = new Date(targetDate.setHours(0, 0, 0, 0));
      const endOfDay = new Date(targetDate.setHours(23, 59, 59, 999));

      if (mongoose.connection.readyState === 1) {
        const expiringReceipts = await Receipt.find({
          expiryDate: { $gte: startOfDay, $lte: endOfDay },
          isAlertSent: false,
        });

        for (const receipt of expiringReceipts) {
          const mailOptions = {
            from: process.env.EMAIL_USER,
            to: process.env.EMAIL_USER, // Sending to self for demo SaaS
            subject: `Warranty Expiring Soon: ${receipt.itemName}`,
            text: `The warranty for your item "${receipt.itemName}" will expire on ${receipt.expiryDate.toDateString()}.`,
          };

          await transporter.sendMail(mailOptions);
          
          receipt.isAlertSent = true;
          await receipt.save();
          console.log(`Alert sent for receipt: ${receipt._id}`);
        }
      } else {
        // Fallback to local JSON check
        const localReceipts = getLocalReceipts();
        let updated = false;

        for (const receipt of localReceipts) {
          const expiry = new Date(receipt.expiryDate);
          if (expiry >= startOfDay && expiry <= endOfDay && !receipt.isAlertSent) {
            const mailOptions = {
              from: process.env.EMAIL_USER,
              to: process.env.EMAIL_USER,
              subject: `Warranty Expiring Soon: ${receipt.itemName}`,
              text: `The warranty for your item "${receipt.itemName}" will expire on ${expiry.toDateString()}.`,
            };

            await transporter.sendMail(mailOptions);
            
            receipt.isAlertSent = true;
            updated = true;
            console.log(`Alert sent (local) for receipt: ${receipt._id}`);
          }
        }

        if (updated) {
          saveLocalReceipts(localReceipts);
        }
      }
    } catch (error) {
      console.error('Error in cron job:', error);
    }
  });
};
