# syntax=docker/dockerfile:1

FROM public.ecr.aws/lambda/python:3.11 AS builder

WORKDIR /app

# Install build tools and libraries needed to build numpy and similar packages
RUN yum -y install \
    gcc \
    gcc-c++ \
    python3-devel \
    make \
    patch \
    libffi-devel \
    openblas-devel \
    zlib-devel \
    bzip2-devel \
    xz-devel \
    git \
    wget \
    && yum clean all

COPY requirements.txt .

RUN pip install --upgrade pip && \
    pip install -r requirements.txt --target /lambda_layer

COPY . .

# -------- Production Layer --------
FROM python:3.11-slim

WORKDIR /app

RUN apt-get update && \
    apt-get install -y ffmpeg zip && \
    mkdir -p /var/task/bin && \
    cp /usr/bin/ffmpeg /var/task/bin/ && \
    cp /usr/bin/ffprobe /var/task/bin/ && \
    apt-get clean && \
    rm -rf /var/lib/apt/lists/*

COPY --from=builder /app /app
COPY --from=builder /lambda_layer /app

RUN zip -r9 lambda.zip .

CMD ["cat", "lambda.zip"]
