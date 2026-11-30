FROM node:26

RUN apt-get update \
    && apt-get install -y --no-install-recommends openjdk-25-jdk-headless unzip \
    && rm -rf /var/lib/apt/lists/*

RUN npm install -g pnpm@12

# SDK Android
ARG CMDLINE_TOOLS_VERSION=16111833
ARG ANDROID_PLATFORM=android-37.0
ARG BUILD_TOOLS_VERSION=36.0.0
ENV ANDROID_HOME=/opt/android-sdk
ENV PATH=$PATH:$ANDROID_HOME/cmdline-tools/latest/bin:$ANDROID_HOME/platform-tools
RUN set -e ; \
    mkdir -p $ANDROID_HOME/cmdline-tools ; \
    cd /tmp ; \
    wget -q https://dl.google.com/android/repository/commandlinetools-linux-${CMDLINE_TOOLS_VERSION}_latest.zip ; \
    unzip -q commandlinetools-linux-${CMDLINE_TOOLS_VERSION}_latest.zip ; \
    mv cmdline-tools $ANDROID_HOME/cmdline-tools/latest ; \
    rm commandlinetools-linux-${CMDLINE_TOOLS_VERSION}_latest.zip ; \
    yes | sdkmanager --licenses > /dev/null ; \
    sdkmanager "platform-tools" "platforms;${ANDROID_PLATFORM}" "build-tools;${BUILD_TOOLS_VERSION}" > /dev/null

# Utilisateur non-root node (UID 1000) : cache Gradle et node_modules lui appartiennent
ENV GRADLE_USER_HOME=/gradle
RUN mkdir -p /gradle /app/node_modules && chown node:node /gradle /app/node_modules

USER node
WORKDIR /app/android

CMD [ "sh", "./build.sh" ]
