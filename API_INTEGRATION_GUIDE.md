# 🔌 音乐源API集成文档

## 落雪LX源集成示例

### 基础配置（已实现）

```javascript
// 文件: music-config.js

// 1. API端点配置
window.MUSIC_CONFIG.primary = {
  name: '落雪LX精选',
  type: 'api',
  provider: 'luoxue-lx',
  baseUrl: 'https://api.luoxue.lx/music',
  endpoints: {
    search: '/search',
    hot: '/hot',
    trending: '/trending',
    categories: '/categories'
  }
}

// 2. 字段映射（根据实际API响应调整）
window.MUSIC_CONFIG.luoxueLX.trackMapper = {
  title: 'title',        // API中的曲名字段
  artist: 'singer',      // API中的歌手字段
  album: 'album',
  url: 'link',          // 最重要！音频地址字段
  duration: 'duration',
  cover: 'pic',
  id: 'id'
}
```

---

## API调用示例

### 1. 获取热歌榜
```javascript
// 自动调用
window.musicSourceManager.getHotTracks(50)
  .then(tracks => {
    console.log('热歌榜:', tracks);
    // tracks = [
    //   {
    //     id: '123456',
    //     title: '光辉岁月',
    //     artist: 'Beyond',
    //     url: 'https://...mp3',
    //     duration: 240,
    //     cover: 'https://...jpg'
    //   },
    //   ...
    // ]
  })
```

**API响应示例**:
```json
{
  "code": 0,
  "msg": "success",
  "data": [
    {
      "id": "123456",
      "title": "光辉岁月",
      "singer": "Beyond",
      "album": "光辉岁月",
      "link": "https://music.example.com/track_123.mp3",
      "pic": "https://pic.example.com/beyond.jpg",
      "duration": 240
    }
  ]
}
```

### 2. 搜索曲目
```javascript
// 搜索任意歌曲
await window.musicSourceManager.searchTracks('周杰伦', 20)
```

**API请求**:
```
GET https://api.luoxue.lx/music/search?q=周杰伦&limit=20
```

**API响应格式** (需与trackMapper匹配):
```json
{
  "data": [
    {
      "id": "...",
      "title": "...",
      "singer": "...",
      "link": "..."
    }
  ]
}
```

### 3. 获取趋势曲目
```javascript
await window.musicSourceManager.getTrendingTracks(30)
```

### 4. 获取本地分类
```javascript
// 加载本地/audio/80s90s/目录下的曲目
await window.musicSourceManager.getLocalTracks('80s90s')
```

**需要的文件结构**:
```
/audio/80s90s/manifest.json:
{
  "tracks": [
    {
      "id": "local_001",
      "title": "滴答",
      "artist": "侃侃",
      "url": "/audio/80s90s/01.mp3",
      "duration": 180,
      "cover": "/audio/80s90s/cover.jpg"
    }
  ]
}
```

---

## 实际集成步骤

### 步骤1: 测试API连接
```javascript
// 在浏览器控制台测试
fetch('https://api.luoxue.lx/music/hot?limit=5')
  .then(r => r.json())
  .then(d => console.log('API响应:', d))
  .catch(e => console.error('连接失败:', e))
```

### 步骤2: 调整字段映射
根据实际API响应，修改 `music-config.js` 中的 `trackMapper`:

```javascript
// 示例：如果API返回的字段是 'name' 而非 'title'
trackMapper: {
  title: 'name',        // ← 改这里
  artist: 'singer',
  // ...
}
```

### 步骤3: 验证音频URL
```javascript
// 确保返回的url能直接播放
const testUrl = tracks[0].url;
const audio = new Audio(testUrl);
audio.play().then(() => console.log('✓ 音频可播放'))
           .catch(e => console.log('✗ 音频无法播放:', e))
```

### 步骤4: 配置缓存策略
```javascript
// 修改 music-config.js
player: {
  cacheEnabled: true,     // 启用缓存
  cacheSize: 100,        // 缓存大小(MB)
  expireTime: 604800000  // 过期时间(毫秒)
}
```

---

## 高级配置 - CORS代理

如果遇到CORS限制：

