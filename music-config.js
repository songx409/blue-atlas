// Three collections share the same music API.
window.MUSIC_CONFIG = Object.freeze({
  apiBase: '/api/music',
  libraries: [
    { id: '80s90s', name: '80—90 年代金曲' },
    { id: '00s10s', name: '00—10 年代金曲' },
    { id: 'modern', name: '现代流行音乐' }
  ]
});
