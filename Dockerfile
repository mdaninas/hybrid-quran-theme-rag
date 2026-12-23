# Satu image untuk frontend dan backend; bisa dipakai di Render maupun VPS.
FROM node:24-slim AS frontend
WORKDIR /build
COPY quranragfrontend/package.json quranragfrontend/package-lock.json ./
RUN npm ci
COPY quranragfrontend/ ./
RUN npm run build

FROM python:3.12-slim
ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1 STATIC_DIR=/app/static
WORKDIR /app
COPY quranrag/requirements.lock ./
RUN pip install --no-cache-dir -r requirements.lock
COPY quranrag/ ./quranrag/
COPY --from=frontend /build/dist ./static
RUN useradd --system app
USER app
EXPOSE 8000
# Layanan hosting biasanya menentukan port lewat PORT.
CMD ["sh", "-c", "exec uvicorn websocketapi:api --app-dir quranrag --host 0.0.0.0 --port ${PORT:-8000} --ws-max-size 16384"]
