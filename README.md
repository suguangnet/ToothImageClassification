# 🦷 牙齿口腔图片分类系统

一款基于人工智能的牙齿口腔医学影像自动分类系统，支持将牙齿口腔拍摄的各类影像（正面像、侧位片、全景片等）自动分类并展示。通过集成朝厚云服务的图片分类API，实现高效的影像分类处理。

### 核心功能

1. **图片上传**：支持拖拽或点击选择JPG/PNG格式的口腔图片
2. **智能分类**：自动调用朝厚云服务进行图片分类
3. **分类展示**：将分类后的图片按照类别显示在对应的格子中（格子宽高比1:1.2，高度自动增长）
4. **信息输出**：以JSON格式展示每张图片的分类结果和置信度等详细信息
5. **图片预览**：点击图片可查看大图和详细的分类信息
6. **远程访问**：支持本地和远程访问，自动识别访问主机

## 软件架构

### 技术栈

- **前端**：HTML + 原生JavaScript（无框架）
- **后端**：Node.js + Express.js
- **文件处理**：Multer（文件上传中间件）
- **HTTP客户端**：Axios
- **跨域支持**：CORS
- **远程服务**：朝厚云图片分类API

### 系统架构图

```
┌─────────────────────────────────────────────────────────┐
│                 前端（HTML + JS）                        │
│  - 图片拖拽/选择上传                                      │
│  - 分类结果展示                                          │
│  - 图片预览模态框                                        │
└────────────────────┬────────────────────────────────────┘
                     │ HTTP请求 (同一主机:3000)
                     ▼
┌─────────────────────────────────────────────────────────┐
│            后端（Node.js + Express）                     │
│  监听地址: 0.0.0.0:3000                                  │
│  - /upload       - 本地文件上传                          │
│  - /api/classify - 调用远程分类API                       │
│  - /api/images   - 获取图片列表                          │
│  - /health       - 健康检查                              │
└────────────┬──────────────────────────┬─────────────────┘
             │                          │
        本地存储                     远程API调用
             ▼                          ▼
      ┌──────────────┐      ┌─────────────────────────┐
      │ images目录    │      │ 朝厚云服务              │
      │ 存储上传的    │      │ - 文件服务              │
      │ 图片文件      │      │ - 工作流API             │
      └──────────────┘      └─────────────────────────┘
```

---

## 文件结构与功能

```
牙齿口腔图片分类/
├── index.html          # 前端主页面文件
├── client.js           # 前端业务逻辑
├── app.js              # 后端服务器主文件
├── package.json        # Node.js项目配置
├── package-lock.json   # 依赖锁定文件
├── images/             # 本地图片存储目录
├── README.md           # 项目说明文档
└── QUICKSTART.txt      # 快速开始指南
```

### 文件详细说明

#### **index.html**（前端页面）
- 定义整个系统的HTML结构
- 包含CSS样式定义（响应式设计）
- 引入client.js脚本
- 主要组件：上传区域、图片输出区、分类格子区、预览模态框

#### **client.js**（前端业务逻辑）
- **图片处理**：`processFiles()` 处理文件，`classifyFiles()` 调用分类，`renderClassificationGrid()` 渲染格子
- **API调用**：自动识别访问主机，调用 `http://{hostname}:3000` 的API
- **数据管理**：存储分类结果和文件名映射
- **交互**：`openImageModal()` 预览，`handleClear()` 清空，`showStatus()` 提示

#### **app.js**（后端服务器）
- **配置**：朝厚云API地址、Token、用户信息
- **服务器**：监听0.0.0.0:3000，启用CORS
- **接口**：
  - `GET /health` - 健康检查
  - `POST /upload` - 文件上传到本地
  - `POST /api/classify` - 分类服务
  - `GET /api/images` - 图片列表
  - `GET /api/images/:filename` - 图片详情
  - `DELETE /api/images/:filename` - 删除图片
- **关键函数**：`callClassificationAPI()` 发起分类，`uploadImageToFileSystem()` 上传到云，`waitForWorkflowCompletion()` 轮询，`getWorkflowOutput()` 获取结果

