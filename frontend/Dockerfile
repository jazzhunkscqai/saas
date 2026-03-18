# Use the official Node.js image
FROM node:18-alpine

# Create app directory
WORKDIR /app

# Copy package.json and package-lock.json
COPY package*.json ./

# Install app dependencies
RUN npm install

# Copy app source code
COPY . .

# Build the app
RUN npm run build

# Use an nginx image to serve the built frontend
FROM nginx:stable-alpine

# Copy the built files from the build step to nginx
COPY --from=0 /app/dist /usr/share/nginx/html

# Expose the port
EXPOSE 80

# Command to run nginx
CMD ["nginx", "-g", "daemon off;"]
