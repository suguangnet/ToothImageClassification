# 🦷 口腔图片分类系统

## 系统功能概述

口腔图片分类系统是一款基于人工智能的口腔医学影像自动分类工具。该系统支持将口腔拍摄的各类影像（正面像、侧位片、全景片等）自动分类并展示。通过集成朝厚云服务的图片分类API，实现高效的影像分类处理。

### 核心功能

1. **图片上传**：支持拖拽或点击选择JPG/PNG格式的口腔图片
2. **智能分类**：自动调用朝厚云服务进行图片分类
3. **分类展示**：将分类后的图片按照类别显示在对应的格子中
4. **信息输出**：以JSON格式展示每张图片的分类结果和置信度等详细信息
5. **图片预览**：点击图片可查看大图和详细的分类信息
6. **远程访问**：支持本地和远程访问，自动识别访问主机

---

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
│                     前端（HTML + JS）                    │
│  - 图片拖拽/选择上传                                      │
│  - 分类结果展示                                          │
│  - 图片预览模态框                                        │
└────────────────────┬────────────────────────────────────┘
                     │ HTTP请求 (同一主机:3000)
                     ▼
┌─────────────────────────────────────────────────────────┐
│              后端（Node.js + Express）                   │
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
      │ 图片文件     │      │ - 工作流API             │
      └──────────────┘      └─────────────────────────┘
```

---

## 文件结构与功能

```
口腔图片分类/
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
- 主要组件：
  - 上传区域（拖拽/点击选择）
  - 图片输出信息展示区
  - 分类结果格子展示区（格子宽高比1:1.2，高度自动增长）
  - 图片预览模态框

#### **client.js**（前端业务逻辑）
- **图片处理**：
  - `processFiles()` - 处理拖拽或选择的文件
  - `classifyFiles()` - 调用后端分类接口
  - `renderClassificationGrid()` - 渲染分类格子

- **API调用**：
  - API_BASE_URL自动识别当前访问主机
  - 所有请求调用 `http://{hostname}:3000`

- **数据管理**：
  - `classifiedImages` - 存储分类后的图片数据
  - 构建图片映射和原始文件名映射

- **交互功能**：
  - `openImageModal()` - 打开图片预览
  - `handleClear()` - 清空所有图片
  - `showStatus()` - 显示状态信息

#### **app.js**（后端服务器）
- **配置管理**：
  ```javascript
  const CONFIG = {
      baseUrl: 'https://workflow-api.dev.chohotech.com/workflow',
      fileServerUrl: 'https://file-server.dev.chohotech.com',
      userId: 'gedengte-api',
      userGroup: 'APIClient',
      zhToken: '朝厚云认证token'
  }
  ```

- **服务器配置**：
  - 监听地址：`0.0.0.0:3000`（支持本地和远程访问）
  - 启用CORS支持跨域请求
  - 使用Multer处理文件上传

- **核心接口**：
  - `GET /health` - 健康检查
  - `POST /upload` - 接收前端上传的文件，保存到本地images目录
  - `POST /api/classify` - 调用朝厚云分类服务
  - `GET /api/images` - 获取已保存的图片列表
  - `GET /api/images/:filename` - 获取单张图片详情
  - `DELETE /api/images/:filename` - 删除图片

- **关键函数**：
  - `callClassificationAPI()` - 调用朝厚云工作流API进行分类
  - `uploadImageToFileSystem()` - 上传图片到朝厚云文件系统获取URN
  - `waitForWorkflowCompletion()` - 轮询等待任务完成
  - `getWorkflowOutput()` - 获取任务输出结果

---

## 调用的接口

### 1. 本地接口（后端）

#### **POST /upload**
上传图片到本地服务器
```
请求：
- Content-Type: multipart/form-data
- file: 图片文件
- originalFilename: 原始文件名（前端传递）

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
调用分类服务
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
服务器健康检查
```
响应：
{
    "success": true,
    "message": "服务器运行正常"
}
```

### 2. 远程接口（朝厚云服务）

#### **朝厚云文件服务**
获取图片上传URL
```
GET https://file-server.dev.chohotech.com/scratch/{user_group}/{user_id}/upload_url?postfix=jpg

Header: X-ZH-TOKEN: token值

响应：带签名的上传地址（用于PUT上传）
```

上传图片到云存储
```
PUT {signed_upload_url}

body: 图片二进制数据
```

#### **朝厚云工作流API**
发起分类任务
```
POST https://workflow-api.dev.chohotech.com/workflow/run

Header: 
  X-ZH-TOKEN: token值
  Content-Type: application/json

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

查询任务状态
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

获取任务结果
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

系统支持以下口腔图片分类：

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

- **Node.js**：v14.0+（支持可选链操作符）
- **npm**：包含在Node.js中

### 安装步骤

1. **进入项目目录**
```bash
cd c:\Users\Administrator\Desktop\口腔图片分类
```

2. **安装项目依赖**
```bash
npm install
```

