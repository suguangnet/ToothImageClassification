const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const axios = require('axios');

const app = express();
const PORT = 3000;

// 创建 images 目录
const imagesDir = path.join(__dirname, 'images');
if (!fs.existsSync(imagesDir)) {
    fs.mkdirSync(imagesDir, { recursive: true });
}

// 配置 multer
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, imagesDir);
    },
    filename: (req, file, cb) => {
        const timestamp = Date.now();
        const ext = path.extname(file.originalname);
        const name = path.basename(file.originalname, ext);
        cb(null, `${name}_${timestamp}${ext}`);
    }
});

const upload = multer({ 
    storage: storage,
    fileFilter: (req, file, cb) => {
        const allowedMimes = ['image/jpeg', 'image/png'];
        if (allowedMimes.includes(file.mimetype)) {
            cb(null, true);
        } else {
            cb(new Error('仅支持 JPG 和 PNG 格式'));
        }
    }
});

// 静态文件服务
app.use(express.static(__dirname));
app.use(express.json());

// 上传并保存到本地
app.post('/upload-local', upload.single('file'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ success: false, message: '未接收到文件' });
        }

        const fileInfo = {
            filename: req.file.filename,
            originalName: req.file.originalname,
            size: req.file.size,
            path: `/images/${req.file.filename}`,
            patientId: req.body.patient_id,
            classification: req.body.classification,
            timestamp: new Date().toISOString()
        };

        res.json({
            success: true,
            message: '图片已保存到本地',
            file: fileInfo
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

// 上传到远程服务器
app.post('/upload-remote', upload.single('file'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ success: false, message: '未接收到文件' });
        }

        const CONFIG = {
            baseUrl: 'https://workflow-api.dev.chohotech.com/workflow',
            userId: 'gedengte-api',
            userGroup: 'APIClient',
            zhToken: 'wkIdFgUFrI2nIKMfpYR9daTnHDJ8ZZVxJmRcI7tcRsZsu1JTbQ8Z3VT8uodsxS'
        };

        const formData = new FormData();
        const fileBuffer = fs.readFileSync(req.file.path);
        const blob = new Blob([fileBuffer], { type: req.file.mimetype });
        formData.append('file', blob, req.file.originalname);
        formData.append('patient_id', req.body.patient_id);
        formData.append('classification', req.body.classification);
        formData.append('user_id', CONFIG.userId);
        formData.append('user_group', CONFIG.userGroup);

        const response = await axios.post(`${CONFIG.baseUrl}/upload`, formData, {
            headers: {
                'zh_token': CONFIG.zhToken,
                'Content-Type': 'multipart/form-data'
            }
        });

        res.json({
            success: true,
            message: '图片已上传到远程服务器',
            file: req.file.filename,
            remote: response.data
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

// 获取已保存的图片列表
app.get('/api/images', (req, res) => {
    fs.readdir(imagesDir, (err, files) => {
        if (err) {
            return res.status(500).json({ success: false, message: err.message });
        }

        const imageFiles = files.filter(f => 
            ['.jpg', '.jpeg', '.png'].includes(path.extname(f).toLowerCase())
        );

        res.json({
            success: true,
            images: imageFiles.map(f => ({
                filename: f,
                path: `/images/${f}`,
                size: fs.statSync(path.join(imagesDir, f)).size
            }))
        });
    });
});

app.listen(PORT, () => {
    console.log(`服务器运行在 http://localhost:${PORT}`);
    console.log(`图片保存目录: ${imagesDir}`);
});
