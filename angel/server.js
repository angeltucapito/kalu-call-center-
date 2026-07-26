const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const fetch = require('node-fetch');

const app = express();

app.use(cors());
app.use(express.json());

// Servir la carpeta uploads estáticamente para acceder a los videos subidos
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
// Servir el frontend estáticamente en la raíz del servidor
app.use(express.static(__dirname));

// Asegurar existencia de carpeta uploads
const UPLOADS_DIR = path.join(__dirname, 'uploads');
if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR);
}

// Configuración de multer para guardar videos locales en la carpeta uploads
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, UPLOADS_DIR);
    },
    filename: function (req, file, cb) {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        const ext = path.extname(file.originalname) || '.mp4';
        cb(null, 'video-' + uniqueSuffix + ext);
    }
});
const upload = multer({ storage: storage });

// Archivos JSON que actúan como base de datos local
const ARTICLES_DB = path.join(__dirname, 'db_articles.json');
const SHORTS_DB = path.join(__dirname, 'db_shorts.json');

// Inicializar archivos de bases de datos si no existen
const defaultArticles = [
    {
        id: 1,
        title: "Cómo mejorar la experiencia del cliente en tu callcenter",
        category: "Atención al Cliente",
        image: "https://images.unsplash.com/photo-1552664730-d307ca884978?w=800&h=400&fit=crop",
        author: "Kalu Team",
        date: "17 de junio, 2026",
        comments: 12,
        excerpt: "La experiencia del cliente es el factor más importante para la fidelización. Descubre estrategias efectivas para transformar tu servicio de atención al cliente y superar las expectativas de tus usuarios.",
        content: "<p>En el mundo actual, la <strong>atención al cliente</strong> no es solo resolver quejas, sino crear una experiencia memorable. Un usuario satisfecho es el mejor embajador para tu marca.</p><p>Implementar tecnologías como CRMs modernos, sistemas omnicanal y agentes bien capacitados son el pilar para transformar llamadas ordinarias en ventas exitosas.</p><h3>Tres claves para el éxito</h3><ul><li>Empatía activa con el cliente.</li><li>Respuestas rápidas y precisas.</li><li>Seguimiento post-llamada.</li></ul>"
    },
    {
        id: 2,
        title: "5 herramientas tecnológicas para optimizar tu callcenter",
        category: "Tecnología",
        image: "https://images.unsplash.com/photo-1497366216548-37526070297c?w=200&h=150&fit=crop",
        author: "Kalu Team",
        date: "14 de junio, 2026",
        comments: 4,
        excerpt: "Conoce las herramientas esenciales (CRM, marcadores predictivos y canales integrados) que tu equipo necesita para triplicar su productividad.",
        content: "<p>La tecnología es el gran diferenciador de los callcenters modernos. Sin las herramientas adecuadas, los agentes pierden tiempo valioso en marcar números o buscar datos.</p>"
    }
];

if (!fs.existsSync(ARTICLES_DB)) {
    fs.writeFileSync(ARTICLES_DB, JSON.stringify(defaultArticles, null, 2), 'utf-8');
}

const defaultShorts = {
    tiktokAccount: "",
    tiktokManualVideos: [],
    localVideos: []
};

if (!fs.existsSync(SHORTS_DB)) {
    fs.writeFileSync(SHORTS_DB, JSON.stringify(defaultShorts, null, 2), 'utf-8');
}

// Helpers para lectura y escritura
function readArticles() {
    try {
        return JSON.parse(fs.readFileSync(ARTICLES_DB, 'utf-8'));
    } catch (e) {
        return [];
    }
}

function writeArticles(data) {
    fs.writeFileSync(ARTICLES_DB, JSON.stringify(data, null, 2), 'utf-8');
}

function readShorts() {
    try {
        return JSON.parse(fs.readFileSync(SHORTS_DB, 'utf-8'));
    } catch (e) {
        return defaultShorts;
    }
}

function writeShorts(data) {
    fs.writeFileSync(SHORTS_DB, JSON.stringify(data, null, 2), 'utf-8');
}

// ============================================================================
// API ENDPOINTS: BLOG / ARTÍCULOS
// ============================================================================

// Obtener todos los artículos del blog
app.get('/api/blog/articles', (req, res) => {
    res.json(readArticles());
});

// Crear un artículo en el blog
app.post('/api/blog/articles', (req, res) => {
    const { title, category, image, author, date, excerpt, content } = req.body;
    
    if (!title || !category || !image || !excerpt || !content) {
        return res.status(400).json({ error: 'Faltan campos obligatorios' });
    }

    const articles = readArticles();
    const newArticle = {
        id: Date.now(),
        title,
        category,
        image,
        author: author || 'Kalu Team',
        date: date || new Date().toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' }),
        comments: 0,
        excerpt,
        content
    };

    articles.unshift(newArticle);
    writeArticles(articles);
    res.status(201).json(newArticle);
});

// Eliminar un artículo del blog
app.delete('/api/blog/articles/:id', (req, res) => {
    const id = parseInt(req.params.id);
    let articles = readArticles();
    const exists = articles.some(a => a.id === id);
    
    if (!exists) {
        return res.status(404).json({ error: 'Artículo no encontrado' });
    }

    articles = articles.filter(a => a.id !== id);
    writeArticles(articles);
    res.json({ success: true, message: 'Artículo eliminado' });
});