3. **启动后端服务器**
```bash
node app.js
```

启动成功后会显示：
```
╔════════════════════════════════════════╗
║    🦷 口腔图片分类系统已启动 🦷        ║
╚════════════════════════════════════════╝

✅ 本地访问: http://localhost:3000
🌐 远程访问: http://你的IP:3000
📂 图片保存目录: C:\...\images
📄 前端文件: file://C:\...\index.html
```

4. **打开前端页面**
- **本地访问**：`http://localhost:3000`
- **远程访问**：`http://你的服务器IP:3000`

5. **使用系统**
- 拖拽图片到上传区域或点击选择图片
- 系统自动上传并调用API进行分类
- 分类结果会显示在右侧格子中
- 点击图片可查看详细信息

### 访问方式

#### 本地访问
```
http://localhost:3000
```

#### 远程访问
```
http://你的服务器IP:3000
```

前端会自动识别访问主机名，调用对应主机的API。无需修改任何配置。

### 故障排查

**问题1：服务器无法启动**
- 检查Node.js版本：`node -v`
- 检查port 3000是否被占用
- 查看错误信息并确保所有依赖已安装

**问题2：图片上传失败**
- 确保images目录存在且有写入权限
- 检查后端服务器是否正常运行
- 查看浏览器控制台错误信息

**问题3：分类结果为空**
- 检查朝厚云服务Token是否正确
- 检查网络连接和API地址是否可达
- 查看后端服务器日志了解具体错误

**问题4：远程访问显示服务器未运行**
- 确保后端服务器监听了所有网卡（0.0.0.0）
- 检查防火墙是否开放了3000端口
- 清除浏览器缓存后重试（Ctrl+Shift+Delete）

---

## 配置管理

### 修改API配置

在 `app.js` 中修改 `CONFIG` 对象：

```javascript
const CONFIG = {
    baseUrl: '朝厚云工作流API地址',
    fileServerUrl: '朝厚云文件服务地址',
    userId: '用户ID',
    userGroup: '用户组',
    zhToken: '认证token'
};
```

### 支持的图片格式

- JPG (JPEG)
- PNG

---

## 系统流程图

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

1. 在 `app.js` 的 `classificationMap` 中添加映射：
```javascript
const classificationMap = {
    '22': '新的分类名称',
    // ...其他分类
};
```

2. 在 `client.js` 的 `classificationMap` 和 `classificationOrder` 中同步添加：
```javascript
const classificationMap = {
    '22': '新的分类名称',
    // ...其他分类
};

const classificationOrder = [
    // ...
    '22'
];
```

### 修改分类格子样式

在 `index.html` 的CSS部分修改 `.classification-box` 的样式：
```css
.classification-box {
    min-height: 240px;  /* 修改最小高度 */
    /* 其他样式... */
}
```

### 修改API端口

在 `app.js` 中修改PORT常量（需要同时更新前端代码）：
```javascript
const PORT = 3000;  // 修改为其他端口号
```

---

## 更新日志

### v1.0.0 (2025-12-30)
- ✅ 基础功能完成
- ✅ 集成朝厚云分类API
- ✅ 支持本地和远程访问
- ✅ 图片自动分类到格子显示
- ✅ JSON输出结果
- ✅ 图片预览功能
- ✅ 格子宽高比1:1.2，高度自动增长
- ✅ 健康检查接口

---

## 许可证与声明

本系统调用朝厚云服务进行图片分类处理。请确保：
- 正确配置API凭证
- 遵守朝厚云服务的使用协议
- 妥善保管Token和用户凭证

---

## 支持与反馈

如有问题或建议，请联系开发团队。

**开发者**：速光网络软件开发  
**官网**：suguang.cc  
**抖音**：dubaishun12

---

## 文件结构与功能

```
口腔图片分类/
├── index.html          # 前端主页面文件
├── client.js           # 前端业务逻辑
├── app.js              # 后端服务器主文件
├── package.json        # Node.js项目配置
├── package-lock.json   # 依赖锁定文件
├── images/             # 本地图片存储目录
└── README.md           # 项目说明文档
```

### 文件详细说明

#### **index.html**（前端页面）
- 定义整个系统的HTML结构
- 包含CSS样式定义（响应式设计）
- 引入client.js脚本
- 主要组件：
  - 上传区域（拖拽/点击选择）
  - 图片输出信息展示区
  - 分类结果格子展示区
  - 图片预览模态框

#### **client.js**（前端业务逻辑）
- **图片处理**：
  - `processFiles()` - 处理拖拽或选择的文件
  - `classifyFiles()` - 调用后端分类接口
  - `renderClassificationGrid()` - 渲染分类格子

- **数据管理**：
  - `classifiedImages` - 存储分类后的图片数据
  - 构建图片映射和原始文件名映射

- **交互功能**：
  - `openImageModal()` - 打开图片预览
  - `handleClear()` - 清空所有图片
  - `showStatus()` - 显示状态信息

