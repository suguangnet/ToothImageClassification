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

// 分类列表（按顺序显示）
const classificationOrder = [
    '-1', '0', '2', '3', '4', '5', '6', '7', '8', '9',
    '10', '13', '14', '15', '16', '17', '18', '19', '20', '21'
];

// API 基础 URL - 使用当前访问的主机和端口
const API_BASE_URL = `http://${window.location.hostname}:3000`;

// 图片分类存储（格式：{分类ID: [图片对象数组]}）
let classifiedImages = {};

// 初始化分类对象
classificationOrder.forEach(classId => {
    classifiedImages[classId] = [];
});

// DOM 元素
const dropZone = document.getElementById('dropZone');
const fileInput = document.getElementById('fileInput');
const clearBtn = document.getElementById('clearBtn');
const statusMessage = document.getElementById('statusMessage');
const classificationGrid = document.getElementById('classificationGrid');
const imageModal = document.getElementById('imageModal');
const modalImage = document.getElementById('modalImage');
const modalInfo = document.getElementById('modalInfo');
const uploadInfoContainer = document.getElementById('uploadInfoContainer');

// 初始化
function init() {
    // 拖拽上传
    dropZone.addEventListener('click', () => fileInput.click());
    dropZone.addEventListener('dragover', handleDragOver);
    dropZone.addEventListener('dragleave', handleDragLeave);
    dropZone.addEventListener('drop', handleDrop);

    // 文件输入
    fileInput.addEventListener('change', handleFileSelect);

    // 按钮事件
    clearBtn.addEventListener('click', handleClear);

    // 检查服务器连接
    checkServerConnection();

    // 初始化分类格子
    renderClassificationGrid();
}

// 检查服务器连接
function checkServerConnection() {
    fetch(`${API_BASE_URL}/health`)
        .then(res => res.json())
        .then(data => {
            if (data.success) {
                console.log('✅ 服务器已连接');
                showStatus('✅ 服务器已连接，可以开始上传', 'success');
            }
        })
        .catch(error => {
            console.warn('⚠️ 服务器连接失败:', error.message);
            showStatus('⚠️ 请确保服务器正在运行 (node app.js)', 'error');
        });
}

// 渲染分类格子
function renderClassificationGrid() {
    classificationGrid.innerHTML = classificationOrder.map(classId => {
        const className = classificationMap[classId];
        const images = classifiedImages[classId] || [];
        
        return `
            <div class="classification-box">
                <div class="box-title">${className}</div>
                <div class="box-content" id="box-${classId}">
                    ${images.length === 0 ? '<div class="box-empty">🖼️ 等待图片</div>' : ''}
                </div>
                <div class="box-count" id="count-${classId}">${images.length} 张</div>
            </div>
        `;
    }).join('');
    
    // 添加已分类的图片到格子
    classificationOrder.forEach(classId => {
        const boxContent = document.getElementById(`box-${classId}`);
        const images = classifiedImages[classId];
        
        if (images && images.length > 0) {
            boxContent.innerHTML = images.map(img => `
                <div class="image-thumb" onclick="openImageModal('${img.preview}', '${img.name}', '${classificationMap[classId]}', ${img.confidence || 0}, ${img.rotation_type || 0}, ${img.flip_type || 0})">
                    <img src="${img.preview}" alt="${img.name}">
                    <div class="image-thumb-info" title="${img.name}">
                        ${img.name}<br/>
                        <span style="color: #FFD700;">📊 ${((img.confidence || 0) * 100).toFixed(1)}%</span>
                    </div>
                </div>
            `).join('');
        }
    });
}

// 处理拖拽进入
function handleDragOver(e) {
    e.preventDefault();
    e.stopPropagation();
    dropZone.classList.add('active');
}

// 处理拖拽离开
function handleDragLeave(e) {
    e.preventDefault();
    e.stopPropagation();
    dropZone.classList.remove('active');
}

