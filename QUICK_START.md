# 🚀 快速启动指南

## 立即体验更新

你的网站已全面升级！以下是马上能看到的变化：

### 📱 打开网站查看

1. **首页球体** - 现在有：
   - ✨ 多层蓝色光晕（动态呼吸效果）
   - 🌟 闪烁的亮点和粒子
   - 🖱️ 鼠标悬停时跟随
   - 💫 运行中的卫星轨道

2. **音乐播放器** - 现在有：
   - 🎵 启动器脉冲动画（右下角）
   - 🎨 卡片弹簧缓动展开
   - 🔄 标签页切换动效
   - ✨ 按钮点击涟漪效果

3. **整体动效** - 增加了：
   - 🎯 所有按钮的悬停变换
   - 📜 滚动时的视差效果
   - 🌈 Hero区域的动态背景

---

## ⚙️ 配置你的音源

### 1. 配置本地音乐

创建文件结构：
```
/audio/
  ├── 80s90s/
  │   ├── manifest.json
  │   ├── 01.mp3
  │   └── 02.mp3
  ├── 00s10s/
  │   ├── manifest.json
  │   └── ...
  └── modern/
      ├── manifest.json
      └── ...
```

**manifest.json 格式**：
```json
{
  "tracks": [
    {
      "id": "track_001",
      "title": "歌曲名称",
      "artist": "歌手名",
      "url": "/audio/80s90s/01.mp3",
      "duration": 240
    },
    ...
  ]
}
```

### 2. 配置落雪LX API

编辑 `music-config.js`：

```javascript
// 修改 API 地址（如果需要）
window.MUSIC_CONFIG.primary.baseUrl = 'https://your-api-domain.com/music'

// 修改响应字段映射（如果API字段名不同）
window.MUSIC_CONFIG.luoxueLX.trackMapper = {
  title: 'title',        // API返回的字段名
  artist: 'singer',      // 改成你的API字段
  album: 'album',
  url: 'link',           // 改成你的音频URL字段
  duration: 'duration',
  cover: 'pic',
  id: 'id'
}
```

### 3. 手动添加曲目（快速测试）

在浏览器控制台执行：

```javascript
// 添加示例曲目到80-90年代分类
LIBRARIES[0].tracks = [
  {
    title: '光辉岁月',
    artist: 'Beyond',
    url: 'https://example.com/songs/01.mp3',
    duration: 240
  },
  {
    title: '一生想您',
    artist: '陈百强',
    url: 'https://example.com/songs/02.mp3',
    duration: 200
  }
];

// 触发重新渲染
render();
```

---

## 🎨 自定义效果

### 调整球体光晕

编辑 `hero-3d.js` 第 92-104 行：

```javascript
const glowLayers = [
  { scale: 1.8, alpha: 0.08, blur: 40 },    // 最外层 - 调大scale或alpha增强
  { scale: 1.5, alpha: 0.12, blur: 25 },    // 中层
  { scale: 1.25, alpha: 0.15, blur: 12 }    // 内层
];
```

### 调整粒子数量

编辑 `hero-3d.js` 第 58 行：

```javascript
const initParticles = () => {
  for (let i = 0; i < 12; i++) {  // 改为 12 让粒子更多
    particles.push(new Particle());
  }
};
```

### 调整动画速度

编辑 `music-player.css` 动画时间：

```css
/* 加快脉冲：改成 1s */
animation: musicLauncherPulse 1s ease-in-out infinite

/* 改变卡片展开速度 */
animation: musicCardSlideUp 0.2s cubic-bezier(0.34,1.56,0.64,1)
```

### 调整首页背景动效

编辑 `styles.css` 第 7 行：

```css
/* 改变背景呼吸周期：从 8s 改成 4s */
animation: heroBackground 4s ease-in-out infinite
```

---

## 📊 性能监控

在浏览器控制台检查源状态：

```javascript
// 查看音乐源配置
console.log(window.MUSIC_CONFIG)

// 获取源状态
console.log(window.musicSourceManager.getSourceStatus())

// 手动清空缓存
window.musicSourceManager.clearCache()

// 搜索曲目
await window.musicSourceManager.searchTracks('周杰伦', 10)
```

---

## 🐛 故障排查

### 音乐无法播放

**症状**：播放器能打开但无法播放

**解决**：
```javascript
// 检查当前曲库
console.log(LIBRARIES)

// 检查曲目URL是否正确
const track = LIBRARIES[0].tracks[0];
console.log(track.url);

// 手动测试音频
const audio = new Audio(track.url);
audio.play();
```

### 球体动画卡顿

**症状**：球体旋转不流畅

**解决**：
1. 减少粒子数量：从 8 改成 4
2. 降低渲染分辨率：将 `rows: 72` 改成 `rows: 48`
3. 检查浏览器标签页数量（关闭其他标签）

### 落雪LX无法加载

**症状**：控制台显示 "fetch failed"

**解决**：
```javascript
// 检查 API 是否可访问
fetch('https://api.luoxue.lx/music/hot?limit=10')
  .then(r => r.json())
  .then(d => console.log(d))
  .catch(e => console.error('API错误:', e))

// 检查 CORS 是否允许
// 如需跨域代理，修改：
window.MUSIC_CONFIG.luoxueLX.proxy.enabled = true
window.MUSIC_CONFIG.luoxueLX.proxy.url = 'your-cors-proxy.com'
```

---

## 📞 文件位置速查

| 功能 | 文件 | 行号 |
|------|------|------|
| 音乐源配置 | `music-config.js` | 1-80 |
| 源管理器 | `music-config.js` | 81-200 |
| 播放器UI | `music-player.js` | 1-50 |
| 球体3D | `hero-3d.js` | 1-50 |
| 球体光晕 | `hero-3d.js` | 92-104 |
| 粒子系统 | `hero-3d.js` | 14-40 |
| 动效系统 | `advanced-animations.js` | 1-50 |
| 播放器样式 | `music-player.css` | 1-10 |

---

## ✨ 特色功能概览

✅ **三层音源架构** - API + 本地 + 缓存  
✅ **高级3D球体** - 光晕 + 粒子 + 轨道  
✅ **顶级UI动效** - 脉冲 + 弹簧 + 涟漪  
✅ **响应式设计** - 自适应分辨率  
✅ **智能缓存** - 自动过期管理  
✅ **错误容错** - 自动回退机制  

---

现在打开网站，你应该能看到：
1. 🌐 首页球体有漂亮的蓝色光晕
2. 🎵 音乐播放器启动器在脉动
3. ✨ 所有交互都有平滑的动效

祝你使用愉快！ 🎉