---

## 调用的接口

### 本地接口（后端）

#### **POST /upload**
```
请求：multipart/form-data
- file: 图片文件
- originalFilename: 原始文件名

响应：
{
    "success": true,
    "file": {
        "filename": "保存的文件名",
        "originalName": "原始文件名",
        "size": 文件大小,
        "path": "/images/文件名"
    }
}
```

#### **POST /api/classify**
```
请求：
{
    "images": {
        "保存的文件名": "保存的文件名"
    }
}

响应：
{
    "success": true,
    "results": {
        "原始文件名": {
            "predict_cls": 分类ID,
            "confidence": 置信度,
            "bbox": [x1, y1, x2, y2],
            "angle": 角度,
            "scale": 缩放系数,
            "rotation_type": 旋转次数,
            "flip_type": 翻转标记,
            "predict_cls_name": "分类名称"
        }
    }
}
```

#### **GET /health**
```
响应：
{
    "success": true,
    "message": "服务器运行正常"
}
```

### 远程接口（朝厚云服务）

#### **文件服务 - 获取上传URL**
```
GET https://file-server.dev.chohotech.com/scratch/{user_group}/{user_id}/upload_url?postfix=jpg
Header: X-ZH-TOKEN: token值
响应：带签名的上传地址
```

#### **文件服务 - 上传图片**
```
PUT {signed_upload_url}
body: 图片二进制数据
```

#### **工作流API - 发起分类任务**
```
POST https://workflow-api.dev.chohotech.com/workflow/run
Header: X-ZH-TOKEN: token值, Content-Type: application/json

请求体：
{
    "spec_group": "preprocessing",
    "spec_name": "image-classification",
    "spec_version": "2.0-snapshot",
    "user_group": "APIClient",
    "user_id": "gedengte-api",
    "input_data": {
        "images": {
            "原始文件名": "urn:zhfile:o:s:APIClient:gedengte-api:path/to/image.jpg"
        }
    }
}

响应：
{
    "run_id": "任务ID"
}
```

#### **工作流API - 查询任务状态**
```
GET https://workflow-api.dev.chohotech.com/workflow/run/{run_id}
Header: X-ZH-TOKEN: token值

响应：
{
    "completed": true/false,
    "failed": true/false,
    "reason": "失败原因（如果有）"
}
```

#### **工作流API - 获取任务结果**
```
GET https://workflow-api.dev.chohotech.com/workflow/data/{run_id}
Header: X-ZH-TOKEN: token值

响应：
{
    "result": {
        "results": {
            "文件名": {
                "predict_cls": 分类ID,
                "confidence": 置信度,
                ...
            }
        }
    }
}
```

---

## 分类类别映射

系统支持以下21种口腔图片分类：

| ID | 分类名称 | ID | 分类名称 |
|----|---------|----|---------|
| -1 | 其他 | 13 | 右45度像 |
| 0 | 正面像 | 14 | 右侧面微笑像 |
| 2 | 正面微笑像 | 15 | 左45度微笑像 |
| 3 | 正面咬合像 | 16 | 左45度像 |
| 4 | 覆盖像 | 17 | 左侧面微笑像 |
| 5 | 左侧咬合像 | 18 | 左侧面像 |
| 6 | 下颌合面像 | 19 | 右侧面像 |
| 7 | 右侧咬合像 | 20 | 右45度微笑像 |
| 8 | 上颌合面像 | 21 | 小牙片 |
| 9 | 全景片 | | |
| 10 | 侧位片 | | |

---

## 软件运行方法

### 前置条件

- **Node.js**：v14.0+
- **npm**：包含在Node.js中

### 安装与启动

1. **进入项目目录**
```bash
cd 牙齿口腔图片分类
```

2. **安装依赖**
```bash
npm install
```

3. **启动服务器**
```bash
node app.js
```

