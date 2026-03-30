# 🎵 Song Finder – React Native (Expo)

Nhận diện tên bài nhạc từ lời thoại. Android · iOS · Web demo.

## 🚀 Chạy

```bash
npm install
npx expo start
# w → web  |  a → Android  |  i → iOS
```

> Dùng **Chrome hoặc Edge** để tính năng ghi âm hoạt động.

## 📡 API

| Service | Dùng cho | Chi phí |
|---------|----------|---------|
| **lyrics.ovh /suggest** | Tìm bài hát theo lời | Free, no key |
| **lyrics.ovh /v1** | Lấy lời đầy đủ | Free, no key |

Không cần đăng ký, không cần API key.

## 📁 Cấu trúc

```
app/
├── _layout.jsx
└── (tabs)/
    ├── index.jsx       ← Tìm kiếm (FR-01~11)
    └── history.jsx     ← Lịch sử (FR-09)
src/
├── hooks/useSpeech.js
├── services/
│   ├── lyricsSearch.js ← lyrics.ovh API
│   └── historyService.js
├── utils/textCleaner.js
└── components/
    ├── RecordButton.jsx
    ├── ResultCard.jsx
    ├── AudioPlayer.jsx
    └── Colors.js
```
