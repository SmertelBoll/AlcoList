# Як запустити AlcoList

APK звертається до сервера `https://alcolist-api.onrender.com`. Поки сервера немає, увійти чи зареєструватися не вийде.

## 1. Код на GitHub

Створіть порожній **приватний** репозиторій `AlcoList` і відправте туди код. Паролі туди не потраплять: `backend/.env`,
`frontend/credentials.json` і `frontend/credentials/` не входять у git.

## 2. MongoDB Atlas

**Network Access → Add IP Address → `0.0.0.0/0`**. У безкоштовних сервісів Render немає сталої адреси.

## 3. Render

1. **New → Blueprint** → оберіть репозиторій. Налаштування Render візьме з `render.yaml`.
2. Render попросить значення. Скопіюйте їх із `backend/.env`:
   - `MONGODB_URI`
   - `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`
3. Решту (`GOOGLE_CLIENT_IDS`, `SMTP_…`, `IPINFO_TOKEN`, `SUPPORT_EMAIL`) можна лишити порожньою.
4. Коли збірка завершиться, відкрийте `https://alcolist-api.onrender.com/health`.

Якщо Render дав іншу адресу, впишіть її в `frontend/eas.json` (`EXPO_PUBLIC_API_URL`) і зберіть APK ще раз.

Безкоштовний сервер засинає без запитів, тому перший вхід після паузи може тривати близько хвилини. Записувати напої можна
й без інтернету: вони відправляться пізніше.

## 4. APK

```
cd frontend
npm.cmd run apk
```

Готовий файл: `frontend/AlcoList.apk`.

**Збережіть копію `frontend/credentials.json` і теки `frontend/credentials`.** Це ключ підпису. Без нього нова версія не
встановиться поверх старої.

## Зміна текстів

Словники (22 мови) лежать у `backend/i18n` і вже залиті в базу. Після змін: `npm run seed:i18n` у `backend` і `npm run i18n:copy` у `frontend`.