#### **app.js**（后端服务器）
- **配置管理**：
  ```javascript
  const CONFIG = {
      baseUrl: '朝厚云工作流API地址',
      fileServerUrl: '朝厚云文件服务地址',
      userId: '用户ID',
      userGroup: '用户组',
      zhToken: '认证token'
  }
  ```

- **核心功能**：
  - `/upload` - 接收前端上传的文件，保存到本地images目录
  - `/api/classify` - 调用朝厚云分类服务
  - `/api/images` - 获取已保存的图片列表

- **关键函数**：
  - `callClassificationAPI()` - 调用朝厚云工作流API进行分类
  - `uploadImageToFileSystem()` - 上传图片到朝厚云文件系统获取URN
  - `waitForWorkflowCompletion()` - 轮询等待任务完成
  - `getWorkflowOutput()` - 获取任务输出结果

---

## 调用的接口

### 1. 本地接口（后端）

#### **POST /upload**
上传图片到本地服务器
```
请求：
- Content-Type: multipart/form-data
- file: 图片文件
- originalFilename: 原始文件名（前端传递）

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
调用分类服务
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

#### **GET /api/images**
获取已上传的图片列表
```
响应：
{
    "success": true,
    "count": 图片数量,
    "images": [
        {
            "filename": "文件名",
            "path": "/images/文件名",
            "size": 文件大小,
            "timestamp": "修改时间"
        }
    ]
}
```

### 2. 远程接口（朝厚云服务）

#### **朝厚云文件服务**
获取图片上传URL
```
GET https://file-server.dev.chohotech.com/scratch/{user_group}/{user_id}/upload_url?postfix=jpg

Header: X-ZH-TOKEN: token值

响应：带签名的上传地址（用于PUT上传）
```

上传图片到云存储
```
PUT {signed_upload_url}

body: 图片二进制数据
```

#### **朝厚云工作流API**
发起分类任务
```
POST https://workflow-api.dev.chohotech.com/workflow/run

Header: 
  X-ZH-TOKEN: token值
  Content-Type: application/json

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

查询任务状态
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

获取任务结果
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

系统支持以下口腔图片分类：

| ID | 分类名称 | ID | 分类名称 |
|----|---------|----|----|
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

- **Node.js**：v14.0+（支持可选链操作符）
- **npm**：包含在Node.js中

### 安装步骤

1. **进入项目目录**
```bash
cd 图片分类
```

2. **安装项目依赖**
```bash
npm install
```

3. **启动后端服务器**
```bash
node app.js
```

启动成功后会显示：
```
╔════════════════════════════════════════╗
║    🦷 口腔图片分类系统已启动 🦷        ║
╚════════════════════════════════════════╝

✅ 服务器运行在: http://localhost:3000
📂 图片保存目录: 口腔图片分类\images
🌐 访问地址: 口腔图片分类/index.html
```

4. **打开前端页面**
- 浏览器中打开：`http://localhost:3000/index.html`

5. **使用系统**
- 拖拽图片到上传区域或点击选择图片
- 系统自动上传并调用API进行分类
- 分类结果会显示在右侧格子中
- 点击图片可查看详细信息

### 故障排查

**问题1：服务器无法启动**
- 检查Node.js版本：`node -v`
- 检查port 3000是否被占用
- 查看错误信息并确保所有依赖已安装

**问题2：图片上传失败**
- 确保images目录存在且有写入权限
- 检查后端服务器是否正常运行
- 查看浏览器控制台错误信息

**问题3：分类结果为空**
- 检查朝厚云服务Token是否正确
- 检查网络连接和API地址是否可达
- 查看后端服务器日志了解具体错误

---

## 配置管理

### 修改API配置

在 `app.js` 中修改 `CONFIG` 对象：

```javascript
const CONFIG = {
    baseUrl: '朝厚云工作流API地址',
    fileServerUrl: '朝厚云文件服务地址',
    userId: '用户ID',
    userGroup: '用户组',
    zhToken: '认证token'
};
```

### 支持的图片格式

- JPG (JPEG)
- PNG

---

## 系统流程图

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

1. 在 `app.js` 的 `classificationMap` 中添加映射：
```javascript
const classificationMap = {
    '22': '新的分类名称',
    // ...其他分类
};
```

2. 在 `client.js` 的 `classificationMap` 中同步添加：
```javascript
const classificationMap = {
    '22': '新的分类名称',
    // ...其他分类
};
```

### 修改分类格子样式

在 `index.html` 的CSS部分修改 `.classification-box` 的样式：
```css
.classification-box {
    min-height: 240px;  /* 修改最小高度 */
    /* 其他样式... */
}
```

---

## 许可证与声明

本系统调用朝厚云服务进行图片分类处理。请确保：
- 正确配置API凭证
- 遵守朝厚云服务的使用协议
- 妥善保管Token和用户凭证

---

## 支持与反馈

如有问题或建议，请联系开发团队。

**开发者**：速光网络软件开发  
**官网**：suguang.cc  
**抖音**：dubaishun12
