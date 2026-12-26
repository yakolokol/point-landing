# POINT

Промо-лендинг редактора токарных профилей POINT для Windows.

`index.html`, `assets/` и файлы JS/CSS содержат интерфейс лендинга. `deploy/worker.mjs` содержит серверную проверку доступа к Windows Portable. `node deploy/build.mjs` собирает Worker в `dist/server/index.js`.

Для загрузок Worker использует закрытый R2-бакет `BUCKET`, D1 `DB` с миграцией из `deploy/drizzle/` и три серверных секрета: `POINT_DOWNLOAD_CODE`, `POINT_DOWNLOAD_KEY`, `POINT_UPLOAD_KEY`. Архив хранится отдельно от исходников.