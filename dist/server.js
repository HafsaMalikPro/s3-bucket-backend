import express from 'express';
import dotenv from 'dotenv';
import { randomUUID } from 'crypto';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import mongoose from 'mongoose';
import { ProductModel } from './product-model.js';
import cors from 'cors';




dotenv.config();
const app = express();
app.use(express.json());
app.use(cors({
    origin: 'http://localhost:3000',
    credentials: true,
}));

const client = new S3Client({
    region: process.env.AWS_REGION,
    credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY
    }
});

const createPresignedUrlWithClient = ({ bucket, key, contentType }) => {
  const command = new PutObjectCommand({
    Bucket: bucket,
    Key: key,
    ContentType: contentType,
  });

  return getSignedUrl(client, command, { expiresIn: 3600 });
};




app.post('/api/get-preassigned-url', async (req, res) => {
  try {
    const { filename, mimeType } = req.body;

    if (!filename || !mimeType) {
      return res.status(400).json({ error: 'filename and mimeType are required' });
    }

    const uniqueId = randomUUID();
    const extension = mimeType.split('/')[1];
    const uniqueFilename = `${uniqueId}-${filename}.${extension}`;

    const url = await createPresignedUrlWithClient({
      bucket: process.env.AWS_S3_BUCKET_NAME,
      key: uniqueFilename,
      contentType: mimeType,
    });

    res.json({ url, filename: uniqueFilename });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to generate presigned URL' });
  }
});


app.post('/api/products', async (req, res) => {
    try {
        // get data from request
        const { name, description, price, filename } = req.body;

        // todo: validate the request using zod
        // Basic validation
        if (!name || !description || !price || !filename) {
            return res.status(400).json({ message: 'All fields are required!' });
        }

        // todo: handle error
        const product = await ProductModel.create({
            name,
            description,
            price,
            filename,
        });

        console.log('product', product);

        res.json({ message: 'success!' });
    } catch (error) {
        console.error('Error creating product:', error);
        res.status(500).json({ message: 'Failed to create product', error: error.message });
    }
});

app.get('/api/products', async (req, res) => {
    try {
        const products = await ProductModel.find();
        res.json(products);
    } catch (error) {
        console.error('Error fetching products:', error);
        res.status(500).json({ message: 'Failed to fetch products', error: error.message });
    }
});

app.get('/', (req, res) => {
    res.send('Hello World!');
});

// MongoDB Connection
const connectDB = async () => {
    try {
        const conn = await mongoose.connect(process.env.MONGODB_URI);
        console.log(`MongoDB Connected: ${conn.connection.host}`);
    } catch (error) {
        console.error('Error connecting to MongoDB:', error.message);
        process.exit(1);
    }
};

// Connect to MongoDB before starting the server
connectDB();

const port =  8000;
app.listen(port, () => {
    console.log(`Server is running on port ${port}`);
});
