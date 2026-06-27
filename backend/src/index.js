import express from 'express';
import cors from 'cors';
import multer from 'multer';
import { joinSession, disconnectAll, getStatus } from './botManager.js';

const app = express();
const upload = multer({ storage: multer.memoryStorage() });

app.use(cors());
app.use(express.json());

// Health check - Railway için
app.get('/', (req, res) => {
    res.json({ status: 'online', message: 'Discord Voice Joiner API' });
});

// Tokens.txt yükle ve ses kanalına bağlan
app.post('/api/join', upload.single('tokens'), async (req, res) => {
    try {
        const { guildId, channelId, mute, deaf } = req.body;

        if (!req.file) return res.status(400).json({ error: 'tokens.txt dosyası gerekli' });
        if (!guildId) return res.status(400).json({ error: 'Sunucu ID gerekli' });
        if (!channelId) return res.status(400).json({ error: 'Kanal ID gerekli' });

        // Token dosyasını oku ve temizle
        const raw = req.file.buffer.toString('utf-8');
        const tokens = raw
            .split(/\r?\n/)
            .map(t => t.trim())
            .filter(t => t.length > 20);

        if (tokens.length === 0) return res.status(400).json({ error: 'Geçerli token bulunamadı' });

        // Bağlantıyı başlat (async, hemen cevap dön)
        res.json({
            success: true,
            message: `${tokens.length} token işleme alındı`,
            tokenCount: tokens.length
        });

        // Arka planda bağlan
        joinSession({
            tokens,
            guildId,
            channelId,
            mute: mute === 'true',
            deaf: deaf === 'true'
        });

    } catch (err) {
        console.error(err);
        res.status(500).json({ error: err.message });
    }
});

// Tüm bağlantıları kes
app.post('/api/disconnect', async (req, res) => {
    await disconnectAll();
    res.json({ success: true, message: 'Tüm bağlantılar kesildi' });
});

// Durum sorgula
app.get('/api/status', (req, res) => {
    res.json(getStatus());
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
    console.log(`✅ API sunucusu çalışıyor: http://localhost:${PORT}`);
});
