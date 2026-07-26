# 🚀 部署指南

## 概述

本指南详细介绍如何将收费中转平台部署到生产环境，确保安全性和可靠性。

## 目录

1. [部署前准备](#部署前准备)
2. [环境配置](#环境配置)
3. [部署步骤](#部署步骤)
4. [安全加固](#安全加固)
5. [监控和维护](#监控和维护)
6. [故障排查](#故障排查)

---

## 部署前准备

### 1. 系统要求

**服务器要求：**
- 操作系统：Linux (Ubuntu 20.04+ / CentOS 7+) 或 Windows Server 2016+
- CPU：2核以上
- 内存：4GB以上
- 存储：50GB以上
- 网络：稳定的互联网连接

**软件要求：**
- Node.js 18.0+
- npm 8.0+
- Nginx 1.18+（推荐）
- PM2（进程管理）
- SSL证书（Let's Encrypt 或商业证书）

### 2. 安全检查清单

- [ ] 准备强密码（至少32字符）
- [ ] 获取SSL证书
- [ ] 配置防火墙规则
- [ ] 准备数据库（如需要）
- [ ] 配置备份策略
- [ ] 准备监控工具

---

## 环境配置

### 1. 创建环境变量文件

```bash
# 复制环境变量模板
cp .env.example .env

# 编辑环境变量
nano .env
```

### 2. 配置关键环境变量

```env
# 服务器配置
PORT=3000
NODE_ENV=production

# 安全密钥（必须修改！）
ENCRYPTION_KEY=your-256-bit-encryption-key-here
JWT_SECRET=your-jwt-secret-here
CSRF_SECRET=your-csrf-secret-here
HMAC_SECRET=your-hmac-secret-here

# 支付网关配置
PAYMENT_GATEWAY_URL=https://payment-gateway.example.com
PAYMENT_GATEWAY_KEY=your-payment-gateway-key
PAYMENT_GATEWAY_SECRET=your-payment-gateway-secret

# IP白名单（逗号分隔）
ALLOWED_IPS=your-server-ip,admin-ip

# CORS配置
ALLOWED_ORIGINS=https://yourdomain.com,https://api.yourdomain.com

# 反馈URL配置
FEEDBACK_URL_SECRET=your-feedback-url-secret
FEEDBACK_URL_EXPIRY=3600
```

### 3. 生成安全密钥

```bash
# 生成256位加密密钥
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"

# 生成JWT密钥
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"

# 生成HMAC密钥
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

---

## 部署步骤

### 1. 安装依赖

```bash
# 安装项目依赖
npm install --production

# 安装全局工具
npm install -g pm2
```

### 2. 构建项目

```bash
# 编译TypeScript
npm run build
```

### 3. 配置PM2

创建 `ecosystem.config.js`：

```javascript
module.exports = {
  apps: [{
    name: 'payment-relay',
    script: 'dist/app.js',
    instances: 'max',
    exec_mode: 'cluster',
    autorestart: true,
    watch: false,
    max_memory_restart: '1G',
    env: {
      NODE_ENV: 'production',
      PORT: 3000
    },
    error_file: 'logs/err.log',
    out_file: 'logs/out.log',
    log_file: 'logs/combined.log',
    time: true
  }]
};
```

### 4. 启动服务

```bash
# 启动服务
pm2 start ecosystem.config.js

# 查看状态
pm2 status

# 查看日志
pm2 logs payment-relay

# 保存PM2配置
pm2 save

# 设置开机自启
pm2 startup
```

### 5. 配置Nginx

创建 `/etc/nginx/sites-available/payment-relay`：

```nginx
server {
    listen 80;
    server_name yourdomain.com;
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    server_name yourdomain.com;

    # SSL配置
    ssl_certificate /path/to/cert.pem;
    ssl_certificate_key /path/to/key.pem;
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers ECDHE-RSA-AES256-GCM-SHA512:DHE-RSA-AES256-GCM-SHA512;
    ssl_prefer_server_ciphers off;

    # 安全头
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-XSS-Protection "1; mode=block" always;
    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;

    # 代理配置
    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }

    # 静态文件缓存
    location ~* \.(jpg|jpeg|png|gif|ico|css|js)$ {
        expires 1y;
        add_header Cache-Control "public, immutable";
    }
}
```

启用站点：

```bash
sudo ln -s /etc/nginx/sites-available/payment-relay /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl restart nginx
```

---

## 安全加固

### 1. 防火墙配置

```bash
# 允许SSH
sudo ufw allow 22/tcp

# 允许HTTP/HTTPS
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp

# 启用防火墙
sudo ufw enable

# 查看状态
sudo ufw status
```

### 2. SSL证书配置

**使用Let's Encrypt：**

```bash
# 安装Certbot
sudo apt install certbot python3-certbot-nginx

# 获取证书
sudo certbot --nginx -d yourdomain.com

# 自动续期
sudo certbot renew --dry-run
```

### 3. 系统安全

```bash
# 更新系统
sudo apt update && sudo apt upgrade -y

# 安装安全工具
sudo apt install fail2ban ufw

# 配置Fail2Ban
sudo cp /etc/fail2ban/jail.conf /etc/fail2ban/jail.local
sudo nano /etc/fail2ban/jail.local
```

### 4. 应用安全

```bash
# 设置文件权限
chmod 600 .env
chmod 700 logs/

# 禁用目录列表
# 在Nginx配置中添加
# autoindex off;
```

---

## 监控和维护

### 1. 日志管理

**配置日志轮转：**

```bash
# 创建日志轮转配置
sudo nano /etc/logrotate.d/payment-relay
```

添加以下内容：

```
/path/to/payment/logs/*.log {
    daily
    missingok
    rotate 14
    compress
    delaycompress
    notifempty
    create 0640 www-data www-data
    sharedscripts
    postrotate
        pm2 reloadLogs
    endscript
}
```

### 2. 监控工具

**使用PM2监控：**

```bash
# 查看实时监控
pm2 monit

# 查看详细信息
pm2 show payment-relay
```

**使用系统监控：**

```bash
# 安装htop
sudo apt install htop

# 监控系统资源
htop

# 监控网络
iftop

# 监控磁盘
df -h
```

### 3. 备份策略

**数据库备份：**

```bash
# 创建备份脚本
nano backup.sh
```

```bash
#!/bin/bash
DATE=$(date +%Y%m%d_%H%M%S)
BACKUP_DIR="/path/to/backups"

# 备份数据库
pg_dump -U username database_name > $BACKUP_DIR/db_$DATE.sql

# 备份配置文件
tar -czf $BACKUP_DIR/config_$DATE.tar.gz .env ecosystem.config.js

# 删除旧备份（保留30天）
find $BACKUP_DIR -name "*.sql" -mtime +30 -delete
find $BACKUP_DIR -name "*.tar.gz" -mtime +30 -delete
```

**设置定时备份：**

```bash
# 编辑crontab
crontab -e

# 添加每日备份
0 2 * * * /path/to/backup.sh
```

### 4. 健康检查

**创建健康检查脚本：**

```bash
nano healthcheck.sh
```

```bash
#!/bin/bash
RESPONSE=$(curl -s -o /dev/null -w "%{http_code}" http://localhost:3000/api/health)

if [ $RESPONSE -ne 200 ]; then
    echo "Health check failed with status $RESPONSE"
    # 发送告警
    # curl -X POST "https://hooks.slack.com/..." -d '{"text":"Health check failed"}'
    exit 1
fi

echo "Health check passed"
```

**设置定时检查：**

```bash
# 每5分钟检查一次
*/5 * * * * /path/to/healthcheck.sh
```

---

## 故障排查

### 问题1: 服务无法启动

**症状：** PM2显示服务崩溃

**排查步骤：**

```bash
# 查看错误日志
pm2 logs payment-relay --err

# 查看详细错误
pm2 show payment-relay

# 检查端口占用
netstat -tulpn | grep 3000

# 检查环境变量
cat .env
```

**常见原因：**
- 端口被占用
- 环境变量配置错误
- 依赖包缺失
- 权限问题

---

### 问题2: SSL证书错误

**症状：** 浏览器显示不安全

**排查步骤：**

```bash
# 检查证书有效期
openssl x509 -enddate -noout -in /path/to/cert.pem

# 检查证书链
openssl verify -CAfile /path/to/chain.pem /path/to/cert.pem

# 检查Nginx配置
sudo nginx -t
```

**解决方案：**
- 续期过期证书
- 修复证书链
- 检查Nginx配置

---

### 问题3: 性能问题

**症状：** 响应缓慢

**排查步骤：**

```bash
# 查看系统资源
htop

# 查看PM2监控
pm2 monit

# 查看网络连接
netstat -an | grep ESTABLISHED

# 查看日志
pm2 logs payment-relay
```

**优化方案：**
- 增加PM2实例数
- 优化数据库查询
- 启用缓存
- 升级服务器配置

---

### 问题4: 安全问题

**症状：** 异常访问

**排查步骤：**

```bash
# 查看访问日志
tail -f /var/log/nginx/access.log

# 查看错误日志
tail -f /var/log/nginx/error.log

# 查看系统日志
sudo journalctl -u nginx -f

# 检查防火墙
sudo ufw status
```

**应对措施：**
- 封锁恶意IP
- 更新安全规则
- 检查应用漏洞
- 加强访问控制

---

## 更新部署

### 1. 代码更新

```bash
# 拉取最新代码
git pull origin main

# 安装依赖
npm install --production

# 构建项目
npm run build

# 重启服务
pm2 restart payment-relay
```

### 2. 零停机部署

```bash
# 使用PM2优雅重启
pm2 reload payment-relay

# 或使用蓝绿部署
# 1. 启动新版本到不同端口
# 2. 更新Nginx配置
# 3. 停止旧版本
```

### 3. 回滚部署

```bash
# 查看历史版本
git log --oneline

# 回滚到指定版本
git checkout <commit-hash>

# 重新构建
npm run build

# 重启服务
pm2 restart payment-relay
```

---

## 最佳实践

### 1. 安全性

- ✅ 使用HTTPS
- ✅ 定期更新密钥
- ✅ 限制IP访问
- ✅ 启用防火墙
- ✅ 定期安全审计

### 2. 可靠性

- ✅ 使用PM2进程管理
- ✅ 配置自动重启
- ✅ 设置健康检查
- ✅ 配置备份策略
- ✅ 监控系统资源

### 3. 性能

- ✅ 使用Nginx反向代理
- ✅ 启用Gzip压缩
- ✅ 配置缓存策略
- ✅ 优化数据库查询
- ✅ 使用CDN

### 4. 可维护性

- ✅ 记录部署日志
- ✅ 配置日志轮转
- ✅ 编写部署脚本
- ✅ 自动化测试
- ✅ 文档更新

---

## 相关文档

- [README.md](README.md) - 完整文档
- [ENCRYPTION_GUIDE.md](ENCRYPTION_GUIDE.md) - 加密使用指南
- [ENCRYPTION_CHEATSHEET.md](ENCRYPTION_CHEATSHEET.md) - 加密快速参考