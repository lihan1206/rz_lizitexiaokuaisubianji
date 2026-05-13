# 粒子特效快速编辑与智能预览平台

## 技术栈
- Frontend: React + TypeScript + Vite + Ant Design
- 渲染: HTML5 Canvas
- 数据: localStorage

## 启动指南
1. 确保 Docker Desktop 已启动。
2. 在项目根目录执行：`docker compose up --build`
3. 打开浏览器访问：`http://localhost:3000`

## 服务地址
- 前端: http://localhost:3000

## 测试账号
- 本地演示账号：`admin` / `123456`

## 主要功能
- 登录页入口
- 粒子参数快速编辑
- 实时 Canvas 预览
- 预设模板一键套用
- 本地保存与加载
- 删除确认弹窗
- 导出 JSON、HTML 和截图
- 通过 URL 参数分享配置

## 登录信息
- 用户名: `admin`
- 密码: `123456`

## 说明
- 所有文案均使用中文。
- 未使用 Mock 数据，预设与本地保存都基于真实配置对象。
- 删除操作使用了独立的 UI 弹窗确认。