启动成功会显示：
```
╔════════════════════════════════════════╗
║    🦷 口腔图片分类系统已启动 🦷        ║
╚════════════════════════════════════════╝

✅ 本地访问: http://localhost:3000
🌐 远程访问: http://你的IP:3000
📂 图片保存目录: C:\...\images
📄 前端文件: http://ip/index.html(支持0.0.0.0全匹配IP访问)
```

4. **打开浏览器访问**
- 本地访问：`http://localhost:3000`
- 远程访问：`http://你的服务器IP:3000`

### 使用流程

1. 拖拽图片到上传区域或点击选择图片
2. 系统自动上传并调用朝厚云API进行分类
3. 分类结果显示在右侧对应的格子中
4. 点击图片可查看大图和详细分类信息
5. 右侧区域展示JSON格式的完整结果

### 故障排查

| 问题 | 解决方案 |
|------|---------|
| 服务器无法启动 | 检查Node.js版本、3000端口占用、依赖是否安装 |
| 图片上传失败 | 确保images目录存在且有写入权限、后端运行正常 |
| 分类结果为空 | 检查Token是否正确、网络连接、API地址可达性 |
| 远程访问显示未运行 | 确保后端监听0.0.0.0、防火墙开放3000端口 |

---

## 配置管理

### 修改API配置

在 `app.js` 中修改 `CONFIG` 对象：

```javascript
const CONFIG = {
    baseUrl: 'https://workflow-api.dev.chohotech.com/workflow',
    fileServerUrl: 'https://file-server.dev.chohotech.com',
    userId: 'gedengte-api',
    userGroup: 'APIClient',
    zhToken: '朝厚云认证token'
};
```

### 支持的图片格式

- JPG (JPEG)
- PNG

---

## 系统处理流程

```
用户上传图片
    ↓
前端processFiles() → 读取图片文件
    ↓
前端classifyFiles() → POST /upload
    ↓
后端/upload → 保存到images/目录
    ↓
后端uploadImageToFileSystem() → 上传到朝厚云文件系统 → 获得URN
    ↓
后端callClassificationAPI() → POST /workflow/run → 发起分类任务 → 获得run_id
    ↓
后端waitForWorkflowCompletion() → GET /workflow/run/{run_id} → 轮询等待完成
    ↓
后端getWorkflowOutput() → GET /workflow/data/{run_id} → 获取分类结果
    ↓
前端接收结果 → 构建原始文件名映射
    ↓
前端renderClassificationGrid() → 在对应格子中显示图片
    ↓
显示JSON格式的分类信息
```

---

## 开发说明

### 添加新的分类类别

1. 在 `app.js` 的 `classificationMap` 中添加：
```javascript
const classificationMap = {
    '22': '新的分类名称',
    // ...
};
```

2. 在 `client.js` 中同步添加：
```javascript
const classificationMap = {
    '22': '新的分类名称',
    // ...
};

const classificationOrder = [
    // ...
    '22'
];
```

### 修改格子样式

在 `index.html` 的CSS中修改 `.classification-box`：
```css
.classification-box {
    min-height: 240px;  /* 修改最小高度 */
}
```

### 修改API端口

在 `app.js` 中修改PORT（需同时更新前端代码）：
```javascript
const PORT = 3000;  // 修改为其他端口号
```

## 软件界面
![软件界面](软件界面1.png)
![软件界面](软件界面2.png)
![软件界面](软件界面3.png)

---

## 版本更新日志

### v1.0.0 (2025-12-30)
- ✅ 基础功能完成
- ✅ 集成朝厚云分类API
- ✅ 支持本地和远程访问
- ✅ 自动识别访问主机
- ✅ 图片自动分类显示
- ✅ JSON结果输出
- ✅ 图片预览功能
- ✅ 格子自动高度调整
- ✅ 健康检查接口

---

## 许可证与声明

本系统调用朝厚云服务进行图片分类处理。使用时请确保：
- 正确配置API凭证
- 遵守朝厚云服务使用协议
- 妥善保管Token和用户凭证

---

## 支持与反馈

**开发者**：速光网络软件开发  
**官网**：suguang.cc  
**抖音号**：dubaishun12
