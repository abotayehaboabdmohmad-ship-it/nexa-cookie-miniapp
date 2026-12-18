FROM python:3.12-slim
WORKDIR /app
COPY app.py bot.py ./
COPY static ./static
ENV PORT=10000 ALLOW_DEMO=0
EXPOSE 10000
CMD ["python3","app.py"]