```javascript
// 在 music-config.js 中启用代理
window.MUSIC_CONFIG.luoxueLX.proxy = {
  enabled: true,
  url: 'https://cors-proxy.example.com'  // 你的CORS代理服务
}

// 然后修改 music-config.js 中的 getHotTracks 方法：
async getHotTracks(limit = 50) {
  let url = `${this.config.primary.baseUrl}${this.config.primary.endpoints.hot}?limit=${limit}`;
  
  if (this.config.luoxueLX.proxy.enabled) {
    url = `${this.config.luoxueLX.proxy.url}?url=${encodeURIComponent(url)}`;
  }
  
  const response = await fetch(url, { timeout: this.config.primary.timeout });
  // ...
}
```

---

## 多源回退策略

当主源失败时，系统自动尝试备用源：

```javascript
// 自动执行顺序
1. 尝试落雪LX (主源)
   ↓ 失败
2. 尝试本地缓存 (次源)
   ↓ 失败
3. 加载演示数据 (回退)
```

**查看回退源配置**:
```javascript
window.MUSIC_CONFIG.fallback.sources
// 返回:
// [
//   { name: 'SoundCloud', enabled: false },
//   { name: '本地缓存', enabled: true }
// ]
```

---

## 常见问题解决

### Q1: API返回401未授权
```javascript
// 解决方案：添加认证头
// 在 music-config.js 中修改请求：

async getHotTracks(limit = 50) {
  const headers = {
    'Content-Type': 'application/json',
    'Authorization': 'Bearer YOUR_API_KEY'  // 添加这行
  };
  
  const response = await fetch(url, { headers });
  // ...
}
```

### Q2: 跨域(CORS)错误
```javascript
// 解决方案1: 使用CORS代理
// 见上面的 "高级配置" 部分

// 解决方案2: 配置服务器允许跨域
// 在你的后端添加CORS头：
// Access-Control-Allow-Origin: *
// Access-Control-Allow-Methods: GET, OPTIONS
```

### Q3: 音频URL失效
```javascript
// 检查URL是否可访问
console.log('尝试加载:', url);

// 直接在浏览器测试
// 在新标签页粘贴URL，应该能直接下载或播放
```

### Q4: 搜索结果为空
```javascript
// 检查搜索词
console.log('搜索词:', query);

// 手动测试API
fetch(`https://api.luoxue.lx/music/search?q=${query}`)
  .then(r => r.json())
  .then(d => console.log(d))
```

---

## 性能优化

### 1. 缓存管理
```javascript
// 手动清空缓存
window.musicSourceManager.clearCache()

// 或在 music-config.js 中设置自动清理：
updateInterval: 3600000  // 1小时更新一次
```

### 2. 请求超时
```javascript
// 在 music-config.js 中调整：
timeout: 8000  // 改成 5000 加快超时速度
```

### 3. 批量加载优化
```javascript
// 分批加载而不是一次加载所有
const batch1 = await getHotTracks(30);
setTimeout(() => {
  const batch2 = await getTrendingTracks(30);
}, 1000);  // 间隔1秒
```

---

## 监控和调试

### 启用详细日志
```javascript
// 在 music-config.js 中添加
class MusicSourceManager {
  constructor(config) {
    this.config = config;
    this.debug = true;  // 启用调试
  }
  
  async getHotTracks(limit = 50) {
    if (this.debug) {
      console.time('getHotTracks');
      console.log('[DEBUG] 请求热歌，数量:', limit);
    }
    
    try {
      const tracks = await fetch(...);
      if (this.debug) {
        console.timeEnd('getHotTracks');
        console.log('[DEBUG] 获得曲目:', tracks.length);
      }
      return tracks;
    } catch (err) {
      console.error('[ERROR] 获取热歌失败:', err);
      return [];
    }
  }
}
```

### 性能监控
```javascript
// 监控源状态
setInterval(() => {
  console.log('源状态:', window.musicSourceManager.getSourceStatus())
}, 10000);  // 每10秒输出一次

// 输出示例:
// {
//   primary: "落雪LX精选",
//   secondary: "个人音乐库",
//   tertiary: "云端缓存库",
//   cacheSize: 25,
//   lastUpdated: "2024-01-15T10:30:00.000Z"
// }
```

---

## 集成检查清单

- [ ] API端点正确配置
- [ ] 字段映射与实际API匹配
- [ ] 音频URL能够直接播放
- [ ] 已测试热歌、搜索、趋势三个接口
- [ ] 本地分类清单已准备
- [ ] CORS问题已解决
- [ ] 缓存策略已配置
- [ ] 错误处理已验证
- [ ] 性能监控已启用
- [ ] 浏览器兼容性已测试

---

完成以上配置后，你的网站就可以完全使用落雪LX作为音乐源了！ 🎵
