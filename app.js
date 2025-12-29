const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const axios = require('axios');
const cors = require('cors');
const https = require('https');
const url = require('url');

const app = express();
const PORT = 3000;

// 远程接口配置
const CONFIG = {
    baseUrl: 'https://workflow-api.dev.chohotech.com/workflow',
    fileServerUrl: 'https://file-server.dev.chohotech.com',
    userId: 'gedengte-api',
    userGroup: 'APIClient',
    zhToken: 'wkIdFgUFrI2nIKMfpYR9daTnHDJ8ZZVxJmRcI7tcRsZsu1JTbQ8Z3VT8uodsxS'
};

// 分类映射
const classificationMap = {
    '-1': '其他',
    '0': '正面像',
    '2': '正面微笑像',
    '3': '正面咬合像',
    '4': '覆盖像',
    '5': '左侧咬合像',
    '6': '下颌合面像',
    '7': '右侧咬合像',
    '8': '上颌合面像',
    '9': '全景片',
    '10': '侧位片',
    '13': '右45度像',
    '14': '右侧面微笑像',
    '15': '左45度微笑像',
    '16': '左45度像',
    '17': '左侧面微笑像',
    '18': '左侧面像',
    '19': '右侧面像',
    '20': '右45度微笑像',
    '21': '小牙片'
};

// 创建 images 目录
const imagesDir = path.join(__dirname, 'images');
if (!fs.existsSync(imagesDir)) {
    fs.mkdirSync(imagesDir, { recursive: true });
}

// 配置 multer 用于文件上传
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, imagesDir);
    },
    filename: (req, file, cb) => {
        const timestamp = Date.now();
        const ext = path.extname(file.originalname);
        // 正确处理 UTF-8 编码，生成唯一的文件名
        let name = path.basename(file.originalname, ext);
        // 移除特殊字符，只保留中文、英文和数字
        name = name.replace(/[^\w\u4e00-\u9fff-]/g, '_');
        // 使用 encodeURIComponent 对中文进行编码，防止文件系统问题
        const safeName = encodeURIComponent(name).replace(/%/g, '');
        cb(null, `${safeName}_${timestamp}${ext}`);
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

// 中间件
app.use(express.static(__dirname));
app.use(express.json());
app.use(cors());

// 静态文件服务 - 提供 images 目录下的文件
app.use('/images', express.static(imagesDir));

// 健康检查接口
app.get('/health', (req, res) => {
    res.json({ success: true, message: '服务器运行正常' });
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

        const images = imageFiles.map(f => {
            const filePath = path.join(imagesDir, f);
            const stats = fs.statSync(filePath);
            return {
                filename: f,
                path: `/images/${f}`,
                size: stats.size,
                timestamp: stats.mtime.toISOString()
            };
        });

        res.json({
            success: true,
            count: images.length,
            images: images
        });
    });
});

// 上传并保存到本地
app.post('/upload', upload.single('file'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ success: false, message: '未接收到文件' });
        }

        const fileInfo = {
            success: true,
            message: '图片已保存到本地',
            file: {
                filename: req.file.filename,
                // 优先使用前端上传的正常文件名，止则使用原始文件名
                originalName: req.body.originalFilename || req.file.originalname,
                size: req.file.size,
                path: `/images/${req.file.filename}`,
                patientId: req.body.patient_id,
                classification: req.body.classification,
                timestamp: new Date().toISOString()
            }
        };

        // 尝试上传到远程服务器（异步，不阻塞响应）
        uploadToRemote(req.file, req.body).catch(err => {
            console.warn('远程上传失败:', err.message);
        });

        res.json(fileInfo);
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

// 上传到远程服务器
async function uploadToRemote(file, body) {
    try {
        const CONFIG = {
            baseUrl: 'https://workflow-api.dev.chohotech.com/workflow',
            userId: 'gedengte-api',
            userGroup: 'APIClient',
            zhToken: 'wkIdFgUFrI2nIKMfpYR9daTnHDJ8ZZVxJmRcI7tcRsZsu1JTbQ8Z3VT8uodsxS'
        };

        const fileStream = fs.readFileSync(file.path);
        const formData = new FormData();
        
        // 创建 Blob 对象
        const blob = new Blob([fileStream], { type: file.mimetype });
        formData.append('file', blob, file.originalname);
        formData.append('patient_id', body.patient_id);
        formData.append('classification', body.classification);
        formData.append('user_id', CONFIG.userId);
        formData.append('user_group', CONFIG.userGroup);

        const response = await axios.post(`${CONFIG.baseUrl}/upload`, formData, {
            headers: {
                'zh_token': CONFIG.zhToken,
                'Content-Type': 'multipart/form-data'
            },
            timeout: 10000
        });

        console.log('✅ 远程上传成功:', response.data);
        return response.data;
    } catch (error) {
        console.warn('⚠️ 远程上传失败:', error.message);
        throw error;
    }
}

