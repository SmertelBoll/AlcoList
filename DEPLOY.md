# Як запустити AlcoList

Сайт (`frontend/`) живе на Netlify, сервер (`backend/`) — на Render, записи — в MongoDB Atlas. Після кожного `git push`
у гілку `main` обидва оновлюються самі.

## 1. MongoDB Atlas

**Network Access → Add IP Address → `0.0.0.0/0`**. У безкоштовних сервісів Render немає сталої адреси.

## 2. Сервер на Render

1. **New → Blueprint** → оберіть репозиторій. Налаштування Render візьме з `render.yaml`.
2. Render попросить значення. Скопіюйте їх із `backend/.env`:
   - `MONGODB_URI`
   - `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`
3. `CORS_ORIGINS` — адреса сайту з Netlify, наприклад `https://alcolist.netlify.app`. Якщо сайту ще немає, лишіть порожнім і
   впишіть після кроку 3.
4. Решту (`GOOGLE_CLIENT_IDS`, `SMTP_…`, `IPINFO_TOKEN`, `SUPPORT_EMAIL`) можна лишити порожньою.
5. Коли збірка завершиться, `https://alcolist-api.onrender.com/health` має показати `{"ok":true}`.

Якщо Render дав іншу адресу, впишіть її в `netlify.toml` (`EXPO_PUBLIC_API_URL`) і зробіть коміт.

Безкоштовний сервер засинає без запитів, тому перший вхід після паузи може тривати близько хвилини. Записувати напої можна
й без інтернету: вони відправляться пізніше.

## 3. Сайт на Netlify

1. **Add new project → Import an existing project → GitHub** → оберіть репозиторій `AlcoList`.
2. Гілка `main`. Команду збірки, теку й адресу сервера Netlify візьме з `netlify.toml`; змінних додавати не треба.
3. **Deploy**. Назву сайту можна змінити: **Project configuration → Change project name**.
4. Скопіюйте адресу сайту. У Render: **alcolist-api → Environment → `CORS_ORIGINS`** → вставте її (з `https://`, без `/` у кінці)
   → **Save**. Без цього браузер не пустить сайт до сервера: вхід покаже, що немає з'єднання.

Кілька адрес (наприклад, свій домен) у `CORS_ORIGINS` пишуть через кому.

## 4. На екран телефона

- **Android (Chrome):** меню ⋮ → **Додати на головний екран** → **Установити**.
- **iPhone (Safari):** «Поділитися» → **На початковий екран**. Увійти треба вже в самій іконці: вона не бачить входу із Safari.
- **Ноутбук (Chrome, Edge):** значок установлення в адресному рядку.

На iPhone встановіть саме на екран: сайт у вкладці Safari, який не відкривали 7 днів, може втратити вхід і невідправлені записи.

Нова версія завантажується сама, коли сайт відкривають або повертаються до нього, і не перериває, якщо ви щось вводите.

## Зміна текстів

Словники (22 мови) лежать у `backend/i18n` і вже залиті в базу. Після змін: `npm run seed:i18n` у `backend` і `npm run i18n:copy` у `frontend`.

## Перевірити готовий сайт на комп'ютері

```
cd backend
npm.cmd run dev:memory
```

```
cd frontend
npm.cmd run build:web
npm.cmd run serve:web
```

Сайт: http://localhost:8083. Адреса сервера береться з `frontend/.env`, база тимчасова.

## APK (за бажанням)

Код для Android лишився: `npm.cmd run apk` у `frontend`. Для нової версії потрібен той самий ключ підпису:
`frontend/credentials.json` і тека `frontend/credentials` (їх немає в git, збережіть копію).
