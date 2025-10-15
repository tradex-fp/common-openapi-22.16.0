# Use Node.js 22 LTS as base image
FROM node:22-alpine

# Install git and other tools required for git dependencies
RUN apk add --no-cache git openssh-client

# Set working directory
WORKDIR /app

# Check if yarn is available, install if not
RUN yarn --version 2>/dev/null || npm install -g yarn

# Copy package files
COPY package.json yarn.lock ./

# Install dependencies
RUN yarn install --frozen-lockfile

# Copy source code
COPY . .

# Build the project
RUN yarn build

# Set npm registry to public npm
RUN npm config set registry https://registry.npmjs.org/

# Set up npm authentication and publish during build
ARG NPM_TOKEN
RUN if [ -z "$NPM_TOKEN" ]; then \
      echo "Error: NPM_TOKEN build argument is required" && exit 1; \
    fi

# Configure npm authentication
RUN echo "//registry.npmjs.org/:_authToken=$NPM_TOKEN" > ~/.npmrc && \
    echo "registry=https://registry.npmjs.org/" >> ~/.npmrc

# Test authentication
RUN npm whoami

# Publish the package
RUN npm publish

# Keep the container running (optional - can be removed if not needed)
CMD ["echo", "Package published successfully!"]