// ============================================================================
// API ENDPOINTS: SHORTS / VIDEOS
// ============================================================================

// Obtener la configuración general de Shorts (cuenta de TikTok y videos manuales)
app.get('/api/shorts/config', (req, res) => {
    const data = readShorts();
    res.json({
        tiktokAccount: data.tiktokAccount || "",
        tiktokManualVideos: data.tiktokManualVideos || []
    });
});

// Guardar la cuenta de TikTok y videos manuales
app.post('/api/shorts/config', (req, res) => {
    const { tiktokAccount, tiktokManualVideos } = req.body;
    const data = readShorts();
    
    if (typeof tiktokAccount === 'string') data.tiktokAccount = tiktokAccount;
    if (Array.isArray(tiktokManualVideos)) data.tiktokManualVideos = tiktokManualVideos;
    
    writeShorts(data);
    res.json({ success: true, message: 'Configuración de Shorts actualizada' });
});

// Obtener videos locales subidos al servidor
app.get('/api/shorts/local', (req, res) => {
    const data = readShorts();
    res.json(data.localVideos || []);
});

// Subir un nuevo video local al servidor
app.post('/api/shorts/upload', upload.single('videoFile'), (req, res) => {
    const { title, author } = req.body;
    
    if (!req.file) {
        return res.status(400).json({ error: 'No se cargó ningún archivo de video.' });
    }
    if (!title || !author) {
        // Si no vienen metadatos, borrar archivo temporal
        fs.unlinkSync(req.file.path);
        return res.status(400).json({ error: 'Faltan título o autor del video.' });
    }

    const data = readShorts();
    const videoUrl = `/uploads/${req.file.filename}`;

    const newVideo = {
        id: Date.now(),
        title,
        author,
        url: videoUrl,
        filename: req.file.filename,
        timestamp: Date.now()
    };

    if (!data.localVideos) data.localVideos = [];
    data.localVideos.unshift(newVideo);
    writeShorts(data);

    res.status(201).json(newVideo);
});

// Eliminar un video local del servidor
app.delete('/api/shorts/local/:id', (req, res) => {
    const id = parseInt(req.params.id);
    const data = readShorts();
    
    if (!data.localVideos) data.localVideos = [];
    const video = data.localVideos.find(v => v.id === id);
    
    if (!video) {
        return res.status(404).json({ error: 'Video no encontrado' });
    }

    // Borrar el archivo de video físico del disco
    const filePath = path.join(UPLOADS_DIR, video.filename);
    if (fs.existsSync(filePath)) {
        try {
            fs.unlinkSync(filePath);
        } catch (e) {
            console.error('Error al borrar el archivo físico:', e);
        }
    }

    data.localVideos = data.localVideos.filter(v => v.id !== id);
    writeShorts(data);
    res.json({ success: true, message: 'Video local eliminado del servidor' });
});

// Scraper local para TikTok (API de contingencia)
app.get('/api/tiktok/user/:username', async (req, res) => {
    const username = String(req.params.username || '').replace(/^@/, '').trim();
    if (!username) return res.status(400).json({ error: 'Se requiere nombre de usuario' });

    try {
        const resp = await fetch(`https://www.tiktok.com/@${username}`, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/115.0.0.0 Safari/537.36',
                'Accept-Language': 'es-ES,es;q=0.9'
            }
        });

        if (!resp.ok) {
            return res.status(502).json({ error: 'TikTok retornó estado ' + resp.status });
        }

        const text = await resp.text();
        let json = null;

        const sigiMatch = text.match(/<script id="SIGI_STATE" type="application\/json">([\s\S]*?)<\/script>/i);
        if (sigiMatch && sigiMatch[1]) {
            try { json = JSON.parse(sigiMatch[1]); } catch (e) {}
        }

        if (!json) {
            const winMatch = text.match(/window\['SIGI_STATE'\]\s*=\s*({[\s\S]*?});/i);
            if (winMatch && winMatch[1]) {
                try { json = JSON.parse(winMatch[1]); } catch (e) {}
            }
        }

        if (!json) {
            return res.status(500).json({ error: 'No se pudo leer SIGI_STATE (bloqueo por CAPTCHA de TikTok)' });
        }

        let videos = [];
        if (json.ItemModule && typeof json.ItemModule === 'object') {
            videos = Object.keys(json.ItemModule).map(id => `https://www.tiktok.com/@${username}/video/${id}`);
        } else {
            const items = (json.props && json.props.pageProps && json.props.pageProps.items) || [];
            if (Array.isArray(items)) {
                videos = items.map(it => `https://www.tiktok.com/@${username}/video/${it.id || it.video?.id || ''}`).filter(u => u.includes('/video/'));
            }
        }

        videos = videos.slice(0, 20);
        return res.json({ videos });
    } catch (err) {
        return res.status(500).json({ error: String(err) });
    }
});

const PORT = process.env.PORT || 8000;
app.listen(PORT, () => {
    console.log(`================================================================`);
    console.log(`🚀 Servidor de KALU corriendo en http://localhost:${PORT}`);
    console.log(`📁 Archivo Base de datos Blog: ${ARTICLES_DB}`);
    console.log(`📁 Archivo Base de datos Shorts: ${SHORTS_DB}`);
    console.log(`================================================================`);
});
