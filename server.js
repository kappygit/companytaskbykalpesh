const express = require('express');
const cors = require('cors');
const fs = require('fs-extra');
const path = require('path');

const app = express();
const PORT = 3000;

app.use(cors());

app.use(express.raw({ type: 'application/octet-stream', limit: '10mb' }));
app.use(express.json());

const UPLOADS_DIR = path.join(__dirname, 'uploads');
const TEMP_DIR = path.join(__dirname, 'uploads', 'temp');


fs.ensureDirSync(UPLOADS_DIR);
fs.ensureDirSync(TEMP_DIR);



app.get('/', (req, res) => {
    res.send('File Upload Server Running');
});


app.post('/upload-init', (req, res) => {
    const { filename, size } = req.body;
    if (!filename) return res.status(400).json({ error: 'Filename required' });
    
  
    const MIN_SIZE = 5 * 1024 * 1024;
    if (size && size < MIN_SIZE) {
        return res.status(400).json({ error: 'File too small. Minimum size is 5MB.' });
    }

  
    const tempPath = path.join(TEMP_DIR, filename);
    if (fs.existsSync(tempPath)) {
        fs.unlinkSync(tempPath);
    }

    res.json({ message: 'Upload initialized' });
});


app.post('/upload-chunk', async (req, res) => {
    const { filename, chunkIndex } = req.query;
    
    if (!filename) return res.status(400).json({ error: 'Filename required' });

    const tempPath = path.join(TEMP_DIR, filename);
    

    try {
        await fs.appendFile(tempPath, req.body);
        res.json({ message: `Chunk ${chunkIndex} received` });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Failed to save chunk' });
    }
});


app.post('/upload-finalize', async (req, res) => {
    const { filename } = req.body;
    
    if (!filename) return res.status(400).json({ error: 'Filename required' });

    const tempPath = path.join(TEMP_DIR, filename);
    const finalPath = path.join(UPLOADS_DIR, filename);

    if (!fs.existsSync(tempPath)) {
        return res.status(404).json({ error: 'Upload not found' });
    }

    const stats = await fs.stat(tempPath);
    const fileSize = stats.size;
    const MIN_SIZE = 5 * 1024 * 1024;

    if (fileSize < MIN_SIZE) {
        await fs.unlink(tempPath);
        return res.status(400).json({ error: 'File too small. Minimum size is 5MB.' });
    }

    try {
        await fs.move(tempPath, finalPath, { overwrite: true });
        res.json({ message: 'Upload complete', path: finalPath, size: fileSize });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Failed to finalize upload' });
    }
});

app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});