// 处理文件放置
function handleDrop(e) {
    e.preventDefault();
    e.stopPropagation();
    dropZone.classList.remove('active');

    const files = e.dataTransfer.files;
    processFiles(files);
}

// 处理文件选择
function handleFileSelect(e) {
    const files = e.target.files;
    processFiles(files);
}

// 处理文件
function processFiles(files) {
    if (files.length === 0) return;

    // 需要先进行分类才能添加
    let pendingFiles = [];
    
    for (let file of files) {
        // 验证文件类型
        if (!['image/jpeg', 'image/png'].includes(file.type)) {
            showStatus('❌ 仅支持 JPG 和 PNG 格式的图片', 'error');
            continue;
        }

        const reader = new FileReader();
        reader.onload = (e) => {
            const fileObj = {
                file: file,
                name: file.name,
                preview: e.target.result,
                classification: null
            };
            pendingFiles.push(fileObj);

            // 当所有文件都读取完成后，进行分类
            if (pendingFiles.length === Array.from(files).filter(f => ['image/jpeg', 'image/png'].includes(f.type)).length) {
                classifyFiles(pendingFiles);
            }
        };
        reader.readAsDataURL(file);
    }
}

// 对文件进行分类
async function classifyFiles(files) {
    if (files.length === 0) return;

    // 显示进度条
    showProgress(true);
    // 初始化进度条
    updateProgress(0, '正在上传文件...', '', 0, files.length);
    showStatus('📤 正在上传图片...', 'info');

    try {
        // 第一步：上传图片到服务器
        const uploadedFiles = [];  // {filename: , originalName: , safeKey: }
        for (let i = 0; i < files.length; i++) {
            const fileObj = files[i];
            const formData = new FormData();
            formData.append('file', fileObj.file);
            // 主动传正常的原始文件名（不会被错誤编码）
            formData.append('originalFilename', fileObj.file.name);

            const uploadResponse = await fetch(`${API_BASE_URL}/upload`, {
                method: 'POST',
                body: formData
            });

            const uploadData = await uploadResponse.json();
            
            if (!uploadData.success) {
                showStatus('❌ 图片上传失败：' + uploadData.message, 'error');
                showProgress(false);
                return;
            }
            
            // 保存原始文件名和保存的文件名，以及安全的key
            uploadedFiles.push({
                filename: uploadData.file.filename,
                originalName: uploadData.file.originalName,
                safeKey: uploadData.file.filename
            });
            
            // 每上传一个文件后，更新进度为已上传的个数
            const currentProgress = Math.round(((i + 1) / files.length) * 50);
            updateProgress(currentProgress, `正在上传文件...`, '', i + 1, files.length);
            console.log(`✅ 第 ${i + 1} 张上传成功：${uploadData.file.originalName}`);
            
            // 添加一个小延迟，确保浏览器能得以渲染更新
            await new Promise(resolve => setTimeout(resolve, 100));
        }

        // 更新进度为50%
        updateProgress(50, '图片上传完成，正在分类...', '', files.length, files.length);
        showStatus('🤖 正在进行自动分类...', 'info');

        // 第二步：构建分类请求
        const imagesToClassify = {};
        uploadedFiles.forEach((fileInfo, index) => {
            // 使用 safeKey（保存的文件名）作为key，实际值是保存的文件名
            // 这样不会有乱码问题
            imagesToClassify[fileInfo.safeKey] = fileInfo.filename;
        });

        // 调用分类接口
        console.log('\n🔍 发送分类请求...');
        console.log('请求数据:', imagesToClassify);
        
        const classifyResponse = await fetch(`${API_BASE_URL}/api/classify`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ images: imagesToClassify })
        });

        console.log('响应状态:', classifyResponse.status);

        // 更新进度为75%
        updateProgress(75, '分类处理中...', '', files.length, files.length);

        const classifyData = await classifyResponse.json();
        
        console.log('响应数据:', classifyData);
        
        if (!classifyData.success) {
            showStatus('❌ 自动分类失败：' + classifyData.message, 'error');
            console.error('分类失败的详细信息:', classifyData);
            showProgress(false);
            return;
        }

        console.log('😀 自动分类结果:', classifyData.results);

        // 根据分类结果将图片放入对应的格子
        const results = classifyData.results;
        
        // 构建原始文件名映射：safeKey -> originalName
        const nameMapping = {};
        uploadedFiles.forEach(fileInfo => {
            nameMapping[fileInfo.safeKey] = fileInfo.originalName;
        });
        
        // 重新构建结果对象，使用原始文件名作为key
        const resultsWithOriginalNames = {};
        for (const [safeKey, result] of Object.entries(results)) {
            const originalName = nameMapping[safeKey] || safeKey;
            resultsWithOriginalNames[originalName] = result;
        }
        
        let jsonOutput = JSON.stringify(resultsWithOriginalNames, null, 2);
        
        files.forEach((fileObj, index) => {
            const fileInfo = uploadedFiles[index];
            // 使用 safeKey 查找结果（文件名是保存的文件名）
            const result = results[fileInfo.safeKey];
            if (result) {
                const classId = String(result.predict_cls);
                fileObj.classification = classId;
                fileObj.confidence = result.confidence;
                fileObj.angle = result.angle || 0;
                fileObj.bbox = result.bbox || [320, 240, 640, 480];
                fileObj.scale = result.scale || 1.0;
                fileObj.rotation_type = result.rotation_type || 0;
                fileObj.flip_type = result.flip_type || 0;
                // 使用原始文件名作为显示名称
                fileObj.name = fileInfo.originalName;
                
                // 加入到对应的分类
                if (classifiedImages[classId]) {
                    classifiedImages[classId].push(fileObj);
                } else {
                    classifiedImages[classId] = [fileObj];
                }
            }
        });
        
        // 更新JSON信息
        if (jsonOutput) {
            uploadInfoContainer.innerHTML = `<pre style="background: #f5f5f5; padding: 15px; border-radius: 6px; overflow-x: auto; font-size: 0.85em; line-height: 1.5; color: #333; text-align: left;">${escapeHtml(jsonOutput)}</pre>`;
        }

        // 重新渲染格子
        renderClassificationGrid();
        
        // 更新进度为100%
        updateProgress(100, '✅ 分类完成！', jsonOutput);
        showStatus(`✅ 自动分类完成，已添加 ${files.length} 张图片`, 'success');
        
        // 3秒后关闭进度条
        setTimeout(() => {
            showProgress(false);
        }, 3000);
    } catch (error) {
        console.error('自动分类错误:', error);
        console.error('完整错误信息:', error);
        showStatus('❌ 自动分类失败：' + error.message, 'error');
        showProgress(false);
    }
}