// 获取图片详情
app.get('/api/images/:filename', (req, res) => {
    const filename = req.params.filename;
    const filepath = path.join(imagesDir, filename);

    // 安全检查
    if (!path.resolve(filepath).startsWith(path.resolve(imagesDir))) {
        return res.status(400).json({ success: false, message: '无效的文件路径' });
    }

    if (!fs.existsSync(filepath)) {
        return res.status(404).json({ success: false, message: '文件不存在' });
    }

    const stats = fs.statSync(filepath);
    res.json({
        success: true,
        file: {
            filename: filename,
            path: `/images/${filename}`,
            size: stats.size,
            timestamp: stats.mtime.toISOString()
        }
    });
});

// 删除图片
app.delete('/api/images/:filename', (req, res) => {
    const filename = req.params.filename;
    const filepath = path.join(imagesDir, filename);

    // 安全检查
    if (!path.resolve(filepath).startsWith(path.resolve(imagesDir))) {
        return res.status(400).json({ success: false, message: '无效的文件路径' });
    }

    if (!fs.existsSync(filepath)) {
        return res.status(404).json({ success: false, message: '文件不存在' });
    }

    try {
        fs.unlinkSync(filepath);
        res.json({ success: true, message: '图片已删除' });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// 批量图片分类接口
app.post('/api/classify', async (req, res) => {
    try {
        const { images } = req.body;

        if (!images || typeof images !== 'object') {
            return res.status(400).json({ 
                success: false, 
                message: 'images 参数不合法' 
            });
        }

        const imageKeys = Object.keys(images);
        if (imageKeys.length === 0) {
            return res.status(400).json({ 
                success: false, 
                message: 'images 不能为空' 
            });
        }

        if (imageKeys.length > 64) {
            return res.status(400).json({ 
                success: false, 
                message: 'images 长度不能超过64' 
            });
        }

        console.log(`\n接收到 ${imageKeys.length} 个图片的分类请求`);
        console.log('图片标识:', imageKeys);
        console.log('图片信息:', JSON.stringify(images, null, 2));

        // images 现在是 {safeKey: savedFilename} 的映射
        // 直接调用分类，返回的结果中 key 会是 safeKey
        const classifyResult = await callClassificationAPI(images);

        res.json({
            success: true,
            message: '图片分类成功',
            results: classifyResult
        });
    } catch (error) {
        console.error('\n\u274c 分类错误:', error.message);
        
        // 如果远程 API 失败，使用模拟分类
        if (error.message.includes('404') || error.message.includes('无法连接')) {
            console.warn('\n⚠️ 远程 API 无法使用，使用本地模拟分类...');
            const mockResults = generateMockClassification(req.body.images);
            return res.json({
                success: true,
                message: '图片分类成功 (模拟)',
                results: mockResults
            });
        }
        
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

// 模拟分类结果
function generateMockClassification(images) {
    const results = {};
    const classIds = Object.keys(classificationMap);
    
    for (const [key] of Object.entries(images)) {
        // 随机选择一个分类
        const randomClassId = classIds[Math.floor(Math.random() * classIds.length)];
        const randomConfidence = (Math.random() * 0.3 + 0.7).toFixed(4); // 0.7 - 1.0
        
        results[key] = {
            predict_cls: parseInt(randomClassId),
            confidence: parseFloat(randomConfidence),
            bbox: [320, 240, 640, 480],
            angle: 0,
            scale: 1.0,
            rotation_type: 0,
            flip_type: 0,
            predict_cls_name: classificationMap[randomClassId]
        };
    }
    
    console.log('\ud83e� 模拟分类结果:', results);
    return results;
}

// 调用远程分类接口
async function callClassificationAPI(images) {
    try {
        console.log('\n🚀 开始分类流程...');
        
        // 第一步：上传图片到文件系统并获得URN
        const imageUrns = {};
        for (const [originalName, savedFilename] of Object.entries(images)) {
            console.log(`\n📤 使用保存的文件上传: ${savedFilename}`);
            const urn = await uploadImageToFileSystem(savedFilename);
            imageUrns[originalName] = urn;
            console.log(`✅ 获得 URN: ${urn}`);
        }

        // 第二步：构建请求数据 - 按照朝厚云服务的标准流程
        const requestData = {
            spec_group: "preprocessing",
            spec_name: "image-classification",
            spec_version: "2.0-snapshot",
            user_group: CONFIG.userGroup,
            user_id: CONFIG.userId,
            input_data: {
                images: imageUrns  // 使用URN而不是直接传图片数据
            },
            metadata: {
                request_time: new Date().toISOString()
            }
        };

        console.log('\n📨 发送分类请求到朝厚云服务...');
        console.log('API 地址:', `${CONFIG.baseUrl}/run`);
        console.log('请求数据:', JSON.stringify(requestData).substring(0, 150) + '...');

        // 第三步：调用工作流 API
        const response = await axios.post(
            `${CONFIG.baseUrl}/run`,
            requestData,
            {
                headers: {
                    'Content-Type': 'application/json',
                    'X-ZH-TOKEN': CONFIG.zhToken
                },
                timeout: 30000,
                validateStatus: function () {
                    return true; // 不会拒绝任何状态码
                }
            }
        );

        console.log('\n应答状态码:', response.status);
        console.log('应答数据:', JSON.stringify(response.data).substring(0, 200) + '...');

        // 检查是否为错误的状态码
        if (response.status >= 400) {
            const errorMsg = (response.data && response.data.detail) || response.statusText || '未知错误';
            throw new Error(`API 返回错误 (${response.status}): ${errorMsg}`);
        }

        console.log('\n✅ 工作流 API 响应成功');
        
        // 获取任务 ID
        const runId = response.data.id || response.data.run_id;
        console.log('任务 ID:', runId);
        
        if (!runId) {
            throw new Error('API 未返回任务 ID');
        }
        
        // 第四步：等待任务完成（最多等待180秒）
        console.log('\n⏳ 等待任务完成...');
        const result = await waitForWorkflowCompletion(runId, 180000);
        
        // 第五步：获取任务输出
        console.log('\n📥 获取任务输出...');
        const outputData = await getWorkflowOutput(runId);
        
        console.log('\n✅ 远程 API 返回分类结果');
        
        // 处理响应结果
        if (outputData && outputData.result && outputData.result.results) {
            const enrichedResults = {};
            
            for (const [key, result] of Object.entries(outputData.result.results)) {
                enrichedResults[key] = {
                    ...result,
                    predict_cls_name: classificationMap[String(result.predict_cls)] || '未知类型'
                };
            }

            return enrichedResults;
        }

        return outputData.result && outputData.result.results || {};
    } catch (error) {
        console.error('\n❌ 远程 API 调用失败:', error.message);
        console.error('完整错误:', error);
        
        throw error;
    }
}

// 上传图片到文件系统
async function uploadImageToFileSystem(imageName) {
    try {
        // 第一步：获取上传URL
        const ext = imageName.split('.').pop();
        const uploadUrlResponse = await axios.get(
            `${CONFIG.fileServerUrl}/scratch/${CONFIG.userGroup}/${CONFIG.userId}/upload_url?postfix=${ext}`,
            {
                headers: {
                    'X-ZH-TOKEN': CONFIG.zhToken
                },
                timeout: 10000
            }
        );

        // 返回值是一个JSON字符串，需要解析
        let uploadUrl = uploadUrlResponse.data;
        if (typeof uploadUrl === 'string' && uploadUrl.startsWith('"')) {
            uploadUrl = JSON.parse(uploadUrl);
        }
        console.log(`获取上传地址: ${uploadUrl.substring(0, 80)}...`);

        // 第二步：读取本地文件
        const filePath = path.join(imagesDir, imageName);
        const fileData = fs.readFileSync(filePath);

        // 第三步：使用原生Node.js HTTPS上传，不设置Content-Type
        return new Promise((resolve, reject) => {
            const parsedUrl = url.parse(uploadUrl);
            
            const options = {
                hostname: parsedUrl.hostname,
                port: 443,
                path: parsedUrl.path,
                method: 'PUT',
                headers: {
                    'Content-Length': Buffer.byteLength(fileData)
                }
            };

            const req = https.request(options, (res) => {
                let data = '';
                res.on('data', (chunk) => {
                    data += chunk;
                });
                res.on('end', () => {
                    if (res.statusCode >= 200 && res.statusCode < 300) {
                        console.log('✅ 文件上传成功');
                        
                        // 构造 URN
                        const urlPath = parsedUrl.pathname;
                        console.log('📍 URL路径:', urlPath);
                        const pathParts = urlPath.split('/');
                        console.log('📍 路径部分:', pathParts);
                        // 从第4个索引开始提取（只要年月日和文件名）
                        const filePath_urn = pathParts.slice(4).join('/');
                        console.log('📍 提取的文件路径:', filePath_urn);
                        const urn = `urn:zhfile:o:s:${CONFIG.userGroup}:${CONFIG.userId}:${filePath_urn}`;
                        console.log('📍 最终URN:', urn);
                        
                        resolve(urn);
                    } else {
                        reject(new Error(`上传失败 (${res.statusCode}): ${data}`));
                    }
                });
            });

            req.on('error', (e) => {
                reject(e);
            });

            req.write(fileData);
            req.end();
        });
    } catch (error) {
        console.error(`上传图片 ${imageName} 失败:`, error.message);
        throw error;
    }
}

// 等待工作流完成
async function waitForWorkflowCompletion(workflowId, timeout) {
    const startTime = Date.now();
    const pollInterval = 300; // 每0.3秒轮询一次，与Python示例一致
    
    while (Date.now() - startTime < timeout) {
        try {
            const response = await axios.get(
                `${CONFIG.baseUrl}/run/${workflowId}`,
                {
                    headers: {
                        'X-ZH-TOKEN': CONFIG.zhToken
                    },
                    timeout: 10000
                }
            );
            
            const data = response.data;
            console.log(`任务状态 [${workflowId}]: completed=${data.completed}, failed=${data.failed}`);
            
            if (data.completed) {
                console.log('✅ 任务成功完成');
                return data;
            }
            
            if (data.failed) {
                throw new Error(`任务失败: ${data.reason_public || data.reason}`);
            }
            
            // 继续等待
            await new Promise(resolve => setTimeout(resolve, pollInterval));
        } catch (error) {
            console.error('获取任务状态失败:', error.message);
            throw error;
        }
    }
    
    throw new Error(`等待任务完成超时 (${timeout}ms)`);
}

// 获取工作流输出
async function getWorkflowOutput(workflowId) {
    try {
        const response = await axios.get(
            `${CONFIG.baseUrl}/data/${workflowId}`,
            {
                headers: {
                    'X-ZH-TOKEN': CONFIG.zhToken
                },
                timeout: 10000
            }
        );
        
        console.log('工作流输出:', JSON.stringify(response.data).substring(0, 200) + '...');
        return response.data;
    } catch (error) {
        console.error('获取工作流输出失败:', error.message);
        throw error;
    }
}

// 健康检查
app.get('/health', (req, res) => {
    res.json({
        success: true,
        message: '服务器运行正常',
        port: PORT,
        imagesDir: imagesDir
    });
});

// 启动服务器
app.listen(PORT, '0.0.0.0', () => {
    // 获取本机IP地址
    const os = require('os');
    const interfaces = os.networkInterfaces();
    let localIP = 'localhost';
    
    for (const name of Object.keys(interfaces)) {
        for (const iface of interfaces[name]) {
            // 跳过内部和非IPv4地址
            if (iface.family === 'IPv4' && !iface.internal) {
                localIP = iface.address;
                break;
            }
        }
    }
    
    console.log('\n╔════════════════════════════════════════╗');
    console.log('║    🦷 口腔图片分类系统已启动 🦷        ║');
    console.log('╚════════════════════════════════════════╝\n');
    console.log(`✅ 本地访问: http://localhost:${PORT}`);
    console.log(`🌐 远程访问: http://${localIP}:${PORT}`);
    console.log(`📂 图片保存目录: ${imagesDir}`);
    console.log(`📄 前端文件: file://${__dirname}/index.html`);
    console.log('\n可以在浏览器中打开上述地址使用系统\n');
});

// 优雅关闭
process.on('SIGINT', () => {
    console.log('\n\n关闭服务器...');
    process.exit(0);
});
