# Étape 1 : construire l'application React (fichiers statiques dans /app/dist)
FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
# L'URL de l'API est figée dans le JavaScript au moment du build (variable VITE_*)
ARG VITE_API_URL=http://localhost:8080
ENV VITE_API_URL=$VITE_API_URL
RUN npm run build

# Étape 2 : servir ces fichiers avec Nginx (image finale légère, sans Node)
FROM nginx:alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