// ... existing code ...

// 处理清空
function handleClear() {
    // 计算所有分类的图片数
    let totalImages = 0;
    classificationOrder.forEach(classId => {
        totalImages += (classifiedImages[classId] || []).length;
    });

    if (totalImages === 0) {
        showStatus('📭 没有待清空的图片', 'info');
        return;
    }

    if (confirm(`确定要清空所有 ${totalImages} 张已分类的图片吗？`)) {
        classificationOrder.forEach(classId => {
            classifiedImages[classId] = [];
        });
        renderClassificationGrid();
        uploadInfoContainer.innerHTML = '<p style="text-align: center; color: #999;">📭 还没有图片输出</p>';
        showStatus('✅ 已清空所有已分类的图片', 'success');
    }
}

// 打开图片预览模态框
function openImageModal(preview, filename, classification, confidence, rotationType, flipType) {
    modalImage.src = preview;
    const confidencePercent = (confidence * 100).toFixed(1);
    const rotationText = rotationType > 0 ? `顺时针旋转${rotationType * 90}°` : '无需旋转';
    const flipText = flipType > 0 ? '需要左右翻转' : '无需翻转';
    
    modalInfo.innerHTML = `
        <div style="text-align: left; color: #333; line-height: 1.8;">
            <p><strong>📸 文件名：</strong> ${filename}</p>
            <p><strong>📋 分类：</strong> <span style="color: #667eea; font-weight: bold;">${classification}</span></p>
            <p><strong>📊 置信度：</strong> <span style="color: #FFD700; font-weight: bold;">${confidencePercent}%</span></p>
            <p><strong>🔄 旋转处理：</strong> ${rotationText}</p>
            <p><strong>⬅️➡️ 翻转处理：</strong> ${flipText}</p>
        </div>
    `;
    imageModal.style.display = 'block';
}

// 关闭图片模态框
function closeImageModal() {
    imageModal.style.display = 'none';
}

// 点击模态框外部关闭
window.onclick = function(event) {
    if (event.target === imageModal) {
        imageModal.style.display = 'none';
    }
}

// 显示状态信息
function showStatus(message, type) {
    statusMessage.textContent = message;
    statusMessage.className = `status-message show status-${type}`;
    
    // 5秒后自动隐藏
    setTimeout(() => {
        statusMessage.classList.remove('show');
    }, 5000);
}

// 转HTML帮助函数
function escapeHtml(text) {
    const map = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;'
    };
    return text.replace(/[&<>"']/g, m => map[m]);
}

// 显示/隐藏进度条
function showProgress(show) {
    const progressOverlay = document.getElementById('progressOverlay');
    if (show) {
        progressOverlay.classList.add('show');
    } else {
        progressOverlay.classList.remove('show');
    }
}

// 更新进度
function updateProgress(percent, message = '', result = '', currentFile = 0, totalFiles = 0) {
    const progressOverlay = document.getElementById('progressOverlay');
    const progressPercent = document.getElementById('progressPercent');
    const progressMessage = document.getElementById('progressMessage');
    const progressResult = document.getElementById('progressResult');
    const progressCircle = document.querySelector('.progress-circle');
    
    // 调试信息
    console.log(`updateProgress: ${percent}%, currentFile: ${currentFile}, totalFiles: ${totalFiles}, message: ${message}`);
    
    // 更新百分比文本
    progressPercent.textContent = percent + '%';
    
    // 更新进度圆的毬度（360度是一个圆）
    const degree = (percent / 100) * 360;
    progressCircle.style.setProperty('--progress', degree + 'deg');
    
    // 更新消息 - 如果提供了文件总数，添加进度提示
    if (totalFiles > 0) {
        // 先清空元素内容
        progressMessage.innerHTML = '';
        
        // 创建第一行消息
        let div1 = document.createElement('div');
        div1.style.marginBottom = '8px';
        div1.textContent = message || '正在处理中...';
        progressMessage.appendChild(div1);
        
        // 创建第二行文件计数
        let div2 = document.createElement('div');
        div2.style.fontSize = '0.9em';
        div2.style.color = '#999';
        div2.innerHTML = `📸 第 <span style="color: #667eea; font-weight: bold;">${currentFile}</span> 张 / 总共 <span style="color: #667eea; font-weight: bold;">${totalFiles}</span> 张`;
        progressMessage.appendChild(div2);
        
        // 强制渲染
        progressMessage.offsetHeight;
    } else if (message) {
        progressMessage.textContent = message;
    }
    
    // 如果是100%，显示结果
    if (percent === 100 && result) {
        progressResult.style.display = 'block';
        progressResult.innerHTML = `<pre style="color: #333; margin: 0; white-space: pre-wrap; word-wrap: break-word;">${escapeHtml(result)}</pre>`;
    } else {
        progressResult.style.display = 'none';
    }
}

// 初始化
document.addEventListener('DOMContentLoaded', init);
